/// <reference types="vite/types/importMeta.d.ts" />
// The module the cairnManifest() Vite plugin serves to `src/lib/stock/site.ts`, the one module allowed
// to import it. In a site the plugin builds it from `src/site/cairn.config.ts` and `cairn-site.json`;
// in the engine's own tests `vitest.config.ts` aliases it to a fixture. It lives outside src/lib so
// svelte-package never ships it: `stock/site.ts` annotates each export, so no emitted declaration
// names this module.
declare module 'virtual:site-config' {
  /** The site's adapter, from its config module. */
  export const cairn: import('../lib/site/types.js').CairnAdapter;
  /** The site's parsed `site.config.yaml`, from its config module. */
  export const siteConfig: import('../lib/nav/site-config.js').SiteConfig;
  /** The record's `kind`. */
  export const kind: import('../lib/site/record.js').SiteRecord['kind'];
  /** The record's `features`. */
  export const features: import('../lib/site/record.js').SiteRecord['features'];
  /** The record's `theme`, `waymark` when the record leaves it out. */
  export const theme: import('../lib/site/record.js').SiteRecord['theme'];
  /** The record's `themeOptions`. */
  export const themeOptions: import('../lib/site/record.js').SiteRecord['themeOptions'];
  /** The record's `aiPosture`, `undefined` until the owner chooses. */
  export const aiPosture: import('../lib/site/record.js').SiteRecord['aiPosture'];
  /** The record's `scaffold`. */
  export const scaffold: import('../lib/site/record.js').SiteRecord['scaffold'];
  /** The record's `deploy`. */
  export const deploy: import('../lib/site/record.js').SiteRecord['deploy'];
}
