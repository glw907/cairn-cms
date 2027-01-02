# The Vite plugin serves the site's config to stock as `virtual:site-config`

## Status

Accepted

## Context

Stock loaders live in the package and run in every site, so they can't import a site's files by a
path the package knows. They need the site's adapter, its parsed site config, and the values in
`cairn-site.json`. The chassis reaches the same files through the `#site` subpath import, which each
site declares in its own `package.json`. A loader published from the package has no such alias to
lean on.

## Decision

Options: (1) each stock loader imports the site's config by a path alias that every site declares,
as the chassis does with `#site`; (2) the `cairnManifest()` plugin serves one virtual module,
`virtual:site-config`, and one stock module imports it. We pick 2.

The plugin resolves `virtual:site-config` only for an importer whose path ends in `stock/site.ts` or
`stock/site.js`, or for a server dependency that `vite dev` pre-bundled into its cache, where the
copy of `stock/site.js` has another name. It fails with one line naming any other importer. The
module re-exports `cairn` and `siteConfig` from the plugin's `configModule` and exports each
top-level key of `cairn-site.json` by name, so a client chunk carries only the keys it imports. A
site with no record fails with one line when the module loads. Every other stock module reads the
site through `stock/site.ts`.

The same plugin checks `cairn-site.json` against its schema when a build starts. Ajv runs only there,
in the build, and never reaches a Worker bundle.

## Consequences

A site wires nothing beyond the plugin it already carries, and one module owns the reading of the
site's config. Holding this costs one virtual id and one importer rule in the plugin. Engine tests
that import `stock/site.ts` need an alias for the virtual id. Undoing it after six months means
changing every stock module's import. The site-update spike ran the virtual config through a build
and `vite dev`.
