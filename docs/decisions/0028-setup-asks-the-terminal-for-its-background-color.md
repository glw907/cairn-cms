# Setup asks the terminal for its background color

## Status

Accepted. Supersedes the Ground and Text parts of 0026.

## Context

0026 never asked the terminal, so on a ground no variable named, every label lost its color. The look
Geoff approved on 2026-12-26 needs the ground.

## Decision

Options: (1) keep 0026, the plainest; (2) ask with OSC 11 and wait a fixed time; (3) the same with a
device-attributes request behind it, whose reply ends the wait.

We pick 3. `openTerminal` returns a promise and asks once, in raw mode, before any screen. The order is
`CAIRN_THEME`, the answer, `COLORFGBG`, then 0026's unnamed ground. The wait ends at the reply or after 1
second. A filter ahead of the key decoder passes typed keys on and drops a late reply. By measured contrast the
answer picks the dark colors, else the light ones, else one ink with bold and underline.
It asks nothing under `CAIRN_THEME`, one ink, plain mode, or 16 colors.

## Consequences

It costs a parser and tests. Undoing it is one option, `query: false`. kitty and tmux answered within
3 ms (`format-draw`, rows 2 and 3). A terminal that answers neither waits 1 second.
