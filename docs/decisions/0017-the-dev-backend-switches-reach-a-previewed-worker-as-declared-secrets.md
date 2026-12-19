# The dev-backend switches reach a previewed Worker as declared secrets

## Status

Accepted

## Context

Record 0012 put the runtime half of the dev gate in `CAIRN_DEV_BACKEND` and `CAIRN_DEV_CONTENT`, read from the
Worker env and then the shell. Under `wrangler dev` a launcher passed each with `--var`. `vite preview` has no
such flag, and it passes the Worker only the names the config declares. `vite dev` still reads the shell.

## Decision

The options were:

1. Setup declares the switches in every site's config.
2. A build-time define carries them.
3. A config declares them as secrets only in a build made with `VITE_CAIRN_E2E=1`.

We pick option 3. The showcase's own `cloudflare.config.ts` declares `PUBLIC_ORIGIN`, `CAIRN_DEV_BACKEND`, and
`CAIRN_DEV_CONTENT` with `bindings.secret()` when `process.env.VITE_CAIRN_E2E` is `1`, and each preview process
supplies its values from its environment. A lab tool's made site gets the same three names from a wrapper
config that spreads the site's own. The config setup writes declares none of them. Option 1 puts a sign-in
switch in every deployed site's config. Option 2 moves a runtime choice into the build, against record 0012.

## Consequences

A default build folds the dev backend out and declares no switch. A deployed Worker does get a secret its
config doesn't declare: `cf-account` set one with `cf workers secrets bulk-edit`, the running Worker read it,
and it survived the next `cf deploy` (fact (c) of `docs/internal/plans/2026-12-17-cf-account-proof.md`). So a
switch set by hand on a deployed Worker reaches its env, and the fold is what keeps it from mattering: a
default build has no dev backend for the switch to turn on. The guard's `dev_backend_in_prod` refusal answers
a flagged build that reaches a non-local host. This replaces the last sentence of record 0012's consequences,
which names `--var`. A site that wants its own end-to-end suite copies the showcase's branch.
