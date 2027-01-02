// cairn-cms: the site, read once for every stock module. This is the one module that imports
// `virtual:site-config`, which the cairnManifest() Vite plugin serves from the site's
// `src/site/cairn.config.ts` and `cairn-site.json`. Every other stock module reads the site through
// the exports here, so a site has one composed runtime, one content resolver, and one metadata
// record, however many routes ask for them.
import { cairn, siteConfig, deploy, features as turnedOn } from 'virtual:site-config';
import { composeRuntime } from '../site/compose.js';
import type { CairnRuntime, SiteRender } from '../site/types.js';
import type { AiPosture, MediaConfig } from '../content/types.js';
import type { SiteConfig } from '../nav/site-config.js';
import { createSiteResolver, type UntypedSiteResolver } from '../delivery/site-resolver.js';

// Every markdown file under the site's content root, read at build time. The path is the site's own,
// since Vite resolves a glob that starts with `/` against the project root.
const files = import.meta.glob<string>('/src/content/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** The description a site gets when its `site.config.yaml` sets none, so no page renders an empty tag. */
const DEFAULT_DESCRIPTION = 'A cairn site.';

/**
 * The adapter's render function, which turns an entry's markdown body into html for its page. The
 * composed runtime doesn't carry it, so a stock loader reads it here.
 * @beta
 */
export const render: SiteRender = cairn.rendering.render;

/**
 * The adapter's media config, or `undefined` for a site with no media. A stock loader builds its
 * media resolver from it.
 * @beta
 */
export const media: MediaConfig | undefined = cairn.media;

/**
 * The site's composed runtime, folded from its adapter and its `site.config.yaml` by
 * `composeRuntime`. The admin, the guard, and the public loaders read this one value.
 * @beta
 */
export const runtime: CairnRuntime = composeRuntime({ adapter: cairn, siteConfig });

// The resolver parses every markdown file, so it is built on its first read. The root layout reads
// this module on every request, `/admin` included, and never touches the content.
let resolver: UntypedSiteResolver | undefined;
const built = (): UntypedSiteResolver => (resolver ??= createSiteResolver(cairn, files));

/**
 * The site's content resolver over every markdown file under `src/content`: look an entry up by
 * address, list a kind's entries, and list the addresses the catch-all route prerenders. It parses
 * the content on its first call.
 * @beta
 */
export const site: UntypedSiteResolver = {
  byPermalink: (path) => built().byPermalink(path),
  paths: () => built().paths(),
  concept: (id) => built().concept(id),
  all: () => built().all(),
  routable: (id) => built().routable(id),
  siteServed: (id) => built().siteServed(id),
};

/**
 * The site's metadata, as the public pages, the feed, the sitemap, and `robots.txt` read it.
 * @beta
 */
export interface SiteMeta {
  /** The site's name, from `siteName` in `site.config.yaml`. */
  title: string;
  /** The site's description, from `description` in `site.config.yaml`, or a stock sentence when it sets none. */
  description: string;
  /** The site's public origin, from `deploy.publicOrigin` in `cairn-site.json`. */
  origin: string;
}

/**
 * The site's metadata, composed once so every page and feed reads the same name, description, and
 * origin.
 * @beta
 */
export const siteMeta: SiteMeta = {
  title: siteConfig.siteName,
  description: siteConfig.description ?? DEFAULT_DESCRIPTION,
  origin: deploy.publicOrigin,
};

/**
 * The site's parsed `site.config.yaml`, for a stock loader that reads a menu or another key the
 * composed runtime doesn't carry.
 * @beta
 */
export const config: SiteConfig = siteConfig;

/**
 * The adapter's stance on AI crawlers, or `undefined` when the site declares none. The stock
 * `robots.txt` reads it.
 * @beta
 */
export const aiPosture: AiPosture | undefined = cairn.aiPosture;

/**
 * The ids of the features the site turns on, from `features` in `cairn-site.json`.
 * @beta
 */
export const features: readonly string[] = turnedOn;

/**
 * Whether the adapter registers any island component, so a theme's layout loads its hydration code
 * only when a page can hold an island.
 * @beta
 */
export const hasIslands: boolean = Object.keys(cairn.rendering.islands ?? {}).length > 0;

/**
 * Whether `resolver` holds a published `pages` entry whose id is `home`. With one, that page is
 * served at `/`, its own address redirects there, and the archive starts at page one. Every stock
 * loader that serves `/`, the catch-all, the archive, the sitemap, or the markdown twins asks
 * here, so they all agree.
 * @beta
 */
export function hasHomePage(resolver: UntypedSiteResolver): boolean {
  return (
    resolver
      .concept('pages')
      ?.all()
      .some((page) => page.id === 'home') ?? false
  );
}
