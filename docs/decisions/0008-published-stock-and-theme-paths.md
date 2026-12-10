# Stock loaders and theme views publish under wildcard paths, with their source

## Status

Accepted

## Context

A site's routes call the engine's loaders and draw a theme's views. Until now each site carried its
own copy of that code: the showcase's chassis and the generated template held the loaders and the
views, so an engine update never reached a page the site had already copied. Moving the code into
the package needs a way for a route file to name it, and a way for a developer to read the code a
route file runs.

## Decision

Options: (1) one barrel export per layer, such as `./stock` re-exporting every loader; (2) a wildcard
subpath per folder, `./stock/*` and later `./themes/*`, with one module per path. We pick 2.

The package publishes `./stock/*` with `types`, `svelte`, and `default` conditions over
`dist/stock`, and `files` ships `src/lib/stock` beside `dist`. `tsconfig.json` sets
`declarationMap`, and the package step keeps only the maps under `dist/{stock,features,themes}`, so a
developer's go-to-definition on a stock import lands on shipped source, and no map names a file the
tarball lacks. A site's route file re-exports or imports the module it needs, such as
`export { load } from '@glw907/cairn-cms/stock/home'`.

Every check that enumerates `exports` expands a wildcard key over the built declarations: the
surface snapshot gains a section per module, and the tier, option, layer, and package checks read
each one. `check:package` refuses an `exports` target the tarball doesn't ship, a packed test under
`src/`, and a map outside the kept folders. `stock/site.ts` is the one module that imports
`virtual:site-config`, and `check:layers` refuses any other importer.

## Consequences

A route file names one module, and an engine update reaches every page the site hasn't taken over.
Holding this costs a surface section per stock module and a tarball that carries some source. A
barrel would have cost less to snapshot, but every route would load every loader and a developer
would read one large declaration file. Undoing it after six months means rewriting every site's
route shells. The evidence is the declaration-map probe in the stock research and the probe that
packed a tarball and resolved each map inside it.
