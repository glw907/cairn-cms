# `siteFiles` returns every file of a made site, each with its kind

## Status

Accepted

## Context

The setup command, the showcase's equality test, and the repo's tools must agree on what a made site
holds. Today no one table says it. The showcase is the source, the template emitter copies it out and
strips marked lines, and the setup overlay adds two workflows on top. Each reader learns a made site
from a different copy.

## Decision

`siteFiles(record, options)` in `src/lib/scaffold/site-files.ts` returns `{ path, kind, text }` for each
text file. A file copied from the package, such as a starter set's files, comes back as `{ path, kind,
source }`: the caller reads it, and its path maps from `sets/<kind>/` to the site's root. `kind` is
`owner`, `shell`, or `generated`, and each path appears once.

- A shell is a file `shellFor` writes, one for each path `shellPaths` lists for the record's theme.
- A generated file is a fixed text every site shares, kept as a string constant in
  `src/lib/scaffold/generated.ts`. A change to it reaches every site on update.
- An owner's file is written once, when the site is made, and then belongs to the site.
  `wranglerConfig`'s output is one, when `options` carries the Cloudflare resources.

Texts are string constants and a set's files arrive as paths, so the function stays pure: it reads no
file and runs no command.

The showcase may differ from the table only where `examples/showcase/scaffold-exceptions.json` says so.
Each entry names one file and its reason, never a folder, a pattern, a shell, or a generated path. The
equality test, `write-site.mjs`, and the stable-source test read that file.

## Consequences

`cairn new`, `update`, and `doctor` read one table, and a generated text changes in one place. The
exceptions file is the one place the showcase may differ, so its length measures the drift. The first
version holds the shells and the generated files; the owner's files and a kind's starter set follow.
Undoing this after six months means rewriting every reader of the table.
