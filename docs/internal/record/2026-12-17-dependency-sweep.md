# Dependency sweep for the move to `cf`, 2026-12-17

This is the survey that `cf-survey` of `docs/internal/plans/2026-12-17-cf-spec.md` owes, steps 1 to 3 of
`standards:dependency-upgrade`. It changes no manifest. The `cf-switch` and `cf-scaffold` tasks take the
bumps from it. Measured 2026-12-19 against `origin/main` at `8fb04728b`, with `npm view` for the registry's
newest versions and each package's published changelog for `current..latest`.

## Before

Three manifests carry a dependency in scope: the root, `examples/showcase`, and `src/lib/scaffold/owner.ts`
(the `DEV_DEPENDENCIES` a made site gets). `packages/cairn-cms-dev` declares none of the six. The
`@cloudflare/vite-plugin` and `@cloudflare/config` packages reach a site only through the adapter and `cf`, so
their current version is the showcase lockfile's, or none.

| Package | Manifest | Current | Wanted | Latest |
| --- | --- | --- | --- | --- |
| `@sveltejs/adapter-cloudflare` | `examples/showcase/package.json:40`; `owner.ts:424` | 9.0.1 (`^9.0.1`) | 9.1.0 | 10.0.1 |
| `@cloudflare/vite-plugin` | `examples/showcase/package-lock.json`, through the adapter | 1.70.2 | 1.72.3 | 2.2.0 |
| `@cloudflare/vitest-plugin` | root `package.json:292` | 1.10.1 (`^1.10.1`) | 1.13.0 | 1.13.0 |
| `wrangler` | root `package.json:326`, `examples/showcase/package.json:57`, `owner.ts:441` | 4.171.0 (exact) | 4.171.0 | 4.176.0 |
| `cf` | none yet | none | none | 1.2.0 |
| `@cloudflare/config` | none yet, through `cf` and the adapter | none | none | 1.3.0 |

`@cloudflare/vite-plugin` is wanted at 1.72.3, since adapter 9 declares `^1.69.1`; only adapter 10 moves it to 2.x. `wrangler` is exact, so wanted equals current. Adapter 10 depends on `wrangler ^4.169.0`, so the package
stays in both lockfiles after the direct dependency goes (the spec's accepted exception). The showcase
lockfile's `miniflare` is 5.20261123.1-beta and `workerd` 1.20261123.1; the root's are 5.20261127.1-beta and
1.20261127.1. Adapter 10 brings `@cloudflare/vite-plugin ^2.0.0-rc.9` and `cf` 1.2.0 brings `miniflare
^5.20261207.0`, so both move in the switch and `cf-switch` records the lockfile delta under `## After`.

Peer ranges checked. Adapter 10 needs `@sveltejs/kit ^3.4.0`, and the engine's showcase is on SvelteKit 3. The
vitest plugin needs `vitest ^4.1.0 || ^5.0.0`, met by the root's vitest 5. The vite plugin needs `vite ^7 ||
^8`, met by Vite 8. `cf` 1.2.0 declares `node >=22.19.0` (its 1.1.0 declared `^22.23.0 || ^24.22.0 || ^26.12.0`).
Nothing in `npm audit` blocks any of the six.

## Survey

### `@sveltejs/adapter-cloudflare` 9.0.1 to 10.0.1

Features to leverage:
- `cloudflare.config.ts` replaces the Wrangler file, so the showcase's `wrangler.jsonc` and the scaffold's
  `wrangler.ts` generator go (the spec's `cf-writer`, `cf-scaffold`, `cf-switch`).
- `persistState` and `remoteBindings` options replace `platformProxy`. The showcase passes
  `platformProxy: { remoteBindings: false }` at `examples/showcase/vite.config.ts:19`, which 10.0.0 removes.
- 10.0.1 restarts the dev platform proxy when `cloudflare.config.ts` or a declared secret changes, so a dev
  backend switch edit needs no manual restart.

Practices to change:
- The `config` option is gone. The adapter reads `cloudflare.config.ts` from the Vite project root.
- Local binding data moves to `<path>/v3` under `vite dev`, the same as `vite preview`. Anyone holding seeded
  dev data starts empty once, so the media seeder (`packages/cairn-cms-dev/src/media-seed/run.ts:2`) must write
  where the new state lives.
- It needs `@sveltejs/kit` 3.4 or later.
- 9.1.0 already runs `vite preview` in workerd through the Cloudflare Vite plugin, which is what lets
  Playwright's servers leave `wrangler dev`.

Gate risks:
Gate risk 1: `examples/showcase/vite.config.ts:19`, the adapter call with the removed `platformProxy` key; re-test `npm run build` in the showcase.
Gate risk 2: `examples/showcase/scripts/adapter-strip.test.mjs:6`, which imports the installed adapter and strips the plugins it really adds; re-test that the strip still matches adapter 10's plugin list.
Gate risk 3: `examples/showcase/playwright.config.ts:66`, the three `wrangler dev` servers with `--var` and `--inspector-port`; re-test the e2e suite under `vite preview`.

### `@cloudflare/vite-plugin` 1.70.2 to 2.2.0

Features to leverage: v2 stable (2.0.0) loads `cloudflare.config.ts` and drops Wrangler files. 2.1.0 adds a
`containers` option that skips Docker (unused here). 2.0.0 stops deleting `.cloudflare/output` when a tool
resolves the config without building, which matters to the gate's lint passes.

Practices to change: the plugin refuses a Wrangler file, so every `wrangler.*` read moves with the adapter.
Build output is `.cloudflare/output`, not `.svelte-kit/cloudflare`. 2.1.0 stops restarting the dev server when
the client `index.html` changes and matches HTML asset paths case-sensitively.

Gate risks:
Gate risk 4: `.github/workflows/e2e.yml:73` and `:129`, the `wrangler deploy --dry-run` steps behind the size check (`:105`) and the self-test, which read `wrangler.jsonc`; re-test that they become `cf deploy --prebuilt --dry-run` over the Build Output and still fail on a planted artifact.

### `@cloudflare/vitest-plugin` 1.10.1 to 1.13.0

Nothing here changes the repo's call. 1.11.0 to 1.13.0 add the `otlp` binding, `remote: true` for credential
bindings, a `containers` option, and updated default compatibility dates. Its `wrangler.configPath` option is
what `vitest.config.ts:157` uses; whether it reads `cloudflare.test.config.ts` is `cf-pool`'s probe.

Gate risks:
Gate risk 5: `vitest.config.ts:157`, `cloudflareTest({ wrangler: { configPath: './wrangler.test.jsonc' } })`, a default compatibility date that moved three times; re-test the Workers pool project.

### `wrangler` 4.171.0 to 4.176.0

Nothing in range for this repo's use, which drops the direct dependency. The five releases add Cloudflare
product commands, Container fixes, and a Node floor of 22.19 (undici 8). Nothing alters `wrangler dev`'s
`--var` or `--inspector-port` flags, so no behavior change reaches a task before `cf-switch` removes it.

### `cf` (new, 1.2.0)

Features to leverage: `cf deploy --prebuilt`, `cf d1 migrations apply`, `cf d1 create`, `cf r2`, and `cf workers
secrets` replace each Wrangler command the repo runs. 1.2.0 is the newest of 1.0.0 to 1.2.0 and lists the
`miniflare` the switch needs.

Practices to change: every run exports `CF_SEND_TELEMETRY=false DO_NOT_TRACK=1`. A made site starts with no
lockfile, so `owner.ts` pins `cf` exactly, as it pinned Wrangler.

Gate risks:
Gate risk 6: `src/lib/scaffold/owner.ts:441`, where `wrangler: '4.171.0'` becomes the `cf` pin; re-test the equality test between the scaffold and the showcase.
Gate risk 7: `scripts/gate/grade.mjs:56`, the deploy pattern; re-test it and its unit test against the `cf d1` and `cf deploy` steps.

### `@cloudflare/config` 1.3.0 (new, through `cf` and the adapter)

Features to leverage: `loadAndParseConfig` reads a site's bindings, which the media seeder uses in place of
`packages/cairn-cms-dev/src/media-seed/wrangler-config.ts`. 1.3.0 adds container `jurisdictions` (unused).

Practices to change: the package is marked a prerelease in `package.json`, and it moved from 1.2.0 to 1.3.0
within the week. Record 0016 already makes cairn read a site's config only through it.

Gate risks:
Gate risk 8: `packages/cairn-cms-dev/src/media-seed/wrangler-config.ts:1`, the hand-rolled reader of `r2_buckets`; re-test the media-seed unit tests against a `cloudflare.config.ts` fixture.

## Rulings

cf pin: 1.2.0
adapter range: ^10.0.1
Node floor: stays `>=24`; `cf` 1.2.0 needs only `>=22.19.0`, so nothing forces 24.22

The newest `cf` is exact because a made site has no lockfile. The adapter takes a caret, which a lockfile
holds, and a minor of it is a normal bump. The vite plugin gets no direct entry: adapter 10 declares it.

| Capability | Code | Ruling |
| --- | --- | --- |
| `cloudflare.config.ts` replaces the Wrangler file | `src/lib/scaffold/wrangler.ts` and `examples/showcase/wrangler.jsonc` | take now |
| `vite preview` runs the Worker in workerd | `examples/showcase/playwright.config.ts:66` | take now |
| `loadAndParseConfig` reads a site's bindings | `packages/cairn-cms-dev/src/media-seed/wrangler-config.ts` | take now |
| Dev proxy restarts on a config or secret change | `packages/cairn-cms-dev/src/handle.ts:108`, the manual `--var` advice | file |
| `cf d1 migrations apply` replaces the Wrangler step | `src/lib/scaffold/owner.ts` `migrate` script | take now |
| `containers` option and `otlp` binding | none; no use here | file |
| One typed config for the Worker's env | `examples/showcase/worker-configuration.d.ts`, `examples/showcase/src/app.d.ts` | refactoring pass |

## After

`cf-switch` lands the bumps that `cf-scaffold` took on the scratch branch, then takes the vite plugin's minor
in the showcase with `npm update @cloudflare/vite-plugin @cloudflare/config` and `npm dedupe`, step 4's form.
No `ERESOLVE`, and no lockfile was deleted. The delta is measured against `8fb04728b`, the survey's commit,
over each package in scope and the runtime they bring.

Root `package-lock.json` (25 packages moved: 5 added, 1 removed, 19 changed):

| Package | Before | After |
| --- | --- | --- |
| `cf` | none | 1.2.0 |
| `@cloudflare/config` | none | 1.3.0 |
| `@cloudflare/vitest-plugin` | 1.10.1 | 1.13.0 |
| `@cloudflare/workers-types` | 5.20261202.1 | 5.20261202.1, 5.20261216.1 |
| `miniflare` | 5.20261127.1-beta, 5.20261201.0-beta | 5.20261201.0-beta, 5.20261216.0 |
| `workerd` | 1.20261127.1, 1.20261201.1 | 1.20261201.1, 1.20261216.1 |
| `wrangler` | 4.171.0 | 4.171.0, the root devDependency `cf-final` removes |

`examples/showcase/package-lock.json`:

| Package | Before | After |
| --- | --- | --- |
| `@sveltejs/adapter-cloudflare` | 9.0.1 | 10.0.1 |
| `@cloudflare/vite-plugin` | 1.70.2 | 2.2.0, through the adapter |
| `cf` | none | 1.2.0 |
| `@cloudflare/config` | none | 1.3.0 |
| `@cloudflare/workers-types` | 5.20261202.1 | 5.20261202.1, 5.20261216.1 |
| `miniflare` | 5.20261123.1-beta, 5.20261201.0-beta | 5.20261201.0-beta, 5.20261216.0 |
| `workerd` | 1.20261123.1, 1.20261201.1 | 1.20261201.1, 1.20261216.1 |
| `wrangler` | 4.168.0, 4.171.0 | 4.171.0, through the adapter and the linked engine only |

The showcase's direct `wrangler` and `@cloudflare/vite-plugin` entries are gone. `npm ls` resolves `wrangler`
only under `@sveltejs/adapter-cloudflare` and the linked engine's root devDependency. The minor step moved
`@cloudflare/build-output-utils` 1.0.3 to 1.0.4, `@cloudflare/runtime-types` 1.0.5 to 1.0.6, `magic-string`
1.4.5 to 1.5.1, and `@types/node` 24.19.4 to 24.19.5 beside the rows above, so the showcase and the root now
run one `miniflare` and one `workerd`. `owner.ts` gives a made site the adapter at `^10.0.1` and `cf` at
exactly `1.2.0`, the rulings above. No major is held.

Each gate risk's re-test, run on this task's branch:

Gate risk 1 result: pass. In `examples/showcase`, `npm run check`, `npm run build`, `npx cf deploy --prebuilt --dry-run`, and `npm run migrate < /dev/null` each exit 0; the dry run ends `--dry-run: exiting now.`
Gate risk 2 result: pass. In `examples/showcase`, `npx vitest run scripts/adapter-strip.test.mjs` passes 1 of 1 against adapter 10's plugin list.
Gate risk 3 result: pass. The `e2e` check on pull request #442, run 50588565480 on `7c55c3a43`, passed `523 passed (10.0m)` with the three `vite preview` servers, and its retries notice reads `##[notice]none`.
Gate risk 4 result: pass. The same run printed `OK: no dev-backend artifact in the deployable Worker`, `--dry-run: exiting now.` from `npx cf deploy --prebuilt --dry-run`, `OK: Worker bundle 4499265 bytes (gzip) is under the 5242880-byte v1 hard budget`, and `OK: gate self-test: markers present in the flagged build's deployable bundle`, the planted-artifact control over the Build Output.
Gate risk 5 result: pass. `npm run test:integration` passes 467 tests in 37 files, under `cloudflare.test.config.ts`.
Gate risk 6 result: pass. `npx vitest run src/tests/unit/scaffold-showcase-equal.test.ts` passes 7 of 7.
Gate risk 7 result: pass. `npx vitest run src/tests/unit/gate-grade.test.ts` passes 45 of 45, with the deploy step named `npm run migrate:remote`.
Gate risk 8 result: pass. `npx vitest run --root packages/cairn-cms-dev src/media-seed` passes 53 of 53. The reader itself moves to `cloudflare.config.ts` in `cf-seed`.

## `cf` 1.2.0 to 1.4.0, 2026-12-28

The engine starts running `cf` itself, so `cf` moves from the root's devDependencies to its dependencies. Read
from the release notes of `cf@1.3.0` and `cf@1.4.0` and a comparison of the two bundles.

| Manifest | Before | After | Latest |
| --- | --- | --- | --- |
| root `package.json` | 1.2.0, devDependency | 1.4.0, dependency | 1.4.0 |
| `examples/showcase/package.json` | 1.2.0 | 1.4.0 | 1.4.0 |
| `src/lib/scaffold/owner.ts` | 1.2.0 | 1.4.0 | 1.4.0 |

The pin stays exact, so that a made site and the engine run one version. `npm audit --omit=dev` finds nothing.

Nothing the repo hand-rolls is replaced. Two new abilities are left for the work that touches their pages: 1.3.0's
`--<option>:file` could carry the SQL at `skills/cairn-extending-a-site/references/adopt-cairn.md:138`, and
1.4.0's `cf migrate --force` converts a Wrangler config with no questions (`MIGRATION-NOTES.md:325`). 1.3.0 also
requires some inputs that had defaults, none at a call site here.

`npm install` and `npm dedupe` also moved these transitive packages, each inside its declared range. In the root:
`@isaacs/nonrecursive-glob-match` 1.1.9 to 1.1.14, `@napi-rs/wasm-runtime` 1.3.0 to 1.3.1, `@tybys/wasm-util`
0.10.5 to 0.11.3, `ajv` 8.20.0 to 8.21.0 (eslint's 6.15.0 to 6.15.1), `brace-expansion` 5.1.0 to 5.1.6,
`fast-deep-equal` 3.1.3 to 3.1.5, `magic-string` 1.5.1 to 1.5.3, and `minimatch` 11.0.19 to 11.0.30. In the
showcase: `magic-string` 1.5.1 to 1.5.3. `miniflare`, `workerd`, and `@cloudflare/config` keep their versions and,
in the root, become runtime packages. No major is held.

Gate risk 9 result: pass. In `examples/showcase`, `npm run build` and `npx cf deploy --prebuilt --dry-run` exit 0; the dry run ends `--dry-run: exiting now.`
Gate risk 10 result: pass. The config loader: the unit tests that import `_cloudflare-config.ts` pass 16 of 16, and `node --test scripts/catalog/demo.test.mjs` passes 14 of 14.
Gate risk 11 result: pass. `npm run test:site-copies` passes 34 of 34, with sites made on `cf` 1.4.0.
Not run: `cf deploy ./assets` in `scripts/catalog/publish.mjs:400`, which needs a credential.
