# Every theme names its color modes `light` and `dark`

## Status

Accepted

## Context

A site's `app.html` must be the same file whatever theme the site runs, so that a site can switch
theme without a step that rewrites it. Its inline script reads the visitor's saved color mode from
a cookie before first paint. The script runs before anything loads, so it can't import the theme's
daisyUI names, and a regular expression in it spells them out. Until now each theme chose its
names: `cairn` and `cairn-dark` for Waymark, `pennant` and `pennant-dark` for Pennant.
`theme-names.mjs` rewrote the expression at every lay-in, and the file differed by theme.

## Decision

Options: (1) every theme names its modes `light` and `dark`; (2) the packaged request hook writes
the script into each response; (3) an expression that accepts any name. We pick 1.

Option 2 needs the request hook to live in the package, and it doesn't yet. Option 3 would accept a
cookie that names a retired theme and apply a name no block defines, so the page would show the
default block, not the visitor's system scheme. An expression that matches only the two names
rejects that cookie, and the page falls back to the system color scheme.

Both house themes set `colorModes` to `{ "light": "light", "dark": "dark" }`. The tokens build
writes those names into each daisyUI block and the dark selectors, so the toggle and the cookie
check need no per-theme value. daisyUI treats a block named `light` or `dark` as a change to its
built-in theme of that name, and fills any key the block leaves out with the built-in value. Each
house theme's blocks set every key the built-in theme carries, so the rename changes no value. A
test in `build-tokens.test.mjs` checks that every key is set.

## Consequences

`app.html` and the toggle's config are the same in every site. `theme-names.mjs` now writes the same
output for every theme, and a later change removes it along with the lay-in step. The theme schema still accepts other names, so the
names are a convention the house themes keep until the manifest drops `colorModes`.

A block that leaves out a key now takes daisyUI's built-in value, where before the key had no
value. The audit's `theme-conformance` rule exempts a block named after a built-in theme from its
every-key check, so it no longer flags a missing key in a block named `light` or `dark`. The
house themes keep that coverage through the test above.

A visitor whose cookie holds an old name sees the system color scheme until they choose a mode
again. The admin's blocks keep the names `cairn-admin` and `cairn-admin-dark`, so a site's `light`
and `dark` blocks don't restyle the admin. Undoing this means a generated `app.html` again.
