// This theme's directive renderers: a partial map from directive name to a `build` function that
// replaces the chassis default. Empty, since Pennant renders every directive with the chassis markup.
import type { DirectiveRenderers } from '../../../stock/directives/compose.js';

/**
 * Pennant's directive renderers, which override no chassis default.
 * @beta
 */
export const renderers: DirectiveRenderers = {};
