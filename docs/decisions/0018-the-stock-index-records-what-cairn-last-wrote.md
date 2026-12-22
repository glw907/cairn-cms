# The stock index records what cairn last wrote

## Status

Accepted

## Context

A made site's shells and generated files are cairn's until someone edits one, and no marker in a file
says so. The site commands need to tell the two apart. `cairn update` rewrites a file nobody edited and
names one somebody did, `cairn take-over` refuses to rewrite an edited shell, and `cairn pages` reports
each file's state.

## Decision

The options were:

1. Compare each file with the text the installed version's `shellFor` or `siteFiles` writes.
2. Put a marker comment in each file cairn writes.
3. Keep an index of the text cairn last wrote.

We pick option 3. `.cairn-stock/index.json` records, per path, the kind and the SHA-256 of the text cairn
last wrote, with each CRLF folded to LF. It also records the engine version, and each taken-over view or
part with its copy's path, its stock module, the version it was taken from, and its pristine copy's path
under `.cairn-stock/`. `schema/cairn-stock-index.schema.json` describes the file, and a command refuses an
index that breaks it with `site.index-unreadable`.

A file whose hash matches its entry is untouched. With no index, a command builds one in memory: each
shell or generated file equal to the installed version's `siteFiles` text is stock, and each that differs
is edited, so it is kept, named, and never overwritten. An owner's file is never indexed. Only a command
that writes files saves the index, so `cairn pages` and `cairn changes` leave no file behind.

Option 1 reads a stock text that a new version changed as an edit, so `update` could never tell its own
old text from an owner's change. Option 2 needs a comment form for each of three file languages, and the
marker sits in the file the owner edits.

## Consequences

`cairn new` and `cairn add` write the index too. A formatter that rewrites a file makes it read as edited,
which is the safe direction: `update` names it and never overwrites it. A site that loses its index
loses its record of what it took over, so the index belongs in the site's commit, and the condition's
remedy restores it from there.
