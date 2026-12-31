import { describe, it, expect, vi, afterEach } from 'vitest';
import { GithubDouble } from './_github-double.js';
import { injectAfterFirstRead } from './_inject-after-read.js';
import { mainReadRefs, headlessBackend } from './_main-reads.js';
import { createContentRoutesInternal } from '../../lib/sveltekit/content-routes.js';
import { emptyManifest, formatManifest, manifestEntryFromFile, parseManifest, upsertEntry } from '../../lib/content/manifest.js';
import { runtime as baseRuntime, postsConcept, contentEvent, json, expectRedirect } from './_content-harness.js';
import { routingRule } from '../helpers/routing.js';
import type { NamedField, ValidationResult } from '../../lib/content/types.js';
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

describe('deleteAction when main moves under it', () => {
  const ID = '2026-05-hi';
  const ENTRY_PATH = `src/content/posts/${ID}.md`;
  const MANIFEST_PATH = 'src/content/.cairn/index.json';
  const row = (id: string) => ({ id, concept: 'posts', title: id, permalink: `/posts/${id}`, date: '2026-05-01', draft: false, links: [], mediaRefs: [] });
  const RELOAD = 'This entry changed since you opened it. Reload and try again.';

  function repo(): GithubDouble {
    return new GithubDouble({
      main: {
        [ENTRY_PATH]: '---\ntitle: Hi\n---\nbody',
        [MANIFEST_PATH]: formatManifest({ version: 1, entries: [row(ID)] }),
      },
    });
  }

  it('keeps a commit that lands after the first read, and refuses the delete (Revert proof)', async () => {
    const gh = repo();
    gh.install();
    const published = formatManifest({ version: 1, entries: [row(ID), row('2026-05-other')] });
    const fired = injectAfterFirstRead(MANIFEST_PATH, () => gh.commit('main', MANIFEST_PATH, published));
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const result = await routes.deleteAction(deleteEvent(ID)).catch((thrown: unknown) => thrown);
    expect(fired()).toBe(true);
    expect(gh.read('main', MANIFEST_PATH)).toBe(published);
    expect(gh.read('main', ENTRY_PATH)).toContain('body');
    expect(result).toMatchObject({ status: 409, data: { error: RELOAD, inboundLinks: [], id: ID } });
  });

  it('refuses a delete when the default branch has no head', async () => {
    const gh = repo();
    gh.install();
    const headless = headlessBackend();
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const event = contentEvent({ url: `https://t.example/admin/posts/${ID}`, params: { concept: 'posts', id: ID }, method: 'POST', eventBackend: headless.backend });
    const result = await routes.deleteAction(event).catch((thrown: unknown) => thrown);
    expect(result).toMatchObject({ status: 409, data: { error: RELOAD, inboundLinks: [], id: ID } });
    expect(headless.commits).toEqual([]);
  });

  it('reads main only at the head it commits on', async () => {
    const gh = repo();
    const head = gh.headSha('main');
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    await expectRedirect(() => routes.deleteAction(deleteEvent(ID)));
    expect(mainReadRefs(gh)).toEqual([head]);
  });

  it('changes nothing when the head cannot be read by its commit id', async () => {
    const pending = `cairn/posts/${ID}`;
    const gh = repo();
    gh.createBranch(pending, 'main');
    gh.hideHead('main');
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    await expect(routes.deleteAction(deleteEvent(ID))).rejects.toMatchObject({ conditionId: 'github.request-failed' });
    expect(gh.read('main', ENTRY_PATH)).toContain('body');
    expect(gh.read(pending, ENTRY_PATH)).toContain('body');
    expect(gh.calls.filter((call) => call.method !== 'GET')).toEqual([]);
  });

  it('refuses to delete a never-published entry that is published during the request', async () => {
    const pending = `cairn/posts/${ID}`;
    const gh = new GithubDouble({
      main: { [MANIFEST_PATH]: formatManifest(emptyManifest()) },
      [pending]: { [ENTRY_PATH]: '---\ntitle: Hi\n---\nbody' },
    });
    gh.install();
    const fired = injectAfterFirstRead(MANIFEST_PATH, () => gh.commit('main', ENTRY_PATH, '---\ntitle: Hi\n---\nbody'));
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const result = await routes.deleteAction(deleteEvent(ID)).catch((thrown: unknown) => thrown);
    expect(fired()).toBe(true);
    expect(result).toMatchObject({ status: 409, data: { error: RELOAD, inboundLinks: [], id: ID } });
    expect(gh.read('main', ENTRY_PATH)).toContain('body');
    expect(gh.read(pending, ENTRY_PATH)).toContain('body');
  });
});

describe('deleteAction and drafts the editor cannot open', () => {
  const ID = '2026-05-hi';
  const ENTRY_PATH = `src/content/posts/${ID}.md`;
  const DRAFT = `---\ntitle: Secret plan\npost: ${ID}\n---\nbody`;

  function closedPages(): CairnRuntime {
    const linking: NamedField[] = [
      { type: 'text', name: 'title', label: 'Title' },
      { type: 'reference', name: 'post', concept: 'posts', label: 'Post' },
    ];
    return baseRuntime({
      concepts: [
        postsConcept({ fields: linking }),
        postsConcept({ id: 'pages', label: 'Pages', singular: 'Page', dir: 'src/content/pages', routing: routingRule(), permalink: '/:slug', fields: linking }),
      ],
      access: { pages: ['owner'] },
    });
  }

  async function refuse(drafts: Record<string, Record<string, string>>) {
    const gh = new GithubDouble({ main: { [ENTRY_PATH]: '---\ntitle: Hi\n---\nbody' }, ...drafts });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: closedPages() });
    return (await routes.deleteAction(deleteEvent(ID))) as unknown as { status: number; data: { error: string; inboundLinks: { id: string }[] } };
  }

  it('counts the drafts and names none of them', async () => {
    const result = await refuse({
      'cairn/pages/secret-plan': { 'src/content/pages/secret-plan.md': DRAFT },
      'cairn/pages/other-plan': { 'src/content/pages/other-plan.md': DRAFT },
    });
    expect(result.status).toBe(409);
    expect(result.data.error).toBe(
      `Cannot delete ${ID}: 2 entries reference it. Another editor has unpublished edits in 2 entries you can't open.`,
    );
    expect(result.data.inboundLinks).toEqual([]);
    expect(JSON.stringify(result.data)).not.toMatch(/secret|other-plan/i);
  });

  it('counts an entry once when its published copy and its draft both reference the target', async () => {
    const [, pages] = closedPages().concepts;
    const path = 'src/content/pages/live-page.md';
    const manifest = upsertEntry(emptyManifest(), manifestEntryFromFile(pages, { path, raw: DRAFT }));
    const gh = new GithubDouble({
      main: { [ENTRY_PATH]: '---\ntitle: Hi\n---\nbody', [path]: DRAFT, [closedPages().manifestPath]: formatManifest(manifest) },
      'cairn/pages/live-page': { [path]: DRAFT },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: closedPages() });
    const result = (await routes.deleteAction(deleteEvent(ID))) as unknown as { data: { error: string } };
    // Naming the published copy beside the count would say whose draft the editor can't open.
    expect(result.data.error).toBe(
      `Cannot delete ${ID}: 1 entry references it. Another editor has unpublished edits in 1 entry you can't open.`,
    );
  });

  it('names a draft the editor can open beside the count', async () => {
    const result = await refuse({
      'cairn/pages/secret-plan': { 'src/content/pages/secret-plan.md': DRAFT },
      'cairn/posts/2026-05-mine': { 'src/content/posts/2026-05-mine.md': DRAFT },
    });
    expect(result.data.error).toBe(
      `Cannot delete ${ID}: 2 entries reference it, including posts/2026-05-mine. Another editor has unpublished edits in 1 entry you can't open.`,
    );
    expect(JSON.stringify(result.data)).not.toMatch(/secret/i);
  });
});
