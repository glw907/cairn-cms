// cairn-cms: the site's `robots.txt`. `robots.txt/+server.ts` re-exports `robotsTxt` as `GET`.
import { buildRobotsResponse } from '../delivery/responses.js';
import { aiPosture, siteMeta } from './site.js';

/**
 * Answer `/robots.txt`: allow every crawler except under `/admin`, point at the sitemap, and add
 * the adapter's AI-crawler stance when it declares one.
 * @beta
 */
export function robotsTxt(): Response {
  return buildRobotsResponse({
    sitemapUrl: siteMeta.origin + '/sitemap.xml',
    disallow: ['/admin'],
    ...(aiPosture ? { posture: aiPosture } : {}),
  });
}
