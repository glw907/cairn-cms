// A theme's page views draw the entry row the theme ships, unless the site names its own in the
// `parts` prop. Each theme's home, archive, and article view is checked, the article view on a
// `home` page, where its news list draws the rows. The archive's Newer link is pinned too.
import type { Component } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ContentSummary } from '../../lib/delivery/index.js';
import { buildSeoMeta } from '../../lib/delivery/seo.js';
import type { ArchivePage } from '../../lib/stock/archive.js';
import WaymarkHome from '../../lib/themes/waymark/Home.svelte';
import WaymarkArchive from '../../lib/themes/waymark/Archive.svelte';
import WaymarkArticle from '../../lib/themes/waymark/ArticleView.svelte';
import PennantHome from '../../lib/themes/pennant/Home.svelte';
import PennantArchive from '../../lib/themes/pennant/Archive.svelte';
import PennantArticle from '../../lib/themes/pennant/ArticleView.svelte';
import SuppliedEntryRow from './_SuppliedEntryRow.svelte';

function post(n: number, year: string): ContentSummary {
  return {
    concept: 'posts',
    id: `post-${n}`,
    slug: `post-${n}`,
    permalink: `/posts/post-${n}`,
    title: `Post ${n}`,
    date: `${year}-03-0${n}`,
    tags: [],
    excerpt: '',
    wordCount: 10,
    draft: false,
    summaryFields: {},
  };
}

const seo = buildSeoMeta({ title: 'Site', description: 'A site.', canonicalUrl: 'https://example.com/', siteName: 'Site' });

function archive(page: number, totalPages = 3): ArchivePage {
  return { page, totalPages, years: [{ year: '2025', entries: [post(2, '2025'), post(3, '2025')] }] };
}

/** Archive page one under a lead, as the home loader returns it without a `home` page. */
const frontData = { featured: post(1, '2026'), archive: archive(1), vocabulary: [], seo, description: 'A site.' };

/** A `home` page's entry data, as the home loader and the preview loader return it. */
const homeEntry = {
  entry: { title: 'Home', frontmatter: {}, date: undefined },
  html: '<p>Welcome.</p>',
  references: {},
  canonicalUrl: 'https://example.com/',
  seo,
};
const home = { before: '<p>Welcome.</p>', after: '', posts: [post(1, '2026'), post(2, '2025')], archiveUrl: '/archive/1' };

/** Each page view with the props that make it draw entry rows, by a label the failure names. */
const VIEWS: Array<[string, Component<any>, Record<string, unknown>]> = [
  ['waymark home', WaymarkHome, { data: frontData }],
  ['waymark home page', WaymarkHome, { data: { ...homeEntry, home } }],
  ['waymark archive', WaymarkArchive, { data: { archive: archive(2) } }],
  ['waymark article', WaymarkArticle, { data: homeEntry, home }],
  ['pennant home', PennantHome, { data: frontData }],
  ['pennant home page', PennantHome, { data: { ...homeEntry, home } }],
  ['pennant archive', PennantArchive, { data: { archive: archive(2) } }],
  ['pennant article', PennantArticle, { data: homeEntry, home }],
];

describe('the page views', () => {
  it('renders an entry row the parts prop supplies in place of the theme row', async () => {
    for (const [label, View, props] of VIEWS) {
      const screen = await render(View, { ...props, parts: { EntryRow: SuppliedEntryRow } });
      await expect.element(screen.getByTestId('supplied-row').first(), { message: label }).toBeInTheDocument();
      expect(screen.container.querySelector('[data-cairn-post]:not(.lead)'), label).toBeNull();
      screen.unmount();
    }
  });

  it("draws the theme's own entry row when the parts prop names none", async () => {
    for (const [label, View, props] of VIEWS) {
      const screen = await render(View, props);
      expect(screen.container.querySelector('[data-cairn-post]'), label).not.toBeNull();
      expect(screen.container.querySelector('[data-testid="supplied-row"]'), label).toBeNull();
      screen.unmount();
    }
  });
});

describe('the archive views', () => {
  it('links Newer on archive page two to page one', async () => {
    for (const [label, View] of [
      ['waymark', WaymarkArchive],
      ['pennant', PennantArchive],
    ] as const) {
      const beside = await render(View, { data: { archive: archive(2), home: true } });
      const besideLink = beside.container.querySelector('a[href="/archive/1"]');
      expect(besideLink?.textContent, `${label} beside a home page`).toContain('Newer');
      beside.unmount();

      const front = await render(View, { data: { archive: archive(2) } });
      const frontLink = [...front.container.querySelectorAll('a')].find((a) => a.textContent?.includes('Newer'));
      expect(frontLink?.getAttribute('href'), `${label} with no home page`).toBe('/');
      front.unmount();
    }
  });
});
