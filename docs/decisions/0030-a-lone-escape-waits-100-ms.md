<!-- vale Cairn.TwoHeadedHeading = NO -->

# A lone Escape waits 100 ms, and Escape with another key is Escape

<!-- vale Cairn.TwoHeadedHeading = YES -->

## Status

Accepted. Amends the key reading of 0027. The rest of 0027 stands.

## Context

Node waits 500 ms before it calls a lone ESC byte the Escape key. Back makes Escape a key people press often,
and half a second reads as a stall. Node also folds ESC and the next key into one key marked `meta`, so a
quick Esc then Enter would count as Enter.

## Decision

Options: (1) keep Node's 500 ms, the plainest; (2) read the bytes ourselves; (3) keep Node's decoder with
`escapeCodeTimeout` at 100 ms, and treat a key whose `meta` is set, or whose bytes begin with two ESC, as
Escape alone, dropping the other key.

We pick 3. Setup doesn't run over SSH (`setup-live`), so a key's bytes arrive together.

## Consequences

It costs one option and one rule in `keys.ts`. Undoing it removes both. Alt with a letter now acts as Escape,
and no screen uses Alt. On Node 26 a lone Escape arrived after 102 ms, and ESC then an arrow arrived with
`meta` unset, which the two-ESC rule covers (`format-draw`, row 5).
