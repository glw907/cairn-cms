// Task 9: the dictionaryAdd action. The transport mirrors the media raw-body actions:
// a text/plain POST, the CSRF token in X-Cairn-CSRF validated by validateCsrfHeader (CSRF first, then
// the session), and a JSON body { word } or { words }. The action reads the committed dictionary from
// the default branch, merges the validated words in sorted order if absent (idempotent), and commits
// through the GitHub-App pipeline. The commit is SHA-guarded with commit-and-retry: a stale-SHA
// conflict re-reads the new head, re-merges (order-independent), and retries once. The response is the
// merged word list so the client reconciles its pending additions; a refusal rides a fail envelope.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { GithubDouble } from './_github-double.js';
import { injectAfterFirstRead } from './_inject-after-read.js';
import { createContentRoutesInternal } from '../../lib/sveltekit/content-routes.js';
// `DictionaryAddResult` retired from the public barrel (4b, Task 1); still exported at its
// declaring module, which this test imports directly.
import type { DictionaryAddResult, DictionaryAddFailure } from '../../lib/sveltekit/content-routes-dictionary.js';
import { parseDictionary, serializeDictionary } from '../../lib/content/site-dictionary.js';
import type { CairnRuntime } from '../../lib/content/types.js';
import type { CookieJar } from '../../lib/sveltekit/types.js';
import type { Backend } from '../../lib/github/backend.js';
import { runtime as baseRuntime, postsConcept, contentEvent, backend } from './_content-harness.js';

const DICT_PATH = 'src/content/.cairn/dictionary.txt';
const CSRF = 'csrf-token-value-0123456789abcdef';

function runtime(over: Partial<CairnRuntime> = {}): CairnRuntime {
  return baseRuntime({
    concepts: [postsConcept()],
    dictionaryPath: DICT_PATH,
    ...over,
  });
}

function cookieJar(csrf: string | undefined): CookieJar {
  return {
    get: (name) => (name === '__Host-cairn_csrf' ? csrf : undefined),
    set: () => {},
    delete: () => {},
  };
}

/** A JSON-body POST with the X-Cairn-CSRF header and a matching cookie jar, the raw-body transport. */
function addEvent(payload: unknown, opts: { csrf?: string; cookieCsrf?: string | undefined } = {}) {
  return contentEvent({
    url: 'https://t.example/admin/posts/2026-05-01-hi',
    params: { concept: 'posts', id: '2026-05-01-hi' },
    body: JSON.stringify(payload),
    headers: { 'content-type': 'text/plain', 'x-cairn-csrf': opts.csrf ?? CSRF },
    cookies: cookieJar('cookieCsrf' in opts ? opts.cookieCsrf : CSRF),
  });
}

/** Count the ref-PATCH-to-main calls a GithubDouble recorded: the landing commits. */
function commitCount(gh: GithubDouble): number {
  return gh.calls.filter(
    (c) => c.method === 'PATCH' && /\/git\/refs\/heads\/main$/.test(new URL(c.url).pathname),
  ).length;
}

afterEach(() => vi.restoreAllMocks());

describe('dictionaryAdd transport gates', () => {
  it('refuses a missing CSRF header (fail 403) before any GitHub call', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const result = await routes.dictionaryAddAction(addEvent({ word: 'cairn' }, { csrf: 'wrong' }));
    expect(result).toMatchObject({ status: 403 });
    expect((result as unknown as { data: DictionaryAddFailure }).data.error).toBe('csrf');
    expect(commitCount(gh)).toBe(0);
  });

  it('refuses a body that carries no valid word (fail 400), committing nothing', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const result = await routes.dictionaryAddAction(addEvent({ word: 'two words' }));
    expect(result).toMatchObject({ status: 400 });
    expect(commitCount(gh)).toBe(0);
  });

  it('rejects a word with a newline (a one-line injection), committing nothing', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const result = await routes.dictionaryAddAction(addEvent({ word: 'good\nevil' }));
    expect(result).toMatchObject({ status: 400 });
    expect(commitCount(gh)).toBe(0);
  });

  it('throws (loud jar) rather than fail(403) when an untyped caller passes no cookie jar at all (Task 6)', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const event = addEvent({ word: 'cairn' }) as unknown as { cookies: unknown };
    event.cookies = undefined;
    await expect(routes.dictionaryAddAction(event as never)).rejects.toThrow(/cookie jar/i); // idioms-allow: as-never  simulates an untyped caller passing no cookie jar
    expect(commitCount(gh)).toBe(0);
  });
});

describe('dictionaryAdd concept gate', () => {
  it('answers 404 when the route carries no concept param, for an editor the map denies, committing nothing', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime({ access: { posts: ['owner'] } }) });
    const event = contentEvent({
      url: 'https://t.example/admin/posts/2026-05-01-hi',
      params: {},
      body: JSON.stringify({ word: 'cairn' }),
      headers: { 'content-type': 'text/plain', 'x-cairn-csrf': CSRF },
      cookies: cookieJar(CSRF),
      editor: { email: 'w@x.test', displayName: 'W', role: 'editor', capability: 'editor' },
    });
    await expect(routes.dictionaryAddAction(event)).rejects.toMatchObject({ status: 404 });
    expect(commitCount(gh)).toBe(0);
  });
});

describe('dictionaryAdd read-modify-write', () => {
  it('inserts a new word in sorted order and commits the merged list', async () => {
    const gh = new GithubDouble({ main: { [DICT_PATH]: serializeDictionary(['alpha', 'gamma']) } });
    gh.install();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const result = (await routes.dictionaryAddAction(addEvent({ word: 'beta' }))) as unknown as DictionaryAddResult;
    expect(result.words).toEqual(['alpha', 'beta', 'gamma']);
    expect(commitCount(gh)).toBe(1);
    // The committed file is the canonical sorted set.
    expect(parseDictionary(gh.read('main', DICT_PATH))).toEqual(['alpha', 'beta', 'gamma']);
  });

  it('creates the dictionary file when it does not exist yet', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const result = (await routes.dictionaryAddAction(addEvent({ word: 'cairn' }))) as unknown as DictionaryAddResult;
    expect(result.words).toEqual(['cairn']);
    expect(commitCount(gh)).toBe(1);
    expect(parseDictionary(gh.read('main', DICT_PATH))).toEqual(['cairn']);
  });

  it('is idempotent: re-adding an existing word commits nothing but returns the merged list', async () => {
    const gh = new GithubDouble({ main: { [DICT_PATH]: serializeDictionary(['Cairn', 'alpha']) } });
    gh.install();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const routes = createContentRoutesInternal({ runtime: runtime() });
    // Case-insensitive: "cairn" collapses onto the existing "Cairn".
    const result = (await routes.dictionaryAddAction(addEvent({ word: 'cairn' }))) as unknown as DictionaryAddResult;
    expect(result.words).toEqual(['alpha', 'Cairn']);
    expect(commitCount(gh)).toBe(0);
  });

  it('accepts a { words } batch, committing the union in sorted order', async () => {
    const gh = new GithubDouble({ main: { [DICT_PATH]: serializeDictionary(['alpha']) } });
    gh.install();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const result = (await routes.dictionaryAddAction(addEvent({ words: ['gamma', 'beta'] }))) as unknown as DictionaryAddResult;
    expect(result.words).toEqual(['alpha', 'beta', 'gamma']);
    expect(commitCount(gh)).toBe(1);
  });

  it('logs the count of added words, never the words themselves', async () => {
    const gh = new GithubDouble({ main: { [DICT_PATH]: serializeDictionary(['alpha']) } });
    gh.install();
    const infoSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const routes = createContentRoutesInternal({ runtime: runtime() });
    await routes.dictionaryAddAction(addEvent({ words: ['gamma', 'beta'] }));
    const added = infoSpy.mock.calls
      .map((c) => c[0] as Record<string, unknown>)
      .filter((r) => r.event === 'dictionary.added');
    expect(added).toHaveLength(1);
    expect(added[0].wordCount).toBe(2);
    expect(JSON.stringify(added[0])).not.toContain('gamma');
  });
});

describe('dictionaryAdd SHA-guarded retry', () => {
  it('re-reads and re-merges on a stale-SHA conflict, then succeeds on the retry', async () => {
    // A hand-rolled GitHub: the dictionary file lives in `file`, the contents read returns it, and the
    // commit sequence (ref read, commit read, trees POST, commits POST, ref PATCH) lands a write. The
    // head-guarded commit makes one attempt, so the first ref PATCH fails non-fast-forward and the
    // action catches the CommitConflictError, re-reads the head and the file, re-merges the same
    // addition, and retries once. On that first failure a concurrent editor's word lands in `file`,
    // which the order-independent re-merge must preserve.
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    let file = serializeDictionary(['alpha']);
    let patchCount = 0;
    let concurrentLanded = false;
    let stagedContent: string | null = null;
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
      const rawBody = init?.body ?? (input instanceof Request ? await input.text() : undefined);
      const body = typeof rawBody === 'string' && rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : undefined;
      const path = new URL(url).pathname;
      if (method === 'GET' && path.includes('/contents/')) {
        return file === null ? new Response('Not Found', { status: 404 }) : new Response(file, { status: 200 });
      }
      if (method === 'GET' && path.includes('/git/ref/')) return json({ object: { sha: 'head1' } });
      if (method === 'GET' && path.includes('/git/commits/')) return json({ tree: { sha: 'basetree' } });
      if (method === 'POST' && path.endsWith('/git/trees')) {
        // Capture the committed dictionary content so a landing PATCH applies it.
        const tree = (body?.tree ?? []) as { path: string; content?: string }[];
        const entry = tree.find((t) => t.path === DICT_PATH);
        stagedContent = entry?.content ?? null;
        return json({ sha: 'newtree' });
      }
      if (method === 'POST' && path.endsWith('/git/commits')) return json({ sha: 'commit1' });
      if (method === 'PATCH' && path.includes('/git/refs/')) {
        patchCount += 1;
        if (patchCount <= 1) {
          if (!concurrentLanded) {
            // A concurrent editor lands "newword" on main between the two action attempts.
            file = serializeDictionary(['alpha', 'newword']);
            concurrentLanded = true;
          }
          return new Response('{"message":"Update is not a fast forward"}', { status: 422 });
        }
        if (stagedContent !== null) file = stagedContent;
        return json({ ref: 'refs/heads/main' });
      }
      return new Response('unexpected', { status: 500 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const routes = createContentRoutesInternal({ runtime: runtime() });
    const result = (await routes.dictionaryAddAction(addEvent({ word: 'beta' }))) as unknown as DictionaryAddResult;
    // The retry's re-merge keeps the concurrent "newword" and adds "beta": order-independent convergence.
    expect(result.words).toEqual(['alpha', 'beta', 'newword']);
    expect(parseDictionary(file)).toEqual(['alpha', 'beta', 'newword']);
  });
});

describe('dictionaryAdd head guard', () => {
  it('lands both of two concurrent adds: the stale commit conflicts, then the retry re-merges onto the new head', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const gh = new GithubDouble({ main: { [DICT_PATH]: serializeDictionary(['alpha']) } });
    gh.install();
    // A second editor's add lands after this action's first read of the dictionary and before its commit.
    const fired = injectAfterFirstRead(DICT_PATH, () => gh.commit('main', DICT_PATH, serializeDictionary(['alpha', 'newword'])));
    const routes = createContentRoutesInternal({ runtime: runtime() });

    const result = (await routes.dictionaryAddAction(addEvent({ word: 'beta' }))) as unknown as DictionaryAddResult;

    expect(fired()).toBe(true);
    expect(result.words).toEqual(['alpha', 'beta', 'newword']);
    expect(parseDictionary(gh.read('main', DICT_PATH))).toEqual(['alpha', 'beta', 'newword']);
  });

  it('refuses with the dictionary conflict answer and commits nothing when the default branch has no head', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const gh = new GithubDouble({ main: { [DICT_PATH]: serializeDictionary(['alpha']) } });
    gh.install();
    const commit = vi.fn(async () => 'sha');
    const headless: Backend = { ...backend, branchHead: async () => null, commit };
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const event = contentEvent({
      url: 'https://t.example/admin/posts/2026-05-01-hi',
      params: { concept: 'posts', id: '2026-05-01-hi' },
      body: JSON.stringify({ word: 'beta' }),
      headers: { 'content-type': 'text/plain', 'x-cairn-csrf': CSRF },
      cookies: cookieJar(CSRF),
      eventBackend: headless,
    });

    const result = await routes.dictionaryAddAction(event);

    expect(result).toMatchObject({ status: 409 });
    expect(commit).not.toHaveBeenCalled();
  });
});

describe('dictionaryAdd second-conflict give-up', () => {
  it('logs dictionary.add_conflict with the count of pending words, never the words themselves', async () => {
    // Every ref PATCH fails non-fast-forward, so both the initial attempt and the retry throw
    // CommitConflictError: the action gives up and the client keeps the words pending.
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
      const path = new URL(url).pathname;
      if (method === 'GET' && path.includes('/contents/')) {
        return new Response(serializeDictionary(['alpha']), { status: 200 });
      }
      if (method === 'GET' && path.includes('/git/ref/')) return json({ object: { sha: 'head1' } });
      if (method === 'GET' && path.includes('/git/commits/')) return json({ tree: { sha: 'basetree' } });
      if (method === 'POST' && path.endsWith('/git/trees')) return json({ sha: 'newtree' });
      if (method === 'POST' && path.endsWith('/git/commits')) return json({ sha: 'commit1' });
      if (method === 'PATCH' && path.includes('/git/refs/')) {
        return new Response('{"message":"Update is not a fast forward"}', { status: 422 });
      }
      return new Response('unexpected', { status: 500 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const routes = createContentRoutesInternal({ runtime: runtime() });
    const result = await routes.dictionaryAddAction(addEvent({ words: ['gamma', 'beta'] }));
    expect(result).toMatchObject({ status: 409 });
    const conflicts = warnSpy.mock.calls
      .map((c) => c[0] as Record<string, unknown>)
      .filter((r) => r.event === 'dictionary.add_conflict');
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].wordCount).toBe(2);
    expect(JSON.stringify(conflicts[0])).not.toContain('gamma');
  });
});

describe('dictionaryAdd routing gate (composer)', () => {
  it('is registered so the composer test reaches it; the unit here proves the content function', async () => {
    // The composer 404/routing assertions live in cairn-admin-actions.test.ts. This file proves the
    // content function's behavior; the import above proves the result/failure types are exported.
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    expect(typeof routes.dictionaryAddAction).toBe('function');
  });
});
