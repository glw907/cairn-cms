// The public routes' one config. The engine's stock module builds it from the site record and the
// adapter, so the catch-all route, the raw-markdown route, the preview route, and the home page
// share one origin, one render, and one media resolver.
import type { PublicRoutesConfig } from '@glw907/cairn-cms/delivery';
import { publicRoutesConfig as stockConfig } from '@glw907/cairn-cms/stock/public-routes';
import type { site } from './content.js';

// The stock config reads the site through `virtual:site-config`, which carries no type of this
// site's concepts. Its resolver globs the same files with the same adapter as `site`, so typing it
// by `site` restores the typed entry data the theme's article view reads.
export const publicRoutesConfig = stockConfig as unknown as PublicRoutesConfig<typeof site>;
