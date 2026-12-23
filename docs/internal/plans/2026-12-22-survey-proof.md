# Survey round: proof

Each task of `2026-12-22-survey-spec.md` that works on a scratch branch adds its section here. The theme itself stays on those
branches until the look is approved.

## survey-chrome

Scratch 1: d44d3a00e4fe9eb08d2f8b5ee7f6fa0fc93e7647

The folder starts as a copy of Waymark's. The tokens, the two options, the fonts, the manifest, the header, the collar, and the
layout sheet are Survey's. The home, archive, post, and error views are still Waymark's markup, and later tasks replace them.

What the chrome still differs in, beside each crop. The builder wrote these after looking at both images, and they are no grade.
Everything outside the header and the collar is left out.

| Crop | What still differs in the chrome |
| --- | --- |
| `home-light-1440` | matches, but for a row 40px wider, since the crop is a 1400px panel. The contour lines stretch to that width |
| `home-light-390` | The collar's links sit 1px lower, because each link's box is 24px tall for the target size. The rest is the crop's own 1px panel edge |
| `error404-dark-390` | The collar's links sit 1px lower, as above. The header matches. The frame predates the last two scratch commits, which change nothing the header or the collar draws at rest |

Devices and values:

- The header draws the fourth contour line from 768px up. The approved home crop has four lines at desktop, and every phone crop has three.
- The header's links are 44px tall and as wide as their labels, and its toggle is 44px square, inside the mockup's 60px and 52px bands. The
  toggle's glyph stays 16px on the column's edge.
- No contrast value was tuned. `audit` passed with Survey's own hexes, each written as the `oklch()` that converts back to it.
- `ink` sets the primary pair alone. The call-to-action button reads that pair through `var()`, so it follows the ink with no token of its own.
- No token gives the year rule its color yet. It is full-strength brown, `--survey-contour`, under `survey-sheet`, and the `base-300` hairline
  under `trace`. `--survey-rule-ink` switches the same way, but it holds the 70 percent mix. So `survey-home` needs a relative color from
  it, or a fifth token.
- The gate ran with `TMPDIR=/var/tmp/cairn-survey`. With the round's `$HOME/.cache/cairn-tmp`, `test:emit` fails in
  `.claude/skills/cairn-writing-docs/evals/run.test.mjs`, whose fake home then sits under the real `~/.claude`. Every other run used the
  round's folder.
