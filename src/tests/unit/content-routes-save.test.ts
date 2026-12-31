import { describe, it, expect, vi, afterEach } from 'vitest';
import { stringify as devalueStringify } from 'devalue';
import { makeGithubBackend } from '../../lib/github/backend.js';
import { GithubDouble } from './_github-double.js';
import { createContentRoutesInternal } from '../../lib/sveltekit/content-routes.js';
import { CommitConflictError } from '../../lib/github/types.js';
import { manifestEntryFromFile, formatManifest } from '../../lib/content/manifest.js';
import { runtime as baseRuntime, postsConcept, REPO, contentEvent, json, expectRedirect } from './_content-harness.js';
import type { ValidationResult } from '../../lib/content/types.js';
import type { CairnRuntime } from '../../lib/site/types.js';
import type { Backend } from '../../lib/github/backend.js';

function runtime(validate: (fm: Record<string, unknown>, body: string) => ValidationResult): CairnRuntime {
  return baseRuntime({
    concepts: [postsConcept({ fields: [{ type: 'text', name: 'title', label: 'Title', required: true }], validate })],
  });
}

function saveEvent(id: string, form: Record<string, string>, eventBackend?: Backend) {
  return contentEvent({ url: `https://t.example/admin/posts/${id}`, params: { concept: 'posts', id }, form, eventBackend });
}

/** A scripted fetch double for the save path: one manifest read, the pending-branch ref probe
 *  (any GET /git/ref/ answers with a head, so the branch reads as existing), then the
 *  commitFiles sequence (GET ref, GET commit, POST trees, POST commits, PATCH ref).
 *  `manifestRaw` is the body the manifest read returns, or null for a 404 (the
 *  empty-manifest case). */
function commitFetch(manifestRaw: string | null) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const method = init?.method ?? 'GET';
    if (method === 'GET' && url.includes('/contents/')) {
      return manifestRaw === null ? new Response('Not Found', { status: 404 }) : new Response(manifestRaw, { status: 200 });
    }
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

describe('saveAction', () => {
  it('commits only the entry file to the pending branch, authored by the editor', async () => {
    // A manifest on main holding the published pages/about the body links to, so the guard passes.
    const aboutRow = manifestEntryFromFile(runtime(() => ({ ok: true, data: {} })).concepts[0], {
      path: 'src/content/pages/about.md',
      raw: '---\ntitle: About\n---\nx',
    });
    const manifest = formatManifest({ version: 1, entries: [{ ...aboutRow, concept: 'pages', id: 'about', draft: false }] });
    const gh = new GithubDouble({ main: { 'src/content/.cairn/index.json': manifest } });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: { title: 'Hi' } })) });
    const { location } = await expectRedirect(() =>
      routes.saveAction(saveEvent('2026-05-hi', { title: 'Hi', body: 'See [about](cairn:pages/about) for more.' })),
    );
    expect(location).toBe('/admin/posts/2026-05-hi?saved=1');

    // The saved content lands on the pending branch; main is untouched.
    expect(gh.read('cairn/posts/2026-05-hi', 'src/content/posts/2026-05-hi.md')).toContain('title: Hi');
    expect(gh.read('main', 'src/content/posts/2026-05-hi.md')).toBeNull();

    // No manifest change rides the commit: both copies still hold the seeded bytes.
    expect(gh.read('main', 'src/content/.cairn/index.json')).toBe(manifest);
    expect(gh.read('cairn/posts/2026-05-hi', 'src/content/.cairn/index.json')).toBe(manifest);

    const commitReq = gh.calls.find((c) => c.method === 'POST' && c.url.endsWith('/git/commits'))!;
    const commitBody = commitReq.body as { author: unknown; committer?: unknown };
    expect(commitBody.author).toEqual({ name: 'Ed Editor', email: 'ed@t' });
    expect(commitBody.committer).toBeUndefined();
  });

  it('leaves the committed manifest untouched when the entry already has a row', async () => {
    const concept = runtime(() => ({ ok: true, data: {} })).concepts[0];
    const existingEntry = manifestEntryFromFile(concept, {
      path: 'src/content/posts/2026-05-hi.md',
      raw: '---\ntitle: Old\n---\nold body',
    });
    const manifest = formatManifest({ version: 1, entries: [existingEntry] });
    const gh = new GithubDouble({
      main: {
        'src/content/.cairn/index.json': manifest,
        'src/content/posts/2026-05-hi.md': '---\ntitle: Old\n---\nold body',
      },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: { title: 'New' } })) });
    const { location } = await expectRedirect(() =>
      routes.saveAction(saveEvent('2026-05-hi', { title: 'New', body: 'fresh body' })),
    );
    expect(location).toBe('/admin/posts/2026-05-hi?saved=1');
    // The branch carries the new content; main still serves the old file and the old manifest row.
    expect(gh.read('cairn/posts/2026-05-hi', 'src/content/posts/2026-05-hi.md')).toContain('title: New');
    expect(gh.read('main', 'src/content/posts/2026-05-hi.md')).toContain('title: Old');
    expect(gh.read('main', 'src/content/.cairn/index.json')).toBe(manifest);
  });

  it('bounces invalid frontmatter back to the form and never commits', async () => {
    // The entry does not exist yet, so the prior-file read finds nothing.
    const fetchMock = vi.fn(async () => new Response('Not Found', { status: 404 }));
    vi.stubGlobal('fetch', fetchMock);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: false, errors: { title: 'Title is required' } })) });
    const result = (await routes.saveAction(
      saveEvent('2026-05-x', { title: '', body: 'b', new: '1' }),
    )) as unknown as { status: number; data: { error: string; brokenLinks: string[]; body: string } };
    expect(result.status).toBe(400);
    expect(result.data.error).toMatch(/Title/);
    // The submitted body rides the failure, so the page reseeds the editor.
    expect(result.data.body).toBe('b');
    expect(result.data.brokenLinks).toEqual([]);
    // The prior-file read is a GET; nothing writes.
    const writes = (fetchMock.mock.calls as unknown as [string, RequestInit?][]).filter(([, init]) => (init?.method ?? 'GET') !== 'GET');
    expect(writes).toEqual([]);
    // conventions pass, Task 5: saveAction now declares ActionFailure<ContentFormFailure> (the
    // flattened type); this holds the key set a SaveFailure carried.
    expect(Object.keys(result.data).sort()).toEqual(['body', 'brokenLinks', 'error', 'field', 'frontmatter']);
  });

  it('rejects an invalid id before any commit', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: {} })) });
    await expect(routes.saveAction(saveEvent('Bad Id!', { title: 'x', body: 'b' }))).rejects.toMatchObject({ status: 400 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports a conflict as a reload prompt without overwriting', async () => {
    // The manifest read succeeds (404, empty), then the commitFiles ref update repeatedly fails
    // non-fast-forward, so commitFiles throws CommitConflictError.
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      if (method === 'GET' && url.includes('/contents/')) return new Response('Not Found', { status: 404 });
      if (method === 'GET' && url.includes('/git/ref/')) return json({ object: { sha: 'head1' } });
      if (method === 'GET' && url.includes('/git/commits/')) return json({ tree: { sha: 'basetree' } });
      if (method === 'POST' && url.endsWith('/git/trees')) return json({ sha: 'newtree' });
      if (method === 'POST' && url.endsWith('/git/commits')) return json({ sha: 'commit1' });
      if (method === 'PATCH' && url.includes('/git/refs/')) return new Response('{"message":"Update is not a fast forward"}', { status: 422 });
      return new Response('unexpected', { status: 500 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: { title: 'Hi' } })) });
    const result = (await routes.saveAction(
      saveEvent('2026-05-hi', { title: 'Hi', body: 'b' }),
    )) as unknown as { status: number; data: { error: string; brokenLinks: string[]; body: string } };
    expect(result.status).toBe(409);
    expect(result.data.error).toMatch(/changed since/i);
    // The submitted body rides the failure, so the page reseeds the editor instead of a
    // navigation discarding the unsaved edit.
    expect(result.data.body).toBe('b');
    expect(result.data.brokenLinks).toEqual([]);
  });

  it('blocks a save that links to an absent target, with no commit', async () => {
    const calls = commitFetch(null); // empty manifest: nothing to resolve against
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: { title: 'Hi' } })) });
    const result = (await routes.saveAction(
      saveEvent('2026-05-hi', { title: 'Hi', body: 'see [gone](cairn:pages/gone)' }),
    )) as unknown as { status: number; data: { error: string; brokenLinks: string[] } };
    expect(result.status).toBe(400);
    expect(result.data.error).toMatch(/1 missing entry/i);
    expect(result.data.brokenLinks).toContain('cairn:pages/gone');
    // No commit: the only fetch is the manifest read, no POST to /git/trees.
    expect(calls.some((c) => (c.init?.method ?? 'GET') === 'POST' && c.url.endsWith('/git/trees'))).toBe(false);
  });

  it('accepts a mintToken that returns a bare string', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: { title: 'Hi' } })) });
    const syncBackend = makeGithubBackend(REPO, () => 'sync-token');
    const { location } = await expectRedirect(() =>
      routes.saveAction(saveEvent('2026-05-hi', { title: 'Hi', body: 'plain body' }, syncBackend)),
    );
    expect(location).toBe('/admin/posts/2026-05-hi?saved=1');
    expect(gh.read('cairn/posts/2026-05-hi', 'src/content/posts/2026-05-hi.md')).toContain('title: Hi');
  });

  it('allows a save that links to a draft target, with a warning', async () => {
    // A manifest holding one draft page 'wip'. The saved post links to it.
    const concept = runtime(() => ({ ok: true, data: {} })).concepts[0];
    const draftRow = manifestEntryFromFile(concept, { path: 'src/content/posts/wip.md', raw: '---\ntitle: WIP\ndraft: true\n---\nx' });
    // Force the draft row's concept/id to a pages target the body links to.
    const manifest = formatManifest({ version: 1, entries: [{ ...draftRow, concept: 'pages', id: 'wip', draft: true }] });
    commitFetch(manifest);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: { title: 'Hi' } })) });
    const { location } = await expectRedirect(() =>
      routes.saveAction(saveEvent('2026-05-hi', { title: 'Hi', body: 'see [wip](cairn:pages/wip)' })),
    );
    expect(location).toMatch(/saved=1/);
    expect(location).toMatch(/draft/i);
  });

  it('does not draft-warn a draft entry that links to itself', async () => {
    // A draft post that links to its own token. The self-link is valid by construction (the
    // upserted manifest holds this very entry), so the save commits with no drafts= warning.
    const concept = runtime(() => ({ ok: true, data: {} })).concepts[0];
    const selfRow = manifestEntryFromFile(concept, { path: 'src/content/posts/2026-05-hi.md', raw: '---\ntitle: Hi\ndraft: true\n---\nx' });
    const manifest = formatManifest({ version: 1, entries: [{ ...selfRow, concept: 'posts', id: '2026-05-hi', draft: true }] });
    commitFetch(manifest);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: { title: 'Hi', draft: true } })) });
    const { location } = await expectRedirect(() =>
      routes.saveAction(saveEvent('2026-05-hi', { title: 'Hi', body: 'see [self](cairn:posts/2026-05-hi)' })),
    );
    expect(location).toBe('/admin/posts/2026-05-hi?saved=1');
    expect(location).not.toMatch(/drafts=/);
  });

  it('commits cleanly when every link resolves to a published target', async () => {
    const concept = runtime(() => ({ ok: true, data: {} })).concepts[0];
    const liveRow = manifestEntryFromFile(concept, { path: 'src/content/pages/home.md', raw: '---\ntitle: Home\n---\nx' });
    const manifest = formatManifest({ version: 1, entries: [{ ...liveRow, concept: 'pages', id: 'home', draft: false }] });
    const calls = commitFetch(manifest);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: { title: 'Hi' } })) });
    const { location } = await expectRedirect(() =>
      routes.saveAction(saveEvent('2026-05-hi', { title: 'Hi', body: 'see [home](cairn:pages/home)' })),
    );
    expect(location).toBe('/admin/posts/2026-05-hi?saved=1');
    expect(calls.some((c) => (c.init?.method ?? 'GET') === 'POST' && c.url.endsWith('/git/trees'))).toBe(true);
  });

  it('logs commit.succeeded after a save lands', async () => {
    const infoSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const aboutRow = manifestEntryFromFile(runtime(() => ({ ok: true, data: {} })).concepts[0], {
      path: 'src/content/pages/about.md',
      raw: '---\ntitle: About\n---\nx',
    });
    const manifest = formatManifest({ version: 1, entries: [{ ...aboutRow, concept: 'pages', id: 'about', draft: false }] });
    commitFetch(manifest);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: { title: 'Hi' } })) });
    try {
      await routes.saveAction(saveEvent('2026-05-hi', { title: 'Hi', body: 'See [about](cairn:pages/about) for more.' }));
    } catch {
      // swallow the success redirect
    }
    const record = infoSpy.mock.calls.map((c) => c[0] as { event?: string; editor?: string }).find((r) => r.event === 'commit.succeeded');
    expect(record).toBeTruthy();
    expect(record?.editor).toBe('ed@t');
    vi.restoreAllMocks();
  });

  it('logs commit.failed reason=conflict on a 409', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      if (method === 'GET' && url.includes('/contents/')) return new Response('Not Found', { status: 404 });
      if (method === 'GET' && url.includes('/git/ref/')) return json({ object: { sha: 'head1' } });
      if (method === 'GET' && url.includes('/git/commits/')) return json({ tree: { sha: 'basetree' } });
      if (method === 'POST' && url.endsWith('/git/trees')) return json({ sha: 'newtree' });
      if (method === 'POST' && url.endsWith('/git/commits')) return json({ sha: 'commit1' });
      if (method === 'PATCH' && url.includes('/git/refs/')) return new Response('{"message":"Update is not a fast forward"}', { status: 422 });
      return new Response('unexpected', { status: 500 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: { title: 'Hi' } })) });
    await routes.saveAction(saveEvent('2026-05-hi', { title: 'Hi', body: 'b' }));
    const reasons = warnSpy.mock.calls.map((c) => (c[0] as { event?: string; reason?: string }));
    expect(reasons.some((r) => r.event === 'commit.failed' && r.reason === 'conflict')).toBe(true);
    vi.restoreAllMocks();
  });

  it('matches a conflict by name even if the class identity differs', async () => {
    const routes = createContentRoutesInternal({ runtime: runtime(() => ({ ok: true, data: { title: 'Hi' } })) });
    // Manifest read returns 404 (empty), then the ref update throws a look-alike error carrying
    // the class name, to exercise the name-based branch.
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      if (method === 'GET' && url.includes('/contents/')) return new Response('Not Found', { status: 404 });
      if (method === 'GET' && url.includes('/git/ref/')) return json({ object: { sha: 'head1' } });
      if (method === 'GET' && url.includes('/git/commits/')) return json({ tree: { sha: 'basetree' } });
      if (method === 'POST' && url.endsWith('/git/trees')) return json({ sha: 'newtree' });
      if (method === 'POST' && url.endsWith('/git/commits')) return json({ sha: 'commit1' });
      const e = new Error('x') as Error & { name: string };
      e.name = 'CommitConflictError';
      throw e;
    }));
    const result = (await routes.saveAction(
      saveEvent('2026-05-hi', { title: 'Hi', body: 'b' }),
    )) as unknown as { status: number; data: { error: string } };
    expect(result.status).toBe(409);
    expect(result.data.error).toMatch(/changed since/i);
  });
});

describe('saveAction taxonomy enforcement', () => {
  /** A runtime whose `posts` concept marks a `topics` taxonomy multiselect, with the given
   *  vocabulary. The validate echoes the decoded frontmatter back as `data`, so the committed
   *  file carries the posted `topics` (the orphan-survival assertion reads it). */
  function taxonomyRuntime(vocabulary: { value: string; label: string }[]): CairnRuntime {
    return baseRuntime({
      concepts: [
        postsConcept({
          fields: [
            { type: 'text', name: 'title', label: 'Title', required: true },
            { type: 'multiselect', name: 'topics', label: 'Topics', taxonomy: true, creatable: true },
          ],
          validate: (fm) => ({ ok: true, data: fm }),
        }),
      ],
      vocabulary,
    });
  }

  it('commits a posted tag that is in the vocabulary', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: taxonomyRuntime([{ value: 'a', label: 'A' }]) });
    const { location } = await expectRedirect(() =>
      routes.saveAction(saveEvent('2026-05-hi', { title: 'Hi', topics: 'a', body: 'plain', new: '1' })),
    );
    expect(location).toBe('/admin/posts/2026-05-hi?saved=1');
    const saved = gh.read('cairn/posts/2026-05-hi', 'src/content/posts/2026-05-hi.md');
    expect(saved).toContain('title: Hi');
    expect(saved).toContain('a');
  });

  it('rejects a brand-new tag not in the vocabulary and never commits', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: taxonomyRuntime([{ value: 'a', label: 'A' }]) });
    const result = (await routes.saveAction(
      saveEvent('2026-05-hi', { title: 'Hi', topics: 'brandnew', body: 'plain', new: '1' }),
    )) as unknown as { status: number; data: { error: string; body: string } };
    expect(result.status).toBe(400);
    expect(result.data.error).toMatch(/brandnew/i);
    expect(result.data.body).toBe('plain');
    // No commit landed: the branch was never written.
    expect(gh.read('cairn/posts/2026-05-hi', 'src/content/posts/2026-05-hi.md')).toBeNull();
  });

  it('preserves a prior orphan tag re-posted via getAll', async () => {
    // The committed file on main already carries an orphan `legacy` alongside the in-vocab `a`.
    const gh = new GithubDouble({
      main: {
        'src/content/posts/2026-05-hi.md': "---\ntitle: Old\ntopics:\n  - a\n  - legacy\n---\nold body",
      },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: taxonomyRuntime([{ value: 'a', label: 'A' }]) });
    const form = new URLSearchParams();
    form.append('title', 'Hi');
    form.append('topics', 'a');
    form.append('topics', 'legacy');
    form.append('body', 'fresh body');
    const event = contentEvent({ url: 'https://t.example/admin/posts/2026-05-hi', params: { concept: 'posts', id: '2026-05-hi' }, form });
    const { location } = await expectRedirect(() => routes.saveAction(event));
    expect(location).toBe('/admin/posts/2026-05-hi?saved=1');
    const saved = gh.read('cairn/posts/2026-05-hi', 'src/content/posts/2026-05-hi.md');
    expect(saved).toContain('legacy');
    expect(saved).toContain('title: Hi');
  });

  it('commits a free-form tag with no vocabulary (the opt-in fallback)', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: taxonomyRuntime([]) });
    const { location } = await expectRedirect(() =>
      routes.saveAction(saveEvent('2026-05-hi', { title: 'Hi', topics: 'anything', body: 'plain', new: '1' })),
    );
    expect(location).toBe('/admin/posts/2026-05-hi?saved=1');
    const saved = gh.read('cairn/posts/2026-05-hi', 'src/content/posts/2026-05-hi.md');
    expect(saved).toContain('anything');
  });
});

describe('saveAction belt-and-braces date guard', () => {
  /** A dated permalink whose validate passes with no usable date, the shape a hand-rolled or
   *  pre-normalization validator could produce. `manifestEntryFromFile`'s resolvePermalink would
   *  throw on this; saveToBranch must bounce first. */
  function datedRuntime(): CairnRuntime {
    return baseRuntime({
      concepts: [
        postsConcept({
          permalink: '/:year/:month/:slug',
          datePrefix: 'month',
          fields: [{ type: 'text', name: 'title', label: 'Title', required: true }],
          validate: () => ({ ok: true, data: { title: 'Hi' } }),
        }),
      ],
    });
  }

  it('bounces with an error, never throwing, when the date-token permalink has no usable date', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: datedRuntime() });
    const result = (await routes.saveAction(
      saveEvent('2026-05-hi', { title: 'Hi', body: 'plain body' }),
    )) as unknown as { status: number; data: { error: string; body: string } };
    expect(result.status).toBe(400);
    expect(result.data.error).toMatch(/Pick a date/i);
    expect(result.data.body).toBe('plain body');
    expect(gh.calls.some((c) => c.method === 'POST' && c.url.endsWith('/git/trees'))).toBe(false);
  });
});

describe('the submitted fields on a refused save', () => {
  const TITLE = { type: 'text' as const, name: 'title', label: 'Title', required: true };
  const passes = (fm: Record<string, unknown>): ValidationResult => ({ ok: true, data: fm });

  type Refusal = { status: number; data: { error: string; body: string; frontmatter: Record<string, unknown> } };

  function postsRuntime(concept: Parameters<typeof postsConcept>[0] = {}, over: Partial<CairnRuntime> = {}): CairnRuntime {
    return baseRuntime({ concepts: [postsConcept({ fields: [TITLE], validate: passes, ...concept })], ...over });
  }

  /** Answer the requests `match` picks with `status`, leaving the rest on the installed double. */
  function failRequests(status: number, match: (method: string, url: string) => boolean): void {
    const double = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if (match((init?.method ?? 'GET').toUpperCase(), url)) return new Response('{"message":"no"}', { status });
      return double(input, init);
    });
  }

  it('returns the submitted fields with every refusal', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const topics = { type: 'multiselect' as const, name: 'topics', label: 'Topics', taxonomy: true };
    const cases: {
      name: string;
      status: number;
      error: RegExp;
      runtime?: CairnRuntime;
      concept?: string;
      body?: string;
      form?: Record<string, string>;
      echoed?: Record<string, unknown>;
      branches?: ConstructorParameters<typeof GithubDouble>[0];
      arrange?: () => void;
    }[] = [
      {
        name: 'an unreadable prior version',
        status: 503,
        error: /read the current version/,
        arrange: () => failRequests(500, (method, url) => method === 'GET' && url.includes('/contents/')),
      },
      {
        name: 'a failed validation',
        status: 400,
        error: /Title is too long/,
        runtime: postsRuntime({ validate: () => ({ ok: false, errors: { title: 'Title is too long' } }) }),
      },
      {
        name: 'a nested fragment',
        status: 400,
        error: /include another fragment/,
        runtime: postsRuntime({ id: 'fragments', dir: 'src/content/fragments' }),
        concept: 'fragments',
        body: '::include{fragment="other"}',
      },
      {
        name: 'a missing date',
        status: 400,
        error: /Pick a date/,
        runtime: postsRuntime({ permalink: '/:year/:month/:slug', datePrefix: 'month' }),
      },
      {
        name: 'an unlisted tag',
        status: 400,
        error: /not in your tag list/,
        runtime: postsRuntime({ fields: [TITLE, topics] }, { vocabulary: [{ value: 'a', label: 'A' }] }),
        form: { topics: 'brandnew' },
        echoed: { topics: ['brandnew'] },
      },
      { name: 'a broken link', status: 400, error: /1 missing entry/, body: 'see [gone](cairn:pages/gone)' },
      { name: 'an include with no fragment', status: 400, error: /missing its fragment/, body: '::include{}' },
      { name: 'an unknown fragment', status: 400, error: /does not exist: gone/, body: '::include{fragment="gone"}' },
      { name: 'a default branch with no head', status: 503, error: /weren't saved/, branches: {} },
      {
        name: 'a conflicting commit',
        status: 409,
        error: /changed since/,
        arrange: () => failRequests(422, (method, url) => method === 'PATCH' && url.includes('/git/refs/')),
      },
    ];
    for (const c of cases) {
      new GithubDouble(c.branches ?? { main: {} }).install();
      c.arrange?.();
      const concept = c.concept ?? 'posts';
      const id = '2026-05-hi';
      const body = c.body ?? 'typed body';
      const routes = createContentRoutesInternal({ runtime: c.runtime ?? postsRuntime() });
      const result = (await routes.saveAction(
        contentEvent({
          url: `https://t.example/admin/${concept}/${id}`,
          params: { concept, id },
          form: { title: 'Typed title', ...c.form, body },
        }),
      )) as unknown as Refusal;
      expect(result.status, c.name).toBe(c.status);
      expect(result.data.error, c.name).toMatch(c.error);
      expect(result.data.body, c.name).toBe(body);
      expect(result.data.frontmatter, c.name).toEqual({ title: 'Typed title', ...c.echoed });
    }
  });

  it('echoes an empty string for a file posted as text', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    new GithubDouble({ main: {} }).install();
    const summary = { type: 'textarea' as const, name: 'summary', label: 'Summary' };
    const routes = createContentRoutesInternal({
      runtime: postsRuntime({ fields: [TITLE, summary], validate: () => ({ ok: false, errors: { title: 'Enter a title' } }) }),
    });
    const form = new FormData();
    form.append('title', new File(['x'], 'title.txt'));
    form.append('summary', 'typed summary');
    form.append('body', 'typed body');
    const result = (await routes.saveAction(
      contentEvent({ url: 'https://t.example/admin/posts/2026-05-hi', params: { concept: 'posts', id: '2026-05-hi' }, body: form }),
    )) as unknown as Refusal;
    expect(result.status).toBe(400);
    expect(result.data.frontmatter).toEqual({ title: '', summary: 'typed summary' });
    // SvelteKit serializes an action's answer with devalue, which throws on a File.
    expect(() => devalueStringify(result.data)).not.toThrow();
  });

  it("refuses with the author's work when the default branch has no head", async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const routes = createContentRoutesInternal({ runtime: postsRuntime() });
    for (const action of [routes.saveAction, routes.publishAction]) {
      const gh = new GithubDouble({});
      gh.install();
      errorSpy.mockClear();
      const result = (await action(saveEvent('2026-05-hi', { title: 'Typed title', body: 'typed body' }))) as unknown as Refusal;
      expect(result.status).toBe(503);
      expect(result.data).toMatchObject({
        error: "Your changes weren't saved. Try again, and tell your site's developer if this keeps happening.",
        body: 'typed body',
        frontmatter: { title: 'Typed title' },
      });
      expect(gh.calls.filter((c) => c.method !== 'GET')).toEqual([]);
      const record = errorSpy.mock.calls
        .map((c) => c[0] as { event?: string; editor?: string; error?: string })
        .find((r) => r.event === 'commit.failed');
      expect(record?.editor).toBe('ed@t');
      expect(record?.error).toMatch(/main.*no head/);
    }
  });
});

it('CommitConflictError is importable for the instanceof branch', () => {
  expect(new CommitConflictError('p')).toBeInstanceOf(Error);
});
