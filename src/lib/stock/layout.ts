// cairn-cms: the loader for a site's root `+layout.server.ts`, which re-exports `layoutLoad` as
// `load`. It hands every page, the root error page included, the chrome's data: the menus, the
// site's name, the features it turns on, and whether any island can need hydrating.
import { readMenu, type NavNode } from '../nav/site-config.js';
import { config, features, hasIslands } from './site.js';

/**
 * The root layout's data, which a theme's header, footer, and `<title>` read.
 * @beta
 */
export interface LayoutData {
  /** Whether the adapter registers any island, so the layout loads hydration code only then. */
  hasIslands: boolean;
  /** The header's menu, from `menus.primary`, two levels deep. */
  nav: NavNode[];
  /** The footer's menu, from `menus.footer`, one level deep. */
  footerNav: NavNode[];
  /** The site's name, from `siteName` in `site.config.yaml`. */
  siteName: string;
  /** The ids of the features the site turns on, such as `tags`, from `features` in `cairn-site.json`. */
  features: readonly string[];
  /** The call-to-action links, from `menus.actions`, present only when that menu holds a link. */
  actions?: NavNode[];
}

// Read once: the config is fixed for the life of the build or the Worker.
const nav = readMenu(config, 'primary', 2);
const footerNav = readMenu(config, 'footer', 1);
const actions = readMenu(config, 'actions', 1);

/**
 * Load the chrome's data for every page.
 * @beta
 */
export function layoutLoad(): LayoutData {
  return {
    hasIslands,
    nav,
    footerNav,
    siteName: config.siteName,
    features,
    ...(actions.length > 0 ? { actions } : {}),
  };
}
