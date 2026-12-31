// The publish and discard actions against the stateful GitHub double: publish validates and
// holds the posted form like save (a branch commit), copies that same markdown to main with
// the manifest row upserted in one commit, and deletes the branch only when its head still
// matches the commit the action made; discard deletes the branch and routes by main existence.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { GithubDouble } from './_github-double.js';
import { createContentRoutesInternal } from '../../lib/sveltekit/content-routes.js';
import { createContentIndex } from '../../lib/delivery/content-index.js';
import { buildSiteResolver } from '../../lib/delivery/site-resolver.js';
import { parseManifest, formatManifest, type ManifestEntry } from '../../lib/content/manifest.js';
import { defineFieldset } from '../../lib/content/fieldset.js';
import { defineRoles } from '../../lib/auth/roles.js';
import { defineAccess } from '../../lib/auth/access.js';
import type { CairnRuntime } from '../../lib/site/types.js';
import type { AccessMap } from '../../lib/auth/access.js';
import { runtime as baseRuntime, postsConcept, contentEvent, backend as sharedBackend } from './_content-harness.js';
import { testEvent } from '../helpers/test-event.js';
import { setFakeEnv } from '../helpers/cloudflare-workers-fake.js';
import { routingRule } from '../helpers/routing.js';

const MANIFEST_PATH = 'src/content/.cairn/index.json';
const ENTRY_PATH = 'src/content/posts/2026-05-01-hi.md';
const BRANCH = 'cairn/posts/2026-05-01-hi';
const PENDING_MD = '---\ntitle: Hi\ndate: 2026-05-01\n---\npending body';

function runtime(): CairnRuntime {
  return baseRuntime({
    concepts: [postsConcept({ fields: [{ type: 'text', name: 'title', label: 'Title', required: true }], validate: () => ({ ok: true as const, data: { title: 'Hi' } }) })],
    manifestPath: MANIFEST_PATH,
  });
}

/** The posts runtime with a non-dated pages concept added, for the multi-concept batch. */
function multiRuntime(): CairnRuntime {
  const r = runtime();
  r.concepts.push({
    id: 'pages', label: 'Pages', singular: 'Pages', dir: 'src/content/pages',
    routing: routingRule(),
    permalink: '/:slug',
    datePrefix: 'day',
    fields: [{ type: 'text', name: 'title', label: 'Title', required: true }],
    schema: defineFieldset({}),
    summaryFields: [],
    validate: () => ({ ok: true as const, data: { title: 'About' } }),
  });
  return r;
}

/** A custom two-role vocabulary, `pages` mapped away from `publisher`, for publishAllAction's
 *  own access-map enforcement (Task 3 verification finding: publishAllAction batches across
 *  every concept, so its own filter, not a single-target requireEngineAccess gate, is what
 *  proves the invariant). */
const PUBLISH_ALL_ROLES = defineRoles({ owner: 'owner', webmaster: 'editor', publisher: 'editor' });
const PUBLISH_ALL_ACCESS = defineAccess(PUBLISH_ALL_ROLES, { pages: ['webmaster'] } as unknown as AccessMap);

/** {@link multiRuntime} with `pages` mapped away from the `publisher` role. */
function restrictedMultiRuntime(): CairnRuntime {
  return { ...multiRuntime(), roles: PUBLISH_ALL_ROLES, access: PUBLISH_ALL_ACCESS };
}

/** A publishAllAction request driven by a named custom role rather than the harness's default editor. */
function roleActionEvent(role: 'webmaster' | 'publisher') {
  const url = 'https://t.example/admin/posts';
  setFakeEnv({ GITHUB_APP_PRIVATE_KEY_B64: 'x' });
  return testEvent({
    url,
    params: { concept: 'posts' },
    request: new Request(url, { method: 'POST' }),
    locals: { cairnEditor: { email: `${role}@t`, displayName: role, role, capability: 'editor' as const }, cairnBackend: sharedBackend },
  });
}

/** A single undated pages concept, so an entry's address is its own path-derived permalink. */
function pagesRuntime(): CairnRuntime {
  return {
    ...runtime(),
    concepts: [
      {
        id: 'pages', label: 'Page', singular: 'Page', dir: 'src/content/pages',
        routing: routingRule(),
        permalink: '/:slug',
        datePrefix: 'day',
        fields: [{ type: 'text', name: 'title', label: 'Title', required: true }],
        schema: defineFieldset({}),
        summaryFields: [],
        validate: () => ({ ok: true as const, data: {} }),
      },
    ],
  };
}

function actionEvent(id: string, form: Record<string, string> = {}) {
  return contentEvent({ url: `https://t.example/admin/posts/${id}`, params: { concept: 'posts', id }, form });
}

function pagesActionEvent(id: string, form: Record<string, string> = {}) {
  return contentEvent({ url: `https://t.example/admin/pages/${id}`, params: { concept: 'pages', id }, form });
}

/** Run an action expected to throw a SvelteKit redirect, returning its location. */
async function redirectedTo(action: Promise<unknown>): Promise<string> {
  try {
    await action;
  } catch (e) {
    return (e as { location: string }).location;
  }
  throw new Error('expected a redirect');
}

function mainRefPatches(gh: GithubDouble) {
  return gh.calls.filter((c) => c.method === 'PATCH' && c.url.includes('/git/refs/heads/main'));
}

/** Wrap the installed double so main's ref update fails the way GitHub signals a stale head,
 *  leaving every other route on the double, so commitFiles raises its CommitConflictError. */
function failMainRefPatch(): void {
  const double = globalThis.fetch;
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    const method = (init?.method ?? 'GET').toUpperCase();
    if (method === 'PATCH' && url.includes('/git/refs/heads/main')) {
      return new Response('{"message":"Update is not a fast forward"}', { status: 422 });
    }
    return double(input, init);
  });
}

/** Wrap the installed double so the first main ref PATCH (the publish commit landing) first
 *  injects a concurrent save onto `branch`, moving its head after publish captured its sha. */
function injectSaveDuringMainPatch(gh: GithubDouble, branch: string, path: string, content: string): void {
  const double = globalThis.fetch;
  let injected = false;
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    const method = (init?.method ?? 'GET').toUpperCase();
    if (!injected && method === 'PATCH' && url.includes('/git/refs/heads/main')) {
      injected = true;
      gh.commit(branch, path, content);
    }
    return double(input, init);
  });
}

afterEach(() => vi.restoreAllMocks());

describe('publishAction', () => {
  it('publishes the posted form, not the stale branch copy, in one main commit, and deletes the branch', async () => {
    const gh = new GithubDouble({
      main: {
        [ENTRY_PATH]: '---\ntitle: Old\ndate: 2026-05-01\n---\nlive body',
        [MANIFEST_PATH]: formatManifest({
          version: 1,
          entries: [{ concept: 'posts', id: '2026-05-01-hi', permalink: '/posts/hi', title: 'Old', date: '2026-05-01', draft: false, links: [] }],
        }),
      },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    // The form carries text typed after the last save: publish-what-you-see.
    const location = await redirectedTo(
      routes.publishAction(actionEvent('2026-05-01-hi', { title: 'Hi', body: 'typed after the save' })),
    );
    expect(location).toBe('/admin/posts/2026-05-01-hi?published=1');

    // Main carries the posted content (never the branch's last-saved copy) and the upserted
    // row, applied by exactly one main commit; the branch got the same content first.
    expect(gh.read('main', ENTRY_PATH)).toContain('typed after the save');
    expect(gh.read('main', ENTRY_PATH)).not.toContain('pending body');
    const manifest = parseManifest(gh.read('main', MANIFEST_PATH) ?? '');
    const row = manifest.entries.find((e) => e.concept === 'posts' && e.id === '2026-05-01-hi');
    expect(row?.title).toBe('Hi');
    expect(mainRefPatches(gh)).toHaveLength(1);

    // The pending branch is consumed.
    expect([...gh.branches.keys()]).toEqual(['main']);
  });

  it('adds the manifest row for a never-published entry', async () => {
    const gh = new GithubDouble({
      main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    await redirectedTo(routes.publishAction(actionEvent('2026-05-01-hi', { title: 'Hi', body: 'pending body' })));

    expect(gh.read('main', ENTRY_PATH)).toContain('pending body');
    const manifest = parseManifest(gh.read('main', MANIFEST_PATH) ?? '');
    expect(manifest.entries.map((e) => e.id)).toEqual(['2026-05-01-hi']);
  });

  it('saves then publishes when no pending branch exists yet', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    const location = await redirectedTo(
      routes.publishAction(actionEvent('2026-05-01-hi', { title: 'Hi', body: 'straight to publish' })),
    );
    expect(location).toBe('/admin/posts/2026-05-01-hi?published=1');
    expect(gh.read('main', ENTRY_PATH)).toContain('straight to publish');
    const manifest = parseManifest(gh.read('main', MANIFEST_PATH) ?? '');
    expect(manifest.entries.map((e) => e.id)).toEqual(['2026-05-01-hi']);
    // The lazily cut branch is consumed by the publish.
    expect([...gh.branches.keys()]).toEqual(['main']);
  });

  it('bounces invalid frontmatter like save, touching nothing', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const rt = runtime();
    rt.concepts[0].validate = () => ({ ok: false as const, errors: { title: 'Title is required' } });
    const routes = createContentRoutesInternal({ runtime: rt });

    const result = (await routes.publishAction(actionEvent('2026-05-01-hi', { body: 'b' }))) as unknown as {
      status: number;
      data: { error: string; body: string };
    };
    expect(result.status).toBe(400);
    expect(result.data.error).toMatch(/Title/);
    expect(result.data.body).toBe('b');
    expect(gh.calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
    // conventions pass, Task 5: publishAction now declares ActionFailure<ContentFormFailure> (the
    // flattened type); this holds the key set a SaveFailure carried.
    expect(Object.keys(result.data).sort()).toEqual(['body', 'brokenLinks', 'error', 'field', 'frontmatter']);
  });

  it('returns the broken-link fail like save, with no commit anywhere', async () => {
    const gh = new GithubDouble({ main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) } });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    const result = (await routes.publishAction(
      actionEvent('2026-05-01-hi', { title: 'Hi', body: 'see [gone](cairn:pages/gone)' }),
    )) as unknown as { status: number; data: { error: string; brokenLinks: string[] } };
    expect(result.status).toBe(400);
    expect(result.data.error).toMatch(/1 missing entry/i);
    expect(result.data.brokenLinks).toContain('cairn:pages/gone');
    expect(gh.calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
    expect([...gh.branches.keys()]).toEqual(['main']);
  });

  it('leaves the branch alone when a concurrent save moves its head mid-publish', async () => {
    const gh = new GithubDouble({
      main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
    });
    gh.install();
    injectSaveDuringMainPatch(gh, BRANCH, ENTRY_PATH, '---\ntitle: Newer\n---\nsecond-tab save');
    const routes = createContentRoutesInternal({ runtime: runtime() });

    const location = await redirectedTo(
      routes.publishAction(actionEvent('2026-05-01-hi', { title: 'Hi', body: 'first-tab text' })),
    );
    expect(location).toBe('/admin/posts/2026-05-01-hi?published=1');

    // Main carries the publish; the branch survives with the concurrent save, still pending.
    expect(gh.read('main', ENTRY_PATH)).toContain('first-tab text');
    expect(gh.branches.has(BRANCH)).toBe(true);
    expect(gh.read(BRANCH, ENTRY_PATH)).toContain('second-tab save');
  });

  it('logs entry.published with batch: false on success', async () => {
    const infoSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const gh = new GithubDouble({
      main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    await redirectedTo(routes.publishAction(actionEvent('2026-05-01-hi', { title: 'Hi', body: 'b' })));

    const record = infoSpy.mock.calls
      .map((c) => c[0] as { event?: string; concept?: string; id?: string; editor?: string; batch?: boolean })
      .find((r) => r.event === 'entry.published');
    expect(record).toBeTruthy();
    expect(record?.concept).toBe('posts');
    expect(record?.id).toBe('2026-05-01-hi');
    expect(record?.editor).toBe('ed@t');
    expect(record?.batch).toBe(false);
  });

  describe('a publish onto a held address', () => {
    const live = (over: Partial<ManifestEntry> = {}): ManifestEntry => ({
      id: 'about', concept: 'pages', title: 'About', permalink: '/about-copy', draft: false, links: [], ...over,
    });
    const mainWith = (...entries: ManifestEntry[]) => ({
      'src/content/pages/about.md': '---\ntitle: About\n---\nLive.',
      [MANIFEST_PATH]: formatManifest({ version: 1, entries }),
    });
    const COPY_BRANCH = 'cairn/pages/about-copy';
    const COPY_MD = '---\ntitle: About copy\n---\npending body';

    it('refuses with 409, logs heldBy fields, commits nothing to main, and keeps the branch', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const gh = new GithubDouble({ main: mainWith(live()), [COPY_BRANCH]: { 'src/content/pages/about-copy.md': COPY_MD } });
      gh.install();
      const routes = createContentRoutesInternal({ runtime: pagesRuntime() });
      const mainBefore = gh.headSha('main');

      const result = (await routes.publishAction(
        pagesActionEvent('about-copy', { title: 'About copy', body: 'typed text' }),
      )) as unknown as { status: number; data: { error: string; body: string } };

      expect(result.status).toBe(409);
      expect(result.data.error).toContain('/about-copy');
      expect(result.data.body).toBe('typed text');
      expect(gh.headSha('main')).toBe(mainBefore);
      expect(mainRefPatches(gh)).toHaveLength(0);
      expect(gh.read('main', 'src/content/pages/about-copy.md')).toBeNull();
      // The branch keeps the posted edits.
      expect(gh.read(COPY_BRANCH, 'src/content/pages/about-copy.md')).toContain('typed text');

      const record = warnSpy.mock.calls
        .map((c) => c[0] as { event?: string; editor?: string; address?: string; heldByConcept?: string; heldById?: string })
        .find((r) => r.event === 'publish.address_collided');
      expect(record).toMatchObject({ editor: 'ed@t', address: '/about-copy', heldByConcept: 'pages', heldById: 'about' });
    });

    it('returns the submitted fields when a publish is refused', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const routes = createContentRoutesInternal({ runtime: pagesRuntime() });
      const publish = async () =>
        (await routes.publishAction(pagesActionEvent('about-copy', { title: 'Typed title', body: 'typed text' }))) as unknown as {
          status: number;
          data: { error: string; body: string; frontmatter: Record<string, unknown> };
        };

      new GithubDouble({ main: mainWith(live()) }).install();
      const held = await publish();
      expect(held.data.error).toContain('already uses the address /about-copy');

      new GithubDouble({ main: mainWith() }).install();
      failMainRefPatch();
      const conflicted = await publish();
      expect(conflicted.data.error).toBe('Your edits are saved. Publish again.');

      for (const refusal of [held, conflicted]) {
        expect(refusal.status).toBe(409);
        expect(refusal.data.body).toBe('typed text');
        expect(refusal.data.frontmatter).toEqual({ title: 'Typed title' });
      }
    });

    it('publishes when the holder is a draft', async () => {
      const gh = new GithubDouble({ main: mainWith(live({ draft: true })), [COPY_BRANCH]: { 'src/content/pages/about-copy.md': COPY_MD } });
      gh.install();
      const routes = createContentRoutesInternal({ runtime: pagesRuntime() });
      const location = await redirectedTo(routes.publishAction(pagesActionEvent('about-copy', { title: 'About copy', body: 'b' })));
      expect(location).toBe('/admin/pages/about-copy?published=1');
    });

    it('publishes when the holder is a fragment row, and a fragment publishes at a page permalink', async () => {
      const rt = pagesRuntime();
      rt.concepts.push({
        id: 'snippets', label: 'Snippet', singular: 'Snippet', dir: 'src/content/snippets',
        routing: routingRule({ routable: false }),
        permalink: '/:slug', datePrefix: 'day',
        fields: [{ type: 'text', name: 'title', label: 'Title', required: true }],
        schema: defineFieldset({}), summaryFields: [], validate: () => ({ ok: true as const, data: {} }),
      });
      const gh = new GithubDouble({
        main: mainWith(
          live({ id: 'about-copy', concept: 'snippets', permalink: '/about-copy' }),
          live({ id: 'contact', permalink: '/contact' }),
        ),
        [COPY_BRANCH]: { 'src/content/pages/about-copy.md': COPY_MD },
        'cairn/snippets/contact': { 'src/content/snippets/contact.md': '---\ntitle: Contact\n---\nFragment.' },
      });
      gh.install();
      const routes = createContentRoutesInternal({ runtime: rt });
      expect(await redirectedTo(routes.publishAction(pagesActionEvent('about-copy', { title: 'About copy', body: 'b' })))).toBe(
        '/admin/pages/about-copy?published=1',
      );
      const snippetEvent = contentEvent({ url: 'https://t.example/admin/snippets/contact', params: { concept: 'snippets', id: 'contact' }, form: { title: 'Contact', body: 'b' } });
      expect(await redirectedTo(routes.publishAction(snippetEvent))).toBe('/admin/snippets/contact?published=1');
    });

    it('publishes when only another entry\'s pending branch would take the address', async () => {
      const gh = new GithubDouble({
        main: mainWith(),
        [COPY_BRANCH]: { 'src/content/pages/about-copy.md': COPY_MD },
        'cairn/pages/other': { 'src/content/pages/other.md': '---\ntitle: Other\n---\nx' },
      });
      gh.install();
      const routes = createContentRoutesInternal({ runtime: pagesRuntime() });
      const location = await redirectedTo(routes.publishAction(pagesActionEvent('about-copy', { title: 'About copy', body: 'b' })));
      expect(location).toBe('/admin/pages/about-copy?published=1');
    });

    it('leaves a main tree the site resolver accepts (the duplicate never lands)', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      // A second routable concept holds /about-copy through its own file, so a publish that
      // landed pages/about-copy.md would put two files on one address in main's tree.
      const rt = pagesRuntime();
      rt.concepts.push({
        id: 'notes', label: 'Note', singular: 'Note', dir: 'src/content/notes',
        routing: routingRule(),
        permalink: '/:slug', datePrefix: 'day',
        fields: [{ type: 'text', name: 'title', label: 'Title', required: true }],
        schema: defineFieldset({}), summaryFields: [], validate: () => ({ ok: true as const, data: {} }),
      });
      const gh = new GithubDouble({
        main: {
          'src/content/notes/about-copy.md': '---\ntitle: Held\n---\nLive.',
          [MANIFEST_PATH]: formatManifest({ version: 1, entries: [live({ id: 'about-copy', concept: 'notes', title: 'Held' })] }),
        },
        [COPY_BRANCH]: { 'src/content/pages/about-copy.md': COPY_MD },
      });
      gh.install();
      const routes = createContentRoutesInternal({ runtime: rt });
      // A publish that lands throws its success redirect; swallow it so the tree is checked either way.
      await routes.publishAction(pagesActionEvent('about-copy', { title: 'About copy', body: 'b' })).catch(() => undefined);

      const tree = gh.branches.get('main') ?? {};
      const conceptIndexes = rt.concepts.map((descriptor) => ({
        descriptor,
        index: createContentIndex(
          Object.entries(tree).filter(([path]) => path.startsWith(`${descriptor.dir}/`)).map(([path, raw]) => ({ path, raw })),
          descriptor,
        ),
      }));
      expect(() => buildSiteResolver(conceptIndexes)).not.toThrow();
    });
  });

  it('emits no publish.address_collided when the address is free', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const rt = pagesRuntime();
    const gh = new GithubDouble({
      main: {
        [MANIFEST_PATH]: formatManifest({
          version: 1,
          entries: [{ id: 'about', concept: 'pages', title: 'About', permalink: '/about', draft: false, links: [] }],
        }),
      },
      'cairn/pages/contact': { 'src/content/pages/contact.md': '---\ntitle: Contact\n---\nReach us.' },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: rt });

    await redirectedTo(routes.publishAction(pagesActionEvent('contact', { title: 'Contact', body: 'reach us' })));

    const collision = warnSpy.mock.calls
      .map((c) => c[0] as { event?: string })
      .find((r) => r.event === 'publish.address_collided');
    expect(collision).toBeUndefined();
  });

  it('logs publish.failed on a main-commit conflict, keeps the just-saved branch, and bounces', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const gh = new GithubDouble({
      main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
    });
    gh.install();
    failMainRefPatch();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    const result = (await routes.publishAction(
      actionEvent('2026-05-01-hi', { title: 'Hi', body: 'typed text' }),
    )) as unknown as { status: number; data: { error: string; brokenLinks: string[]; body: string } };
    expect(result.status).toBe(409);
    expect(result.data.error).toBe('Your edits are saved. Publish again.');
    // The posted body rides the failure, mirroring saveAction's own conflict.
    expect(result.data.body).toBe('typed text');

    const record = warnSpy.mock.calls
      .map((c) => c[0] as { event?: string; reason?: string; editor?: string })
      .find((r) => r.event === 'publish.failed');
    expect(record?.reason).toBe('conflict');
    expect(record?.editor).toBe('ed@t');

    // The branch deletes only after the main commit lands, and the save phase already committed
    // the posted text there, so a conflict loses nothing.
    expect(gh.branches.has(BRANCH)).toBe(true);
    expect(gh.read(BRANCH, ENTRY_PATH)).toContain('typed text');
  });
});

describe('publishAllAction', () => {
  const PAGE_PATH = 'src/content/pages/about.md';
  const PAGE_BRANCH = 'cairn/pages/about';
  const PAGE_MD = '---\ntitle: About\n---\nabout body';
  const NEW_PATH = 'src/content/posts/2026-06-02-new.md';
  const NEW_BRANCH = 'cairn/posts/2026-06-02-new';
  const NEW_MD = '---\ntitle: New\ndate: 2026-06-02\n---\nnew body';

  function listActionEvent(concept = 'posts') {
    return contentEvent({ url: `https://t.example/admin/${concept}`, params: { concept }, form: {} });
  }

  it('lands a multi-concept batch atomically and consumes every branch', async () => {
    const infoSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const gh = new GithubDouble({
      main: {
        [ENTRY_PATH]: '---\ntitle: Old\ndate: 2026-05-01\n---\nlive body',
        [MANIFEST_PATH]: formatManifest({
          version: 1,
          entries: [{ concept: 'posts', id: '2026-05-01-hi', permalink: '/posts/hi', title: 'Old', date: '2026-05-01', draft: false, links: [] }],
        }),
      },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
      [PAGE_BRANCH]: { [PAGE_PATH]: PAGE_MD },
      [NEW_BRANCH]: { [NEW_PATH]: NEW_MD },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: multiRuntime() });

    // The form posts from the pages list, but the redirect lands on the first concept.
    const location = await redirectedTo(routes.publishAllAction(listActionEvent('pages')));
    expect(location).toBe('/admin/posts?publishedAll=3');

    // One commit (one main ref PATCH) lands every entry file plus the manifest.
    expect(mainRefPatches(gh)).toHaveLength(1);
    expect(gh.read('main', ENTRY_PATH)).toBe(PENDING_MD);
    expect(gh.read('main', PAGE_PATH)).toBe(PAGE_MD);
    expect(gh.read('main', NEW_PATH)).toBe(NEW_MD);
    const manifest = parseManifest(gh.read('main', MANIFEST_PATH) ?? '');
    expect(manifest.entries.map((e) => `${e.concept}/${e.id}`).sort()).toEqual([
      'pages/about', 'posts/2026-05-01-hi', 'posts/2026-06-02-new',
    ]);
    expect(manifest.entries.find((e) => e.id === '2026-05-01-hi')?.title).toBe('Hi');

    const commitCall = gh.calls.find((c) => c.method === 'POST' && c.url.endsWith('/git/commits'));
    expect((commitCall?.body as { message?: string })?.message).toBe('Publish 3 entries');

    // Every consumed branch is gone.
    expect([...gh.branches.keys()]).toEqual(['main']);

    // One entry.published record per entry, all batch: true.
    const records = infoSpy.mock.calls
      .map((c) => c[0] as { event?: string; concept?: string; id?: string; editor?: string; batch?: boolean })
      .filter((r) => r.event === 'entry.published');
    expect(records.map((r) => `${r.concept}/${r.id}`).sort()).toEqual([
      'pages/about', 'posts/2026-05-01-hi', 'posts/2026-06-02-new',
    ]);
    expect(records.every((r) => r.batch === true && r.editor === 'ed@t')).toBe(true);
  });

  it('skips a ref whose concept is not configured instead of failing the batch', async () => {
    const gh = new GithubDouble({
      main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
      'cairn/widgets/x': { 'src/content/widgets/x.md': '---\ntitle: W\n---\nw' },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    const location = await redirectedTo(routes.publishAllAction(listActionEvent()));
    expect(location).toBe('/admin/posts?publishedAll=1');

    expect(gh.read('main', ENTRY_PATH)).toBe(PENDING_MD);
    expect(gh.read('main', 'src/content/widgets/x.md')).toBeNull();
    // The unconfigured ref is left alone for a future discard, not consumed.
    expect(gh.branches.has('cairn/widgets/x')).toBe(true);
    expect(gh.branches.has(BRANCH)).toBe(false);

    // A one-entry batch reads as one entry, not "1 entries".
    const commitCall = gh.calls.find((c) => c.method === 'POST' && c.url.endsWith('/git/commits'));
    expect((commitCall?.body as { message?: string })?.message).toBe('Publish 1 entry');
  });

  it('publishes the batch but leaves a branch whose head moved mid-publish', async () => {
    const gh = new GithubDouble({
      main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
      [PAGE_BRANCH]: { [PAGE_PATH]: PAGE_MD },
    });
    gh.install();
    injectSaveDuringMainPatch(gh, PAGE_BRANCH, PAGE_PATH, '---\ntitle: Mid-publish\n---\nnewer save');
    const routes = createContentRoutesInternal({ runtime: multiRuntime() });

    const location = await redirectedTo(routes.publishAllAction(listActionEvent()));
    expect(location).toBe('/admin/posts?publishedAll=2');

    // Both entries went live with the content read at publish time.
    expect(gh.read('main', ENTRY_PATH)).toBe(PENDING_MD);
    expect(gh.read('main', PAGE_PATH)).toBe(PAGE_MD);

    // The unmoved branch is consumed; the moved one stays pending with the newer save.
    expect(gh.branches.has(BRANCH)).toBe(false);
    expect(gh.branches.has(PAGE_BRANCH)).toBe(true);
    expect(gh.read(PAGE_BRANCH, PAGE_PATH)).toContain('newer save');
  });

  it('redirects back with a flash and no commit when nothing is pending', async () => {
    const gh = new GithubDouble({ main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) } });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    const location = await redirectedTo(routes.publishAllAction(listActionEvent()));
    expect(location).toBe('/admin/posts?error=nothing_to_publish');
    expect(gh.calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
  });

  it('bounces an unexpected (non-conflict) commit failure to the list page with the publish_failed code, rather than escaping to a fail() the /admin redirect would discard (HIGH2)', async () => {
    // publishAllAction posts to the bare /admin, whose own load (indexLoad) always redirects
    // away before rendering a component that reads `form`; a fail() here (viewAction's generic
    // unexpected-failure arm) would therefore be silently discarded. An unexpected, non-conflict
    // commit failure must stay on this action's own redirect channel instead.
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const gh = new GithubDouble({
      main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
    });
    gh.install();
    const double = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      const method = (init?.method ?? 'GET').toUpperCase();
      // A non-422, non-2xx failure on the tree write: a generic backend fault, not a stale-head
      // conflict, so isConflict(err) reads false and the commit's error is not a CommitConflictError.
      if (method === 'POST' && url.endsWith('/git/trees')) {
        return new Response('{"message":"internal error"}', { status: 500 });
      }
      return double(input, init);
    });
    const routes = createContentRoutesInternal({ runtime: runtime() });

    const location = await redirectedTo(routes.publishAllAction(listActionEvent()));
    expect(location).toBe('/admin/posts?error=publish_failed');
    // The branch survives a failed commit, so the edits are not lost.
    expect(gh.branches.has(BRANCH)).toBe(true);
    // Each entry in the failed batch is still logged, so the operator sees what did not go live.
    const record = errorSpy.mock.calls
      .map((c) => c[0] as { event?: string })
      .find((r) => r.event === 'publish.failed');
    expect(record).toBeTruthy();
  });

  it('logs publish.failed on a commit conflict and bounces to the list page', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const gh = new GithubDouble({
      main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
    });
    gh.install();
    failMainRefPatch();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    const location = await redirectedTo(routes.publishAllAction(listActionEvent()));
    expect(location).toBe('/admin/posts?error=publish_conflict');

    const record = warnSpy.mock.calls
      .map((c) => c[0] as { event?: string; reason?: string })
      .find((r) => r.event === 'publish.failed');
    expect(record?.reason).toBe('conflict');

    // The branch survives a failed commit, so the edits are not lost.
    expect(gh.branches.has(BRANCH)).toBe(true);
  });

  describe('an address collision in the batch', () => {
    const PAGES_MD = (t: string) => `---\ntitle: ${t}\n---\nbody`;
    const row = (id: string, permalink: string, draft = false): ManifestEntry => ({
      id, concept: 'pages', title: id, permalink, draft, links: [],
    });

    it('redirects address_collision, commits nothing, and keeps every branch when a row meets a live holder', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const gh = new GithubDouble({
        main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [row('about', '/hi')] }) },
        'cairn/pages/hi': { 'src/content/pages/hi.md': PAGES_MD('Hi') },
        'cairn/pages/fresh': { 'src/content/pages/fresh.md': PAGES_MD('Fresh') },
      });
      gh.install();
      const routes = createContentRoutesInternal({ runtime: multiRuntime() });

      expect(await redirectedTo(routes.publishAllAction(listActionEvent()))).toBe('/admin/posts?error=address_collision');
      expect(mainRefPatches(gh)).toHaveLength(0);
      expect(gh.branches.has('cairn/pages/hi')).toBe(true);
      expect(gh.branches.has('cairn/pages/fresh')).toBe(true);
    });

    it('counts a duplicate between two rows of the batch, logging one record per colliding entry', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const gh = new GithubDouble({
        main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) },
        'cairn/pages/hi': { 'src/content/pages/hi.md': PAGES_MD('Hi') },
        'cairn/pages/hi-two': { 'src/content/pages/hi-two.md': PAGES_MD('Hi two') },
      });
      gh.install();
      const rt = multiRuntime();
      // Pin both pages to one address by overriding the permalink template.
      rt.concepts[1] = { ...rt.concepts[1], permalink: '/same' };
      const routes = createContentRoutesInternal({ runtime: rt });

      expect(await redirectedTo(routes.publishAllAction(listActionEvent()))).toBe('/admin/posts?error=address_collision');
      expect(mainRefPatches(gh)).toHaveLength(0);
      expect(gh.branches.has('cairn/pages/hi')).toBe(true);
      expect(gh.branches.has('cairn/pages/hi-two')).toBe(true);
      const records = warnSpy.mock.calls
        .map((c) => c[0] as { event?: string })
        .filter((r) => r.event === 'publish.address_collided');
      expect(records).toHaveLength(2);
    });

    it('does not count a duplicate on main that involves no batch row', async () => {
      const gh = new GithubDouble({
        main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [row('a', '/dup'), row('b', '/dup')] }) },
        'cairn/pages/fresh': { 'src/content/pages/fresh.md': PAGES_MD('Fresh') },
      });
      gh.install();
      const routes = createContentRoutesInternal({ runtime: multiRuntime() });
      expect(await redirectedTo(routes.publishAllAction(listActionEvent()))).toBe('/admin/posts?publishedAll=1');
    });
  });

  it('publishes only the pending entries the access map admits, leaving the rest pending', async () => {
    const gh = new GithubDouble({
      main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
      [PAGE_BRANCH]: { [PAGE_PATH]: PAGE_MD },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: restrictedMultiRuntime() });

    // publisher cannot reach 'pages' (mapped to webmaster only), so its batch publishes just posts.
    const location = await redirectedTo(routes.publishAllAction(roleActionEvent('publisher')));
    expect(location).toBe('/admin/posts?publishedAll=1');
    expect(gh.read('main', ENTRY_PATH)).toBe(PENDING_MD);
    expect(gh.read('main', PAGE_PATH)).toBeNull();
    expect(gh.branches.has(BRANCH)).toBe(false);
    expect(gh.branches.has(PAGE_BRANCH)).toBe(true);
  });

  it('publishes every mapped concept for a role the access map admits to all of them', async () => {
    const gh = new GithubDouble({
      main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
      [PAGE_BRANCH]: { [PAGE_PATH]: PAGE_MD },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: restrictedMultiRuntime() });

    const location = await redirectedTo(routes.publishAllAction(roleActionEvent('webmaster')));
    expect(location).toBe('/admin/posts?publishedAll=2');
    expect(gh.read('main', ENTRY_PATH)).toBe(PENDING_MD);
    expect(gh.read('main', PAGE_PATH)).toBe(PAGE_MD);
    expect(gh.branches.has(BRANCH)).toBe(false);
    expect(gh.branches.has(PAGE_BRANCH)).toBe(false);
  });
});

// The first-publish stamp. publishedAt is manifest-owned (no content file can carry it), so these
// cases prove the two publish paths stamp the same transition and that every later publish carries
// the stamp forward untouched, the immutability a consumer's announce-on-publish rides on.
describe('the publishedAt first-publish stamp', () => {
  const PAGE_PATH = 'src/content/pages/about.md';
  const PAGE_BRANCH = 'cairn/pages/about';
  const PAGE_MD = '---\ntitle: About\n---\nabout body';
  const EARLIER = '2020-03-04T05:06:07.000Z';

  /** The published row for the shared posts fixture, read off main's committed manifest. */
  function publishedRow(gh: GithubDouble, concept = 'posts', id = '2026-05-01-hi') {
    return parseManifest(gh.read('main', MANIFEST_PATH) ?? '').entries.find((e) => e.concept === concept && e.id === id);
  }

  /** Main seeded with one committed posts row, plus the entry's pending branch. */
  function mainWith(row: ManifestEntry) {
    return new GithubDouble({
      main: {
        [ENTRY_PATH]: '---\ntitle: Old\ndate: 2026-05-01\n---\nlive body',
        [MANIFEST_PATH]: formatManifest({ version: 1, entries: [row] }),
      },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
    });
  }

  const draftRow: ManifestEntry = { concept: 'posts', id: '2026-05-01-hi', permalink: '/posts/hi', title: 'Old', date: '2026-05-01', draft: true, links: [] };
  const liveRow: ManifestEntry = { ...draftRow, draft: false };

  it('stamps an entry whose committed row was a draft', async () => {
    const gh = mainWith(draftRow);
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const before = Date.now();

    await redirectedTo(routes.publishAction(actionEvent('2026-05-01-hi', { title: 'Hi', body: 'live now' })));

    const stamp = publishedRow(gh)?.publishedAt;
    expect(stamp).toBeTruthy();
    expect(Date.parse(stamp!)).toBeGreaterThanOrEqual(before);
  });

  it('stamps a brand-new entry with no committed row', async () => {
    const gh = new GithubDouble({
      main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const before = Date.now();

    await redirectedTo(routes.publishAction(actionEvent('2026-05-01-hi', { title: 'Hi', body: 'first publish' })));

    const stamp = publishedRow(gh)?.publishedAt;
    expect(stamp).toBeTruthy();
    expect(Date.parse(stamp!)).toBeGreaterThanOrEqual(before);
  });

  it('carries an existing stamp through a re-publish byte-identical', async () => {
    const gh = mainWith({ ...liveRow, publishedAt: EARLIER });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    await redirectedTo(routes.publishAction(actionEvent('2026-05-01-hi', { title: 'Hi', body: 'edited text' })));

    expect(publishedRow(gh)).toMatchObject({ title: 'Hi', publishedAt: EARLIER });
  });

  it('never retro-stamps a legacy non-draft row that carries no stamp', async () => {
    const gh = mainWith(liveRow);
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    await redirectedTo(routes.publishAction(actionEvent('2026-05-01-hi', { title: 'Hi', body: 'edited text' })));

    expect(publishedRow(gh)?.publishedAt).toBeUndefined();
  });

  it('leaves main untouched on a save, so no stamp lands before the publish', async () => {
    const gh = mainWith(draftRow);
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    await redirectedTo(routes.saveAction(actionEvent('2026-05-01-hi', { title: 'Hi', body: 'saved text' })));

    expect(publishedRow(gh)?.draft).toBe(true);
    expect(publishedRow(gh)?.publishedAt).toBeUndefined();
    expect(mainRefPatches(gh)).toHaveLength(0);
  });

  it('stamps the same transitions in a publish-all batch, carrying and skipping the same rows', async () => {
    const gh = new GithubDouble({
      main: {
        [ENTRY_PATH]: '---\ntitle: Old\ndate: 2026-05-01\n---\nlive body',
        [MANIFEST_PATH]: formatManifest({
          version: 1,
          entries: [
            draftRow,
            { concept: 'pages', id: 'about', permalink: '/about', title: 'About', draft: false, links: [], publishedAt: EARLIER },
          ],
        }),
      },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
      [PAGE_BRANCH]: { [PAGE_PATH]: PAGE_MD },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: multiRuntime() });
    const before = Date.now();

    await redirectedTo(
      routes.publishAllAction(contentEvent({ url: 'https://t.example/admin/posts', params: { concept: 'posts' }, form: {} })),
    );

    // The draft-to-live post takes a fresh stamp; the already-stamped page keeps its own.
    const post = publishedRow(gh)?.publishedAt;
    expect(post).toBeTruthy();
    expect(Date.parse(post!)).toBeGreaterThanOrEqual(before);
    expect(publishedRow(gh, 'pages', 'about')?.publishedAt).toBe(EARLIER);
  });

  it('leaves a legacy unstamped row unstamped in a publish-all batch', async () => {
    const gh = mainWith(liveRow);
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    await redirectedTo(
      routes.publishAllAction(contentEvent({ url: 'https://t.example/admin/posts', params: { concept: 'posts' }, form: {} })),
    );

    expect(publishedRow(gh)?.publishedAt).toBeUndefined();
  });
});

describe('discardAction', () => {
  it('deletes the branch and redirects to the edit page when the entry exists on main', async () => {
    const gh = new GithubDouble({
      main: { [ENTRY_PATH]: '---\ntitle: Old\ndate: 2026-05-01\n---\nlive body' },
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    const location = await redirectedTo(routes.discardAction(actionEvent('2026-05-01-hi')));
    expect(location).toBe('/admin/posts/2026-05-01-hi?discarded=1');
    expect([...gh.branches.keys()]).toEqual(['main']);
  });

  it('redirects to the concept list for a branch-only entry', async () => {
    const gh = new GithubDouble({
      main: {},
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    const location = await redirectedTo(routes.discardAction(actionEvent('2026-05-01-hi')));
    expect(location).toBe('/admin/posts');
    expect(gh.branches.has(BRANCH)).toBe(false);
  });

  it('logs entry.discarded with the entry fields', async () => {
    const infoSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const gh = new GithubDouble({
      main: {},
      [BRANCH]: { [ENTRY_PATH]: PENDING_MD },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    await redirectedTo(routes.discardAction(actionEvent('2026-05-01-hi')));

    const record = infoSpy.mock.calls
      .map((c) => c[0] as { event?: string; concept?: string; id?: string; editor?: string })
      .find((r) => r.event === 'entry.discarded');
    expect(record).toBeTruthy();
    expect(record?.concept).toBe('posts');
    expect(record?.id).toBe('2026-05-01-hi');
    expect(record?.editor).toBe('ed@t');
  });
});

describe('undeclared frontmatter keys through a save or publish', () => {
  const PRIOR =
    '---\ntitle: Old\nsubtitle: gone from the form\ndraft: true\nupdated: 2026-01-01\nseo:\n  noindex: true\n  tags:\n    - a\n---\nold body';

  /** Fail the prior-file read of the entry (a GET of its contents), leaving every other route on the double. */
  function failEntryRead(): void {
    const double = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if ((init?.method ?? 'GET').toUpperCase() === 'GET' && url.includes('/contents/') && url.includes('2026-05-01-hi.md')) {
        return new Response('boom', { status: 500 });
      }
      return double(input, init);
    });
  }

  function runtimeWithSubtitle(): CairnRuntime {
    const r = runtime();
    r.concepts[0].fields = [
      { type: 'text', name: 'title', label: 'Title', required: true },
      { type: 'text', name: 'subtitle', label: 'Subtitle' },
    ];
    return r;
  }

  it('keeps draft, a bare date, and a nested object on save, and a removed declared field stays removed', async () => {
    const gh = new GithubDouble({ main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) }, [BRANCH]: { [ENTRY_PATH]: PRIOR } });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtimeWithSubtitle() });

    await redirectedTo(routes.saveAction(actionEvent('2026-05-01-hi', { title: 'Hi', body: 'new body' })));

    const saved = gh.read(BRANCH, ENTRY_PATH) ?? '';
    expect(saved).toContain('draft: true');
    expect(saved).toContain('updated: 2026-01-01\n');
    expect(saved).toMatch(/seo:\n {2}noindex: true\n {2}tags:\n {4}- a/);
    expect(saved).not.toContain('subtitle');
  });

  it('publishes an entry hand-marked draft as a draft row with no publishedAt', async () => {
    const gh = new GithubDouble({ main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) }, [BRANCH]: { [ENTRY_PATH]: PRIOR } });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    await redirectedTo(routes.publishAction(actionEvent('2026-05-01-hi', { title: 'Hi', body: 'b' })));

    expect(gh.read('main', ENTRY_PATH)).toContain('draft: true');
    const row = parseManifest(gh.read('main', MANIFEST_PATH) ?? '').entries.find((e) => e.id === '2026-05-01-hi');
    expect(row?.draft).toBe(true);
    expect(row?.publishedAt).toBeUndefined();
    const list = await routes.listLoad(contentEvent({ url: 'https://t.example/admin/posts', params: { concept: 'posts' } }));
    expect(list.entries.find((e) => e.id === '2026-05-01-hi')?.draft).toBe(true);
  });

  it('answers 503 with the body reseeded and commits nothing when the prior read throws', async () => {
    const gh = new GithubDouble({ main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) }, [BRANCH]: { [ENTRY_PATH]: PRIOR } });
    gh.install();
    failEntryRead();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    const result = (await routes.saveAction(actionEvent('2026-05-01-hi', { title: 'Hi', body: 'unsaved work' }))) as unknown as {
      status: number;
      data: { body: string };
    };
    expect(result.status).toBe(503);
    expect(result.data.body).toBe('unsaved work');
    expect(gh.read(BRANCH, ENTRY_PATH)).toBe(PRIOR);
    expect(gh.calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
  });

  it('answers 503 and commits nothing on each of two saves over malformed prior YAML', async () => {
    const bad = '---\ntitle: [unclosed\n---\nbody';
    const gh = new GithubDouble({ main: { [MANIFEST_PATH]: formatManifest({ version: 1, entries: [] }) }, [BRANCH]: { [ENTRY_PATH]: bad } });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });

    for (let i = 0; i < 2; i++) {
      const result = (await routes.saveAction(actionEvent('2026-05-01-hi', { title: 'Hi', body: 'b' }))) as unknown as { status: number };
      expect(result.status).toBe(503);
    }
    expect(gh.read(BRANCH, ENTRY_PATH)).toBe(bad);
    expect(gh.calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
  });
});
