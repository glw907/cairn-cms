import { describe, it, expect, vi, afterEach } from 'vitest';
import { GithubDouble } from './_github-double.js';
import { createContentRoutesInternal } from '../../lib/sveltekit/content-routes.js';
import { parseManifest, formatManifest } from '../../lib/content/manifest.js';
import { runtime as baseRuntime, postsConcept, contentEvent, json, expectRedirect } from './_content-harness.js';
import type { ValidationResult } from '../../lib/content/types.js';
import type { CairnRuntime } from '../../lib/site/types.js';

function runtime(validate: (fm: Record<string, unknown>, body: string) => ValidationResult): CairnRuntime {
  return baseRuntime({
    concepts: [postsConcept({ fields: [{ type: 'text', name: 'title', label: 'Title', required: true }], validate })],
  });
}

function deleteEvent(id: string) {
  return contentEvent({ url: `https://t.example/admin/posts/${id}`, params: { concept: 'posts', id }, method: 'POST' });
}

/** A fetch double for the delete path: one manifest read, then the commitFiles sequence
 *  (GET ref, GET commit, POST trees, POST commits, PATCH ref). `manifestRaw` is the body the
 *  manifest read returns, or null for a 404 (the empty-manifest case). */
function commitFetch(manifestRaw: string | null) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const method = init?.method ?? 'GET';
    // The cross-branch reference gate lists open branches via matching-refs; this double has no open
    // branch, so it returns an empty ref list and the strict index resolves to no inbound references.
    if (method === 'GET' && url.includes('/git/matching-refs/')) return json([]);
    if (method === 'GET' && url.includes('/contents/')) {
      return manifestRaw === null ? new Response('Not Found', { status: 404 }) : new Response(manifestRaw, { status: 200 });
    }
    if (method === 'DELETE' && url.includes('/git/refs/')) return new Response('Not Found', { status: 404 }); // no pending branch
    if (method === 'GET' && url.includes('/git/ref/')) return json({ object: { sha: 'head1' } });
    if (method === 'GET' && url.includes('/git/commits/')) return json({ tree: { sha: 'basetree' } });
    if (method === 'POST' && url.endsWith('/git/trees')) return json({ sha: 'newtree' });
    if (method === 'POST' && url.endsWith('/git/commits')) return json({ sha: 'commit1' });
    if (method === 'PATCH' && url.includes('/git/refs/')) return json({ ref: 'refs/heads/main' });
    return new Response('unexpected', { status: 500 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return calls;
}

afterEach(() => vi.restoreAllMocks());

describe('deleteAction', () => {
  it('refuses to delete an entry that has inbound links, with no commit', async () => {
    const manifest = JSON.stringify({
      version: 1,
      entries: [
        { id: '2026-05-hi', concept: 'posts', title: 'Hi', permalink: '/p/hi', draft: false, links: [] },
        { id: 'b', concept: 'posts', title: 'B', permalink: '/p/b', draft: false, links: [{ concept: 'posts', id: '2026-05-hi' }] },
      ],
    });
    const calls = commitFetch(manifest);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const result = (await routes.deleteAction(deleteEvent('2026-05-hi'))) as unknown as {
      status: number; data: { error: string; inboundLinks: { id: string }[]; id: string };
    };
    expect(result.status).toBe(409);
    expect(result.data.error).toContain('2026-05-hi');
    expect(result.data.id).toBe('2026-05-hi');
    expect(result.data.inboundLinks.map((l) => l.id)).toEqual(['b']);
    expect(calls.some((c) => (c.init?.method ?? 'GET') === 'POST' && c.url.endsWith('/git/trees'))).toBe(false);
    // conventions pass, Task 5: deleteAction now declares ActionFailure<ContentFormFailure> (the
    // flattened type); this holds the key set a DeleteRefusal carried.
    expect(Object.keys(result.data).sort()).toEqual(['error', 'id', 'inboundLinks']);
  });

  it('deletes the file and removes the manifest entry in one commit', async () => {
    const manifest = JSON.stringify({
      version: 1,
      entries: [{ id: '2026-05-hi', concept: 'posts', title: 'Hi', permalink: '/p/hi', draft: false, links: [] }],
    });
    const calls = commitFetch(manifest);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const { location } = await expectRedirect(() => routes.deleteAction(deleteEvent('2026-05-hi')));
    expect(location).toBe('/admin/posts');
    const treeReq = calls.find((c) => (c.init?.method ?? 'GET') === 'POST' && c.url.endsWith('/git/trees'))!;
    const treeBody = JSON.parse(String(treeReq.init!.body)) as { tree: { path: string; sha: string | null; content?: string }[] };
    const fileEntry = treeBody.tree.find((t) => t.path === 'src/content/posts/2026-05-hi.md')!;
    expect(fileEntry.sha).toBeNull(); // a delete is encoded as sha:null
    const manifestEntry = treeBody.tree.find((t) => t.path === 'src/content/.cairn/index.json')!;
    const committed = parseManifest(manifestEntry.content!);
    expect(committed.entries.find((e) => e.id === '2026-05-hi')).toBeUndefined();
  });

  it('logs commit.succeeded after a delete lands', async () => {
    const infoSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const manifest = JSON.stringify({
      version: 1,
      entries: [{ id: '2026-05-hi', concept: 'posts', title: 'Hi', permalink: '/p/hi', draft: false, links: [] }],
    });
    commitFetch(manifest);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    try {
      await routes.deleteAction(deleteEvent('2026-05-hi'));
    } catch {
      // swallow the success redirect
    }
    const record = infoSpy.mock.calls.map((c) => c[0] as { event?: string; editor?: string }).find((r) => r.event === 'commit.succeeded');
    expect(record).toBeTruthy();
    expect(record?.editor).toBe('ed@t');
    vi.restoreAllMocks();
  });
});

describe('deleteAction with a pending branch', () => {
  const ENTRY_PATH = 'src/content/posts/2026-05-hi.md';
  const MANIFEST_PATH = 'src/content/.cairn/index.json';

  it('cascades: the branch goes and the main commit removes the file and the manifest row', async () => {
    const manifest = formatManifest({
      version: 1,
      entries: [{ id: '2026-05-hi', concept: 'posts', title: 'Hi', permalink: '/p/hi', draft: false, links: [] }],
    });
    const gh = new GithubDouble({
      main: { [ENTRY_PATH]: '---\ntitle: Hi\n---\nlive', [MANIFEST_PATH]: manifest },
    });
    gh.createBranch('cairn/posts/2026-05-hi', 'main');
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const { location } = await expectRedirect(() => routes.deleteAction(deleteEvent('2026-05-hi')));
    expect(location).toBe('/admin/posts');
    expect(gh.branches.has('cairn/posts/2026-05-hi')).toBe(false);
    expect(gh.read('main', ENTRY_PATH)).toBeNull();
    const committed = parseManifest(gh.read('main', MANIFEST_PATH)!);
    expect(committed.entries.find((e) => e.id === '2026-05-hi')).toBeUndefined();
  });

  it('keeps the pending branch when the main removal conflicts, so the edits survive', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const manifest = formatManifest({
      version: 1,
      entries: [{ id: '2026-05-hi', concept: 'posts', title: 'Hi', permalink: '/p/hi', draft: false, links: [] }],
    });
    const gh = new GithubDouble({
      main: { [ENTRY_PATH]: '---\ntitle: Hi\n---\nlive', [MANIFEST_PATH]: manifest },
    });
    gh.createBranch('cairn/posts/2026-05-hi', 'main');
    gh.install();
    // Main's ref update fails the way GitHub signals a stale head; everything else stays on the
    // double, so the branch cascade (which runs only after the main commit) never fires.
    const double = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if ((init?.method ?? 'GET').toUpperCase() === 'PATCH' && url.includes('/git/refs/heads/main')) {
        return new Response('{"message":"Update is not a fast forward"}', { status: 422 });
      }
      return double(input, init);
    });
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const result = (await routes.deleteAction(deleteEvent('2026-05-hi'))) as unknown as {
      status: number;
      data: { error: string; inboundLinks: unknown[]; id: string };
    };
    expect(result.status).toBe(409);
    expect(result.data.error).toMatch(/changed since/i);
    expect(result.data.id).toBe('2026-05-hi');
    // The entry survives on main and the pending edits survive on their branch.
    expect(gh.branches.has('cairn/posts/2026-05-hi')).toBe(true);
    expect(gh.read('main', ENTRY_PATH)).toContain('live');
  });

  it('deletes a never-published entry by removing only its branch, with no main commit', async () => {
    const empty = formatManifest({ version: 1, entries: [] });
    const gh = new GithubDouble({
      main: { [MANIFEST_PATH]: empty },
      'cairn/posts/2026-05-hi': { [MANIFEST_PATH]: empty, [ENTRY_PATH]: '---\ntitle: Hi\n---\npending only' },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const { location } = await expectRedirect(() => routes.deleteAction(deleteEvent('2026-05-hi')));
    expect(location).toBe('/admin/posts');
    expect(gh.branches.has('cairn/posts/2026-05-hi')).toBe(false);
    expect(gh.calls.some((c) => c.method === 'POST' && c.url.endsWith('/git/trees'))).toBe(false);
    expect(gh.read('main', MANIFEST_PATH)).toBe(empty);
  });
});
