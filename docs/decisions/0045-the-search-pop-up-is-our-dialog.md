# The search pop-up is a dialog cairn builds over Pagefind's JavaScript API

## Status

Accepted.

## Context

Pagefind ships a ready-made modal. We built that modal and a dialog of our own and drove both in Chromium. Both
passed axe, filled the screen at 320 pixels, and returned focus on close.

## Decision

Options: (1) Pagefind's modal, the plainest; (2) a `<dialog>` in each theme over Pagefind's JavaScript API. We pick 2.
The modal hides its Close button at 1440 pixels, can't show a message when its own script is missing, and can't be
taken over like a theme's other parts. Our dialog does all three.

## Consequences

cairn owns the keyboard and focus behavior and has to test it. No one has tried the dialog with a screen reader yet.
To undo, replace the dialog's markup with Pagefind's modal. The index doesn't change, and a site that took over the
part keeps its copy.
