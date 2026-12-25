# Setup reads its keys with Node, and no prompt library

## Status

Accepted

## Context

Setup's screens need a text field and a choice list, so they need key presses by name, pasted text, and Ctrl+C. Record 0025 gives one module
every write to the terminal.

## Decision

Options: (1) `@clack/core` 1.6.0; (2) `emitKeypressEvents` from `node:readline`, with the input in raw mode. We pick 2. It adds no dependency
to every site that installs cairn, and one owner of the redraw is simpler than a library's renderer beside ours.

One check decides it. A text field holds its value as one string and splits it into characters again on every change. Its cursor column must
equal the painted width for ASCII, CJK, an accented letter, and an emoji with a variation selector. A probe of Node's key events on
2026-12-24 passed that check in kitty.

## Consequences

`src/lib/cli/term/` owns paste, Home, End, Delete, and Backspace itself. It also measures text itself, since Node exports no function that
gives a string's width in cells.

Node waits half a second after a lone Escape, in case more of a key sequence follows, so Escape acts late. An emoji can arrive as two key
events, and the text field must join them.

If the check fails on some terminal later, option 1 replaces the one module that reads keys.
