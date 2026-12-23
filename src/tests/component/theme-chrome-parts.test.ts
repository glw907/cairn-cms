// A theme's chrome views draw the site header and footer the theme ships, unless the site names its
// own in the `parts` prop. Each theme's layout and error view is checked both ways. Pennant's error
// view also keeps status codes and SvelteKit's own error wording off the page.
import type { Component } from 'svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import WaymarkLayout from '../../lib/themes/waymark/Layout.svelte';
import WaymarkError from '../../lib/themes/waymark/Error.svelte';
import PennantLayout from '../../lib/themes/pennant/Layout.svelte';
import PennantError from '../../lib/themes/pennant/Error.svelte';
import SurveyLayout from '../../lib/themes/survey/Layout.svelte';
import SurveyError from '../../lib/themes/survey/Error.svelte';
import SurveyFooter from '../../lib/themes/survey/SiteFooter.svelte';
import SurveyHeader from '../../lib/themes/survey/SiteHeader.svelte';
import SuppliedHeader from './_SuppliedHeader.svelte';
import SuppliedFooter from './_SuppliedFooter.svelte';
import { page as appPage } from './_app-state.js';

const page = createRawSnippet(() => ({ render: () => '<p>the page</p>' }));

/** Each theme's chrome views, by a label the failure names. */
const VIEWS: Array<[string, Component<any>]> = [
  ['waymark layout', WaymarkLayout],
  ['waymark error', WaymarkError],
  ['pennant layout', PennantLayout],
  ['pennant error', PennantError],
  ['survey layout', SurveyLayout],
  ['survey error', SurveyError],
];

describe('the chrome views', () => {
  it('renders a site header the parts prop supplies in place of the theme header', async () => {
    for (const [label, View] of VIEWS) {
      const screen = await render(View, { sheets: [], parts: { SiteHeader: SuppliedHeader }, children: page });
      await expect.element(screen.getByTestId('supplied-header'), { message: label }).toBeInTheDocument();
      expect(screen.container.querySelector('.site-header'), label).toBeNull();
      expect(screen.container.querySelector('footer'), label).not.toBeNull();
      screen.unmount();
    }
  });

  it('renders a site footer the parts prop supplies in place of the theme footer', async () => {
    for (const [label, View] of VIEWS) {
      const screen = await render(View, { sheets: [], parts: { SiteFooter: SuppliedFooter }, children: page });
      await expect.element(screen.getByTestId('supplied-footer'), { message: label }).toBeInTheDocument();
      expect(screen.container.querySelectorAll('footer'), label).toHaveLength(1);
      expect(screen.container.querySelector('.site-header'), label).not.toBeNull();
      screen.unmount();
    }
  });

  it("draws the theme's own header and footer when the parts prop names none", async () => {
    for (const [label, View] of VIEWS) {
      const screen = await render(View, { sheets: [], children: page });
      expect(screen.container.querySelector('.site-header'), label).not.toBeNull();
      expect(screen.container.querySelector('footer'), label).not.toBeNull();
      screen.unmount();
    }
  });
});

describe("Pennant's error view", () => {
  afterEach(() => {
    Object.assign(appPage, { status: 200, error: null, data: {} });
  });

  /** Renders the view at a status and returns the text of its main landmark. */
  async function mainText(status: number, message: string): Promise<string> {
    Object.assign(appPage, { status, error: { message } });
    const screen = await render(PennantError, { sheets: [] });
    return screen.container.querySelector('main')?.textContent ?? '';
  }

  it('names a missing page in plain words, with no status code', async () => {
    Object.assign(appPage, { data: { siteName: 'Ridge Club' } });
    const main = await mainText(404, 'Not Found');
    expect(main).toContain('Page not found');
    expect(main).toContain('check that it’s correct');
    expect(main).not.toContain('404');
    expect(document.title).toBe('Page not found · Ridge Club');
  });

  it("asks the visitor to try later on a server error and hides SvelteKit's message", async () => {
    const main = await mainText(500, 'Internal Error');
    expect(main).toContain('Something went wrong');
    expect(main).toContain('Try again later.');
    expect(main).not.toContain('Internal Error');
  });

  it('shows the message a site threw with any other status', async () => {
    const main = await mainText(403, 'Only members can read this page.');
    expect(main).toContain('Only members can read this page.');
    expect(main).not.toContain('403');
  });

  it("treats SvelteKit's default message as none and keeps the status code off the page", async () => {
    const main = await mainText(403, 'Error: 403');
    expect(main).toContain('This page can’t be shown.');
    expect(main).not.toContain('403');
  });
});

describe("Survey's chrome", () => {
  const NAV = [
    { label: 'Posts', url: '/' },
    { label: 'About', url: '/about' },
  ];

  afterEach(() => {
    appPage.url = new URL('http://localhost/');
    Object.assign(appPage, { status: 200, error: null, data: {} });
  });

  it("survey's error page shows the status and a way home", async () => {
    Object.assign(appPage, { status: 404, error: { message: 'Not Found' }, data: { siteName: 'Woodpile' } });
    const missing = await render(SurveyError, { sheets: [] });
    const main = missing.container.querySelector('main')!;
    expect(main.querySelector('h1')?.textContent).toBe('404');
    expect(main.querySelector('h1 .survey-mark')?.getAttribute('aria-hidden')).toBe('true');
    expect(main.textContent).toContain('This page doesn’t exist.');
    expect(main.textContent).not.toContain('Not Found');
    expect(main.querySelector('a')?.getAttribute('href')).toBe('/');
    expect(document.title).toBe('404 · Woodpile');
    missing.unmount();

    Object.assign(appPage, { status: 403, error: { message: 'Only members can read this page.' } });
    const refused = await render(SurveyError, { sheets: [] });
    const text = refused.container.querySelector('main')?.textContent;
    expect(text).toContain('403');
    expect(text).toContain('Only members can read this page.');
  });

  // The theme's sheets don't load here, so the header gets the values that size its row.
  it('survey keeps a 32-letter site name inside a 320 pixel header', async () => {
    const siteName = 'WoodpilesWeatherAndMountainNotes';
    expect(siteName).toHaveLength(32);
    appPage.data = { siteName, nav: NAV };
    const { container } = await render(SurveyHeader);
    Object.assign(container.style, { position: 'absolute', left: '0', width: '320px', fontFamily: 'sans-serif' });
    const values = { '--text-step-1': '1.2rem', '--spacing-3xs': '0.25rem', '--survey-gutter': '1rem', '--survey-mark-display': 'inline-block' };
    for (const [name, value] of Object.entries(values)) container.style.setProperty(name, value);

    const header = container.querySelector('.site-header')!;
    expect(header.scrollWidth).toBeLessThanOrEqual(320);
    const name = document.createRange();
    name.selectNodeContents(header.querySelector('.name')!);
    for (const line of name.getClientRects()) expect(line.right).toBeLessThanOrEqual(304);
    const tools = [...header.querySelectorAll('.links a, .mode-toggle')];
    expect(tools).toHaveLength(3);
    for (const tool of tools) expect(tool.getBoundingClientRect().right).toBeLessThanOrEqual(320);
  });

  /** The labels of the links the header marks as current at a path, each with its value. */
  async function currentAt(path: string, nav = NAV, home?: true): Promise<string[]> {
    appPage.url = new URL(path, 'http://localhost');
    appPage.data = { siteName: 'Woodpile', nav, home };
    const screen = await render(SurveyHeader);
    const links = [...screen.container.querySelectorAll('[aria-current]')];
    const marked = links.map((link) => `${link.textContent} ${link.getAttribute('aria-current')}`);
    screen.unmount();
    return marked;
  }

  it("survey's header marks the home link on the archive, and never on a post", async () => {
    expect(await currentAt('/')).toEqual(['Posts page']);
    expect(await currentAt('/archive/2')).toEqual(['Posts true']);
    expect(await currentAt('/posts/first-ice')).toEqual([]);
    expect(await currentAt('/about')).toEqual(['About page']);
    expect(await currentAt('/archive/2', [...NAV, { label: 'Archive', url: '/archive/1' }, { label: 'All', url: '/archive' }])).toEqual(['All true']);
  });

  it("survey's header marks one link at most, whatever slash its address ends in", async () => {
    const slashed = [{ label: 'About', url: '/about/' }, { label: 'Us', url: '/about' }];
    expect(await currentAt('/about', slashed)).toEqual(['About page']);
    expect(await currentAt('/about/house', slashed)).toEqual(['About true']);
  });

  it("survey's header marks the archive's link, not the home link, beside a home page", async () => {
    const news = [{ label: 'Home', url: '/' }, { label: 'News', url: '/archive/1' }];
    expect(await currentAt('/', news, true)).toEqual(['Home page']);
    expect(await currentAt('/archive/1', news, true)).toEqual(['News page']);
    expect(await currentAt('/archive/2', news, true)).toEqual(['News true']);
    expect(await currentAt('/archive/2', NAV, true)).toEqual([]);
    // The page past the last answers an error, whose data can't say where the archive starts.
    appPage.error = { message: 'Not found' };
    expect(await currentAt('/archive/99', news)).toEqual([]);
  });

  it("survey's error page has a skip link to a main that takes focus", async () => {
    Object.assign(appPage, { status: 404, error: { message: 'Not Found' }, data: { siteName: 'Woodpile' } });
    const { container } = await render(SurveyError, { sheets: [] });
    expect(container.querySelector('a')?.getAttribute('href')).toBe('#main');
    expect(container.querySelector('#main')?.getAttribute('tabindex')).toBe('-1');
  });

  it("survey's footer puts a dot between its links and draws no nav without them", async () => {
    appPage.data = { siteName: 'Woodpile', footerNav: [{ label: 'Feed', url: '/feed.xml' }, { label: 'Admin', url: '/admin' }] };
    const linked = await render(SurveyFooter);
    expect(linked.container.textContent).toMatch(/Woodpile\s*Feed\s*·\s*Admin/);
    expect(linked.container.querySelector('a[rel="external"]')?.textContent).toBe('Admin');
    linked.unmount();
    appPage.data = { siteName: 'Woodpile' };
    const bare = await render(SurveyFooter);
    expect(bare.container.querySelector('nav')).toBeNull();
  });
});
