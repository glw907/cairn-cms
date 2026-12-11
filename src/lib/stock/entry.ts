// cairn-cms: the loader for a site's catch-all route, `(site)/[...path]/+page.server.ts`, which
// re-exports `entryPageLoad` as `load` and `entryPageEntries` as `entries`. It prerenders every
// routable entry, adds each one's reference edges, and sends the `home` page's own address to `/`,
// where the home route serves it.
import { redirect } from '@sveltejs/kit';
import { createPublicRoutes, type EntryData } from '../delivery/public-routes.js';
import type { EntryRef } from '../content/manifest.js';
import { withReferences } from './entry-data.js';
import { publicRoutesConfig } from './public-routes.js';
import { hasHomePage, site } from './site.js';

const routes = createPublicRoutes(publicRoutesConfig);

/**
 * The catch-all's data: the entry's data with its resolved reference edges.
 * @beta
 */
export type EntryPageData = EntryData & {
  /** The entry's resolved reference edges, as `withReferences` adds them. */
  references: Record<string, EntryRef | EntryRef[]>;
};

/**
 * The addresses the catch-all prerenders: every routable entry. The `home` page keeps `/home`, so
 * the build writes its redirect into `_redirects`.
 * @beta
 */
export function entryPageEntries(): { path: string }[] {
  return routes.entries();
}

/**
 * Load the entry at the request's address, with its reference edges, or answer 404. With a `home`
 * page, a request for `/home` redirects to `/` with a 308.
 * @beta
 */
export async function entryPageLoad({ url }: { url: URL }): Promise<EntryPageData> {
  if (url.pathname === '/home' && hasHomePage(site)) redirect(308, '/');
  return withReferences(await routes.entryLoad({ url }));
}
