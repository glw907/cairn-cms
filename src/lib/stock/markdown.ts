// cairn-cms: the handler for a site's raw-markdown route, `(site)/[...path=md]/+server.ts`, which
// re-exports `markdownTwin` as `GET` and `markdownTwinEntries` as `entries`. The route prerenders,
// like every other public route: the build reads committed content only, so no request can reach a
// pending edit's branch through it, and `markdownLoad` answers 404 for a `noindex` entry.
import { buildMarkdownResponse } from '../delivery/responses.js';
import { createPublicRoutes } from '../delivery/public-routes.js';
import { publicRoutesConfig } from './public-routes.js';
import { hasHomePage, site } from './site.js';

const routes = createPublicRoutes(publicRoutesConfig);

/**
 * The markdown twins the route prerenders, one per routable entry. A `home` page has none: it is
 * served at `/`, and a twin at `/.md` would not resolve.
 * @beta
 */
export function markdownTwinEntries(): { path: string }[] {
  const twins = routes.markdownEntries();
  return hasHomePage(site) ? twins.filter((twin) => twin.path !== 'home.md') : twins;
}

/**
 * Answer a `.md` request with the entry's markdown body, or 404.
 * @beta
 */
export async function markdownTwin({ url }: { url: URL }): Promise<Response> {
  const { body } = await routes.markdownLoad({ url });
  return buildMarkdownResponse({ body });
}
