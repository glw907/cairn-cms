import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  treeUrl,
  markdownFilesIn,
  listMarkdown,
  contentsUrl,
  readRaw,
  fetchCommitLog,
} from '../../lib/github/repo.js';
import { listBranches } from '../../lib/github/branches.js';
import type { CairnError } from '../../lib/diagnostics/error.js';
import type { RepoRef } from '../../lib/github/types.js';

const REPO: RepoRef = { owner: 'glw907', repo: 'ecnordic-ski', branch: 'main' };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('treeUrl', () => {
  it('targets the recursive Git Trees API at the configured branch', () => {
    expect(treeUrl(REPO)).toBe(
      'https://api.github.com/repos/glw907/ecnordic-ski/git/trees/main?recursive=1',
    );
  });
});

describe('markdownFilesIn', () => {
  it('keeps markdown blobs directly in the directory and strips the path to an id', () => {
    const files = markdownFilesIn('src/content/posts', [
      { path: 'src/content/posts/2026-05-new.md', type: 'blob' },
      { path: 'src/content/posts/2025-01-old.md', type: 'blob' },
      { path: 'src/content/posts/.gitkeep', type: 'blob' }, // not markdown
      { path: 'src/content/posts/drafts', type: 'tree' }, // a subtree
      { path: 'src/content/posts/drafts/wip.md', type: 'blob' }, // nested, excluded
      { path: 'src/content/pages/about.md', type: 'blob' }, // another directory
    ]);
    expect(files).toEqual([
      { id: '2026-05-new', name: '2026-05-new.md', path: 'src/content/posts/2026-05-new.md' },
      { id: '2025-01-old', name: '2025-01-old.md', path: 'src/content/posts/2025-01-old.md' },
    ]);
  });

  it('sorts newest id first', () => {
    const files = markdownFilesIn('p', [
      { path: 'p/2025-01-old.md', type: 'blob' },
      { path: 'p/2026-05-new.md', type: 'blob' },
    ]);
    expect(files.map((f) => f.id)).toEqual(['2026-05-new', '2025-01-old']);
  });

  it('tolerates a directory given with surrounding slashes', () => {
    const files = markdownFilesIn('/p/', [{ path: 'p/a.md', type: 'blob' }]);
    expect(files.map((f) => f.id)).toEqual(['a']);
  });
});

describe('listMarkdown', () => {
  it('fetches the recursive tree and returns its markdown files', async () => {
    const tree = {
      truncated: false,
      tree: [
        { path: 'src/content/posts/a.md', type: 'blob' },
        { path: 'src/content/posts/b', type: 'tree' },
      ],
    };
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(tree), { status: 200 }),
    );
    const files = await listMarkdown(REPO, 'src/content/posts');
    expect(files).toEqual([{ id: 'a', name: 'a.md', path: 'src/content/posts/a.md' }]);
    expect(fetchMock.mock.calls[0][0]).toBe(treeUrl(REPO));
  });

  it('throws on a truncated tree rather than returning a partial list', async () => {
    const tree = { truncated: true, tree: [{ path: 'src/content/posts/a.md', type: 'blob' }] };
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(tree), { status: 200 }));
    await expect(listMarkdown(REPO, 'src/content/posts')).rejects.toThrow(/truncated/);
  });

  it('throws on a non-OK tree response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('rate limited', { status: 403 }));
    await expect(listMarkdown(REPO, 'd')).rejects.toThrow(/403/);
  });
});

describe('contentsUrl', () => {
  it('targets the contents API at the configured branch and trims slashes', () => {
    expect(contentsUrl(REPO, '/src/content/posts/a.md/')).toBe(
      'https://api.github.com/repos/glw907/ecnordic-ski/contents/src/content/posts/a.md?ref=main',
    );
  });
});

describe('readRaw', () => {
  it('returns the raw file body', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('# Hello', { status: 200 }));
    expect(await readRaw(REPO, 'd/a.md')).toBe('# Hello');
  });

  it('returns null for a missing file', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('not found', { status: 404 }));
    expect(await readRaw(REPO, 'd/missing.md')).toBeNull();
  });

  it('drains the 404 body so the connection frees at once', async () => {
    const res = new Response('not found', { status: 404 });
    const cancel = vi.spyOn(res.body!, 'cancel');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(res);
    expect(await readRaw(REPO, 'd/missing.md')).toBeNull();
    expect(cancel).toHaveBeenCalledOnce();
  });

  it('sends a bearer token when one is supplied', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('x', { status: 200 }));
    await readRaw(REPO, 'd/a.md', 'tok123');
    const headers = new Headers((fetchMock.mock.calls[0][1] as RequestInit).headers);
    expect(headers.get('Authorization')).toBe('Bearer tok123');
  });

  it('sends the header even for an empty token, and goes anonymous only when none is passed', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('x', { status: 200 }));
    await readRaw(REPO, 'd/a.md', '');
    await readRaw(REPO, 'd/a.md');
    const sent = fetchMock.mock.calls.map((c) => new Headers((c[1] as RequestInit).headers).has('Authorization'));
    expect(sent).toEqual([true, false]);
  });
});

describe('repo failure text', () => {
  it('keeps the status and names the owner next step', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('rate limited', { status: 403 }));
    const err = await listMarkdown(REPO, 'd').catch((e: Error) => e);
    const msg = (err as Error).message;
    expect(msg).toContain('GitHub tree main failed: 403');
    expect(msg).toMatch(/GitHub App's install on the repo/);
    expect(msg).toMatch(/status page/);
  });

  it('names github.request-failed on a refused read', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 502 }));
    const err = (await readRaw(REPO, 'd/a.md', 't').catch((e: unknown) => e)) as CairnError;
    expect(err.conditionId).toBe('github.request-failed');
    expect(err.detail).toBe('GitHub read d/a.md failed: 502');
    expect(err.message).toBe(`GitHub read d/a.md failed: 502. ${err.condition.remediation}`);
  });

  it("keeps the request's token out of a failed request's message", async () => {
    const token = 'ghs_requestTokenValue123';
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(JSON.stringify({ message: 'Bad credentials', status: '401' }), { status: 401 }),
    );
    const failures = await Promise.all([
      readRaw(REPO, 'd/a.md', token).catch((e: Error) => e),
      listMarkdown(REPO, 'd', token).catch((e: Error) => e),
      fetchCommitLog(REPO, 'd/a.md', 'main', 5, token).catch((e: Error) => e),
      listBranches(REPO, 'cairn/', token).catch((e: Error) => e),
    ]);
    for (const err of failures) {
      expect((err as Error).message).toMatch(/failed: 401/);
      expect((err as Error).message).not.toContain(token);
      expect(String(err)).not.toContain(token);
    }
  });
});

describe('readRaw at a commit id', () => {
  const sha = 'a'.repeat(40);
  const answer = (message: string) =>
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ message }), { status: 404 }));

  it('throws when GitHub cannot find the commit, since that says nothing about the file', async () => {
    answer(`No commit found for the ref ${sha}`);
    await expect(readRaw({ ...REPO, branch: sha }, 'a.md')).rejects.toMatchObject({ conditionId: 'github.request-failed' });
  });

  it('returns null when the commit exists and the file does not', async () => {
    answer('Not Found');
    await expect(readRaw({ ...REPO, branch: sha }, 'a.md')).resolves.toBeNull();
  });

  it('returns null for a branch that is gone', async () => {
    answer('No commit found for the ref cairn/posts/x');
    await expect(readRaw({ ...REPO, branch: 'cairn/posts/x' }, 'a.md')).resolves.toBeNull();
  });
});
