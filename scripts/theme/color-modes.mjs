// The daisyUI block names of the two color modes, which every theme shares.

/**
 * The daisyUI block name of each color mode, the same for every theme. A site's `app.html` checks
 * the saved-mode cookie against these names before first paint, when it can import nothing, so no
 * theme may choose its own.
 */
export const COLOR_MODES = Object.freeze({ light: 'light', dark: 'dark' });
