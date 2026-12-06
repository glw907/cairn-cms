# Per-entry state resets by a keyed mount

## Status

Accepted

## Context

SvelteKit reuses a page component across a same-route navigation, so the edit screen survived a
hop from one entry to another. It reset 20 fields by hand in an `$effect.pre`, and kept a list of
30 names it left alone on purpose. `tidy-controller.svelte.ts` and `figure-editor.svelte.ts` copied
that reset, keyed on a `getEntryKey` getter. A source-parsing unit test held all three lists in
step, and every new field or module had to join one of them.

## Decision

Options: (1) keep the reset and add each new module to the test; (2) reset in a `beforeNavigate`
hook; (3) key the mount in `CairnAdmin.svelte`, as it already keys the concept list and the
navigation editor. We pick 3. A screen that holds per-entry state is mounted under `{#key}` on the
entry, here `data.page.conceptId + '/' + data.page.id`, and no module carries an entry-key reset.

## Consequences

A new field needs no reset and no list entry. The cost is a full remount on a hop, which the edit
screen's inner `{#key}` already paid for its markup. A request still in flight is aborted when its
screen is destroyed, since no reset is left to abort it. Undoing this restores the effect and its
test. The `editor-key` task shows it works: the tests that hop between entries pass through a
keyed harness.
