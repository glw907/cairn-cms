// The lean site-config reader: the one parseSiteConfig call site. Kept separate from
// cairn.config.ts so the config parses once, and cairn.config.ts re-exports `siteConfig` from here
// rather than parsing it again. The Vite plugin serves the same value to the engine's stock
// modules, which read the menus and the site's name from it.
import { parseSiteConfig } from '@glw907/cairn-cms';
import siteYaml from './site.config.yaml?raw';

/** The parsed site.config.yaml, the single source every reader (feeds, routes, nav) shares. */
export const siteConfig = parseSiteConfig(siteYaml);
