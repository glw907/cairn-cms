# Every theme names its color modes `light` and `dark`

## Status

Accepted

## Context

A site's `app.html` must be one file whatever theme the site runs. Its inline script reads the
visitor's saved color mode from a cookie before first paint, and a regex in that script names the
theme's two daisyUI theme names. Until now each theme picked its own names, `cairn` and `cairn-dark`
for Waymark and `pennant` and `pennant-dark` for Pennant, so `theme-names.mjs` rewrote the regex at
every lay-in and the file differed by theme. The script runs before anything loads, so it can't
import the names.

## Decision

Options: (1) every theme names its modes `light` and `dark`; (2) the packaged request hook writes
the script into each response; (3) a regex that accepts any name. We pick 1.

Option 2 waits on the request hook, which moves into the package in a later round. Option 3 would
pin a visitor whose cookie names a retired theme to the default block for up to a year. A regex that
names exactly two values fails that stale cookie, and the page falls back to the system scheme.

Both house themes set `colorModes` to `{ "light": "light", "dark": "dark" }`. The tokens build
writes those names into each daisyUI block and the dark selectors, so the toggle and the regex need
no per-theme value. daisyUI treats a block named `light` or `dark` as a change to its built-in theme
of that name and fills each key the block leaves out from the built-in. Each house theme's blocks
set every key the built-in carries, and a test in `build-tokens.test.mjs` holds that, so the rename
changes no value.

## Consequences

`app.html` and the toggle's config are the same in every site, and `theme-names.mjs` loses its job;
it goes when the lay-in goes. A theme can't pick its daisyUI names, and a block that leaves out a
key now takes daisyUI's value where it once took none. A visitor whose cookie holds an old name
sees the system scheme once, until they choose again. Undoing this means a generated `app.html`
again. The admin keeps its own names, `cairn-admin` and `cairn-admin-dark`, so a site's names never
reach it.
