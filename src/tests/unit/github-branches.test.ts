import { describe, it, expect, afterEach, vi } from 'vitest';
import { GithubDouble } from './_github-double.js';
import { branchHeadSha, createBranch, deleteBranch, listBranches } from '../../lib/github/branches.js';
import { BranchExistsError } from '../../lib/github/types.js';
import type { RepoRef } from '../../lib/github/types.js';

const repo: RepoRef = { owner: 'o', repo: 'r', branch: 'main' };
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('branches transport', () => {
  it('reads a branch head and returns null for a missing branch', async () => {
    const gh = new GithubDouble({ main: { 'a.md': 'A' } });
    gh.install();
    expect(await branchHeadSha(repo, 'main', 't')).toBe(gh.headSha('main'));
    expect(await branchHeadSha(repo, 'cairn/posts/x', 't')).toBeNull();
  });

  it('never goes anonymous on an empty token, so a broken mint fails on auth, not as a missing branch', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 404 }));
    vi.stubGlobal('fetch', fetchMock);
    await branchHeadSha(repo, 'main', '');
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.headers).toHaveProperty('Authorization');
  });

  it('creates a branch from a source sha and lists it by prefix', async () => {
    const gh = new GithubDouble({ main: { 'a.md': 'A' } });
    gh.install();
    await createBranch(repo, 'cairn/posts/x', gh.headSha('main'), 't');
    expect(gh.read('cairn/posts/x', 'a.md')).toBe('A');
    expect(await listBranches(repo, 'cairn/', 't')).toEqual(['cairn/posts/x']);
    expect(await listBranches(repo, 'cairn/pages/', 't')).toEqual([]);
  });

  it('throws BranchExistsError, not a raw error, when the branch already exists', async () => {
    const gh = new GithubDouble({ main: { 'a.md': 'A' } });
    gh.createBranch('cairn/posts/x', 'main');
    gh.install();
    await expect(createBranch(repo, 'cairn/posts/x', gh.headSha('main'), 't')).rejects.toBeInstanceOf(
      BranchExistsError,
    );
  });

  it('deletes a branch and tolerates deleting a missing one', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.createBranch('cairn/posts/x', 'main');
    gh.install();
    await deleteBranch(repo, 'cairn/posts/x', 't');
    expect(await listBranches(repo, 'cairn/', 't')).toEqual([]);
    await expect(deleteBranch(repo, 'cairn/posts/x', 't')).resolves.toBeUndefined();
  });

  it('lists every ref past GitHub default page size of 30', async () => {
    const gh = new GithubDouble({ main: {} });
    for (let i = 0; i < 35; i++) gh.createBranch(`cairn/posts/p${String(i).padStart(2, '0')}`, 'main');
    gh.install();
    expect(await listBranches(repo, 'cairn/', 't')).toHaveLength(35);
  });

  it('follows the Link rel=next header across pages past per_page=100', async () => {
    const gh = new GithubDouble({ main: {} });
    for (let i = 0; i < 130; i++) gh.createBranch(`cairn/posts/p${String(i).padStart(3, '0')}`, 'main');
    gh.install();
    const names = await listBranches(repo, 'cairn/', 't');
    expect(names).toHaveLength(130);
    expect(names[0]).toBe('cairn/posts/p000');
    expect(names[129]).toBe('cairn/posts/p129');
  });
});

describe('branches failure text', () => {
  it('names the owner next step after the raw body on a plain failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('raw-body', { status: 500 }));
    const err = await branchHeadSha(repo, 'main', 't').catch((e: Error) => e);
    const msg = (err as Error).message;
    expect(msg).toContain('GitHub ref main failed: 500 raw-body');
    expect(msg).toMatch(/GitHub App's install on the repo/);
    expect(msg).toMatch(/status page/);
    expect(msg).toMatch(/403 or 429/);
    expect(msg.indexOf('raw-body')).toBeLessThan(msg.indexOf('install on the repo'));
    expect(msg.match(/install on the repo/g)).toHaveLength(1);
  });

  it('gives a 422 that is not a collision its own text', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Reference name is invalid', { status: 422 }));
    const err = await createBranch(repo, 'bad..name', 'abc', 't').catch((e: Error) => e);
    const msg = (err as Error).message;
    expect(msg).toContain('GitHub branch create bad..name failed: 422');
    expect(msg).toMatch(/branch name or source commit/);
    expect(msg).toContain('Reference name is invalid');
    // The condition's remedy follows the 422's own text, as the fallback once that text is acted on.
    expect(msg.indexOf('Reference name is invalid')).toBeLessThan(msg.indexOf("GitHub App's install"));
    expect((err as { conditionId?: string }).conditionId).toBe('github.request-failed');
  });
});
