// cairn-cms: the archive's page shape, year-grouped and paginated over a newest-first list. The
// home page builds page one from it and the archive route builds every later page, so the slicing
// and grouping rule is written once.
import type { ContentSummary } from '../delivery/content-index.js';

/**
 * Entries on one archive page. A site's archive route passes its own size to `paginateArchive` when
 * this one doesn't suit its corpus.
 * @beta
 */
export const ARCHIVE_PAGE_SIZE = 13;

/**
 * One year's run of entries on an archive page, newest first.
 * @beta
 */
export interface ArchiveYearGroup {
  /** The four-digit year, or `'Undated'` for entries with no date. */
  year: string;
  /** The year's entries on this page, in the order the list gave them. */
  entries: ContentSummary[];
}

/**
 * One archive page: the page served, the page count, and the page's entries grouped by year.
 * @beta
 */
export interface ArchivePage {
  /** The page number served, after `paginateArchive` clamps the request into range. */
  page: number;
  /** How many pages the list fills, at least 1. */
  totalPages: number;
  /** The page's entries in runs of one year each. */
  years: ArchiveYearGroup[];
}

/**
 * Slice one page out of a newest-first list and group it by year. `page` is clamped into
 * `[1, totalPages]`, so page 0, or a page past the last, returns a real page instead of an empty one.
 * A route that must answer 404 past the last page compares the result's `page` with the request.
 * @beta
 */
export function paginateArchive(
  entries: ContentSummary[],
  page: number,
  pageSize: number = ARCHIVE_PAGE_SIZE,
): ArchivePage {
  const totalPages = Math.max(1, Math.ceil(entries.length / pageSize));
  const clampedPage = Math.min(Math.max(1, Math.trunc(page) || 1), totalPages);
  const start = (clampedPage - 1) * pageSize;
  const slice = entries.slice(start, start + pageSize);

  const years: ArchiveYearGroup[] = [];
  for (const entry of slice) {
    const year = entry.date ? entry.date.slice(0, 4) : 'Undated';
    const last = years[years.length - 1];
    if (last && last.year === year) last.entries.push(entry);
    else years.push({ year, entries: [entry] });
  }

  return { page: clampedPage, totalPages, years };
}
