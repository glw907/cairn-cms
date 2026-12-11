// cairn-cms: the loader for a site's draft preview route, `(site)/preview/[token]/+page.server.ts`,
// which re-exports `previewPageLoad` as `load` and sets `prerender = false`. The route sits inside
// the `(site)` group, so a preview renders with the same theme and chrome as the public page.
import { loadPreview, type PreviewData } from '../sveltekit/preview.js';
import type { EntryRef } from '../content/manifest.js';
import type { CairnEvent } from '../sveltekit/types.js';
import { withReferences } from './entry-data.js';
import { buildHomeData, type HomeData } from './home.js';
import { publicRoutesConfig } from './public-routes.js';
import { runtime, site } from './site.js';

/**
 * The preview page's data: the draft entry as its public page would show it, with its reference
 * edges, plus the home page's news list when the draft is the `home` page.
 * @beta
 */
export type PreviewPageData = PreviewData & {
  /** The entry's resolved reference edges, as `withReferences` adds them. */
  references: Record<string, EntryRef | EntryRef[]>;
  /** The home page's split body and news list, present only when the draft is the `home` page. */
  home?: HomeData;
};

/**
 * Load the draft a preview link names, or refuse it.
 * @remarks
 * A preview link is a bearer credential: whoever holds the URL reads the draft with no session.
 * `loadPreview` checks the token, and its refusal stays a refusal. The preview takes the same
 * `publicRoutesConfig` the catch-all renders from, so the preview and the public page can't drift
 * apart. The `home` page previews the way `/` renders it, with the news list set into its body.
 * The list reads the published index, never the preview backend, so a preview link shows no other
 * draft, and it is added only after the token has been checked.
 * @throws Error when the route prerenders, so a site that drops `prerender = false` gets a red
 *  build instead of a token-bearing static file.
 * @beta
 */
export async function previewPageLoad(
  event: CairnEvent,
): Promise<PreviewPageData> {
  const data = withReferences(await loadPreview(event, { runtime, publicRoutes: publicRoutesConfig }));
  if (data.concept !== 'pages' || data.entry.id !== 'home') return data;
  return { ...data, home: buildHomeData(data.html, site.concept('posts')?.all() ?? []) };
}
