# Setup's screens draw inline, on streams they are handed

## Status

Accepted

## Context

Record 0013 gives every `cairn` command one frame, which writes once, when the command ends. Setup runs for minutes and asks questions, so
it needs a view that redraws while it runs. Geoff picked the normal terminal flow over a full-screen app on 2026-12-24.

## Decision

Options: (1) a full-screen app on the terminal's alternate screen; (2) inline screens that redraw in place and stay in the scrollback;
(3) line-by-line prompts with no redraw. We pick 2. Option 1 loses a finished run from the scrollback. Option 3 can't show a step list with
a clock, or a review that a person edits in place.

`src/lib/cli/term/` takes `{ input, output, env }` as arguments and never reads `process`. One module, `draw.ts`, owns every write and knows
the row the cursor rests on. A resize redraws in place and writes no clear-screen sequence. Terminals rewrap the lines already on screen
when a window narrows, so the redraw counts the rows those lines take at the new width before it moves up.

A view returns a result and never ends the process. The result is finished with an answer, or stopped with code 130. Opening the terminal
gives a third result, no terminal, before anything is written.

This is the one exception to record 0013. While a view runs, it is the writer, and the frame writes again after it returns.

## Consequences

Every screen must fit the window while it runs. The floor is 60 columns by 24 rows, and a smaller window shows a sentence that asks for a
larger one. The last drawing of a screen may be longer than the window, because nothing redraws it.

Both streams must be terminals that can move the cursor. A pipe or `TERM=dumb` gives the no-terminal result, and the caller falls back to
flags.

The redraw after a resize is proven on kitty. A terminal that rewraps differently may show a stray line until the next redraw. Undoing this
decision means a new draw module, and each screen's state and update functions stay.
