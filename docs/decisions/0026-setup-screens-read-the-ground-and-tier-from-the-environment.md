# Setup's screens read the ground and the tier from the environment

## Status

Accepted

## Context

Setup's screens use color, and it must read on a light and a dark ground. The ground is the terminal's background color. Some terminals name
theirs in `COLORFGBG`. kitty and Ghostty don't. On a light terminal that names nothing, a palette made for dark leaves the help text at 1.5
to 1.

## Decision

Options: (1) ask the terminal for its background color; (2) read `CAIRN_THEME`, then `COLORFGBG`, then assume dark; (3) read the same two,
and when neither names the ground, color only the marks, in mid-tones that hold on both grounds. We pick 3. Option 1 waits on an answer that
some terminals never send, and the answer arrives among the key presses. Option 2 is wrong for most owners of a light terminal.

- **Ground.** `CAIRN_THEME` is `light` or `dark`. The last field of `COLORFGBG` means light when it is 7 or 15, and dark when it is another
  number. Any other value of either is ignored.
- **Text.** Body text always uses the terminal's own color. On an unnamed ground every label does too, with no dim attribute.
- **Color depth.** Node's `getColorDepth` gives it. A `NO_COLOR` that isn't empty, or a depth of 1, means one ink: no color and no weight
  sequence.
- **Marks.** A locale that isn't UTF-8 gets ASCII marks and keeps its color. Windows sets no locale variable and gets the Unicode marks.
- **Plain.** `CAIRN_PLAIN` counts only as exactly `1`. It means one ink, ASCII marks, and no motion: no spinner and no ticking clock.

The roles are Muted, OK, Failing, Unknown, and Accent. The marks are Pass, Failing, Held, Not started, Fix, Spinner, Sep, and Ellipsis.

## Consequences

An owner with an unusual ground sets one variable. A terminal with 16 colors picks what each color looks like, so contrast there is the
owner's palette and no test covers it. A plain run still moves the cursor, so it is no screen-reader mode. Undoing this decision means
changing one module, `src/lib/cli/term/look.ts`.
