# The stock index records what cairn last wrote

## Status

Accepted

## Context

A made site's shells and generated files are cairn's until someone edits one, and no marker in a file
says so. The site commands need to tell a file cairn wrote from one someone edited. `cairn pages` reports
each file's state. The planned `cairn take-over` refuses to rewrite an edited shell, and the planned
`cairn update` rewrites a file nobody edited and names one somebody did.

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
shell or generated file equal to the installed version's `siteFiles` text is stock, and each file that
differs is edited. No command overwrites an edited file. An owner's file is never indexed. Only a command
that writes files saves the index, so `cairn pages` leaves no file behind.

Option 1 fails when a new version changes a shell's stock text. `update` would compare the file with the
new text, see a difference, and have no way to tell cairn's old text from an owner's edit. Option 2 needs
a separate comment syntax for each file language, and it puts cairn's marker in a file the owner edits.

## Consequences

When `cairn new` and `cairn add` land, they write the index too. A formatter that rewrites a file makes
it read as edited, which is the safe direction: `update` names it and never overwrites it.

A site with no index gets a first one in memory with nothing taken over, so a lost index loses the record
of every take-over. The index belongs in the site's commit. When the index is corrupt,
`site.index-unreadable` names the fix, which restores it from that commit.
