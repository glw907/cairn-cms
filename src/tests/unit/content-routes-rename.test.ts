import { describe, it, expect, vi, afterEach } from 'vitest';
import { GithubDouble } from './_github-double.js';
import { injectAfterFirstRead } from './_inject-after-read.js';
import { mainReadRefs, headlessBackend } from './_main-reads.js';
import { createContentRoutesInternal } from '../../lib/sveltekit/content-routes.js';
import { parseManifest } from '../../lib/content/manifest.js';
import { defineFieldset } from '../../lib/content/fieldset.js';
import type { NamedField, ValidationResult } from '../../lib/content/types.js';
import { runtime as baseRuntime, postsConcept, contentEvent, json, expectRedirect } from './_content-harness.js';
import type { CairnRuntime } from '../../lib/site/types.js';
import { routingRule } from '../helpers/routing.js';

// The posts concept uses a day prefix, so a fixture id is 2026-05-01-<slug> and its slug strips to
// <slug>. The pages concept is non-dated, so its id is its whole slug and a linker page can point at
// the renamed post. renameId('2026-05-01-hi', 'new', 'day') yields 2026-05-01-new.
function runtime(validate: (fm: Record<string, unknown>, body: string) => ValidationResult): CairnRuntime {
  const fields = [{ type: 'text' as const, name: 'title', label: 'Title', required: true }];
  return baseRuntime({
    concepts: [
      postsConcept({ fields, validate }),
      {
        id: 'pages', label: 'Pages', singular: 'Pages', dir: 'src/content/pages',
        routing: routingRule(),
        permalink: '/:slug',
        datePrefix: 'day',
        fields,
        schema: defineFieldset({}),
        summaryFields: [],
        validate,
      },
    ],
  });
}

function renameEvent(id: string, slug: string) {
  return contentEvent({ url: `https://t.example/admin/posts/${id}`, params: { concept: 'posts', id }, form: { slug } });
}

interface TreeChange {
  path: string;
  sha: string | null;
  content?: string;
}

/** A fetch double for the rename path: a contents GET answers from `files` (a `null` value or an
 *  absent key is a 404), then the commitFiles sequence (GET ref, GET commit, POST trees, POST
 *  commits, PATCH ref). It records every call so a test can assert the captured tree or that no
 *  commit happened. Generalizes the delete test's `commitFetch` to serve several content paths. */
function renameFetch(files: Map<string, string | null>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const method = init?.method ?? 'GET';
    if (method === 'GET' && url.includes('/contents/')) {
      const path = decodeURIComponent(url.split('/contents/')[1].split('?')[0]);
      const raw = files.get(path);
      return raw == null ? new Response('Not Found', { status: 404 }) : new Response(raw, { status: 200 });
    }
    // The pending-branch probe (a slashed name arrives percent-encoded) answers 404: no branch.
    if (method === 'GET' && url.includes('/git/ref/heads/cairn%2F')) return new Response('Not Found', { status: 404 });
    // The cross-branch reference index lists open cairn/* branches: none in these scenarios.
    if (method === 'GET' && url.includes('/git/matching-refs/')) return json([]);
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

/** The parsed `tree` array from the captured `/git/trees` POST body. */
function treeOf(calls: { url: string; init?: RequestInit }[]): TreeChange[] {
  const treeReq = calls.find((c) => (c.init?.method ?? 'GET') === 'POST' && c.url.endsWith('/git/trees'))!;
  return (JSON.parse(String(treeReq.init!.body)) as { tree: TreeChange[] }).tree;
}

afterEach(() => vi.restoreAllMocks());

describe('renameAction', () => {
  it('renames the file and the manifest with no inbound links', async () => {
    const manifest = JSON.stringify({
      version: 1,
      entries: [{ id: '2026-05-01-hi', concept: 'posts', title: 'Hi', permalink: '/posts/hi', draft: false, links: [] }],
    });
    const files = new Map<string, string | null>([
      ['src/content/posts/2026-05-01-new.md', null],
      ['src/content/posts/2026-05-01-hi.md', '---\ntitle: Hi\n---\nbody'],
      ['src/content/.cairn/index.json', manifest],
    ]);
    const calls = renameFetch(files);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const { location } = await expectRedirect(() => routes.renameAction(renameEvent('2026-05-01-hi', 'new')));
    expect(location).toBe('/admin/posts/2026-05-01-new?renamed=1');
    const tree = treeOf(calls);
    expect(tree.find((t) => t.path === 'src/content/posts/2026-05-01-hi.md')!.sha).toBeNull();
    expect(tree.find((t) => t.path === 'src/content/posts/2026-05-01-new.md')!.content).toContain('title: Hi');
    const committed = parseManifest(tree.find((t) => t.path === 'src/content/.cairn/index.json')!.content!);
    expect(committed.entries.map((e) => e.id)).toEqual(['2026-05-01-new']);
  });

  it('rewrites an inbound linker body and its manifest edge', async () => {
    const manifest = JSON.stringify({
      version: 1,
      entries: [
        { id: '2026-05-01-hi', concept: 'posts', title: 'Hi', permalink: '/posts/hi', draft: false, links: [] },
        { id: 'home', concept: 'pages', title: 'Home', permalink: '/', draft: false, links: [{ concept: 'posts', id: '2026-05-01-hi' }] },
      ],
    });
    const files = new Map<string, string | null>([
      ['src/content/posts/2026-05-01-new.md', null],
      ['src/content/posts/2026-05-01-hi.md', '---\ntitle: Hi\n---\nbody'],
      ['src/content/.cairn/index.json', manifest],
      ['src/content/pages/home.md', '---\ntitle: Home\n---\nsee [hi](cairn:posts/2026-05-01-hi)'],
    ]);
    const calls = renameFetch(files);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const { location } = await expectRedirect(() => routes.renameAction(renameEvent('2026-05-01-hi', 'new')));
    expect(location).toBe('/admin/posts/2026-05-01-new?renamed=1');
    const tree = treeOf(calls);
    const home = tree.find((t) => t.path === 'src/content/pages/home.md')!;
    expect(home.content).toContain('cairn:posts/2026-05-01-new');
    expect(home.content).not.toContain('cairn:posts/2026-05-01-hi');
    const committed = parseManifest(tree.find((t) => t.path === 'src/content/.cairn/index.json')!.content!);
    const homeRow = committed.entries.find((e) => e.id === 'home')!;
    expect(homeRow.links).toEqual([{ concept: 'posts', id: '2026-05-01-new' }]);
  });

  it('rewrites a self-token in the renamed body', async () => {
    const manifest = JSON.stringify({
      version: 1,
      entries: [{ id: '2026-05-01-hi', concept: 'posts', title: 'Hi', permalink: '/posts/hi', draft: false, links: [{ concept: 'posts', id: '2026-05-01-hi' }] }],
    });
    const files = new Map<string, string | null>([
      ['src/content/posts/2026-05-01-new.md', null],
      ['src/content/posts/2026-05-01-hi.md', '---\ntitle: Hi\n---\nsee [self](cairn:posts/2026-05-01-hi)'],
      ['src/content/.cairn/index.json', manifest],
    ]);
    const calls = renameFetch(files);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    await expectRedirect(() => routes.renameAction(renameEvent('2026-05-01-hi', 'new')));
    const tree = treeOf(calls);
    const moved = tree.find((t) => t.path === 'src/content/posts/2026-05-01-new.md')!;
    expect(moved.content).toContain('cairn:posts/2026-05-01-new');
  });

  it('keeps the first-publish stamp on the renamed row and on every repointed linker', async () => {
    const manifest = JSON.stringify({
      version: 1,
      entries: [
        { id: '2026-05-01-hi', concept: 'posts', title: 'Hi', permalink: '/posts/hi', draft: false, publishedAt: '2026-01-02T03:04:05.000Z', links: [] },
        { id: 'home', concept: 'pages', title: 'Home', permalink: '/', draft: false, publishedAt: '2025-12-25T00:00:00.000Z', links: [{ concept: 'posts', id: '2026-05-01-hi' }] },
      ],
    });
    const files = new Map<string, string | null>([
      ['src/content/posts/2026-05-01-new.md', null],
      ['src/content/posts/2026-05-01-hi.md', '---\ntitle: Hi\n---\nbody'],
      ['src/content/.cairn/index.json', manifest],
      ['src/content/pages/home.md', '---\ntitle: Home\n---\nsee [hi](cairn:posts/2026-05-01-hi)'],
    ]);
    const calls = renameFetch(files);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    await expectRedirect(() => routes.renameAction(renameEvent('2026-05-01-hi', 'new')));

    // The rename removes the old key and adds a new one, so the renamed row's stamp is carried
    // explicitly; the linker's row goes through the upsert chokepoint and keeps its own.
    const committed = parseManifest(treeOf(calls).find((t) => t.path === 'src/content/.cairn/index.json')!.content!);
    expect(committed.entries.find((e) => e.id === '2026-05-01-new')?.publishedAt).toBe('2026-01-02T03:04:05.000Z');
    expect(committed.entries.find((e) => e.id === 'home')?.publishedAt).toBe('2025-12-25T00:00:00.000Z');
  });

  it('refuses a collision with no commit', async () => {
    const files = new Map<string, string | null>([
      ['src/content/posts/2026-05-01-new.md', '---\ntitle: Taken\n---\nx'], // exists -> collision
      ['src/content/posts/2026-05-01-hi.md', '---\ntitle: Hi\n---\nbody'],
      ['src/content/.cairn/index.json', JSON.stringify({ version: 1, entries: [] })],
    ]);
    const calls = renameFetch(files);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const result = (await routes.renameAction(renameEvent('2026-05-01-hi', 'new'))) as unknown as {
      status: number; data: { error: string };
    };
    expect(result.status).toBe(409);
    expect(result.data.error).toMatch(/already exists/i);
    expect(calls.some((c) => (c.init?.method ?? 'GET') === 'POST' && c.url.endsWith('/git/trees'))).toBe(false);
    // conventions pass, Task 5: renameAction now declares ActionFailure<ContentFormFailure> (the
    // flattened type); this holds the key set a RenameFailure carried.
    expect(Object.keys(result.data)).toEqual(['error']);
  });

  describe('a held address in another concept', () => {
    const holderRow = (draft: boolean) => ({
      id: 'posts-new', concept: 'pages', title: 'Holder', permalink: '/posts/new', draft, links: [],
    });
    function setup(holderDraft: boolean, movedFrontmatter: string) {
      const manifest = JSON.stringify({
        version: 1,
        entries: [
          { id: '2026-05-01-hi', concept: 'posts', title: 'Hi', permalink: '/posts/hi', draft: false, links: [] },
          holderRow(holderDraft),
        ],
      });
      const files = new Map<string, string | null>([
        ['src/content/posts/2026-05-01-new.md', null],
        ['src/content/posts/2026-05-01-hi.md', `---\ntitle: Hi\n${movedFrontmatter}---\nbody`],
        ['src/content/.cairn/index.json', manifest],
      ]);
      return renameFetch(files);
    }
    const committed = (calls: { url: string; init?: RequestInit }[]) =>
      calls.some((c) => (c.init?.method ?? 'GET') === 'POST' && c.url.endsWith('/git/trees'));

    it('refuses with no commit and logs the holder', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const calls = setup(false, '');
      const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
      const result = (await routes.renameAction(renameEvent('2026-05-01-hi', 'new'))) as unknown as {
        status: number; data: { error: string };
      };
      expect(result.status).toBe(409);
      expect(result.data.error).toMatch(/already exists/i);
      expect(committed(calls)).toBe(false);
      const record = warnSpy.mock.calls
        .map((c) => c[0] as { event?: string; address?: string; heldByConcept?: string; heldById?: string })
        .find((r) => r.event === 'rename.address_collided');
      expect(record).toMatchObject({ address: '/posts/new', heldByConcept: 'pages', heldById: 'posts-new' });
    });

    it('proceeds when the holder is a draft', async () => {
      const calls = setup(true, '');
      const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
      await expectRedirect(() => routes.renameAction(renameEvent('2026-05-01-hi', 'new')));
      expect(committed(calls)).toBe(true);
    });

    it('proceeds when the renamed entry is a draft', async () => {
      const calls = setup(false, 'draft: true\n');
      const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
      await expectRedirect(() => routes.renameAction(renameEvent('2026-05-01-hi', 'new')));
      expect(committed(calls)).toBe(true);
    });
  });

  it('rejects a no-op slug with no commit', async () => {
    const files = new Map<string, string | null>([['src/content/.cairn/index.json', JSON.stringify({ version: 1, entries: [] })]]);
    const calls = renameFetch(files);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const result = (await routes.renameAction(renameEvent('2026-05-01-hi', 'hi'))) as unknown as {
      status: number; data: { error: string };
    };
    expect(result.status).toBe(400);
    expect(calls.some((c) => (c.init?.method ?? 'GET') === 'POST' && c.url.endsWith('/git/trees'))).toBe(false);
  });
});

describe('renameAction with a pending branch', () => {
  const ENTRY_PATH = 'src/content/posts/2026-05-01-hi.md';
  const MANIFEST_PATH = 'src/content/.cairn/index.json';
  const manifest = JSON.stringify({
    version: 1,
    entries: [{ id: '2026-05-01-hi', concept: 'posts', title: 'Hi', permalink: '/posts/hi', draft: false, links: [] }],
  });

  it('refuses with a 409 while the entry has unpublished edits, with no commit', async () => {
    const gh = new GithubDouble({
      main: { [ENTRY_PATH]: '---\ntitle: Hi\n---\nbody', [MANIFEST_PATH]: manifest },
    });
    gh.createBranch('cairn/posts/2026-05-01-hi', 'main');
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const result = (await routes.renameAction(renameEvent('2026-05-01-hi', 'new'))) as unknown as {
      status: number; data: { error: string };
    };
    expect(result.status).toBe(409);
    expect(result.data.error).toMatch(/unpublished edits/i);
    expect(gh.calls.some((c) => c.method === 'POST' && c.url.endsWith('/git/trees'))).toBe(false);
  });

  it('proceeds when no pending branch exists', async () => {
    const gh = new GithubDouble({
      main: { [ENTRY_PATH]: '---\ntitle: Hi\n---\nbody', [MANIFEST_PATH]: manifest },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const { location } = await expectRedirect(() => routes.renameAction(renameEvent('2026-05-01-hi', 'new')));
    expect(location).toBe('/admin/posts/2026-05-01-new?renamed=1');
    expect(gh.read('main', 'src/content/posts/2026-05-01-new.md')).toContain('title: Hi');
    expect(gh.read('main', ENTRY_PATH)).toBeNull();
  });
});

describe('renameAction when main moves under it', () => {
  const OLD_PATH = 'src/content/posts/2026-05-01-hi.md';
  const NEW_PATH = 'src/content/posts/2026-05-01-new.md';
  const LINKER_PATH = 'src/content/pages/home.md';
  const MANIFEST_PATH = 'src/content/.cairn/index.json';
  const RELOAD = 'This entry changed since you opened it. Reload and try again.';
  const manifest = JSON.stringify({
    version: 1,
    entries: [
      { id: '2026-05-01-hi', concept: 'posts', title: 'Hi', permalink: '/posts/hi', draft: false, links: [] },
      { id: 'home', concept: 'pages', title: 'Home', permalink: '/home', draft: false, links: [{ concept: 'posts', id: '2026-05-01-hi' }] },
    ],
  });

  function repo(): GithubDouble {
    return new GithubDouble({
      main: {
        [OLD_PATH]: '---\ntitle: Hi\n---\nbody',
        [LINKER_PATH]: '---\ntitle: Home\n---\nSee [hi](cairn:posts/2026-05-01-hi).',
        [MANIFEST_PATH]: manifest,
      },
    });
  }

  it('keeps a commit that lands after the first read, and refuses the rename (Revert proof)', async () => {
    const gh = repo();
    gh.install();
    // The first read checks the new address is free; the commit then takes that address.
    const published = '---\ntitle: Published first\n---\nother body';
    const fired = injectAfterFirstRead(NEW_PATH, () => gh.commit('main', NEW_PATH, published));
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const result = await routes.renameAction(renameEvent('2026-05-01-hi', 'new')).catch((thrown: unknown) => thrown);
    expect(fired()).toBe(true);
    expect(gh.read('main', NEW_PATH)).toBe(published);
    expect(gh.read('main', OLD_PATH)).toContain('body');
    expect(result).toMatchObject({ status: 409, data: { error: RELOAD } });
  });

  it('refuses a rename when the default branch has no head', async () => {
    const gh = repo();
    gh.install();
    const headless = headlessBackend();
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    const event = contentEvent({ url: 'https://t.example/admin/posts/2026-05-01-hi', params: { concept: 'posts', id: '2026-05-01-hi' }, form: { slug: 'new' }, eventBackend: headless.backend });
    const result = await routes.renameAction(event).catch((thrown: unknown) => thrown);
    expect(result).toMatchObject({ status: 409, data: { error: RELOAD } });
    expect(headless.commits).toEqual([]);
  });

  it('reads main only at the head it commits on, the repointed linker included', async () => {
    const gh = repo();
    const head = gh.headSha('main');
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    await expectRedirect(() => routes.renameAction(renameEvent('2026-05-01-hi', 'new')));
    expect(gh.read('main', LINKER_PATH)).toContain('cairn:posts/2026-05-01-new');
    expect(mainReadRefs(gh)).toEqual([head]);
  });

  it('changes nothing when the head cannot be read by its commit id', async () => {
    const gh = repo();
    gh.hideHead('main');
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    await expect(routes.renameAction(renameEvent('2026-05-01-hi', 'new'))).rejects.toMatchObject({ conditionId: 'github.request-failed' });
    expect(gh.calls.filter((call) => call.method !== 'GET')).toEqual([]);
  });
});

describe('renameAction and drafts the editor cannot open', () => {
  const POST = '2026-05-01-hi';

  function closedPages(): CairnRuntime {
    const linking: NamedField[] = [
      { type: 'text', name: 'title', label: 'Title' },
      { type: 'reference', name: 'post', concept: 'posts', label: 'Post' },
    ];
    const plain = { routing: routingRule(), permalink: '/:slug', fields: linking };
    return baseRuntime({
      concepts: [
        postsConcept({ fields: linking }),
        postsConcept({ ...plain, id: 'pages', label: 'Pages', singular: 'Page', dir: 'src/content/pages' }),
        postsConcept({ ...plain, id: 'fragments', label: 'Fragments', singular: 'Fragment', dir: 'src/content/fragments' }),
      ],
      access: { pages: ['owner'] },
    });
  }

  async function refuse(concept: string, id: string, drafts: Record<string, Record<string, string>>) {
    const gh = new GithubDouble({ main: { [`src/content/${concept}/${id}.md`]: '---\ntitle: Hi\n---\nbody' }, ...drafts });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: closedPages() });
    const event = contentEvent({ url: `https://t.example/admin/${concept}/${id}`, params: { concept, id }, form: { slug: 'new' } });
    return (await routes.renameAction(event)) as unknown as { status: number; data: { error: string } };
  }

  const page = (name: string, front: string, body = 'body') => ({
    [`cairn/pages/${name}`]: { [`src/content/pages/${name}.md`]: `---\ntitle: ${name}\n${front}---\n${body}` },
  });

  it('counts the drafts an editor cannot open and names none of them (Revert proof)', async () => {
    const references = await refuse('posts', POST, { ...page('secret-a', `post: ${POST}\n`), ...page('secret-b', `post: ${POST}\n`) });
    expect(references.status).toBe(409);
    expect(references.data.error).toBe(
      "Another editor has unpublished edits in 2 entries you can't open. Ask them to publish or discard, then rename.",
    );
    const includes = await refuse('fragments', 'hours', page('secret-c', '', '::include{fragment="hours"}'));
    expect(includes.status).toBe(409);
    expect(includes.data.error).toBe(
      "Another editor has unpublished edits in 1 entry you can't open. Ask them to publish or discard, then rename.",
    );
  });

  it('names a draft the editor can open beside the count', async () => {
    const result = await refuse('posts', POST, {
      ...page('secret-a', `post: ${POST}\n`),
      'cairn/posts/2026-05-02-mine': { 'src/content/posts/2026-05-02-mine.md': `---\ntitle: Mine\npost: ${POST}\n---\nbody` },
    });
    expect(result.data.error).toBe(
      "Another editor has unpublished edits referencing this entry: posts/2026-05-02-mine. Another editor has unpublished edits in 1 entry you can't open. Ask them to publish or discard, then rename.",
    );
  });
});
