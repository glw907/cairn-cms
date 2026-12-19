# cairn reads a site's Cloudflare config through Cloudflare's loader

## Status

Accepted

## Context

`cloudflare.config.ts` is TypeScript, and it may be a function. The media seeder needs the R2 bucket's name,
and `cairn doctor` needs each binding's name and kind. `@cloudflare/config` exports `loadAndParseConfig`, which
evaluates and validates the file. Its `package.json` marks it a prerelease, and it reaches a site only as a
dependency of `cf`.

## Decision

The options were:

1. A reader of cairn's own over the file's text.
2. The built `worker.config.json`, which exists only after a build.
3. `@cloudflare/config` or `cf` as a peer of the engine.
4. One reader that resolves `cf` from the site's root and `@cloudflare/config` from `cf`, then calls
   `loadAndParseConfig`.

We pick option 4. `readCloudflareConfig(root)` lives in `src/lib/vite/cloudflare-config.ts` and is exported
through `./internal`, which carries no tier. Every reader in the repository calls it: the dev package's media
seeder, the doctor's checks, the lab tools, and the catalog's demo build. The engine adds no peer, as it never
named Wrangler one. A site with no `cf` installed, or a config that fails to load, raises a `CairnError` under
`config.cloudflare-config-unreadable` (record 0003).

## Consequences

One module changes when Cloudflare changes the loader, and a pinned test and the weekly guard fail first. The
reader depends on a function Cloudflare hasn't declared stable. Undoing this means changing that one module.
