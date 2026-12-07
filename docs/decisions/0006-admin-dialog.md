# Every admin modal is an AdminDialog

## Status

Accepted

## Context

The admin drew 23 `<dialog class="modal">` elements in 18 files. Each one wired `showModal`, its
close, the `method="dialog"` backdrop, and the return of focus to the control that opened it by
hand. Nine files carried their own copy of the focus return through `dialog-origin.ts`, and the
rest left it to the browser. A fix to any of those edges had to land in every file.

## Decision

Options: (1) leave the elements and document the recipe, as before; (2) a shared action on each
element; (3) one internal component, `AdminDialog.svelte`, that owns the element. We pick 3. The
component owns the `<dialog class="modal">` element, `showModal`, `close`, the focus return, and the
backdrop form, which it renders only when a caller asks. It exports `open(origin)` and `close()`,
passes every other attribute through to the element, marks the element `data-cairn-dialog`, and
takes the box as its children. On close it returns focus to the origin unless the caller already
moved focus somewhere else. It owns no header or body, so each dialog keeps its own markup.

`AdminDialog` stays internal and off every published path. A site that wants a dialog of its own
uses daisyUI's `modal`.

## Consequences

Focus return, the close path, and the cancel hold change in one file. The cost is a snippet
boundary in each dialog. Undoing this inlines the element in each dialog again. The
`editor-dialog-shell` task shows it works on six dialogs, with every visual baseline unchanged and
each dialog's attributes pinned by a test before it moved.
