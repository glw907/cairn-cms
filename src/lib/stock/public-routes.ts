// cairn-cms: the public routes' one config, built from the site that `stock/site.ts` reads. Every
// stock loader that renders an entry passes this value to the delivery loaders, so the routes share
// one origin, one render, and one media resolver and cannot drift apart.
import { media, render, site, siteMeta } from './site.js';
import type { PublicRoutesConfig } from '../delivery/public-routes.js';
import { createMediaResolver } from '../media/resolver.js';
import { readCommittedManifest } from '../media/manifest.js';

// The committed media manifest, read through a glob so a site with no `media.json` yet builds with
// an empty manifest. The path is the site's own, resolved against the project root.
const mediaManifest = readCommittedManifest(
  import.meta.glob('/src/content/.cairn/media.json', { eager: true, import: 'default' }),
);

/**
 * The config every stock loader renders an entry with: the site's resolver, its adapter's render,
 * its origin and name, both feed addresses, and a media resolver over the committed manifest, or
 * `null` when the adapter declares no media.
 * @beta
 */
export const publicRoutesConfig: PublicRoutesConfig = {
  site,
  render,
  origin: siteMeta.origin,
  siteName: siteMeta.title,
  description: siteMeta.description,
  feeds: { rss: siteMeta.origin + '/feed.xml', json: siteMeta.origin + '/feed.json' },
  resolveMedia: media ? createMediaResolver(media, mediaManifest) : null,
};
