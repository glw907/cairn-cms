import { describe, it, expect, vi, afterEach } from 'vitest';
import { GithubDouble } from './_github-double.js';
import { createContentRoutesInternal, type EditData } from '../../lib/sveltekit/content-routes.js';
import { markKeyUnhealthy, resetKeyHealthForTest } from '../../lib/sveltekit/tidy-key-health.js';
import { formatManifest } from '../../lib/content/manifest.js';
import { serializeMarkdown, frontmatterFromForm } from '../../lib/content/frontmatter.js';
import { serializeMediaManifest, type MediaEntry } from '../../lib/media/manifest.js';
import { fields } from '../../lib/content/fields.js';
import { defineFieldset } from '../../lib/content/fieldset.js';
import type { ResolvedMediaConfig } from '../../lib/media/config.js';
import { runtime as baseRuntime, postsConcept, contentEvent, backend } from './_content-harness.js';
import { readRenderTargets } from '../../lib/sveltekit/content-routes-entry-read.js';
import type { CairnRuntime } from '../../lib/site/types.js';
import { routingRule } from '../helpers/routing.js';

const MANIFEST_PATH = 'src/content/.cairn/index.json';
const MEDIA_PATH = 'src/content/.cairn/media.json';

function runtime(): CairnRuntime {
  const postsSchema = defineFieldset({
    title: fields.text({ label: 'Title', required: true }),
    date: fields.date({ label: 'Date' }),
  });
  return baseRuntime({
    concepts: [
      postsConcept({
        fields: [
          { type: 'text', name: 'title', label: 'Title', required: true },
          { type: 'date', name: 'date', label: 'Date' },
        ],
        schema: postsSchema,
      }),
    ],
    manifestPath: MANIFEST_PATH,
  });
}

const MEDIA_ON: ResolvedMediaConfig = {
  enabled: true,
  bucketBinding: 'MEDIA_BUCKET',
};

/** A runtime with media enabled (or off), for the media-targets projection cases. */
function mediaRuntime(assets: ResolvedMediaConfig): CairnRuntime {
  return { ...runtime(), mediaManifestPath: MEDIA_PATH, media: assets };
}

/** A stored-asset row, the media.json value shape; only slug/ext/contentType reach EditData. */
function mediaEntry(hash: string, slug: string): MediaEntry {
  return {
    hash,
    sha256: `${hash}-full-sha`,
    slug,
    displayName: slug,
    originalFilename: `${slug}.jpg`,
    alt: 'some alt',
    ext: 'jpg',
    contentType: 'image/jpeg',
    bytes: 1234,
    width: 800,
    height: 600,
    createdAt: '2026-06-15T00:00:00.000Z',
  };
}

function editEvent(id: string, search = '', env?: Record<string, unknown>) {
  return contentEvent({
    ...(env ? { env } : {}),
    url: `https://t.example/admin/posts/${id}${search}`,
    params: { concept: 'posts', id },
    editor: { email: 'e@t', displayName: 'E', role: 'editor', capability: 'editor' },
  });
}

/** Scripted editLoad fetch for the non-pending cases: 404 the pending-branch probe, then serve
 *  the entry and the manifest by path (null means a 404 for that read). */
function editFetch(entry: string | null, manifest: string | null = null) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.includes('/git/ref/')) return new Response('Not Found', { status: 404 });
    const body = url.includes('.cairn') ? manifest : entry;
    return body === null ? new Response('Not Found', { status: 404 }) : new Response(body, { status: 200 });
  }));
}

afterEach(() => {
  vi.restoreAllMocks();
  resetKeyHealthForTest();
});

describe('editLoad', () => {
  it('loads an existing file with parsed, form-ready frontmatter and body', async () => {
    editFetch('---\ntitle: Hello\ndate: 2026-05-01\n---\nThe body.');
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('2026-05-hello'));
    expect(data).toMatchObject({
      conceptId: 'posts', id: '2026-05-hello', label: 'Posts', title: 'Hello',
      body: 'The body.', isNew: false, flash: null,
    });
    expect(data.frontmatter.title).toBe('Hello');
    expect(data.frontmatter.date).toBe('2026-05-01');
    // No pending branch: the entry reads from main and is published by existence.
    expect(data.pending).toBe(false);
    expect(data.published).toBe(true);
  });

  it('round-trips a nested image frontmatter object rather than stringifying it', async () => {
    // The default form-value arm stringifies an object to '[object Object]', corrupting a hero on
    // open. The image arm must hand the object back as-is so the editor reads .src/.alt/.caption.
    const withImage = runtime();
    withImage.concepts[0].fields = [
      { type: 'text', name: 'title', label: 'Title', required: true },
      { type: 'image', name: 'image', label: 'Hero' },
    ];
    editFetch(
      serializeMarkdown(
        { title: 'Hello', image: { src: 'media:a.0123456789abcdef', alt: 'A ridge', caption: 'High up.' } },
        'The body.',
      ),
    );
    const routes = createContentRoutesInternal({ runtime: withImage });
    const data = await routes.editLoad(editEvent('2026-05-hello'));
    expect(data.frontmatter.image).toEqual({
      src: 'media:a.0123456789abcdef',
      alt: 'A ridge',
      caption: 'High up.',
    });

    // The form-value -> form -> decode loop is stable for the same object.
    const stored = data.frontmatter.image as { src: string; alt: string; caption?: string };
    const form = new FormData();
    form.set('image.src', stored.src);
    form.set('image.alt', stored.alt);
    if (stored.caption !== undefined) form.set('image.caption', stored.caption);
    const imageField = withImage.concepts[0].fields.filter((f) => f.type === 'image');
    expect(frontmatterFromForm(imageField, form)).toEqual({ image: stored });
  });

  it('returns a blank document for ?new=1 when the file is missing', async () => {
    editFetch(null);
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('2026-05-fresh', '?new=1'));
    expect(data.isNew).toBe(true);
    expect(data.body).toBe('');
    expect(data.title).toBe('2026-05-fresh');
    expect(data.pending).toBe(false);
    expect(data.published).toBe(false);
  });

  it('seeds the title from a create-dialog title param on a blank new doc', async () => {
    editFetch(null);
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('2026-05-fresh', '?new=1&title=Hello%20World'));
    expect(data.isNew).toBe(true);
    expect(data.title).toBe('Hello World');
    expect(data.frontmatter.title).toBe('Hello World');
  });

  it('lets a real (non-blank) parsed frontmatter title win over the seeded param', async () => {
    // Not new-blank: the file already exists, so the seeded param (were one present) must never
    // override a real read; editLoad only seeds when the doc is genuinely new.
    editFetch('---\ntitle: Real Title\n---\nThe body.');
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('2026-05-hello', '?title=Ignored'));
    expect(data.title).toBe('Real Title');
    expect(data.frontmatter.title).toBe('Real Title');
  });

  it('ignores a whitespace-only title param on a new doc, falling back to the id', async () => {
    editFetch(null);
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('2026-05-fresh', '?new=1&title=%20%20'));
    expect(data.title).toBe('2026-05-fresh');
  });

  it('seeds the date from a create-dialog date param on a blank new doc', async () => {
    editFetch(null);
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('2026-05-fresh', '?new=1&date=2026-05-20'));
    expect(data.isNew).toBe(true);
    expect(data.frontmatter.date).toBe('2026-05-20');
  });

  it('ignores a malformed date param on a new doc', async () => {
    editFetch(null);
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('2026-05-fresh', '?new=1&date=not-a-date'));
    expect(data.frontmatter.date).toBe('');
  });

  it('lets a real parsed frontmatter date win over the seeded date param', async () => {
    editFetch('---\ntitle: Real\ndate: 2026-01-01\n---\nThe body.');
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('2026-05-hello', '?date=2026-09-09'));
    expect(data.frontmatter.date).toBe('2026-01-01');
  });

  it('404s an unknown existing file that is not new', async () => {
    editFetch(null);
    const routes = createContentRoutesInternal({ runtime: runtime() });
    await expect(routes.editLoad(editEvent('missing'))).rejects.toMatchObject({ status: 404 });
  });

  it('rejects an invalid id with a 400', async () => {
    const routes = createContentRoutesInternal({ runtime: runtime() });
    await expect(routes.editLoad(editEvent('Bad Id!'))).rejects.toMatchObject({ status: 400 });
  });

  it('ships the runtime preview knob, and null when the adapter sets none', async () => {
    editFetch('---\ntitle: Hello\n---\nThe body.');
    const bare = createContentRoutesInternal({ runtime: runtime() });
    const without = await bare.editLoad(editEvent('2026-05-hello'));
    expect(without.preview).toBeNull();

    editFetch('---\ntitle: Hello\n---\nThe body.');
    const preview = { stylesheets: ['/assets/site.css'], containerClass: 'prose' };
    const styled = createContentRoutesInternal({ runtime: { ...runtime(), preview } });
    const data = await styled.editLoad(editEvent('2026-05-hello'));
    expect(data.preview).toEqual(preview);
  });

  it('resolves the concept byConcept preview override and never ships the byConcept map', async () => {
    editFetch('---\ntitle: Hello\n---\nThe body.');
    const preview = {
      stylesheets: ['/assets/site.css'],
      containerClass: 'page-measure',
      byConcept: { posts: { containerClass: 'post-module' } },
    };
    const routes = createContentRoutesInternal({ runtime: { ...runtime(), preview } });
    const data = await routes.editLoad(editEvent('2026-05-hello'));
    expect(data.preview).toEqual({
      stylesheets: ['/assets/site.css'],
      containerClass: 'post-module',
    });
    expect(data.preview).not.toHaveProperty('byConcept');
  });

  it('resolves no publish-actions when the site declares none (absent-config no-op)', async () => {
    editFetch('---\ntitle: Hello\n---\nThe body.');
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('2026-05-hello'));
    expect(data.publishActions).toEqual([]);
  });

  it('resolves a configured publish-action, templated with the concept and id', async () => {
    editFetch('---\ntitle: Hello\n---\nThe body.');
    const publishActions = [{ label: 'Share', href: '/admin/{concept}/{id}/share' }];
    const routes = createContentRoutesInternal({ runtime: { ...runtime(), publishActions } });
    const data = await routes.editLoad(editEvent('2026-05-hello'));
    expect(data.publishActions).toEqual([{ label: 'Share', href: '/admin/posts/2026-05-hello/share' }]);
  });

  it('drops a publish-action whose concepts filter excludes this entry\'s concept', async () => {
    editFetch('---\ntitle: Hello\n---\nThe body.');
    const withPages = runtime();
    withPages.concepts.push(postsConcept({ id: 'pages', label: 'Pages' }));
    const publishActions = [{ label: 'Announce', href: '/admin/team/announce?post={id}', concepts: ['pages'] }];
    const routes = createContentRoutesInternal({ runtime: { ...withPages, publishActions } });
    const data = await routes.editLoad(editEvent('2026-05-hello'));
    expect(data.publishActions).toEqual([]);
  });

  it('throws at construction on a publish-action with a blank href, rather than at render', () => {
    const publishActions = [{ label: 'Broken', href: '' }];
    expect(() => createContentRoutesInternal({ runtime: { ...runtime(), publishActions } })).toThrow(/href/);
  });

  it('leaves a concept without a byConcept entry on the top-level preview values', async () => {
    editFetch('---\ntitle: Hello\n---\nThe body.');
    const preview = {
      stylesheets: ['/assets/site.css'],
      containerClass: 'page-measure',
      byConcept: { pages: { containerClass: 'page-body' } },
    };
    const routes = createContentRoutesInternal({ runtime: { ...runtime(), preview } });
    const data = await routes.editLoad(editEvent('2026-05-hello'));
    expect(data.preview).toEqual({
      stylesheets: ['/assets/site.css'],
      containerClass: 'page-measure',
    });
  });

  it('keeps the top-level value when an override key is present but undefined', async () => {
    editFetch('---\ntitle: Hello\n---\nThe body.');
    const preview = {
      stylesheets: ['/assets/site.css'],
      containerClass: 'page-measure',
      byConcept: { posts: { containerClass: undefined } },
    };
    const routes = createContentRoutesInternal({ runtime: { ...runtime(), preview } });
    const data = await routes.editLoad(editEvent('2026-05-hello'));
    expect(data.preview?.containerClass).toBe('page-measure');
  });

  it('ships the manifest link targets, and an empty list when the manifest is missing', async () => {
    const manifest = formatManifest({
      version: 1,
      entries: [{ id: 'about', concept: 'pages', title: 'About', permalink: '/about', draft: false, links: [] }],
    });
    editFetch('---\ntitle: Hello\n---\nThe body.', manifest);
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const withManifest = await routes.editLoad(editEvent('2026-05-hello'));
    expect(withManifest.linkTargets).toContainEqual({
      concept: 'pages', id: 'about', permalink: '/about', title: 'About', date: undefined, draft: false,
    });

    editFetch('---\ntitle: Hello\n---\nThe body.');
    const withoutManifest = await routes.editLoad(editEvent('2026-05-hello'));
    expect(withoutManifest.linkTargets).toEqual([]);
  });

  it('offers a custom entry to the link picker and the preview targets', async () => {
    const base = runtime();
    const rt: CairnRuntime = {
      ...base,
      concepts: [
        ...base.concepts,
        postsConcept({ id: 'events', dir: 'src/content/events', routing: routingRule({ siteServed: true }), permalink: '/events/:slug' }),
        postsConcept({ id: 'snippets', dir: 'src/content/snippets', routing: routingRule({ routable: false }), permalink: '/snippets/:slug' }),
      ],
    };
    const manifest = {
      version: 1 as const,
      entries: [
        { id: 'spring-regatta', concept: 'events', title: 'Spring Regatta', permalink: '/events/spring-regatta', draft: false, links: [] },
        { id: 'note', concept: 'snippets', title: 'Note', permalink: '/snippets/note', draft: false, links: [] },
      ],
    };
    const event = { concept: 'events', id: 'spring-regatta', permalink: '/events/spring-regatta', title: 'Spring Regatta', date: undefined, draft: false };
    editFetch('---\ntitle: Hello\n---\nThe body.', formatManifest(manifest));
    const picker = await createContentRoutesInternal({ runtime: rt }).editLoad(editEvent('2026-05-hello'));
    expect(picker.linkTargets).toEqual([event]);
    // The public preview reads its link targets through the same function.
    const preview = await readRenderTargets(rt, backend, manifest, 'posts');
    expect(preview.linkTargets).toEqual([event]);
  });

  it('ships the entry inbound links for the delete guard', async () => {
    // A manifest where post 'b' links to the post '2026-05-hello' being edited.
    const manifest = formatManifest({
      version: 1,
      entries: [
        { id: '2026-05-hello', concept: 'posts', title: 'Hello', permalink: '/posts/hello', draft: false, links: [] },
        { id: '2026-05-b', concept: 'posts', title: 'Post B', permalink: '/posts/b', draft: false, links: [{ concept: 'posts', id: '2026-05-hello' }] },
      ],
    });
    editFetch('---\ntitle: Hello\n---\nx', manifest);
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('2026-05-hello'));
    expect(data.inboundLinks).toEqual([{ concept: 'posts', id: '2026-05-b', title: 'Post B', permalink: '/posts/b' }]);
  });

  it('ships the current slug for the rename dialog', async () => {
    // The posts concept uses a day prefix, so 2026-05-01-hello strips to the slug hello.
    editFetch('---\ntitle: Hello\n---\nx');
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('2026-05-01-hello'));
    expect(data.slug).toBe('hello');
  });

  it('ships the full address for the edit screen and the rename dialog', async () => {
    // The posts concept's pattern is /posts/:slug, so the address carries the concept's prefix,
    // never a bare slash and slug.
    editFetch('---\ntitle: Hello\ndate: 2026-05-01\n---\nx');
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('2026-05-01-hello'));
    expect(data.address).toBe('/posts/hello');
  });

  it('ships no address when a dated pattern meets an entry with no date', async () => {
    // The edit screen still opens; the address waits for a date instead of failing the load.
    editFetch('---\ntitle: Hello\n---\nx');
    const dated = runtime();
    dated.concepts[0] = { ...dated.concepts[0]!, permalink: '/:year/:slug' };
    const routes = createContentRoutesInternal({ runtime: dated });
    const data = await routes.editLoad(editEvent('2026-05-01-hello'));
    expect(data.address).toBeNull();
    expect(data.slug).toBe('hello');
  });

  it('a crafted ?error= renders nothing at all', async () => {
    editFetch('---\ntitle: Hi\n---\nx');
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('hi', '?saved=1&error=Nope'));
    expect(data.flash).toBe('saved');
    expect(data).not.toHaveProperty('error');
  });

  it.each([
    ['?saved=1', 'saved'],
    ['?renamed=1', 'renamed'],
    ['?published=1', 'published'],
    ['?discarded=1', 'discarded'],
    ['', null],
    ['?saved=0', null],
  ] as const)('reads the flash from the query %j', async (query, flash) => {
    editFetch('---\ntitle: Hi\n---\nx');
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('hi', query));
    expect(data.flash).toBe(flash);
  });

  it('settles on one flash when a hand-typed query carries two', async () => {
    editFetch('---\ntitle: Hi\n---\nx');
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('hi', '?renamed=1&saved=1'));
    expect(data.flash).toBe('saved');
  });
});

describe('editLoad with a pending branch', () => {
  const ENTRY_PATH = 'src/content/posts/2026-05-hello.md';

  it('reads a published-and-edited entry from its branch and the manifest from main', async () => {
    const manifest = formatManifest({
      version: 1,
      entries: [{ id: 'about', concept: 'pages', title: 'About', permalink: '/about', draft: false, links: [] }],
    });
    const gh = new GithubDouble({
      main: { [ENTRY_PATH]: '---\ntitle: Live\n---\nLive body.', [MANIFEST_PATH]: manifest },
      'cairn/posts/2026-05-hello': { [ENTRY_PATH]: '---\ntitle: Edited\n---\nBranch body.' },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('2026-05-hello'));
    expect(data.pending).toBe(true);
    expect(data.published).toBe(true);
    expect(data.body).toBe('Branch body.');
    expect(data.title).toBe('Edited');
    // Link targets come from main's manifest even while the entry reads from its branch.
    expect(data.linkTargets.map((t) => t.id)).toEqual(['about']);
  });

  it('marks a never-published entry pending and unpublished, reading its branch', async () => {
    const gh = new GithubDouble({
      main: {},
      'cairn/posts/2026-05-fresh': { 'src/content/posts/2026-05-fresh.md': '---\ntitle: Fresh\n---\nNew body.' },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('2026-05-fresh'));
    expect(data.pending).toBe(true);
    expect(data.published).toBe(false);
    expect(data.body).toBe('New body.');
    expect(data.title).toBe('Fresh');
  });

  it('prefills a fresh entry from a date field default of "today"', async () => {
    const withDefault = runtime();
    withDefault.concepts[0].schema = defineFieldset({
      title: fields.text({ label: 'Title', required: true }),
      date: fields.date({ label: 'Date', default: 'today' }),
    });
    withDefault.concepts[0].fields = [
      { type: 'text', name: 'title', label: 'Title', required: true },
      { type: 'date', name: 'date', label: 'Date', default: 'today' },
    ];
    editFetch(null);
    const routes = createContentRoutesInternal({ runtime: withDefault });
    const data = await routes.editLoad(editEvent('2026-05-fresh', '?new=1'));
    const today = new Date().toISOString().slice(0, 10);
    expect(data.frontmatter.date).toBe(today);
  });
});

describe('editLoad address-collision advisory', () => {
  // A pages concept with an undated permalink, so two entries can resolve to the same /about.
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
          schema: defineFieldset({ title: fields.text({ label: 'Title', required: true }) }),
          summaryFields: [],
          validate: () => ({ ok: true as const, data: {} }),
        },
      ],
    };
  }

  function pagesEvent(id: string, search = '') {
    return contentEvent({
      url: `https://t.example/admin/pages/${id}${search}`,
      params: { concept: 'pages', id },
      editor: { email: 'e@t', displayName: 'E', role: 'editor', capability: 'editor' },
    });
  }

  it('warns when a different entry already resolves to the same address', async () => {
    // A published entry id "about" sits at /about in the manifest. A different published entry
    // "welcome" is manually configured to the same /about, so the edited "about" collides with it.
    const manifest = formatManifest({
      version: 1,
      entries: [
        { id: 'about', concept: 'pages', title: 'About', permalink: '/about', draft: false, links: [] },
        { id: 'welcome', concept: 'pages', title: 'Welcome', permalink: '/about', draft: false, links: [] },
      ],
    });
    const gh = new GithubDouble({
      main: {
        'src/content/pages/about.md': '---\ntitle: About\n---\nLive.',
        'src/content/pages/welcome.md': '---\ntitle: Welcome\n---\nHi.',
        [MANIFEST_PATH]: manifest,
      },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: pagesRuntime() });
    const data = await routes.editLoad(pagesEvent('about'));
    expect(data.advisories).toHaveLength(1);
    const notice = data.advisories[0];
    expect(notice.kind).toBe('address-collision');
    expect(notice.severity).toBe('warn');
    expect(notice.message).toContain('/about');
    expect(notice.actions?.[0].href).toBe('/admin/pages/welcome');
  });

  it('returns an empty advisory list when the address is free', async () => {
    const manifest = formatManifest({
      version: 1,
      entries: [{ id: 'about', concept: 'pages', title: 'About', permalink: '/about', draft: false, links: [] }],
    });
    const gh = new GithubDouble({
      main: {
        'src/content/pages/about.md': '---\ntitle: About\n---\nLive.',
        'src/content/pages/contact.md': '---\ntitle: Contact\n---\nReach us.',
        [MANIFEST_PATH]: manifest,
      },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: pagesRuntime() });
    const data = await routes.editLoad(pagesEvent('contact'));
    expect(data.advisories).toEqual([]);
  });

  it('does not warn when the holder is a draft', async () => {
    const gh = new GithubDouble({
      main: {
        'src/content/pages/about.md': '---\ntitle: About\n---\nLive.',
        [MANIFEST_PATH]: formatManifest({
          version: 1,
          entries: [
            { id: 'about', concept: 'pages', title: 'About', permalink: '/about', draft: false, links: [] },
            { id: 'welcome', concept: 'pages', title: 'Welcome', permalink: '/about', draft: true, links: [] },
          ],
        }),
      },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: pagesRuntime() });
    const data = await routes.editLoad(pagesEvent('about'));
    expect(data.advisories).toEqual([]);
  });

  it('does not warn when this entry is itself a draft', async () => {
    const gh = new GithubDouble({
      main: {
        'src/content/pages/about.md': '---\ntitle: About\ndraft: true\n---\nWip.',
        [MANIFEST_PATH]: formatManifest({
          version: 1,
          entries: [
            { id: 'about', concept: 'pages', title: 'About', permalink: '/about', draft: true, links: [] },
            { id: 'welcome', concept: 'pages', title: 'Welcome', permalink: '/about', draft: false, links: [] },
          ],
        }),
      },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: pagesRuntime() });
    const data = await routes.editLoad(pagesEvent('about'));
    expect(data.advisories).toEqual([]);
  });

  it('does not warn for a collision that lives only on a sibling branch', async () => {
    // The edited post 2026-01-15-hello resolves to /posts/hello. A sibling cairn/* branch holds
    // 2026-02-20-hello, which resolves to the same /posts/hello (the slug strips the YYYY-MM-DD-
    // prefix), but it is absent from the manifest, so it holds no live address and is no build fault.
    const manifest = formatManifest({
      version: 1,
      entries: [
        { id: '2026-01-15-hello', concept: 'posts', title: 'Hello', permalink: '/posts/hello', draft: false, links: [] },
      ],
    });
    const gh = new GithubDouble({
      main: {
        'src/content/posts/2026-01-15-hello.md': '---\ntitle: Hello\ndate: 2026-01-15\n---\nLive.',
        [MANIFEST_PATH]: manifest,
      },
      'cairn/posts/2026-02-20-hello': {
        'src/content/posts/2026-02-20-hello.md': '---\ntitle: Hello again\ndate: 2026-02-20\n---\nPending.',
      },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const data = await routes.editLoad(editEvent('2026-01-15-hello'));
    expect(data.advisories).toEqual([]);
  });
});

describe('editLoad media targets', () => {
  const ENTRY_PATH = 'src/content/posts/2026-05-hello.md';

  function readsOf(gh: GithubDouble, path: string): number {
    return gh.calls.filter((c) => c.method === 'GET' && c.url.includes(`/contents/${path}`)).length;
  }

  it('reads the media manifest and projects it to slug/ext/contentType per hash', async () => {
    const media = serializeMediaManifest({
      a1b2c3d4e5f60718: mediaEntry('a1b2c3d4e5f60718', 'sunset'),
    });
    const gh = new GithubDouble({
      main: { [ENTRY_PATH]: '---\ntitle: Hello\n---\nx', [MEDIA_PATH]: media },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: mediaRuntime(MEDIA_ON) });
    const data = await routes.editLoad(editEvent('2026-05-hello'));

    // The default-branch media.json was read.
    expect(readsOf(gh, MEDIA_PATH)).toBe(1);
    // Only the three resolver fields ride; no other MediaEntry key leaks.
    expect(data.mediaTargets).toEqual({
      a1b2c3d4e5f60718: { slug: 'sunset', ext: 'jpg', contentType: 'image/jpeg' },
    });
    expect(data.mediaTargets.a1b2c3d4e5f60718).not.toHaveProperty('alt');
    expect(data.mediaTargets.a1b2c3d4e5f60718).not.toHaveProperty('hash');
  });

  it('projects the full human layer to mediaLibrary from the same read', async () => {
    const media = serializeMediaManifest({
      a1b2c3d4e5f60718: mediaEntry('a1b2c3d4e5f60718', 'sunset'),
    });
    const gh = new GithubDouble({
      main: { [ENTRY_PATH]: '---\ntitle: Hello\n---\nx', [MEDIA_PATH]: media },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: mediaRuntime(MEDIA_ON) });
    const data = await routes.editLoad(editEvent('2026-05-hello'));

    // One read serves both projections.
    expect(readsOf(gh, MEDIA_PATH)).toBe(1);
    // The picker's human layer rides keyed by hash, the hash duplicated into the value.
    expect(data.mediaLibrary).toEqual({
      a1b2c3d4e5f60718: {
        hash: 'a1b2c3d4e5f60718',
        slug: 'sunset',
        ext: 'jpg',
        contentType: 'image/jpeg',
        displayName: 'sunset',
        alt: 'some alt',
        width: 800,
        height: 600,
        bytes: 1234,
        createdAt: '2026-06-15T00:00:00.000Z',
      },
    });
  });

  it('carries the human layer in mediaLibrary, not just the resolver triple', async () => {
    const media = serializeMediaManifest({
      a1b2c3d4e5f60718: mediaEntry('a1b2c3d4e5f60718', 'sunset'),
    });
    const gh = new GithubDouble({
      main: { [ENTRY_PATH]: '---\ntitle: Hello\n---\nx', [MEDIA_PATH]: media },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: mediaRuntime(MEDIA_ON) });
    const data = await routes.editLoad(editEvent('2026-05-hello'));

    const row = data.mediaLibrary.a1b2c3d4e5f60718;
    expect(row.displayName).toBe('sunset');
    expect(row.alt).toBe('some alt');
    expect(row.width).toBe(800);
    expect(row.height).toBe(600);
    expect(row.bytes).toBe(1234);
  });

  it('degrades a thrown media read to an empty projection without throwing the edit', async () => {
    const gh = new GithubDouble({ main: { [ENTRY_PATH]: '---\ntitle: Hello\n---\nx' } });
    gh.install();
    // Reject the media-path read; the other reads stay as the double serves them.
    const handle = globalThis.fetch as unknown as { getMockImplementation(): (i: string) => Promise<Response> };
    const inner = handle.getMockImplementation();
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request, init?: RequestInit) => {
        const url = String(input instanceof Request ? input.url : input);
        if (url.includes(`/contents/${MEDIA_PATH}`)) return Promise.reject(new Error('media read boom'));
        return inner(url);
      }),
    );
    const routes = createContentRoutesInternal({ runtime: mediaRuntime(MEDIA_ON) });
    const data = await routes.editLoad(editEvent('2026-05-hello'));
    expect(data.mediaTargets).toEqual({});
    expect(data.mediaLibrary).toEqual({});
    expect(data.body).toBe('x');
  });

  it('issues no media read and projects empty when media is disabled', async () => {
    const gh = new GithubDouble({
      main: { [ENTRY_PATH]: '---\ntitle: Hello\n---\nx', [MEDIA_PATH]: serializeMediaManifest({}) },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: mediaRuntime({ enabled: false }) });
    const data = await routes.editLoad(editEvent('2026-05-hello'));
    expect(readsOf(gh, MEDIA_PATH)).toBe(0);
    expect(data.mediaTargets).toEqual({});
    expect(data.mediaLibrary).toEqual({});
  });
});

describe('editLoad taxonomy enforcement', () => {
  const ENTRY_PATH = 'src/content/posts/2026-05-hello.md';

  /** A runtime whose `posts` concept marks a `topics` taxonomy multiselect, with the given
   *  vocabulary. The entry the test loads carries `topics: ['a', 'legacy']`, so `legacy` is the
   *  orphan (in the entry, not the vocabulary). */
  function taxonomyRuntime(vocabulary: { value: string; label: string }[]): CairnRuntime {
    return {
      ...runtime(),
      concepts: [
        postsConcept({
          fields: [
            { type: 'text', name: 'title', label: 'Title', required: true },
            { type: 'multiselect', name: 'topics', label: 'Topics', taxonomy: true, creatable: true },
          ],
          validate: (fm) => ({ ok: true as const, data: fm }),
        }),
      ],
      vocabulary,
    };
  }

  function topicsField(data: EditData) {
    return data.fields.find((f) => f.name === 'topics') as
      | { type: string; name: string; options?: readonly string[]; creatable?: boolean }
      | undefined;
  }

  it('closes the taxonomy field and flags the orphan when the site configures a vocabulary', async () => {
    const gh = new GithubDouble({
      main: { [ENTRY_PATH]: '---\ntitle: Hello\ntopics:\n  - a\n  - legacy\n---\nThe body.' },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: taxonomyRuntime([{ value: 'a', label: 'A' }]) });
    const data = await routes.editLoad(editEvent('2026-05-hello'));
    const topics = topicsField(data);
    // The closed picker: options = vocabulary union orphan, creatable false.
    expect(topics?.creatable).toBe(false);
    expect(topics?.options).toEqual(['a', 'legacy']);
    // The orphan set is the prior tag that is not in the vocabulary.
    expect(data.orphanTags).toEqual(['legacy']);
    // The closed field also drives the form values the picker checks against.
    expect(data.frontmatter.topics).toEqual(['a', 'legacy']);
  });

  it('keeps the bare open field and no orphans when the vocabulary is empty (opt-in fallback)', async () => {
    const gh = new GithubDouble({
      main: { [ENTRY_PATH]: '---\ntitle: Hello\ntopics:\n  - a\n  - legacy\n---\nThe body.' },
    });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: taxonomyRuntime([]) });
    const data = await routes.editLoad(editEvent('2026-05-hello'));
    const topics = topicsField(data);
    // The open creatable multiselect is unchanged: no options injected, creatable stays true.
    expect(topics?.creatable).toBe(true);
    expect(topics?.options).toBeUndefined();
    expect(data.orphanTags).toEqual([]);
  });
});

describe('editLoad tidy projection: truthful visibility on a cached-unhealthy key (Task 5)', () => {
  const KEY = { ANTHROPIC_API_KEY: 'sk-test' };

  function tidyRuntime(): CairnRuntime {
    return { ...runtime(), tidy: { enabled: true, model: 'claude-sonnet-4-6', conventions: {} } };
  }

  it('reads enabled when tidy is on and the key-health cache is clean', async () => {
    editFetch('---\ntitle: Hello\n---\nThe body.');
    const routes = createContentRoutesInternal({ runtime: tidyRuntime() });
    const data = await routes.editLoad(editEvent('2026-05-hello', '', KEY));
    expect(data.tidy.enabled).toBe(true);
  });

  it('hides the Tidy control when tidy is on but no key is bound', async () => {
    editFetch('---\ntitle: Hello\n---\nThe body.');
    const routes = createContentRoutesInternal({ runtime: tidyRuntime() });
    const data = await routes.editLoad(editEvent('2026-05-hello'));
    expect(data.tidy.enabled).toBe(false);
  });

  it('hides the Tidy control when the cache says the key is unhealthy', async () => {
    editFetch('---\ntitle: Hello\n---\nThe body.');
    markKeyUnhealthy();
    const routes = createContentRoutesInternal({ runtime: tidyRuntime() });
    const data = await routes.editLoad(editEvent('2026-05-hello', '', KEY));
    expect(data.tidy.enabled).toBe(false);
  });

  it("shows the control again once the unhealthy mark's TTL has passed", async () => {
    editFetch('---\ntitle: Hello\n---\nThe body.');
    markKeyUnhealthy(0);
    vi.useFakeTimers();
    vi.setSystemTime(11 * 60 * 1000);
    const routes = createContentRoutesInternal({ runtime: tidyRuntime() });
    const data = await routes.editLoad(editEvent('2026-05-hello', '', KEY));
    vi.useRealTimers();
    expect(data.tidy.enabled).toBe(true);
  });
});
