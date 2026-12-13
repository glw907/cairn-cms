// The theme's island registry: directive name to live Svelte component. Kept in a separate module,
// separate from cairn.config.ts, so the root layout can import just this small map to hydrate
// islands without pulling in the full adapter (the engine renderer, the icon set, the committed
// media manifest, hastscript) into the client bundle. cairn.config.ts imports this same map for
// `rendering.islands`, so the two stay one source of truth; defineAdapter validates it against
// every component that declares `hydrate: true`.
import type { IslandRegistry } from '../../../../islands/index.js';
import Banner from './Banner.svelte';

/**
 * Waymark's islands, keyed by directive name.
 * @beta
 */
export const siteIslands: IslandRegistry = { banner: Banner };
