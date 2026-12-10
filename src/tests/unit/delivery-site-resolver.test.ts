import { describe, it, expect, vi } from 'vitest';
import { buildSiteResolver, resolveReferences, createFragmentResolver } from '../../lib/delivery/site-resolver.js';
import { createContentIndex } from '../../lib/delivery/content-index.js';
import { normalizeConcepts } from '../../lib/content/concepts.js';
import { fields } from '../../lib/content/fields.js';

const [posts] = normalizeConcepts({
  posts: {
    dir: 'p',
    routing: 'dated',
    permalink: '/:year/:month/:day/:slug',
    datePrefix: 'day',
    fields: { date: fields.date({ label: 'Date' }) },
  },
});
const [pages] = normalizeConcepts({ pages: { dir: 'g', fields: {} } });

function site() {
  return buildSiteResolver([
    { descriptor: posts, index: createContentIndex([{ path: '/p/2026-05-31-snowball.md', raw: '---\ntitle: S\ndate: 2026-05-31\n---\n\nPost body.' }], posts) },
    { descriptor: pages, index: createContentIndex([{ path: '/g/about.md', raw: '---\ntitle: About\n---\n\nPage body.' }], pages) },
  ]);
}

describe('buildSiteResolver', () => {
  it('resolves a dated Posts URL and a flat Pages URL through one byPermalink', () => {
    const s = site();
    expect(s.byPermalink('/2026/05/31/snowball')?.body.trim()).toBe('Post body.');
    expect(s.byPermalink('/about')?.body.trim()).toBe('Page body.');
  });

  it('normalizes a trailing slash', () => {
    expect(site().byPermalink('/about/')?.id).toBe('about');
  });

  it('returns undefined for an unmatched path', () => {
    expect(site().byPermalink('/nope')).toBeUndefined();
  });

  it('enumerates every entry path across concepts for prerender, without a leading slash', () => {
    expect(site().paths().map((e) => e.path).sort()).toEqual(['2026/05/31/snowball', 'about']);
  });

  it('exposes a concept index for per-concept loaders', () => {
    expect(site().concept('posts')?.all()[0].id).toBe('2026-05-31-snowball');
  });

  it('resolves reference and array(reference) edges to their target identities across concepts', () => {
    // A posts entry whose frontmatter holds `author: jane-doe` (a PAGES entry) and
    // `related: [a-post]` (another POST). A per-concept index cannot reach the pages entry from
    // the posts index; the cross-concept resolver can, which is the whole point of this layer.
    const [postsRef, pagesRef] = normalizeConcepts({
      posts: {
        dir: 'p',
        routing: 'dated',
        permalink: '/:slug',
        datePrefix: 'day',
        fields: {
          author: fields.reference({ concept: 'pages', label: 'Author' }),
          related: fields.array({ item: fields.reference({ concept: 'posts', label: 'Related post' }), label: 'Related' }),
        },
      },
      pages: { dir: 'g', fields: {} },
    });
    const s = buildSiteResolver([
      {
        descriptor: postsRef,
        index: createContentIndex(
          [
            { path: '/p/the-edit.md', raw: '---\ntitle: The Edit\ndate: 2026-05-31\nauthor: jane-doe\nrelated:\n  - a-post\n---\n\nBody.' },
            { path: '/p/a-post.md', raw: '---\ntitle: A Post\ndate: 2026-05-30\n---\n\nA post body.' },
          ],
          postsRef,
        ),
      },
      {
        descriptor: pagesRef,
        index: createContentIndex([{ path: '/g/jane-doe.md', raw: '---\ntitle: Jane Doe\n---\n\nAuthor page.' }], pagesRef),
      },
    ]);

    const resolved = resolveReferences(s, postsRef, { author: 'jane-doe', related: ['a-post'] });

    expect(resolved.author).toEqual({
      id: 'jane-doe',
      concept: 'pages',
      title: 'Jane Doe',
      permalink: '/jane-doe',
      excerpt: 'Author page.',
    });
    expect(resolved.related).toEqual([
      { id: 'a-post', concept: 'posts', title: 'A Post', permalink: '/a-post', excerpt: 'A post body.' },
    ]);
    expect(resolved.author).not.toHaveProperty('summary');
  });

  it('drops an unresolved reference id, leaving the array in target order', () => {
    const [postsRef, pagesRef] = normalizeConcepts({
      posts: {
        dir: 'p',
        routing: 'dated',
        permalink: '/:slug',
        datePrefix: 'day',
        fields: {
          author: fields.reference({ concept: 'pages', label: 'Author' }),
          related: fields.array({ item: fields.reference({ concept: 'posts', label: 'Related post' }), label: 'Related' }),
        },
      },
      pages: { dir: 'g', fields: {} },
    });
    const s = buildSiteResolver([
      {
        descriptor: postsRef,
        index: createContentIndex(
          [{ path: '/p/a-post.md', raw: '---\ntitle: A Post\ndate: 2026-05-30\n---\n\nA post body.' }],
          postsRef,
        ),
      },
      {
        descriptor: pagesRef,
        index: createContentIndex([], pagesRef),
      },
    ]);

    // `jane-doe` is mid-flight (no pages entry yet); the build gate fails a true dangling, so an
    // unresolved id here is dropped rather than thrown.
    const resolved = resolveReferences(s, postsRef, { author: 'jane-doe', related: ['a-post', 'ghost-post'] });

    expect(resolved.author).toBeUndefined();
    expect(resolved.related).toEqual([
      { id: 'a-post', concept: 'posts', title: 'A Post', permalink: '/a-post', excerpt: 'A post body.' },
    ]);
  });

  it('drops a reference whose target entry is a draft', () => {
    const [postsRef, pagesRef] = normalizeConcepts({
      posts: {
        dir: 'p',
        routing: 'dated',
        permalink: '/:slug',
        datePrefix: 'day',
        fields: { author: fields.reference({ concept: 'pages', label: 'Author' }) },
      },
      pages: { dir: 'g', fields: {} },
    });
    const s = buildSiteResolver([
      { descriptor: postsRef, index: createContentIndex([], postsRef) },
      {
        descriptor: pagesRef,
        index: createContentIndex(
          [
            { path: '/g/jane-doe.md', raw: '---\ntitle: Jane\ndraft: true\n---\n\nBio.' },
            { path: '/g/sam.md', raw: '---\ntitle: Sam\n---\n\nBio.' },
          ],
          pagesRef,
        ),
      },
    ]);

    expect(resolveReferences(s, postsRef, { author: 'jane-doe' }).author).toBeUndefined();
    expect(resolveReferences(s, postsRef, { author: 'sam' }).author).toMatchObject({ id: 'sam' });
  });

  // The routable gate (Fragments Task 1): a non-routable ('embedded') concept's entries stay
  // readable in-process through site.concept(), but never surface through the public union.
  it('excludes a non-routable concept from byPermalink and entries(), while concept() still reaches its body', () => {
    const [fragments] = normalizeConcepts({
      fragments: {
        dir: 'f',
        routing: 'embedded',
        fields: { title: fields.text({ label: 'Title' }) },
      },
    });
    const s = buildSiteResolver([
      { descriptor: pages, index: createContentIndex([{ path: '/g/about.md', raw: '---\ntitle: About\n---\n\nPage body.' }], pages) },
      {
        descriptor: fragments,
        index: createContentIndex([{ path: '/f/address.md', raw: '---\ntitle: Address\n---\n\nFragment body.' }], fragments),
      },
    ]);

    expect(s.byPermalink('/fragments/address')).toBeUndefined();
    expect(s.paths().map((e) => e.path).sort()).toEqual(['about']);
    expect(s.concept('fragments')?.byId('address')?.body.trim()).toBe('Fragment body.');
    // all() feeds the site-wide sitemap, so the gate has to cover enumeration as well as
    // resolution. A fragment listed here would advertise a permalink byPermalink refuses above.
    expect(s.all().map((e) => e.permalink).sort()).toEqual(['/about']);
  });

  it('throws on a permalink collision across concepts, naming both ids', () => {
    const [p2] = normalizeConcepts({ pages: { dir: 'g', permalink: '/dup', fields: {} } });
    const [q2] = normalizeConcepts({
      posts: { dir: 'p', routing: 'dated', permalink: '/dup', fields: {} },
    });
    expect(() =>
      buildSiteResolver([
        { descriptor: p2, index: createContentIndex([{ path: '/g/a.md', raw: '---\ntitle: A\n---\n' }], p2) },
        { descriptor: q2, index: createContentIndex([{ path: '/p/b.md', raw: '---\ntitle: B\ndate: 2026-01-01\n---\n' }], q2) },
      ]),
    ).toThrow(/dup/);
  });

  it('indexes a custom kind at its permalink and leaves it out of paths()', () => {
    const [events] = normalizeConcepts({ events: { dir: 'e', routing: 'custom', fields: {} } });
    const s = buildSiteResolver([
      { descriptor: events, index: createContentIndex([{ path: '/e/spring-regatta.md', raw: '---\ntitle: Spring Regatta\n---\n\nRace day.' }], events) },
      { descriptor: pages, index: createContentIndex([{ path: '/g/about.md', raw: '---\ntitle: About\n---\n\nPage body.' }], pages) },
    ]);
    expect(s.byPermalink('/events/spring-regatta')?.id).toBe('spring-regatta');
    expect(s.paths()).toEqual([{ path: 'about' }]);
    expect(s.siteServed('events')).toBe(true);
    expect(s.siteServed('pages')).toBe(false);
    expect(s.routable('events')).toBe(true);
  });

  it('refuses a custom entry and a page that resolve to one address', () => {
    const [clash] = normalizeConcepts({ events: { dir: 'e', routing: 'custom', permalink: '/:slug', fields: {} } });
    expect(() =>
      buildSiteResolver([
        { descriptor: pages, index: createContentIndex([{ path: '/g/about.md', raw: '---\ntitle: About\n---\n\nP.' }], pages) },
        { descriptor: clash, index: createContentIndex([{ path: '/e/about.md', raw: '---\ntitle: A\n---\n\nE.' }], clash) },
      ]),
    ).toThrow(/permalink "\/about" resolves to both/);
  });
});

describe('createFragmentResolver', () => {
  const [fragments] = normalizeConcepts({
    fragments: {
      dir: 'f',
      routing: 'embedded',
      fields: { title: fields.text({ label: 'Title' }) },
    },
  });

  it('returns the raw markdown body for a published fragment', () => {
    const s = buildSiteResolver([
      { descriptor: fragments, index: createContentIndex([{ path: '/f/address.md', raw: '---\ntitle: Address\n---\n\nFragment body.' }], fragments) },
    ]);
    const resolve = createFragmentResolver(s);
    expect(resolve('address')?.trim()).toBe('Fragment body.');
  });

  it('throws an id-naming message on an unknown fragment id', () => {
    const s = buildSiteResolver([
      { descriptor: fragments, index: createContentIndex([{ path: '/f/address.md', raw: '---\ntitle: Address\n---\n\nFragment body.' }], fragments) },
    ]);
    const resolve = createFragmentResolver(s);
    expect(() => resolve('missing')).toThrow(/missing/);
  });

  it('throws when the site declares no fragments concept', () => {
    const s = buildSiteResolver([
      { descriptor: pages, index: createContentIndex([{ path: '/g/about.md', raw: '---\ntitle: About\n---\n\nAbout body.' }], pages) },
    ]);
    const resolve = createFragmentResolver(s);
    expect(() => resolve('address')).toThrow(/address/);
    expect(() => resolve('address')).toThrow(/declares none/);
  });

  it('keeps the unknown-id message distinct from the no-concept message', () => {
    const s = buildSiteResolver([
      { descriptor: fragments, index: createContentIndex([], fragments) },
    ]);
    expect(() => createFragmentResolver(s)('address')).toThrow(/fragment "address" not found/);
  });
});

