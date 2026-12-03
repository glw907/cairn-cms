# The folders under `src/lib` import in one order, held by `check:layers`

## Status

Accepted

## Context

`src/lib` has no stated import order. A low folder such as `content` imports types from `render`,
`auth`, `github`, and `sveltekit`, so a change high in the tree can break code that should not know
it exists, and no folder can be read or moved alone. Measured on 2026-12-03 under the target order,
32 file pairs point up. Nothing fails when a new one appears.

## Decision

Options: (1) state the order in a doc and hold it by review; (2) a lint rule per folder pair, such
as `import/no-restricted-paths`; (3) one ordered list, `scripts/checks/layers.json`, and one check,
`check:layers`, that reads every import form with TypeScript's preprocessor. We pick 3.

A folder or root script under `src/lib` imports only from its own row and the rows above it. The
entry files (`index.ts`, `internal.ts`, `ambient.ts`, and `auth-crypto`) import from anywhere, and
nothing imports them. A lower layer that needs a higher layer's type declares the narrow shape it
reads, and the higher layer satisfies it. Today's upward imports sit in the list's `exceptions`,
grouped by the task that clears them. The list only shrinks: an exception no import needs fails the
check, and the round ends with the key gone.

## Consequences

A new folder needs a row before its first file lands. The check costs one script, one JSON file,
and well under a second a run; undoing it removes those and one registry row. The rows name folders
the target adds later (`mail`, `site`), so the order is written once and the moves fill it in. The
check reads relative, `$lib`, and package-name imports, re-exports, `import()` types, and `.svelte`
scripts, and it ignores a path inside a string.
