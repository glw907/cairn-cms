// cairn-cms: the loader for a site's `(site)/archive/[page]/+page.server.ts`, which re-exports
// `archivePageLoad` as `load` and `archivePageEntries` as `entries`. With a `home` page, `/` lists
// only the newest posts and the archive starts at page one with the newest post. Without one, `/`
// is archive page one under a lead, and this route serves page two on, over the posts after it.
import { error } from '@sveltejs/kit';
import type { ContentSummary } from '../delivery/content-index.js';
import { paginateArchive, type ArchivePage } from './archive.js';
import { hasHomePage, site } from './site.js';

/**
 * One archive page's data. `home` is `true` when the site has a `home` page, so the archive's first
 * page carries no lead.
 * @beta
 */
export interface ArchivePageData {
  /** The page's entries, grouped by year, with the page count. */
  archive: ArchivePage;
  /** Present and `true` when the site has a `home` page. */
  home?: true;
}

// The posts this route pages through: every post with a `home` page, or every post after the lead
// that the home route shows on `/`. `all()` returns a dated concept newest first.
function archiveEntries(home: boolean): ContentSummary[] {
  const posts = site.concept('posts')?.all() ?? [];
  return home ? posts : posts.slice(1);
}

/**
 * The archive pages the route prerenders, from the first it serves to the last real page. A site
 * with a `home` page and no posts gets none, since an empty `/archive/1` would list nothing.
 * @beta
 */
export function archivePageEntries(): { page: string }[] {
  const home = hasHomePage(site);
  const first = home ? 1 : 2;
  const all = archiveEntries(home);
  if (all.length === 0 && first === 1) return [];
  const { totalPages } = paginateArchive(all, first);
  const pages: { page: string }[] = [];
  for (let page = first; page <= totalPages; page++) pages.push({ page: String(page) });
  return pages;
}

/**
 * Load one archive page, or answer 404 for a page the route doesn't serve: one before its first,
 * one past the last, or any page of an empty archive under a `home` page.
 * @beta
 */
export function archivePageLoad({ params }: { params: { page: string } }): ArchivePageData {
  const home = hasHomePage(site);
  const requested = Number(params.page);
  if (!Number.isInteger(requested) || requested < (home ? 1 : 2)) error(404, 'Not found');
  const all = archiveEntries(home);
  if (home && all.length === 0) error(404, 'Not found');
  const archive = paginateArchive(all, requested);
  // paginateArchive clamps a page past the last into range, so a mismatch means no such page.
  if (archive.page !== requested) error(404, 'Not found');
  return home ? { archive, home: true } : { archive };
}
