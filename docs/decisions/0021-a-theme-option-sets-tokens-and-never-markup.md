# A theme option sets tokens and never markup

## Status

Accepted

## Context

Pennant's one option changes colors. Survey's `map-detail` option hides marks and turns dashed rules solid, the first option that isn't a
color. An option reaches a site as a stylesheet that `scripts/theme/build-tokens.mjs` writes and the site links after the theme's own.

## Decision

Options: (1) an option sets tokens alone, and the theme's views read them; (2) an option also passes a prop to the views; (3) two themes. We
pick 1, the plainest: it is what the build already does.

A mark an option hides reads a token as its `display`. A rule an option restyles reads tokens for its style and color. A token that an
option sets is written at the lowest specificity in `tokens.css`, so the option's sheet wins in every color mode and cookie state.

## Consequences

A site changes an option by swapping a stylesheet, with no rebuild of its shells. A hidden mark stays in the page, so it must be
decorative and hidden from assistive technology. An option can't reorder a page. Undoing this after a site stores an option means
teaching the shells to pass props. A test reads both options in every state.
