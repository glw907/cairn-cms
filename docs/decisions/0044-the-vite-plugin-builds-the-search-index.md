# cairn's Vite plugin builds the search index with Pagefind

## Status

Accepted.

## Context

Search needs an index of the finished pages, so it has to be written after the build. A made site owns its
`package.json`, and `cairn update` can't add a script or a package there.

## Decision

Options: (1) a line in each site's build script, the plainest; (2) a deploy hook; (3) a step in the `cairnManifest()`
plugin. We pick 3. Every made site already loads that plugin, and the step reaches a site through an update alone. cairn
carries `pagefind` in its `dependencies`, and the plugin imports it only in a build with search on.

## Consequences

Each cairn install carries a binary of about 13 MB, search or no search. To undo, move the step to the site's build
script and the package to the site's `package.json`, which every site with search then does by hand.
