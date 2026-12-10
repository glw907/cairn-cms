import { describe, it, expect } from 'vitest';
import { buildSitemapView } from '../../lib/delivery/views.js';
import { createContentIndex, fromGlob } from '../../lib/delivery/content-index.js';
import { buildSiteResolver } from '../../lib/delivery/site-resolver.js';
import type { ConceptIndex } from '../../lib/delivery/site-resolver.js';
import { normalizeConcepts } from '../../lib/content/concepts.js';
import { fields } from '../../lib/content/fields.js';
import type { ConceptDescriptor } from '../../lib/content/types.js';

const ORIGIN = 'https://example.com';

const descriptors = normalizeConcepts({
  posts: {
    dir: 'posts',
    routing: 'dated',
    fields: {
      title: fields.text({ label: 'Title' }),
      date: fields.date({ label: 'Date' }),
      topics: fields.multiselect({ label: 'Topics', taxonomy: true }),
    },
  },
  pages: {
    dir: 'pages',
    routing: 'page',
    fields: {
      title: fields.text({ label: 'Title' }),
    },
  },
  fragments: {
    dir: 'fragments',
    routing: 'embedded',
    fields: {
      title: fields.text({ label: 'Title' }),
    },
  },
});

function indexFor(descriptor: ConceptDescriptor, record: Record<string, string>): ConceptIndex {
  return { descriptor, index: createContentIndex(fromGlob(record), descriptor) };
}

function site() {
  const concepts: ConceptIndex[] = [
    indexFor(descriptors[0], {
      '/src/content/posts/hello.md': '---\ntitle: Hello\ndate: 2026-05-09\ntopics: [svelte, kit]\n---\n\nA post body.',
    }),
    indexFor(descriptors[1], {
      '/src/content/pages/about.md': '---\ntitle: About\n---\n\nAbout body.',
    }),
    indexFor(descriptors[2], {
      '/src/content/fragments/snippet.md': '---\ntitle: Snippet\n---\n\nFragment body.',
    }),
  ];
  return buildSiteResolver(concepts);
}

describe('buildSitemapView', () => {
  it('returns the routable concept URLs (feed and page) but not the embedded concept', () => {
    const urls = buildSitemapView(site(), descriptors, ORIGIN);
    expect(urls.map((u) => u.loc).sort()).toEqual([
      'https://example.com/about',
      'https://example.com/posts/hello',
    ]);
    expect(urls.some((u) => u.loc.includes('snippet'))).toBe(false);
  });

  it('sets lastmod from the entry date', () => {
    const urls = buildSitemapView(site(), descriptors, ORIGIN);
    const post = urls.find((u) => u.loc.endsWith('/posts/hello'));
    expect(post?.lastmod).toBe('2026-05-09');
  });

  it('prepends the origin-anchored extraRoutes, with no lastmod, ahead of the concept urls', () => {
    const urls = buildSitemapView(site(), descriptors, ORIGIN, ['/', '/archives']);
    expect(urls.slice(0, 2)).toEqual([
      { loc: 'https://example.com/' },
      { loc: 'https://example.com/archives' },
    ]);
    expect(urls.map((u) => u.loc).sort()).toEqual(
      ['https://example.com/', 'https://example.com/about', 'https://example.com/archives', 'https://example.com/posts/hello'].sort(),
    );
  });

  it('defaults extraRoutes to none', () => {
    const urls = buildSitemapView(site(), descriptors, ORIGIN);
    expect(urls.map((u) => u.loc).sort()).toEqual([
      'https://example.com/about',
      'https://example.com/posts/hello',
    ]);
  });

  it('lists a custom entry in the sitemap', () => {
    const [events] = normalizeConcepts({ events: { dir: 'events', routing: 'custom', fields: { title: fields.text({ label: 'Title' }) } } });
    const s = buildSiteResolver([
      indexFor(events, { '/src/content/events/spring-regatta.md': '---\ntitle: Spring Regatta\n---\n\nRace day.' }),
    ]);
    expect(buildSitemapView(s, [events], 'https://example.org')).toEqual([{ loc: 'https://example.org/events/spring-regatta' }]);
  });
});

describe('buildSitemapView noindex', () => {
  const seoDescriptors = normalizeConcepts({
    pages: {
      dir: 'pages',
      routing: 'page',
      fields: {
        title: fields.text({ label: 'Title' }),
        robots: fields.text({ label: 'Robots' }),
      },
    },
  });

  it('leaves out an entry whose robots field carries noindex and keeps an indexed one', () => {
    const resolver = buildSiteResolver([
      indexFor(seoDescriptors[0], {
        '/src/content/pages/hidden.md': '---\ntitle: Hidden\nrobots: noindex\n---\n\nBody.',
        '/src/content/pages/shown.md': '---\ntitle: Shown\n---\n\nBody.',
      }),
    ]);
    const locs = buildSitemapView(resolver, seoDescriptors, ORIGIN).map((u) => u.loc);
    expect(locs).toEqual(['https://example.com/shown']);
  });
});

