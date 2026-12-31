// Plan 3, Task 1: the vocabulary admin route pair. vocabularyLoad reads the committed vocabulary
// plus the cross-branch usage overlay and the in-use-but-unlisted seed set; vocabularySaveAction validates
// the posted vocabulary, gates a delete on cross-branch usage (failing closed), and commits the
// `vocabulary` key into the same YAML the nav and settings saves write, head-guarded with the same
// isConflict reload bounce. The save mirrors settingsSaveAction/navSaveAction exactly; the load's usage overlay
// degrades best-effort like mediaLibraryLoad, so a transient read keeps the committed list visible.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { GithubDouble } from './_github-double.js';
import { createContentRoutesInternal } from '../../lib/sveltekit/content-routes.js';
import { parseSiteConfig, readVocabulary } from '../../lib/nav/site-config.js';
import { defineFieldset } from '../../lib/content/fieldset.js';
import { runtime as baseRuntime, contentEvent, expectRedirect } from './_content-harness.js';
import type { ConceptDescriptor } from '../../lib/content/types.js';
import type { CairnRuntime } from '../../lib/site/types.js';
import { routingRule } from '../helpers/routing.js';

const CONFIG_PATH = 'src/lib/site.config.yaml';
const MANIFEST_PATH = 'src/content/.cairn/index.json';

// One concept with a marked taxonomy field, so the branch arm of the usage index can read a draft
// branch's tags. The main arm reads the manifest's per-entry tags, so the manifest is the usage
// source the load and the delete gate both consult.
const POSTS: ConceptDescriptor = {
  id: 'posts',
  label: 'Posts',
  singular: 'Posts',
  dir: 'src/content/posts',
  routing: routingRule(),
  permalink: '/posts/:slug',
  datePrefix: 'day',
  fields: [
    { type: 'text', name: 'title', label: 'Title', required: true },
    { type: 'multiselect', name: 'topics', label: 'Topics', taxonomy: true },
  ],
  schema: defineFieldset({}),
  summaryFields: [],
  validate: () => ({ ok: true as const, data: { title: 'Hi' } }),
};

function runtime(over: Partial<CairnRuntime> = {}): CairnRuntime {
  return baseRuntime({
    concepts: [POSTS],
    manifestPath: MANIFEST_PATH,
    navMenus: [{ menuName: 'primary', label: 'Primary nav', maxDepth: 2 }],
    tidy: { enabled: false },
    ...over,
  });
}

// The committed config: a siteName plus a two-entry vocabulary (svelte in use, rust unused), with a
// comment so the round-trip-preserves-comments invariant has something to assert.
const SEED_YAML = [
  '# the site config',
  'siteName: S',
  'vocabulary:',
  '  - value: svelte',
  '    label: Svelte',
  '  - value: rust',
  '    label: Rust',
  '',
].join('\n');

// The committed manifest: one post tagged `svelte` and `extra`. `svelte` is in the vocabulary (so it
// reads as in use); `extra` is not (so it is an unlisted seed candidate).
const SEED_MANIFEST = JSON.stringify({
  version: 1,
  entries: [
    {
      id: 'first',
      concept: 'posts',
      title: 'First',
      permalink: '/posts/first',
      draft: false,
      links: [],
      tags: ['svelte', 'extra'],
    },
  ],
});

function seeded(): GithubDouble {
  const gh = new GithubDouble({ main: { [CONFIG_PATH]: SEED_YAML, [MANIFEST_PATH]: SEED_MANIFEST } });
  gh.install();
  return gh;
}

function loadEvent(search = '') {
  return contentEvent({ url: `https://t.example/admin/vocabulary${search}` });
}

function saveEvent(vocabularyJson: string) {
  return contentEvent({ url: 'https://t.example/admin/vocabulary', form: { vocabulary: vocabularyJson } });
}

afterEach(() => vi.restoreAllMocks());

describe('vocabularyLoad', () => {
  it('returns the committed vocabulary, a per-value usage count, and the unlisted seed set', async () => {
    seeded();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.vocabularyLoad(loadEvent());
    expect(data.vocabulary).toEqual([
      { value: 'svelte', label: 'Svelte' },
      { value: 'rust', label: 'Rust' },
    ]);
    // svelte is carried by the seeded post; rust is in the vocabulary but unused.
    expect(data.usage).toEqual({ svelte: 1, rust: 0 });
    // extra is in use (the seeded post) but absent from the vocabulary: a seed candidate.
    expect(data.unlisted).toEqual([{ value: 'extra', count: 1 }]);
  });

  it('reads the saved flash from ?saved=1 and is false without it', async () => {
    seeded();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    expect((await routes.vocabularyLoad(loadEvent('?saved=1'))).saved).toBe(true);
    expect((await routes.vocabularyLoad(loadEvent())).saved).toBe(false);
  });

  it('degrades the usage overlay to empty when the cross-branch read throws, keeping the list visible', async () => {
    // The config read succeeds (the raw GET serves the YAML); the branch listing throws, which the
    // non-strict buildTagUsageIndex rethrows (listBranches is outside its per-branch catch). The load
    // must catch that and still return a 200 with the committed vocabulary and an empty overlay.
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      const method = (init?.method ?? 'GET').toUpperCase();
      const accept = String((init?.headers as Record<string, string> | undefined)?.Accept ?? '');
      if (method === 'GET' && accept.includes('raw')) {
        if (url.includes(encodeURIComponent(CONFIG_PATH)) || url.includes(CONFIG_PATH)) {
          return new Response(SEED_YAML, { status: 200 });
        }
        return new Response(SEED_MANIFEST, { status: 200 });
      }
      // The branch listing (matching-refs) fails: a transient GitHub error.
      if (method === 'GET' && url.includes('/git/matching-refs/')) return new Response('boom', { status: 500 });
      return new Response('{}', { status: 200 });
    }));
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.vocabularyLoad(loadEvent());
    expect(data.vocabulary).toEqual([
      { value: 'svelte', label: 'Svelte' },
      { value: 'rust', label: 'Rust' },
    ]);
    expect(data.usage).toEqual({});
    expect(data.unlisted).toEqual([]);
  });

  it('degrades the vocabulary to empty when the config read fails, not the error page', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('Not Found', { status: 404 })));
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.vocabularyLoad(loadEvent());
    expect(data.vocabulary).toEqual([]);
    expect(data.usage).toEqual({});
    expect(data.unlisted).toEqual([]);
  });

  it('logs config.missing, naming the scope and the path, when the config file is absent', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('Not Found', { status: 404 })));
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const routes = createContentRoutesInternal({ runtime: runtime() });
    await routes.vocabularyLoad(loadEvent());
    const records = warnSpy.mock.calls.map((c) => c[0] as { event?: string; scope?: string; path?: string });
    const missing = records.filter((r) => r.event === 'config.missing');
    expect(missing).toHaveLength(1);
    expect(missing[0]).toMatchObject({ scope: 'vocabulary', path: CONFIG_PATH });
  });

  it('a crafted ?error= renders nothing at all (no field carries it)', async () => {
    seeded();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.vocabularyLoad(loadEvent('?error=You+have+been+signed+out'));
    expect(data).not.toHaveProperty('error');
  });
});

describe('vocabularySaveAction', () => {
  it('commits a renamed label with no value change, head-guarded, with the editor as author', async () => {
    const gh = seeded();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    // Rename Svelte -> SvelteKit, value unchanged; rust unchanged.
    const posted = JSON.stringify([
      { value: 'svelte', label: 'SvelteKit' },
      { value: 'rust', label: 'Rust' },
    ]);
    const { location } = await expectRedirect(() => routes.vocabularySaveAction(saveEvent(posted)));
    expect(location).toBe('/admin/vocabulary?saved=1');
    const commitPost = gh.calls.find((c) => c.method === 'POST' && c.url.endsWith('/git/commits'))!;
    expect((commitPost.body as { author: unknown }).author).toEqual({ name: 'Ed Editor', email: 'ed@t' });
    const committed = gh.read('main', CONFIG_PATH)!;
    expect(committed).toContain('# the site config');
    const reparsed = readVocabulary(parseSiteConfig(committed));
    expect(reparsed).toEqual([
      { value: 'svelte', label: 'SvelteKit' },
      { value: 'rust', label: 'Rust' },
    ]);
  });

  it('commits an added entry', async () => {
    const gh = seeded();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const posted = JSON.stringify([
      { value: 'svelte', label: 'Svelte' },
      { value: 'rust', label: 'Rust' },
      { value: 'extra', label: 'Extra' },
    ]);
    const { location } = await expectRedirect(() => routes.vocabularySaveAction(saveEvent(posted)));
    expect(location).toBe('/admin/vocabulary?saved=1');
    const reparsed = readVocabulary(parseSiteConfig(gh.read('main', CONFIG_PATH)!));
    expect(reparsed.map((v) => v.value)).toEqual(['svelte', 'rust', 'extra']);
  });

  it('refuses removing an in-use value in place, naming it, with no commit', async () => {
    const gh = seeded();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    // Drop svelte, which the seeded post carries: blocked by the strict cross-branch gate.
    const posted = JSON.stringify([{ value: 'rust', label: 'Rust' }]);
    const result = (await routes.vocabularySaveAction(
      saveEvent(posted),
    )) as unknown as { status: number; data: { error: string } };
    expect(result.status).toBe(409);
    expect(result.data.error).toContain('svelte');
    // No commit landed: the committed vocabulary still carries both entries.
    expect(gh.calls.some((c) => c.method === 'POST' && c.url.endsWith('/git/commits'))).toBe(false);
    const reparsed = readVocabulary(parseSiteConfig(gh.read('main', CONFIG_PATH)!));
    expect(reparsed.map((v) => v.value)).toEqual(['svelte', 'rust']);
  });

  it('commits when an unused value is removed', async () => {
    const gh = seeded();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    // Drop rust, which no entry carries: allowed.
    const posted = JSON.stringify([{ value: 'svelte', label: 'Svelte' }]);
    const { location } = await expectRedirect(() => routes.vocabularySaveAction(saveEvent(posted)));
    expect(location).toBe('/admin/vocabulary?saved=1');
    const reparsed = readVocabulary(parseSiteConfig(gh.read('main', CONFIG_PATH)!));
    expect(reparsed.map((v) => v.value)).toEqual(['svelte']);
  });

  it('refuses a malformed posted vocabulary in place and never commits', async () => {
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const routes = createContentRoutesInternal({ runtime: runtime() });
    // A value that violates SAFE_TAG_VALUE makes validateVocabulary throw.
    const result = (await routes.vocabularySaveAction(
      saveEvent('[{"value":"Not A Slug","label":"x"}]'),
    )) as unknown as { status: number; data: { error: string } };
    expect(result.status).toBe(400);
    expect(result.data.error).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('answers a refused vocabulary with the message alone', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200 })));
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const result = (await routes.vocabularySaveAction(
      saveEvent('[{"value":"Not A Slug","label":"x"}]'),
    )) as unknown as { status: number; data: { error: string } };
    expect(result.status).toBe(400);
    expect(result.data.error).toBe('Each vocabulary value must be a lowercase hyphenated slug (a-z, 0-9)');
  });

  it('refuses malformed JSON with generic copy, never reflecting the posted body into the alert', async () => {
    // JSON.parse's own SyntaxError embeds a snippet of the posted string in its message; that must
    // never reach the response, only fixed copy (the LOW7 review finding this pins).
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const result = (await routes.vocabularySaveAction(
      saveEvent('<script>not json</script>'),
    )) as unknown as { status: number; data: { error: string } };
    expect(result.status).toBe(400);
    expect(result.data.error).not.toContain('<script>');
    expect(result.data.error).toMatch(/could not be read/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses in place with generic copy on a malformed committed config, keeping the parser\'s own message in the log only', async () => {
    // An unrecognized top-level key is the documented way to trigger config.site-config-invalid. The committed
    // file fails to parse before the delete-gate check, so the action must answer the posting screen
    // with a fail(500) (now that the screen renders a `form` prop) rather than the generic 500 an
    // uncaught throw would produce. The response carries fixed, generic copy: the parser's own
    // message can echo a misplaced key or value straight from the committed file, so it stays in
    // the log record for the site's operator, never in the editor-facing alert.
    const gh = new GithubDouble({ main: { [CONFIG_PATH]: 'siteName: S\nweird: true\n', [MANIFEST_PATH]: SEED_MANIFEST } });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const posted = JSON.stringify([{ value: 'rust', label: 'Rust' }]);
    const result = (await routes.vocabularySaveAction(
      saveEvent(posted),
    )) as unknown as { status: number; data: { error: string } };
    expect(result.status).toBe(500);
    expect(result.data.error).not.toMatch(/weird/);
    expect(result.data.error).toMatch(/not available/i);
    expect(gh.calls.some((c) => c.method === 'POST' && c.url.endsWith('/git/commits'))).toBe(false);
    // config.invalid's scope names the calling screen, distinguishing this refusal path from
    // vocabularyLoad's own degrade path (both share the same underlying parser failure). The
    // parser's own actionable message rides the log record, not the response.
    const [record] = errorSpy.mock.calls[0] as [{ event?: string; scope?: string; error?: string }];
    expect(record).toMatchObject({ event: 'config.invalid', scope: 'vocabulary' });
    expect(record.error).toMatch(/unrecognized key "weird"/);
  });

  it('degrades to an empty vocabulary and logs config.invalid scoped to vocabulary when the committed config is malformed', async () => {
    // Distinct from the redirect path above: this is vocabularyLoad's own catch, which degrades to
    // an empty list instead of bouncing to an ?error= redirect (there is no in-flight save to fail).
    const gh = new GithubDouble({ main: { [CONFIG_PATH]: 'siteName: S\nweird: true\n', [MANIFEST_PATH]: SEED_MANIFEST } });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const data = await routes.vocabularyLoad(loadEvent());
    expect(data.vocabulary).toEqual([]);
    const [record] = errorSpy.mock.calls[0] as [{ event?: string; scope?: string }];
    expect(record).toMatchObject({ event: 'config.invalid', scope: 'vocabulary' });
  });

  it('reports a head-moved conflict with the save-again copy without overwriting', async () => {
    // Serve the YAML and the manifest on raw reads, an empty branch list, but flip the ref head on the
    // second read so the head-guarded commit raises a conflict the save maps to the reload prompt.
    let refReads = 0;
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      const method = (init?.method ?? 'GET').toUpperCase();
      const accept = String((init?.headers as Record<string, string> | undefined)?.Accept ?? '');
      if (method === 'GET' && accept.includes('raw')) {
        if (url.includes(CONFIG_PATH)) return new Response(SEED_YAML, { status: 200 });
        return new Response(SEED_MANIFEST, { status: 200 });
      }
      if (method === 'GET' && url.includes('/git/matching-refs/')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (method === 'GET' && url.includes('/git/ref/heads/')) {
        refReads += 1;
        return new Response(JSON.stringify({ object: { sha: refReads === 1 ? 'h1' : 'h2' } }), { status: 200 });
      }
      return new Response('{}', { status: 200 });
    }));
    const routes = createContentRoutesInternal({ runtime: runtime() });
    // A pure label rename (no removed value) reaches the commit, where the head moves under it.
    const posted = JSON.stringify([
      { value: 'svelte', label: 'SvelteKit' },
      { value: 'rust', label: 'Rust' },
    ]);
    const result = (await routes.vocabularySaveAction(
      saveEvent(posted),
    )) as unknown as { status: number; data: { error: string } };
    expect(result.status).toBe(409);
    expect(result.data.error).toBe('Another change was saved at the same moment. Save again.');
  });
});

describe('a refused save on a site with a vocabulary', () => {
  it('echoes every checked tag', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    seeded();
    // The entry read fails, so the refusal comes before the entry's own tags are known.
    const double = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      return url.includes('/contents/') ? new Response('boom', { status: 500 }) : double(input, init);
    });
    const routes = createContentRoutesInternal({
      runtime: runtime({ vocabulary: [{ value: 'svelte', label: 'Svelte' }, { value: 'rust', label: 'Rust' }] }),
    });
    // `extra` is a tag outside the vocabulary that the entry already carries.
    const form = new URLSearchParams([['title', 'Hi'], ['topics', 'svelte'], ['topics', 'rust'], ['topics', 'extra'], ['body', 'b']]);
    const result = (await routes.saveAction(
      contentEvent({ url: 'https://t.example/admin/posts/first', params: { concept: 'posts', id: 'first' }, form }),
    )) as unknown as { status: number; data: { frontmatter: Record<string, unknown> } };
    expect(result.status).toBe(503);
    expect(result.data.frontmatter).toEqual({ title: 'Hi', topics: ['svelte', 'rust', 'extra'] });
  });
});
