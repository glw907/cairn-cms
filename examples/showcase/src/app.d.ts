// The Worker's bindings are typed by .cloudflare/types/index.d.ts, which `vite build`, `vite dev`,
// `svelte-kit sync`, and `cf workers types` write from cloudflare.config.ts; `cloudflare:workers`
// types its `env` export with that `Env`. It infers `Env` from the config, so a binding edit needs
// no regeneration step.
/// <reference path="../.cloudflare/types/index.d.ts" />
import type { NavNode } from '@glw907/cairn-cms';
// App.Locals.cairnEditor (set by the engine's auth guard) ships with the engine.
import '@glw907/cairn-cms/ambient';

declare global {
  namespace App {
    // The root layout server load's return shape, declared app-wide so a component mounted in
    // more than one route tree (SiteHeader, in the theme's layout and error views)
    // reads page.data without a cast. Optional members: an error page outside a load's reach
    // still type-checks against the empty default.
    interface PageData {
      nav?: NavNode[];
      footerNav?: NavNode[];
      siteName?: string;
      hasIslands?: boolean;
      // The features cairn-site.json turns on.
      features?: readonly string[];
      // The site's `menus.actions`, present only when that menu holds a link.
      actions?: NavNode[];
    }
  }
}

export {};
