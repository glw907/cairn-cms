// cairn-cms: the loader for a site route that serves a `'custom'` kind's pages. A site's
// `events/[slug]/+page.server.ts` exports `load` as one call here, and the engine finds the entry,
// renders it, and answers 404, so no site copies that lookup.
import { siteServedEntryLoad, type EntryData } from '../delivery/public-routes.js';
import { publicRoutesConfig } from './public-routes.js';

/**
 * Load one entry of a kind whose routing is `'custom'`, such as `'events'`, for the site route at
 * that kind's `permalink`. It looks the load event's `url` up among the kind's entries and returns
 * the same data the catch-all's `entryLoad` returns, or answers 404 for an address with no entry of
 * `kind`. It throws a `cairn:` error for the owner when `kind` names no concept or one whose routing
 * isn't `'custom'`, since the catch-all serves that kind's pages.
 * @beta
 */
export async function conceptEntryLoad(kind: string, event: { url: URL }): Promise<EntryData> {
  return siteServedEntryLoad(publicRoutesConfig, kind, event);
}
