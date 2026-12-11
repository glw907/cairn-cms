// The stock loaders that serve `/` and the addresses around it all ask `hasHomePage` whether the
// site has a `home` page. Each test swaps the site that `stock/site.ts` reads for a resolver over
// fixture files, with or without that page, and reloads the loaders against it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSiteResolver } from '../../lib/delivery/site-resolver.js';
import type { UntypedSiteResolver } from '../../lib/delivery/site-resolver.js';
import { testAdapter } from './_content-fixture.js';

const POSTS = {
  '/src/content/posts/2026-01-05-first.md':
    '---\ntitle: First\ndate: 2026-01-05\ndescription: The first post.\n---\nFirst body.',
  '/src/content/posts/2026-02-05-second.md':
    '---\ntitle: Second\ndate: 2026-02-05\ndescription: The second post.\n---\nSecond body.',
};
const ABOUT = { '/src/content/pages/about.md': '---\ntitle: About\n---\nThe about page.' };
const HOME = { '/src/content/pages/home.md': '---\ntitle: Welcome\n---\nHello.\n\n---\n\nAfter.' };

const fixture = vi.hoisted(() => ({ site: undefined as UntypedSiteResolver | undefined }));

vi.mock('../../lib/stock/site.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/stock/site.js')>();
  // A getter, since the factory runs once per file and each test reloads the loaders over its own site.
  return {
    ...actual,
    get site() {
      return fixture.site;
    },
  };
});

// Load the stock loaders against a site built from `files`.
async function loadersOver(files: Record<string, string>) {
  fixture.site = createSiteResolver(testAdapter, files);
  vi.resetModules();
  return {
    home: await import('../../lib/stock/home.js'),
    sitemap: await import('../../lib/stock/sitemap.js'),
    markdown: await import('../../lib/stock/markdown.js'),
    entry: await import('../../lib/stock/entry.js'),
    archivePage: await import('../../lib/stock/archive-page.js'),
  };
}

afterEach(() => {
  fixture.site = undefined;
});

describe('the home page at /', () => {
  it('serves the home page at / when an entry has id home', async () => {
    const { home, entry, archivePage } = await loadersOver({ ...POSTS, ...ABOUT, ...HOME });
    const data = await home.load();
    expect(data).toMatchObject({
      entry: { id: 'home', title: 'Welcome' },
      canonicalUrl: 'https://site.test/',
    });
    expect('home' in data && data.home.posts.map((post) => post.id)).toEqual([
      '2026-02-05-second',
      '2026-01-05-first',
    ]);
    // The page's own address sends a reader to `/`, and the archive starts at page one.
    await expect(entry.entryPageLoad({ url: new URL('https://site.test/home') })).rejects.toMatchObject({
      status: 308,
      location: '/',
    });
    expect(archivePage.archivePageEntries()).toEqual([{ page: '1' }]);
    expect(archivePage.archivePageLoad({ params: { page: '1' } })).toMatchObject({ home: true });
  });

  it('serves archive page one at / when none does', async () => {
    const { home, entry, archivePage } = await loadersOver({ ...POSTS, ...ABOUT });
    const data = await home.load();
    expect(data).toMatchObject({
      featured: { id: '2026-02-05-second' },
      archive: { page: 1, totalPages: 1 },
    });
    expect('archive' in data && data.archive.years.flatMap((y) => y.entries.map((e) => e.id))).toEqual([
      '2026-01-05-first',
    ]);
    // With no home page, `/home` is an ordinary missing address, and the archive route starts at two.
    await expect(entry.entryPageLoad({ url: new URL('https://site.test/home') })).rejects.toMatchObject({
      status: 404,
    });
    expect(archivePage.archivePageEntries()).toEqual([]);
    expect(() => archivePage.archivePageLoad({ params: { page: '1' } })).toThrow();
  });

  it('leaves the home entry out of the sitemap and the markdown twins', async () => {
    const { sitemap, markdown } = await loadersOver({ ...POSTS, ...ABOUT, ...HOME });
    const xml = await sitemap.sitemapXml().text();
    expect(xml).toContain('<loc>https://site.test/</loc>');
    expect(xml).toContain('<loc>https://site.test/archive/1</loc>');
    expect(xml).toContain('<loc>https://site.test/about</loc>');
    expect(xml).not.toContain('<loc>https://site.test/home</loc>');
    const twins = markdown.markdownTwinEntries().map((twin) => twin.path);
    expect(twins).toContain('about.md');
    expect(twins).not.toContain('home.md');
  });
});
