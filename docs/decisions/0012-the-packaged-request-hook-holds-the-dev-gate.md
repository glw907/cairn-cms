# The packaged request hook holds the dev gate

## Status

Accepted

## Context

A made site's `src/hooks.server.ts` must be a shell: a file the site never edits, which `shellFor`
writes and `update` can rewrite. The hook also loads the dev backend, behind `__CAIRN_DEV_BUILD__`,
a Vite define that folds only in the module that names it. The dev package mints an owner session
with no sign-in, so it must stay out of every deployed Worker.

## Decision

The options were:

1. The site keeps a hook file that holds the dev branch.
2. `src/lib/stock/hooks.ts` exports `handle` and `createSiteHandle(config)`, and names the define in
   that function.
3. The dev package exports the whole hook.

We pick option 2. Option 1 fails the shell test. Option 3 puts the production guard in a package a
deployed site never installs.

`createSiteHandle` returns the dev handle when `__CAIRN_DEV_BUILD__ && devBackendOptIn(env)` holds.
Otherwise it returns `sequence(...config.before, createAuthGuard({ runtime, ...config.guard }))`. In
a dev build the `before` handles run ahead of the dev handle, so a site's own handles run under both
branches. `SiteHandleConfig` takes `guard`, the guard's options less `runtime`, and `before`. A site
that customizes its guard replaces the shell with a file that calls `createSiteHandle`, keeps the dev
gate, and never calls `createAuthGuard` itself. `handle` is `createSiteHandle()`.

The runtime half of the gate, `devBackendOptIn` and the content-mode reader `devBackendContent`,
lives in `src/lib/sveltekit/dev-gate.ts`. The `./sveltekit` barrel doesn't re-export it, and the
`./stock/*` wildcard (record 0008) doesn't reach it. Stock imports it by relative path, and the
showcase's test routes take it from `./internal`, which carries no tier and no surface snapshot. Each
reader takes the Worker env as an argument rather than importing `cloudflare:workers`, because Node
loads `./internal` through `/vite` and the dev package's media seed, where that module doesn't exist.

The content mode comes from `CAIRN_DEV_CONTENT`: `fixtures`, `empty`, or unset for `repository`.
The opt-in uses `isDevBackendFlagSet`'s strict rule. Both read the Worker env, then the shell.

The engine names `@glw907/cairn-cms-dev` as a peer that `peerDependenciesMeta` marks optional, and
types the dynamic import with a local interface, since the dev package's declarations are built from
the engine. The admin's dev tidy stub moves to `stock/admin.ts` under the same gate when the admin
mount moves into stock.

## Consequences

The hook shell is one line, and no site code names the dev package. The e2e workflow's dry-run grep
and a site installed from packed tarballs hold the fold. Each `wrangler dev` launcher that wants the
seeded fixtures passes `--var CAIRN_DEV_CONTENT:fixtures`, since an unset mode now means the working
tree, which workerd cannot read. Undoing this means a hook file in every site again.
