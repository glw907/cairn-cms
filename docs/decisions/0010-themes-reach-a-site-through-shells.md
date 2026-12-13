# A site reaches its theme through shells that name the theme

## Status

Accepted

## Context

A site must switch theme by changing its record's `theme` key and rewriting its generated files,
with no edit to a file its owner keeps. Today the showcase gets its theme two ways. Its home route
imports Waymark's packaged `Home.svelte` by name, whatever theme is laid in. Everything else comes
through the `#theme/*` alias, which points at `src/theme/`, a copy of the theme the lay-in step
writes at every `npm ci`. `src/site/cairn.config.ts` imports the islands registry, the icons, the
renderers, and both sheets through that alias.

## Decision

Options: (1) route files that draw a page are shells, written from the record, that import a view
from `@glw907/cairn-cms/themes/<id>/`; (2) `cairn.config.ts` imports the theme by name; (3) the lay-in
stays and copies each theme into the site. We pick 1.

Option 2 fails the switch-by-key test, since an owner keeps `cairn.config.ts`. Option 3 keeps a copy
of the theme in every site, which a package update can't reach.

A shell is a route file the site never edits. A server route re-exports a stock loader, and a page
route draws a view from the theme the record names. One internal function, `shellFor` in
`src/lib/scaffold/shell.ts`, writes every shell from one table, and a repo script,
`scripts/build/write-shells.mjs`, writes the table into a site or, with `--check`, fails when a file
differs. Each theme's views come from a per-theme table. A theme without a view for a page names
another theme's view until it has one.

Everything else a site takes from its theme goes through one shell per path the site's files import
through `#theme/*`: `theme.css` (the site's Tailwind entry, which imports the theme's packaged sheet
and excludes the site's `.claude`), `site.css`, `icons.ts`, `directives/renderers.ts`, and
`directives/islands/registry.ts`. The `#theme/*` alias keeps pointing at `src/theme/`. The site's
Tailwind entry is the one sheet entry: a packaged view imports no sheet, and the layout and error
shells pass the `#theme/*.css?url` hrefs to their views as props. Those `src/theme/` rows join the
table when the lay-in goes; until then no row writes under `src/theme/`.

`scaffold` is a layer above `themes` in `scripts/checks/layers.json`, so no theme or lower module
imports it. `shellFor` stays internal until the package publishes a `scaffold` entry.

## Consequences

An owner's file names no theme, and `cairn.config.ts` keeps its imports. The table grows a row each
time a route becomes a shell, and a test holds the showcase's route files equal to the table. A hand
edit to a shell fails that test and the script's `--check`. The checks that read
`src/theme/theme.css` keep that path. Undoing this means editing each site's config and route
files by hand again.
