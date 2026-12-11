// cairn-cms: the site's `sitemap.xml`. `sitemap.xml/+server.ts` re-exports `sitemapXml` as `GET`.
import { buildSitemapResponse } from '../delivery/responses.js';
import { buildSitemapView } from '../delivery/views.js';
import { hasHomePage, runtime, site, siteMeta } from './site.js';

/**
 * Answer `/sitemap.xml`. It lists routable entries only, with `updated`, or else `date`, as each
 * one's `lastmod`, and leaves out an entry marked `robots: noindex`, so the sitemap and the head
 * agree. `/` is always listed. With a `home` page, its own `/home` is left out, since `/` serves
 * it, and `/archive/1` is listed whenever there are posts.
 * @beta
 */
export function sitemapXml(): Response {
  const { origin } = siteMeta;
  if (!hasHomePage(site)) {
    return buildSitemapResponse(buildSitemapView(site, runtime.concepts, origin, ['/']));
  }
  const hasPosts = (site.concept('posts')?.all().length ?? 0) > 0;
  const extra = hasPosts ? ['/', '/archive/1'] : ['/'];
  const urls = buildSitemapView(site, runtime.concepts, origin, extra);
  return buildSitemapResponse(urls.filter((url) => url.loc !== origin + '/home'));
}
