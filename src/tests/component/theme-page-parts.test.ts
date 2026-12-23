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
import SurveyHome from '../../lib/themes/survey/Home.svelte';
import SurveyArchive from '../../lib/themes/survey/Archive.svelte';
import SurveyArticle from '../../lib/themes/survey/ArticleView.svelte';
import SurveyEntryRow from '../../lib/themes/survey/EntryRow.svelte';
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
  ['survey home', SurveyHome, { data: frontData }],
  ['survey home page', SurveyHome, { data: { ...homeEntry, home } }],
  ['survey archive', SurveyArchive, { data: { archive: archive(2) } }],
  ['survey article', SurveyArticle, { data: homeEntry, home }],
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
      ['survey', SurveyArchive],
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

describe('the survey lists', () => {
  it("survey's home opens on the site's description and repeats it nowhere", async () => {
    const { container } = await render(SurveyHome, { data: frontData });
    expect(container.querySelector('h1')?.textContent?.trim()).toBe('A site.');
    expect(container.textContent?.split('A site.')).toHaveLength(2);
  });

  it("survey's home opens on the site's name when it has no description", async () => {
    const { container } = await render(SurveyHome, { data: { ...frontData, description: ' ' } });
    expect(container.querySelector('h1')?.textContent?.trim()).toBe('Site');
  });

  it("survey's archive of one page draws no pager", async () => {
    const one = await render(SurveyArchive, { data: { archive: archive(1, 1), home: true } });
    expect(one.container.querySelectorAll('[data-cairn-post]')).toHaveLength(2);
    expect(one.container.querySelector('nav')).toBeNull();
    one.unmount();

    const last = await render(SurveyArchive, { data: { archive: archive(3) } });
    const pager = last.container.querySelector('nav')!;
    expect(pager.textContent).toContain('Page 3 of 3');
    expect([...pager.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/archive/2']);
  });

  it("survey's entry row dates in a time element", async () => {
    const dated = await render(SurveyEntryRow, { post: post(2, '2025') });
    const time = dated.container.querySelector('time');
    expect(time?.getAttribute('datetime')).toBe('2025-03-02');
    expect(time?.textContent).toBe('March 2, 2025');
    dated.unmount();

    const undated = await render(SurveyEntryRow, { post: { ...post(2, '2025'), date: undefined } });
    expect(undated.container.querySelector('time')).toBeNull();
  });

  it("survey's article draws the news list in the archive's rows on a home page", async () => {
    const after = '<p>Write any time.</p>';
    // `homeEntry` holds only the fields the view reads, as in VIEWS.
    const Article: Component<any> = SurveyArticle;
    const { container } = await render(Article, { data: homeEntry, home: { ...home, after } });
    const news = container.querySelector('section')!;
    expect(news.getAttribute('aria-labelledby')).toBe(news.querySelector('h2')!.id);
    expect(news.querySelector('h2')?.className).toContain('survey-label');
    expect(news.previousElementSibling?.textContent).toBe('Welcome.');
    expect(news.nextElementSibling?.textContent).toBe('Write any time.');

    // The archive draws the same post, so the two rows must be the same markup.
    const listed = await render(SurveyArchive, { data: { archive: archive(1) } });
    const archiveRow = listed.container.querySelector('[data-cairn-post]')!;
    const rows = [...news.querySelectorAll('li > [data-cairn-post]')];
    expect(rows.map((row) => row.querySelector('time')?.textContent)).toEqual(['March 1, 2026', 'March 2, 2025']);
    expect(rows[1].outerHTML).toBe(archiveRow.outerHTML);
    expect(news.querySelector('a[href="/archive/1"]')?.textContent).toContain('All news');
  });

  it("survey's tag filter narrows the page to a tag's rows and brings the lead back on All", async () => {
    const entries = Array.from({ length: 13 }, (_, i) => ({
      ...post(1, '2025'),
      id: `post-${i}`,
      tags: [i < 3 ? 'wood' : 'weather'],
    }));
    const vocabulary = ['wood', 'weather', 'unused'].map((value) => ({ value, label: value.toUpperCase() }));
    const data = { ...frontData, vocabulary, archive: { page: 1, totalPages: 2, years: [{ year: '2025', entries }] } };
    const screen = await render(SurveyHome, { data });
    const rows = () => screen.container.querySelectorAll('[data-cairn-post]').length;
    expect([...screen.container.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['All', 'WOOD', 'WEATHER']);
    expect(rows()).toBe(14);

    await screen.getByRole('button', { name: 'WOOD' }).click();
    await expect.element(screen.getByText('3 entries')).toBeInTheDocument();
    expect(rows()).toBe(3);
    expect(screen.container.querySelector('[role="status"]')?.textContent).toBe('3 entries');
    expect(screen.container.querySelector('h2')?.textContent).toBe('Posts tagged WOOD');
    expect(screen.container.querySelector('nav')).toBeNull();

    await screen.getByRole('button', { name: 'All' }).click();
    await expect.element(screen.getByText('14 entries')).toBeInTheDocument();
    expect(rows()).toBe(14);
  });

  it("survey's tag filter counts the lead among a tag's rows", async () => {
    const entries = Array.from({ length: 13 }, (_, i) => ({ ...post(1, '2025'), id: `post-${i}`, tags: ['wood'] }));
    const featured = { ...post(1, '2026'), id: 'lead', title: 'The lead', tags: ['ice', 'wood'] };
    const vocabulary = ['wood', 'ice'].map((value) => ({ value, label: value }));
    const data = { ...frontData, featured, vocabulary, archive: { page: 1, totalPages: 1, years: [{ year: '2025', entries }] } };
    const screen = await render(SurveyHome, { data });
    await screen.getByRole('button', { name: 'ice' }).click();
    await expect.element(screen.getByText('1 entry')).toBeInTheDocument();
    expect(screen.container.querySelector('[data-cairn-post] a')?.textContent).toBe('The lead');
    await screen.getByRole('button', { name: 'wood' }).click();
    await expect.element(screen.getByText('14 entries')).toBeInTheDocument();
  });

  it("survey's home leaves the archive out while the lead is the only post", async () => {
    const { container } = await render(SurveyHome, { data: { ...frontData, archive: { page: 1, totalPages: 1, years: [] } } });
    expect(container.querySelector('.lead')).not.toBeNull();
    expect(container.querySelector('section')).toBeNull();
  });
});
