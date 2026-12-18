# `cairn doctor` reads a site through the config it builds with

## Status

Accepted

## Context

The Go doctor read a site's TypeScript by pattern and read a committed `site-facts.json`, because Go
couldn't evaluate the site's config. The `cairn` command is TypeScript, so it can load the site's
config the way the build does.

## Decision

The options were:

1. Keep a committed facts file that the build writes.
2. Parse `cairn.config.ts` and `vite.config.ts` as text.
3. Load the site's Vite config with the Vite the site installs, and evaluate what the doctor needs.

We pick option 3. One function, `loadSite` in `src/lib/vite/site-loader.ts`, loads the config and
returns the Vite root, the `cairnManifest()` options, SvelteKit's options, and the adapter's media
binding. The binding is evaluated by a virtual module of the loader through `evalVirtual`, whose
nested server loads the config a second time, so the site's aliases resolve as the build's do. The
doctor runs `loadSite` once per run, for every check that needs the site.

The loader's two failures are `CairnError`s, since an owner fixes both (record 0003):
`config.vite-config-missing` when the folder holds no Vite config, and
`config.manifest-plugin-missing` when the config has no `cairnManifest()`. `cairn manifest` raises
the same two.

SvelteKit's options come from the `api.options` of its `vite-plugin-sveltekit-setup` plugin. Kit's
source sets that field, and no Kit page documents it. When the field is absent, the loader returns no
Kit options, and a check that needs them reports `unknown` with a reason. A test on the installed Kit
pins the field.

`src/lib/cli/doctor/checks.ts` lists the checks in report order and exports their ids as
`CHECK_IDS`. Each check names its condition, its pass and skip titles, and whether it needs the
loaded site. A folder with neither `cairn-site.json` nor a `package.json` that names the engine is
not a cairn site: no check runs, and the verdict is `UNKNOWN`. In a site whose Vite config won't load,
the checks that read files alone still run, and each check that needs the config reports `unknown`
with the load error as its reason. The verdict is the first that applies: CRITICAL, UNKNOWN, WARNING,
then OK, which exit 2, 3, 1, and 0.

## Consequences

`site-facts.json` and its build check are gone, and no committed file can drift from the adapter. A
doctor run that needs the config costs about two seconds of Vite start. A Kit release that renames the
field turns one check `unknown` until the loader follows it.
