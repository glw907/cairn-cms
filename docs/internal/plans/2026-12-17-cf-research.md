# Research for the `cf` spec

Evidence for `2026-12-17-cf-spec.md`, measured on 2026-12-17 at `origin/main`
`4f429fa4f48ab3b8f343be408b1e621e46500fc6`. Sections 1 to 16 are this spec's own reads. Sections A to D
are the spike's evidence, copied here because the brainstorm's scratchpad is deleted.

## 1. Rulings

Geoff, 2026-12-17, to the cairn brainstorm: "The beta release of cairn needs to use cf in place of
wrangler." and "I'm actively working on migrating the workstation default to cf and moving off wrangler."

The record the workstation session wrote is merged in `glw907/initiatives` (#187,
`cf-cli-and-site-retirement/research/2026-12-17-brainstorm-rulings.md`). Its rulings 4, 9, and 10 are the ones
this spec rests on: "Move the engine first. All sites are slated for a full rebuild.", "Cairn is building a
replacement for the Go tool now. The Go tool is depricated.", and "The cairn beta won't use it." That record's
call "Project 2 ends in a tagged cairn release" is overruled by the cairn brainstorm's item 12: nothing is
published. This spec supersedes that record's "project 2" paragraph.

The twelve design items Geoff confirmed are in the brief that wrote this spec and are restated in the spec's
"Intent" and tasks. Two of them change here, each a question in the spec: item 8's theme ports (section 12) and
item 9's "same pull requests" for docs (section 13, `cf-docs-admin`).

## 2. Searches

Each count is lines, from `git grep` at the measured commit.

| Pattern | Files | Lines |
| --- | --- | --- |
| `wrangler` | 147 | 707 |
| `Wrangler` | 35 | 63 |
| `wrangler\.jsonc` | 67 | 179 |
| `worker-configuration` | 27 | 39 |
| `\.dev\.vars` | 27 | 45 |
| `platform\.env` | 1 | 1 (`scripts/checks/check-snippets.mjs:239`, a comment on `App.Platform.env`; dismissed) |
| `getPlatformProxy` | 4 | 10 (comments in `src/lib/media/delivery-bucket.ts`, `src/lib/sveltekit/media-conditional.ts`, `media-route.ts`, and `src/tests/unit/media-route-platform-proxy.test.ts`; adapter 10 still calls it under `vite dev`, so they stay true and are dismissed) |

The spec's counting command, called **Count** in its tables:

```sh
P='wrangler|worker-configuration|\.dev\.vars\.example|cf-typegen'
git grep -hIiE "$P" -- <paths> ':!*package-lock.json' ':!docs/internal' ':!docs/decisions' ':!ROADMAP.md' \
  ':!*CHANGELOG.md' ':!MIGRATION-NOTES.md' ':!BACKLOG*' ':!src/tests/unit/fixtures' \
  ':!src/lib/admin/spellcheck-assets' ':!migrations' ':!examples/showcase/migrations-app' \
  | sed -E 's/WRANGLER_[A-Z_]+//g; s/\.wrangler//g' | grep -ciE "$P"
```

It prints 471 for `.` today. The pattern names Wrangler and the three things that go with it: the types file,
the secrets example file, and the typegen script. The `sed` removes two tokens and keeps the rest of the line,
so a line that names `.wrangler/state` and `wrangler dev` still counts. An earlier form dropped the whole line
and hid `examples/showcase/playwright.config.ts:59,73`, `examples/showcase/wrangler.jsonc:12`,
`durable-gotchas.md:254,320`, and `scripts/checks/check-symbols.mjs:403`. What it leaves out, and why:

- Lockfiles: adapter 10 depends on `wrangler`, which Geoff accepted (item 11).
- `docs/internal`, `docs/decisions`, `ROADMAP.md`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG*`: history
  and plans. `MIGRATION-NOTES.md` gains this round's notes and keeps its 13 old lines.
- `src/tests/unit/fixtures`: a recorded release body and a release-verify record.
- `src/lib/admin/spellcheck-assets`: the dictionary holds the word.
- `migrations` and `examples/showcase/migrations-app`: `0001_roles.sql:1` and `0000_signups.sql:1` name
  `wrangler d1 migrations apply` in a comment. An applied migration file isn't edited, under one rule for
  both folders, and both paths are Ask-only. #758 keeps that half.
- The token `WRANGLER_…`: environment names the adapter's own Wrangler still reads (`WRANGLER_SEND_METRICS` in
  `scripts/lab/made-site.mjs:116`, `scripts/theme/viewer/site.mjs:176`, `scripts/build/shipped-source.mjs:307`,
  `scripts/catalog/publish.mjs:393`, and the `WRANGLER_*` strip in `scripts/theme/viewer-no-account.test.mjs:24`).
- The token `.wrangler`: the ignored folder's name in `.gitignore` files and in `scripts/checks/check-symbols.mjs:395`,
  `scripts/lab/theme-fixture-copy.mjs:17`. Adapter 10's `vite dev` still runs Wrangler's proxy, so the ignore
  lines stay and gain `.cloudflare`.

The 471 lines by path, and the task that takes each to 0:

| Path | Lines | Task |
| --- | --- | --- |
| `src/lib/scaffold` | 38 | `cf-scaffold`, landed by `cf-switch` (`cf-writer` adds the new writer first) |
| `examples/showcase` | 54 | `cf-serve` and `cf-scaffold`, landed by `cf-switch` |
| `scripts/lab` | 12 | `cf-tools`, landed by `cf-switch` |
| `scripts/theme` | 7 | `cf-tools`, landed by `cf-switch` |
| `scripts/gate` | 2 | `cf-scaffold`, landed by `cf-switch` (`grade.mjs:56`, `README.md:112`), since the grader's unit test runs in the `test` job |
| `.github` | 9 | `cf-serve`, landed by `cf-switch` (`e2e.yml`, under `## Before merge`) |
| `scripts/catalog` | 25 | `cf-catalog`, all of it. `cf-tools` changes only what `demo.mjs` reads from a made site, and leaves the `wrangler.json` it writes and the `wrangler deploy` that `publish.mjs` runs as a matched pair |
| `vitest.config.ts` | 3 | `cf-pool` (1, the pool option); `cf-scaffold` (2, the spawn test's path) |
| `scripts/test` | 1 | `cf-pool` (`component-rerun-triggers.mjs:28`). Nine files name `wrangler.test.jsonc`: that one, `gate-table.json`, `gate-tiers.md`, `vitest.config.ts`, `src/tests/cloudflare-test.d.ts`, `integration/content-routes-preview.test.ts`, `unit/_rerun-trigger-paths.ts`, `unit/gate-tier.test.ts`, and `unit/media-route-platform-proxy.test.ts` |
| `scripts/checks` | 12 | `cf-pool` (`gate-table.json:20`); `cf-scaffold` (`api-surface.md` 3, `check-surface-leaks.json:643`, `errors.json:29`); `cf-final` (`check-package-files.mjs:220`, `check-snippets.mjs` 2, `check-symbols-allowlist.mjs` 2, `check-symbols.mjs` 2 of 4) |
| `packages/cairn-cms-dev` | 52 | `cf-seed` (media seed, 40); `cf-signin` (`handle.ts` 5, `env.d.ts` 1); `cf-docs-skills` (`README.md` 6) |
| `src/lib/sveltekit` | 10 | `cf-signin` (`dev-gate.ts` 3, `guard.ts` 1); `cf-docs-admin` (`building.ts` 1, `platform-bindings.ts` 5) |
| `src/lib/dev-flag.ts` | 2 | `cf-signin` |
| `src/lib/diagnostics` | 14 | `cf-docs-admin` (`conditions.ts`) |
| `src/lib/admin` | 1 | `cf-docs-admin` (`CairnTidySettings.svelte:622`) |
| `src/lib/media`, `src/lib/cloudflare` | 2 | `cf-docs-admin` (`media/config.ts:32`, `cloudflare/rate-limit.ts:12`) |
| `docs/admin` | 34 | `cf-docs-admin` (`deploys.md` 4, `is-it-working.md` 19, `rotate-the-github-app-key.md` 7, `site-record.md` 3, `troubleshooting.md` 1) |
| `skills` | 42 | `cf-docs-skills` (13 files) |
| `.claude/skills/cairn-build` | 29 | `cf-switch` (`admin-smoke-test.md` 26, `SKILL.md` 3); `cf-pool` (`gate-tiers.md` 1) |
| `.claude/skills/cairn-writing-docs` | 36 | `cf-evals` |
| `.claude/skills/cairn-writing-engine-code` | 14 | `cf-evals` (`durable-gotchas.md`) |
| `src/tests` | 71 | each task takes the tests of the code it changes; `cf-final` takes what is left |
| `package.json` | 1 | `cf-final` (the root `wrangler` devDependency, once `cf-catalog` stops calling it) |

`.dev.vars`, 45 lines in 27 files. The root `.dev.vars` file stays the place a developer keeps local secrets,
so a line that names it stays true and is dismissed: `.gitignore` (2), the showcase's `.gitignore` (3),
`docs/admin/is-it-working.md`, `debug.md` (2), `tidy-and-ai-posture.md`, `conditions.ts`, `dev-gate.ts`,
`handle.ts`, `durable-gotchas.md`, and `s12-tidy-and-posture.json`, each reworded only where it also names
Wrangler. A line that names `.dev.vars.example` goes, and the Count sees it: `generated.ts` (3 of its 5),
the showcase's `.dev.vars.example`, `.prettierignore`, `scaffold-exceptions.json`, `src/app.d.ts`,
`src/lib/env-check.ts`, `worker-configuration.d.ts`, `playwright.config.ts`, `adopt-cairn.md` (2),
`platform-bindings.ts`, and `src/tests/types/generated-env-satisfies.ts`.

`worker-configuration`, 39 lines in 27 files, every one counted: the showcase's `.prettierignore`,
`scaffold-exceptions.json`, `src/app.d.ts` (2), and `src/lib/env-check.ts`; `generated.ts` (3);
`src/tests/types/generated-env-satisfies.ts` (2), `src/tests/types/tsconfig.json`, and
`src/tests/unit/check-symbols.test.ts` (2); the eval setups `s01` (2), `s14`, `s15`, and the case `s14`;
`admin-mount.md` (2), `adopt-cairn.md`, and `debug.md`. The fixture
`src/tests/unit/fixtures/gate-pages/release-body-v0.99.0-rc.3.md` is history.

`docs/editors` and `claude/` hold no hit. Wrangler files in the tree, by
`git ls-files | grep -iE '(^|/)wrangler[^/]*\.(jsonc?|toml)$|worker-configuration\.d\.ts|\.dev\.vars\.example$'`:
`wrangler.test.jsonc` (`cf-pool`), and `examples/showcase/wrangler.jsonc`, `worker-configuration.d.ts`, and
`.dev.vars.example` (`cf-switch`).

`event.platform`: the spike's grep covered `src/lib` and the dev package and found no read. The wider pattern
`platform\.env` has the one comment hit above.

Other hits the counts hide:

- `src/lib/scaffold/generated.ts:216` names `scripts/dev.mjs` among "Files cairn's setup writes", and
  `ownerTexts` writes no such file. `cf-switch` rewrites that `.prettierignore` text and drops the line.
- `scripts/catalog/demo.mjs:180` copies `.svelte-kit/cloudflare/client`. Adapter 10 writes the static files to
  `.cloudflare/output/v1/workers/default/assets`.
- `src/tests/types/generated-env-satisfies.ts:7` references the showcase's `worker-configuration.d.ts`.
- Adapter 10 throws when `static/_headers` exists (`index.js`: "The _headers file should be placed in the
  project root rather than the static directory"). The showcase has no `static/`. Round `command`'s
  `config.no-referrer-blanket` reads `static/_headers`; section 9 amends it to read the root `_headers`.
- `src/lib/scaffold/owner.ts:285-339` writes a made site's `src/site/record.test.ts`, which parses
  `wrangler.jsonc` with its own JSONC stripper.

## 3. What a made site holds after the work

These are the texts `cf-writer` and `cf-switch` write. Each value goes through `JSON.stringify`, as
`wranglerConfig` does today, so a quote or a backslash in a name survives.

`cloudflare.config.ts`, an owner's file, from `cloudflareConfig(record, resources)`:

```ts
import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: "<resources.workerName>",
    compatibilityDate: "2026-08-21",
    observability: { enabled: true },
    assets: { notFoundHandling: "none" },
    env: {
      PUBLIC_ORIGIN: bindings.text("<record.deploy.publicOrigin>"),
      AUTH_DB: bindings.d1({ name: "<authDatabase.name>", id: "<authDatabase.id>" }),
      MEDIA_BUCKET: bindings.r2({ name: "<mediaBucket>" }),
      EMAIL: bindings.sendEmail({}),
      ASSETS: bindings.assets(),
      GITHUB_APP_PRIVATE_KEY_B64: bindings.secret(),
      ANTHROPIC_API_KEY: bindings.secret(),
    },
  },
});
```

`upload_source_maps` has no line: `cf deploy` uploads the maps in the Build Output (406 in the spike's
`bundle/`). `migrations_dir` has no key in this format; the folder moves to the `migrate` script's `--dir`.
`dev.port` is dropped; `vite preview` serves on 4173 by default, the port `PUBLIC_ORIGIN` names in the showcase.
Under secret branch B (section 4) the `ANTHROPIC_API_KEY` line is written as a comment. Under account branch 2
the object gains `accountId: "<resources.accountId>"` beside `worker`.

`package.json` scripts (`SCRIPTS` in `owner.ts`): `preview` becomes `vite preview`; `cf-typegen` goes; with
resources, `migrate` is `cf d1 migrations apply <authDatabase.id> --dir node_modules/@glw907/cairn-cms/migrations`.
`npm run migrate -- --local` applies the same folder to the local database. `cf-admin-css` removes `predev`,
`prebuild`, `precheck`, and `dev:admin-css` earlier in the chain.

`package.json` devDependencies (`DEV_DEPENDENCIES`): `@sveltejs/adapter-cloudflare` `^10.0.1`; `cf` pinned to
the exact version `cf-survey` rules, since a made site starts with no lockfile and Wrangler was pinned the same
way; `wrangler` goes. `@cloudflare/vite-plugin` is no direct dependency: adapter 10 declares it
(`"@cloudflare/vite-plugin":"^2.0.0-rc.9"`), and today's showcase reaches 1.70.2 the same way.

Generated files (`GENERATED_FILES`), each byte-equal in the showcase:

- `vite.config.ts`: `adapter: adapter({ remoteBindings: false })`, with its comment reworded. Adapter 10
  removed `platformProxy` and throws on it.
- `src/app.d.ts`: one line, `/// <reference path="../.cloudflare/types/index.d.ts" />`, replaces the
  `@cloudflare/workers-types` and `worker-configuration.d.ts` references, with its comment reworded.
- `.gitignore`: gains `.cloudflare`, keeps `.wrangler` and the `.dev.vars` lines, loses `!.dev.vars.example`.
- `.prettierignore`: loses `.dev.vars.example`, `scripts/dev.mjs`, and the `worker-configuration.d.ts` pair.
- `.github/workflows/deploy.yml`: the two token steps become `npm run migrate` and `npx cf deploy --prebuilt`,
  the job gains `env: CF_SEND_TELEMETRY: "false"`, and the comment says "the two cf steps". The text stays
  fixed for every site, as record 0011 requires.

`src/site/record.test.ts`, an owner's file: it imports `../../cloudflare.config.ts` and compares
`worker.env.PUBLIC_ORIGIN.value` with the record, and the `migrate` script's id with `worker.env.AUTH_DB.id`.
`defineConfig` returns its argument (probed: `defineConfig(o) === o` prints `true`), so the import is the
object. The JSONC stripper goes.

The showcase's own `cloudflare.config.ts` is one of the owner's files, so the equality test never compares its
text. It follows setup in everything but two things: `APP_DB`, and the end-to-end branch of section C. Under
secret branch B it too writes `ANTHROPIC_API_KEY` as a comment, so `APP_DB` stays the one allowed extra. A new test in
`scaffold-showcase-equal.test.ts` loads both through `loadAndParseConfig` and compares the `worker` objects,
naming `APP_DB` as the one allowed extra. The showcase's `migrate` script applies both databases.

## 4. The branches the account proof picks

`cf-account` measures six facts (a to f, section 13) and picks one secret branch and one account branch. The
tasks after it read the pick from its proof file.

Secrets. `bindings.secret()` is documented as "A secret that the Worker requires", and `SecretBinding` takes no
options, so cf can't mark `ANTHROPIC_API_KEY` optional. Local runs only warn: `preview-1.log` prints "Missing
required secrets for Worker" and then serves.

- **Branch A**, when fact (a) shows a deploy succeeds with a declared secret unset: setup declares both
  secrets, as section 3 shows.
- **Branch B**, when the deploy refuses: setup declares `GITHUB_APP_PRIVATE_KEY_B64` and writes the
  `ANTHROPIC_API_KEY` line as a comment that says to uncomment it after setting the secret. The showcase does
  the same. Fact (c) then says whether an undeclared secret set on the Worker survives a deploy, which
  `cf-docs-admin` needs for the tidy page.

Account. The CI page says of `CLOUDFLARE_ACCOUNT_ID`: "Without it, `cf` uses `accountId` from
`cloudflare.config.ts`, then prompts you to choose if the token can access more than one account."

A made site's deploy workflow holds one of two tokens (`docs/admin/deploys.md:21`, #424, #461):

- The minted key: a Cloudflare user token named `cairn-deploy-<run id>`, with Workers Scripts, D1, and
  Workers R2 Storage write on the owner's account. `ws-cairn-gate` (`CF_WS_CAIRN_GATE_TOKEN`) has this
  shape for the account question: it is user-owned, holds those three with more, and has no Account
  Settings Read.
- The owner's setup token, on a run with `CAIRN_CF_SETUP_TOKEN` (`scope-verdict-setup-token`). The clean
  room's was `ws-cairn-cleanroom` (`CF_WS_CAIRN_CLEANROOM_TOKEN`): account-owned, with Account Settings Read.
  The token inventory gives it an end date of 2026-12-09, eight days before this spec, so it may no longer
  authenticate. The name is still in the store.

`cf-account` measures fact (e) with `ws-cairn-gate`, and with `ws-cairn-cleanroom` if
`cf auth whoami` accepts it. No other token on the test account has the second shape.

- **Branch 1**, only when both shapes deploy and migrate with no account id: nothing changes, and the
  workflow passes `CLOUDFLARE_API_TOKEN` alone, as it does today.
- **Branch 2**, otherwise, and when the second shape couldn't be measured: `CloudflareResources` gains
  `accountId`, and `cloudflareConfig` writes it. A config that carries the id works with either token, an
  account id isn't a secret, and a second repository secret is a second setup step.

Facts (b), (d), and (f) go to round `setup`'s design: how the key reaches a first deploy, and whether a secret
set afterward is live without a redeploy. ROADMAP's "Declare required Worker secrets without breaking local
dev" (line 1128) recorded the same order problem under Wrangler.

## 5. Mechanisms, each with its label

1. **A SvelteKit site builds, serves, and dry-run deploys as a cf project with no Wrangler config**
   (probed; section A points 2, 3, 5, 6, 8). `cf migrate` refuses SvelteKit ("cf does not support SvelteKit
   projects yet"), so the conversion is by hand.
2. **A real `cf deploy --prebuilt` of that Build Output works** (unprobed; nothing has touched an account).
   `cf-account` proves it first.
3. **Playwright's three servers run under `vite preview`** (unprobed; two previews were served by hand,
   Playwright never ran). `cf-serve` and `cf-green` prove it on CI. The least-proven local point.
4. **`loadAndParseConfig(path, { isPreview, mode })` from `@cloudflare/config` returns a site's bindings**
   (probed on Node 24.21 and 26, section A point 10). The package's `package.json` carries
   `"workers-sdk": {"prerelease": true}` and only an `import` condition, so it resolves with
   `findPackageJSON` from `node:module` and an `import()` of `dist/index.mjs`. It moved from 1.2.0 to 1.3.0
   between the spike and this spec.
5. **A config file can spread another** (probed here): a `cloudflare.config.ts` that imports
   `./cloudflare.site.config.ts` and adds three `bindings.secret()` entries loads through
   `loadAndParseConfig` with all five bindings. The import needs its `.ts` extension; without it the load
   fails with `ERR_MODULE_NOT_FOUND`. The lab tools use this to give a made site the dev-backend switches.
6. **Only a declared secret reaches a previewed Worker** (probed, section A point 4). `vite preview` reads
   declared secrets from the environment or the root `.dev.vars`.
7. **`vite dev` reads secrets from `.svelte-kit/cloudflare/.dev.vars` or the environment, never the root
   file** (probed, section A point 3). This contradicts the cf docs' "Local variables and secrets".
8. **The Tailwind Vite plugin compiles `src/admin.css` to the same classes as the CLI** (probed here). With
   the admin layout importing `../../admin.css`, `vite build` passed and wrote a 47,596-byte sheet. The
   CLI's `.cairn/admin.css` holds 547 class selectors, and all 547 are in the Vite sheet once minified forms
   are matched (`::before` as `:before`, merged selector lists, `[aria-invalid=true]` unquoted). Layer order
   in the rendered page is unprobed; CI's visual specs decide it.
9. **`cloudflareTest({ config })` runs the Workers pool from a `cloudflare.config.ts`** (probed, section A
   point 9, on `@cloudflare/vitest-plugin` 1.12.1; 1.13.0 is current).
10. **`cf d1 migrations apply <id>` runs with no prompt when it has no terminal** (probed locally:
    "Using fallback value in non-interactive context: yes"). It takes the database id only: "Expected a D1
    database ID ... Database names and binding names are not accepted." It has no `--remote` and no `--force`.
    The remote form is unprobed. `cf d1 query <id> --local` is refused (probed here: "This command has no
    local equivalent"), so the smoke seeds its rows with a second `migrations apply --local` over a scratch
    folder and its own `--table`. `cf r2 objects get <key> --bucket-name <bucket> --local` reads a local
    object back (probed here).
11. **`cf deploy <directory>` deploys an assets-only Worker and reads `cloudflare.config.ts` for its name**
    (documented, `/cf/projects/`: "`cf` skips the build and deploys the files as an assets-only Worker. When
    the project has a `cloudflare.config.ts`, `cf` uses its Worker settings, such as the name."). Unprobed.
    `cf-catalog`'s own pull request proves it: `catalog.yml` publishes to the proving target with
    `ci-cairn-demos-proving`, a token of production's shape (Individual Workers Editor on one Worker), and
    `publish.mjs:127` fetches each demo at `DEMO_ORIGIN` after its deploy. Whether `cf deploy` keeps a custom
    domain the config doesn't name is unprobed, and that fetch fails if it doesn't. The demo's config
    carries no `accountId`; `publish.mjs` passes `CLOUDFLARE_ACCOUNT_ID`, so account branch 2 changes nothing
    there.
12. **The Build Output holds the deployable bundle** (probed): `.cloudflare/output/v1/workers/default/bundle`
    holds `index.js`, `server.js`, and `server/`, with 406 maps. `cf deploy` has no `--outdir`, so the
    `e2e.yml` fold and size steps read that folder after `npm run build`.
13. **Workers Builds treats a repository with `cloudflare.config.ts` and a `cf` dependency as a cf project**
    (documented, deploy-buttons page): build `npx cf build`, deploy `npx cf deploy --prebuilt`, "even if
    package.json defines build or deploy scripts". This is why the admin sheet can't depend on `prebuild`.
14. **A scheduled workflow that isn't a pull-request check is listed in `.github/ci-green.json`'s
    `neverOnPullRequest`** (in the repo: `tsgo.yml`, `catalog-check.yml`).
15. **A new workflow can't be dispatched from a branch** (documented, GitHub, "Manually running a
    workflow": the workflow file must be on the default branch). `cf-guard` therefore proves its workflow
    with a `pull_request` trigger on two scratch commits, and removes the trigger.
16. **`catalog.yml` makes a real deploy on a pull request** (in the repo). On a pull request that touches
    `scripts/catalog/**`, `scripts/theme/**`, `src/lib/themes/**`, `sets/**`, or `definitions/**`, it runs
    `publish.mjs --reset` and a second no-op publish against the `catalog-proving` environment, and on a
    push to `main` it publishes to the catalog. This is CI's standing behavior, not a task's act. The pull
    requests that trigger it here: `cf-tools`' scratch pull request, `cf-switch`, `cf-seed`, and `cf-catalog`.
17. **Baselines regenerate on CI** (in the repo, `e2e.yml:149-162`): `gh workflow run e2e.yml --ref <branch>
    -f update_snapshots=true` runs the three visual specs by file path with `--update-snapshots` and commits
    the changed PNGs to that branch.
18. **A secret reaches a Worker from a file** (documented, `--help`, section D): `cf deploy --secrets-file
    <path>` and `cf workers secrets bulk-edit --file <path>`. `--text`, `--body`, and `--secrets` put the
    value on the command line. `cf` 1.1.0's help shows no stdin form.

Assumptions more than one task rests on: 1 (every task), 2 (`cf-writer`, `cf-scaffold`, `cf-catalog`,
`cf-docs-admin`), 3 (`cf-scaffold`, `cf-switch`, and every later task's CI), 4 (`cf-seed`, `cf-doctor`, the equality test).
Mechanism 3 is the least proven; mechanism 2 is next.

Node: `cf` 1.1.0 declares `"node":"^22.23.0 || ^24.22.0 || ^26.12.0"`, and the engine declares `>=24`. The
generated workflows pin `node-version: 24`, which resolves to the newest 24. `cf-survey` rules whether the
engine's floor moves to 24.22.

## 6. The options for each choice

Where the D1 id lives outside the config. `cf d1 migrations apply` takes the id, and the generated workflow is
fixed text (record 0011: "A generated file is a fixed text every site shares").

1. Write the id into `deploy.yml`. It makes a generated file depend on the resources, so `update` would need
   the id to rewrite the file, and record 0011 would be amended. This is the brainstorm's call, and the code
   proves it wrong.
2. Make `deploy.yml` an owner's file. The engine could then never repair a site's workflow.
3. A generated `scripts/migrate.mjs` that imports the config and spawns `cf`. No copy of the id, and one more
   file in every site.
4. The pick: a `migrate` script in the owner's `package.json`, which the fixed workflow runs. The id has one
   copy outside the config, and the site's `record.test.ts` fails when the two differ, as it already does for
   `PUBLIC_ORIGIN`.

How cairn's tools read the config.

1. A parser of cairn's own over TypeScript text. The brainstorm ruled it out.
2. Read `.cloudflare/output/v1/workers/default/worker.config.json`. It is plain JSON with every binding, and
   it exists only after a build.
3. Declare `@cloudflare/config` or `cf` as a peer of the engine. The engine never named Wrangler as a peer;
   the scaffold pinned it in the site. A prerelease-flagged package as a peer is new surface on every install.
4. The pick: one reader in `src/lib/vite`, exported through `./internal`, that finds `cf` from the site's
   root, finds `@cloudflare/config` from `cf`'s own folder, and calls `loadAndParseConfig`. No peer is added.
   A site that lacks `cf` gets a registered condition, by record 0003.

How the dev-backend switches reach a previewed Worker.

1. Setup writes the end-to-end branch into every site's config. The brainstorm ruled that setup won't.
2. A build-time define carries the content mode. It would change the sign-in gate of record 0012.
3. The pick: the showcase's own config declares the three names as secrets when `VITE_CAIRN_E2E` is `1`, and
   a lab tool's made site gets them through a wrapper config (mechanism 5).

Where the second preview keeps its state. `persistState` is an adapter option in `vite.config.ts`, which is a
generated file, so the spike's `CAIRN_STATE_DIR` line would ship in every site.

1. Ship that line in every site.
2. The pick: the empty-site server runs from a copy of the built showcase, as the Pennant server already does
   (`e2e/pennant-copy.mjs`). A copy has its own `.cloudflare/state` and its own Vite lock, so it needs no
   `--bypass-lock`. `cf-serve` and `cf-green` prove it or record what replaced it.

How the admin sheet builds.

1. A `buildStart` step in `cairnManifest()` that runs the Tailwind CLI. It keeps `.cairn/admin.css` and adds
   engine code that runs a site's Tailwind.
2. The pick: the admin layout shell imports `../../admin.css`, and the site's own `@tailwindcss/vite`
   compiles it (mechanism 8). `predev`, `prebuild`, `precheck`, and `dev:admin-css` go. `check:cairn` keeps
   `build:admin-css`, because the audit reads a compiled sheet and runs with no build.

## 7. The screen, and the three records

Screened by `planning-a-system.md`'s seven tests. Three choices pass.

| Choice | Tests | Record |
| --- | --- | --- |
| A site is a cf project: `cloudflare.config.ts`, the `cf` CLI, adapter 10, no Wrangler period | 1, 4, 5, 6 | 0015 |
| cairn reads a site's config through Cloudflare's loader, found from the site's `cf` | 4, 5 | 0016 |
| The dev-backend switches reach a previewed Worker as declared secrets | 2, 6, 7 | 0017 |

Record 0014 is round `command`'s (`command-doctor`), so these start at 0015.

`cf-account` writes each record from the facts it measured. A fact that contradicts a draft amends the draft
in that task and goes under `## For Geoff`; no record is written as drafted against a fact. Fact (a) fills
0015's secret sentence, fact (c) fills 0017's consequence, and fact (e) fills 0015's account line.

Screened out:

- The `migrate` script: it upholds record 0011, and undoing it is one script line.
- The admin sheet through the Vite plugin: undoing it is one import and four script lines.
- The `.dev.vars` copy: a workaround with a `// WATCH:` line that removes it.
- The scheduled guard: a check, and deleting it changes no site.
- Carrying the doctor's two checks here: an order of work.
- No direct `@cloudflare/vite-plugin` dependency: one line in a manifest.

### 0015, drafted

```markdown
# A site is a cf project

## Status

Accepted

## Context

Cloudflare's `cf` CLI replaces Wrangler, and its project file is `cloudflare.config.ts`. Geoff ruled on
2026-12-17 that the beta uses `cf` in place of Wrangler. No live site migrates: each is rebuilt from setup, so
there is no period in which the engine serves both. `cf` 1.1.0's `cf migrate` refuses a SvelteKit project,
though `cf build`, `cf dev`, `cf deploy`, and `cf workers types` run on one converted by hand.
`@sveltejs/adapter-cloudflare` 10 reads `cloudflare.config.ts` and still depends on `wrangler` for its
`vite dev` proxy.

## Decision

The options were:

1. Stay on Wrangler until `cf migrate` supports SvelteKit.
2. Write both configs for a while.
3. Move now: setup writes `cloudflare.config.ts`, and nothing in the repository runs a Wrangler command or
   writes a Wrangler file.

We pick option 3. Option 1 ships a beta on the tool Cloudflare is replacing. Option 2 has no site that needs
it.

- `cloudflareConfig(record, resources)` in `src/lib/scaffold/cloudflare.ts` writes the file as an owner's
  file. It declares each binding and the GitHub key. cf has no optional secret, so it declares
  `ANTHROPIC_API_KEY` only if a deploy goes ahead with a declared secret unset; otherwise that line is a
  comment the owner uncomments. It carries the real D1 id, because `cf d1 migrations apply` takes an id and
  a database declared by name alone has no local migration path.
- A resource id has one copy outside the config: the `migrate` script in the site's `package.json`. The
  generated deploy workflow runs `npm run migrate` and `npx cf deploy --prebuilt`, so it stays a fixed text
  (record 0011). The site's `record.test.ts` fails when the script and the config differ.
- Worker types come from `.cloudflare/types/index.d.ts`, which the build infers from the config. A site
  commits no types file and no list of secret names.
- A site pins `cf` to an exact version, since it starts with no lockfile.
- The `wrangler` package stays in a site's lockfile as the adapter's dependency.

## Consequences

A made site deploys through Actions or Workers Builds with no change of config. The engine builds on a pairing
`cf migrate` doesn't yet support, so a scheduled workflow installs the newest `cf`, adapter, and Vite plugin
each week, builds the showcase, and dry-run deploys it. Undoing this after six months means a second scaffold writer and a
conversion of every made site.
```

### 0016, drafted

```markdown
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
```

### 0017, drafted

```markdown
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

A default build folds the dev backend out and declares no switch. Whether cf passes a deployed Worker a
secret its config doesn't declare is a measured fact, recorded here when the record is written. Either way
the guard's `dev_backend_in_prod` refusal answers a flagged build that reaches a non-local host. This replaces the
last sentence of record 0012's consequences, which names `--var`. A site that wants its own end-to-end suite
copies the showcase's branch.
```

## 8. Collisions and the day's start conditions

`claude-sessions` on 2026-12-17:

| Session | Repo | State |
| --- | --- | --- |
| `command-chain` | cairn-cms | interactive, idle; runs round `command`'s loop |
| `command-boundary` | cairn-cms | working, 58 of 120 minutes; draft #411 |
| `command-facts` | cairn-cms | working, 58 of 180 minutes; its gate stopped on `EDQUOT`, a disk quota |
| `catalog-chain`, `folder-admit-rank` | dubplate | another repository |
| `household-it-34` | household-it | another repository |

`command-frame` merged as #410. `command-manifest`, `command-audit`, `command-guidance`, and `command-ids`
edit `src/lib/scaffold/**`, the two lockfiles, the showcase's `package.json`, and the three `check.yml` copies.
`cf-pool`, `cf-writer`, `cf-admin-css`, and `cf-switch` edit the same files, some on adjacent lines (`SCRIPTS` in
`owner.ts`), so the launch waits for `command-guidance`.

The hold. The command spec on `origin/main` carries no hold: its `command-site-record` section is as approved.
The brainstorm asked `command-chain` to record one, and nothing on `origin/main` shows it. `command-site-record`
is `Tier: show`, so without the hold it merges with no word from Geoff. `cf-doctor`'s goal describes the end
state and deletes a JSONC reader if one exists. But a doctor that reads `wrangler.jsonc` fails on the showcase
once the scratch steps delete that file, so launch row 4 holds the launch in that case.

The flakes spec (#399, open, `Status: approved 2026-12-16`). Its launch row 2 reads "no `command` task
started", which is false today, so it needs an amendment before it runs. Its tasks edit `e2e/*.spec.ts`,
`e2e/editor-helpers.ts`, `scripts/catalog/card*`, and `src/lib/admin/**`. Its probes start the showcase's
`webServer` entries on `E2E_PORT=4420` and remove `.wrangler/state*`. It never edits `playwright.config.ts`.
The order that lets a red be read: flakes first. Its retry figures (97, 111, and 133 of 613 runs) were measured
under `wrangler dev`. If `cf-switch` changes the serve path first, a retry after it can't be put on the old
flake or the new host. If flakes can't go first, its probes change `.wrangler/state*` to `.cloudflare/state*`
and its baseline figures are re-measured after `cf-switch`.

cairn-themes. `docs/STATUS.md` reads: "There is no `package.json` and no tooling here." and "The repo also
holds three theme ports". No session works there (`claude-worktree-busy ~/Projects/cairn-themes` exits 0), and
it has no open pull request, no workflow, and no gate. Section 12 has the ports' state.

The launch rows. Your session runs each from a main checkout level with `origin/main`.

| # | Command | Today | 2026-12-18 | At launch |
| --- | --- | --- | --- | --- |
| 1 | `git rev-parse origin/main`; `git grep -c 'wrangler' origin/main -- examples/showcase/wrangler.jsonc` | `4f429fa4f…`; 4 | `7ca494ff1…`; 4 | any later commit; 4 (the showcase is still a Wrangler project) |
| 2 | `gh pr list --state merged --search "head:worktree-command-guidance" --json number --jq length`; the same for `-manifest` and `-audit` | 0; 0; 0 | 1; 1; 1 | 1; 1; 1 |
| 3 | `claude-sessions --all`, rows whose `cwd` is under cairn-cms with `state` `working` | `command-boundary`, `command-facts` | `flakes-media`, which edits only `examples/showcase/e2e/*.spec.ts` and `editor-helpers.ts` | none that edits `src/lib/scaffold/**` or a lockfile |
| 4 | `grep -c '^Name: command-site-record' docs/internal/plans/2026-12-15-command-spec.md`; `gh pr list --state all --search "head:worktree-command-site-record" --json number --jq length` | 1; 0 | 0; 0 | 0 and 0; 1 and 1 means it was built on `wrangler.jsonc`, and the launch holds for an amendment that moves the reader and `cf-doctor` into the scratch steps |
| 5 | `gh pr view 399 --json state --jq .state`; `gh pr list --state merged --head worktree-flakes-sidebar --json number --jq length` | `OPEN`; 0 | `MERGED`; 0 | by Question 1: `MERGED` and 1 for "flakes first" |
| 6 | `ls docs/decisions/ \| grep -cE '^001[4-7]-'` | 0 | 1 (`0014-cairn-doctor-reads-a-site-through-the-config-it-builds-with.md`) | 1 (0014 alone) |
| 7 | `npm view cf version`; `npm view @sveltejs/adapter-cloudflare version` | `1.1.0`; `10.0.1` | `1.2.0`; `10.0.1` | `cf` 1.x and adapter 10.x, the same or newer; `cf-survey` reads a newer range, and a new major holds the launch |
| 8 | section 2's Count for `.` | 471 | 485 | 484; any other value holds the launch |
| 9 | `claude -p "/usage" --model haiku < /dev/null` | 63% all models, 22% Fable | 79% all models, 42% Fable, at 10:06 AKST | under 95 percent, the ceiling the spec's Launch names |

A row that differs holds the launch for an amendment, which screens the tiers again.

Row 8's 14 new lines at `7ca494ff1` are round `command`'s `cairn doctor` code and one `docs/STATUS.md` line.
`cf-doctor` takes 13: `src/lib/cli/commands/doctor.ts:21` (help text naming `wrangler.jsonc`), joining its
`Files:`, and, under its `src/tests/**`, `src/tests/fixtures/cli-help/doctor.txt:4` and 11 lines of
`src/tests/unit/cli-doctor.test.ts`, whose fixtures title a check "Wrangler bindings". Its tier stays Ask. The
STATUS line named the move "from Wrangler to `cf`", and the 2026-12-18 amendment rewords it, so the Count
reads 484 after that lands. `docs/STATUS.md` joins `cf-final`'s `Files:`, so a later STATUS line that names
Wrangler has a task that rewrites it, and `cf-final` holds for `cf-doctor`, since its Count `.` reads
`commands/doctor.ts`. Both tasks stay Ask, so the `Stops:` line stands.

## 9. The amendment to the command spec

Approving this spec approves these edits to `docs/internal/plans/2026-12-15-command-spec.md`. Your session
applies them before `command-doctor` merges. They are a re-parent and a re-count, not one line.

1. The section "Check the site record and its bindings against `wrangler.jsonc`" (`command-site-record`) is
   removed. `cf-doctor` builds the check against `cloudflare.config.ts`.
2. `command-csrf`: `Parent: command-doctor`. Row 3's Today reads "no checks, after `command-doctor`". Its text
   and its title 'fails on a /* block in static/_headers' read the root `_headers`, where adapter 10 requires
   the file.
3. `command-config-checks`: the `config.observability` sentence and the title 'fails when observability is
   off' are removed. Row 2 reads "two ids" today and "four ids, each `pass`".
4. `command-ids`: row 1 holds `true 4 19`. `config.site-record` and `config.observability` join
   `RETIRED_TOOL_CHECK_IDS` as deferred, which that file's comment allows ("a deferred check (ported
   later)"), so a page that cites either still resolves. "The seven ids" reads "the nine ids".
5. The `Stops:` paragraph names the chain as `command-doctor`, `command-csrf`, `command-config-checks`,
   `command-ids`. The three remaining Show tasks keep their tier: their files are unchanged.
6. "Calls Claude made" loses the JSONC reader line and the two `config.site-record` lines.

Why here and not there: the two checks need this spec's reader and a showcase that has a
`cloudflare.config.ts`. A tick reads only a task's own parent (`chains.md`, "A tick", step 5), so round
`command` can't wait on another spec's merge without stopping. With the checks here, `command` finishes on its
own clock, which is Geoff's pick: only the tasks that read `wrangler.jsonc` hold.

## 10. Like tasks and minutes

`task-report --repo cairn-cms --since 2026-12-08`: 84 merged pull requests. Planned path median 80, actual
median 70 and p90 141. CI wait a session sat through: median 31.5, p90 53.4. Local gates: median 29.6. The
step that fails most is `Run the e2e suite` (30 of 123 reds).

| Like task | Planned | Actual | Used for |
| --- | --- | --- | --- |
| #272, the adapter 9 bump over 30 files | 120 | 180 | the switch; why it is three scratch steps and a landing |
| #404 `made-site-equal` | 90 | 90 | `cf-scaffold`, which is why the tools are `cf-tools` |
| #401 `made-site-migrations` | 60 | 47 | `cf-pool`, `cf-writer` |
| #406 `made-site-writer` | 80 | 64 | `cf-seed`, `cf-catalog` |
| #407 `made-site-tools` | 90 | 70 | `cf-evals` |
| #410 `command-frame` | 75 | 85 | `cf-doctor` |
| #384, a theme task with two CI reds | 90 | 108 | `cf-admin-css`, where a baseline may move |
| #294, the `EMAIL` binding and the Cloudflare pins | 90 | 48 | `cf-signin` |

Nineteen tasks, 1,410 planned minutes. At round `stock`'s 32 minutes a point, about 44 points of
`Current week (all models)`. Usage today: 63 percent of all models on day 6 of 7, 22 percent of Fable. No task
builds or reviews on Fable.

## 11. The tasks' commands against the denials log

`~/.local/state/claude-denials.jsonl` holds 222 refusals, 109 of them since 2026-11-17. Read against each
command the tasks run:

- `pkill -f "wrangler dev --port"` was refused in the `adapter-major` worktree ("[Destructive or Unwanted
  Actions]"). A task stops a server it started by pid, with `claude-kill <pid>`.
- A `curl` to the Cloudflare API with `CF_WS_SERVERS_TOKEN` was refused ("[Unauthorized Access]").
  `cf-account` and `cf-catalog` use `CF_WS_CAIRN_GATE_TOKEN` only, through `cf`, on the test account.
- `E2E_PORT=4400 npx playwright test …` was refused once with "Classifier unavailable". A rerun passes it.
- No `cf` command appears in the log; `cf` is new on this workstation. `cf d1 delete`, `cf r2 buckets delete`,
  and `cf workers delete` take `--force` and may be refused as destructive. `cf-account` then lists each
  leftover by name.
- `npm update --save`, `npm dedupe`, `npm install`, `npx vite preview`, and `gh pr create --draft` have no
  refusal in the window.

Each `cf` command a task runs was run with `--help` on 2026-12-17 (section D). Two that don't exist:
`cf workers secrets put` ("Unknown command: put"; the command is `cf workers secrets update <name> --worker
<name> --text <value>`, or `cf deploy --secrets-file <path>`), and any `--outdir` on `cf deploy`. The
`--text`, `--body`, and `--secrets` forms put a secret on the command line, so the docs teach a file:
`cf deploy --secrets-file <path>` or `cf workers secrets bulk-edit --file <path>` (mechanism 18).

## 12. The theme ports in cairn-themes

`astropaper-theme/`, `foxi-theme/`, and `gallery-theme/` each hold `wrangler.jsonc`, a `wrangler` devDependency
(`^4`), and a `.wrangler` ignore line: 13 lines in 12 files, 3 config files. Each port's `package.json` reads
`"@glw907/cairn-cms":"file:../.."`, `"@sveltejs/adapter-cloudflare":"^7"`, and `"@sveltejs/kit":"^2"`.
`file:../..` resolves to `~/Projects`, which has no `package.json`, so no port installs today. Adapter 10's
peer is `"@sveltejs/kit":"^3.4.0"`. A cf conversion of a port is therefore a SvelteKit 3 migration onto the
current engine, with no gate in that repository to prove it. The spec's Question 4 drafts the smaller change:
delete the three Wrangler files, the dependency, and the prose that names them, and leave each port's rebuild
to the theme round.

## 13. Task notes the spec points at

**The guards.** `<range>` is `<base>...HEAD` for a task, and `origin/main...origin/cf-scratch-<k>` for a
scratch step's work, where the guards apply to the scratch branch and not to the proof-file branch.

- The test guard, in three parts, each printing 0:
  `git diff <range> -- src/tests examples/showcase/e2e examples/showcase/scripts scripts packages '.claude/skills/*/evals' | grep -cE '^\+.*(\.(skip|skipIf|runIf|todo|only|fails|fail|fixme)\b|\b(skip|todo):)'`;
  `git diff <range> -- examples/showcase/playwright.config.ts .github/workflows/e2e.yml | grep -cE '^\+.*(testIgnore|grepInvert|grep-invert|--retries|retries:)'`;
  and `git diff <range> -- src/tests examples/showcase/e2e scripts packages | grep -cE '^-\s*(it|test)\('`
  less the tests the list below names for that task.
- The pixel guard, each printing 0:
  `git diff --name-only <range> -- examples/showcase/e2e | grep -c -- '-snapshots/'`, and
  `git diff <range> -- examples/showcase/playwright.config.ts 'examples/showcase/e2e/*visual*.spec.ts' | grep -cE '^[-+].*(maxDiffPixel|threshold|mask|retries|toHaveScreenshot)'`.
  No task of this round is allowed to move a baseline: `ls examples/showcase/e2e/admin-visual.spec.ts-snapshots | grep -ic settings`
  prints 0, so no baseline draws the tidy settings line `cf-docs-admin` rewords. `cf-serve` rewrites the
  `webServer` commands in `playwright.config.ts`, which the second command doesn't read.
- The revert proof: each title a row marks "(revert proof)" fails with its subject reverted, one quoted run
  for each title in that row.
- The retries rule: the run's notice is read with `gh run view <id> --log | grep -o 'title=retries::.*'`.
  It reads `none`, or every test it names is also named by that notice on one of `main`'s last ten `e2e`
  runs before `<base>`, each quoted. A test new to the notice fails the row. One rerun of the job is
  allowed, and both notices are quoted.
- Signed in, by `admin-smoke-test.md`'s two paths. The minted session:
  `curl -s -o /dev/null -w '%{http_code}' -H 'Cookie: cairn_session=smoke-owner' http://localhost:<port>/admin/posts`
  prints `200`, and the same request with no cookie prints a redirect. The magic link: the link read from the
  local `send_email` output is fetched, `/admin/posts` with the cookie it sets prints `200`, and the server's
  log holds `auth.token.confirmed` and `auth.session.created`.

**Tests this round deletes or ports.** Any other deleted test covers deleted code and is named in the body.

| Task | Test | What happens |
| --- | --- | --- |
| `cf-writer` | `scaffold-wrangler.test.ts`, 3 tests | ported to the new writer's five titles; the file stays until `cf-scaffold` |
| `cf-scaffold` | `scaffold-wrangler.test.ts` (3), `scaffold-wrangler-spawn.test.ts` (1, 'is a config the root wrangler types accepts, naming each binding') | deleted with `wrangler.ts`; 'writes a config that loadAndParseConfig accepts' holds the spawn test's claim |
| `cf-seed` | `media-seed.test.ts`: 'returns null when neither wrangler file exists', 'reads binding and bucket_name from jsonc', 'reads binding and bucket_name from toml', 'names the next step when a jsonc file does not parse' | deleted with `wrangler-config.ts`; the reader's four titles hold their claims |
| `cf-seed` | `media-seed.test.ts`: 'lets an explicit --bucket win over the wrangler config', 'errors when no wrangler config was found', 'exits 2 naming --bucket when no wrangler config is present', 'resolves the sole r2_buckets entry from wrangler.jsonc with no --bucket flag' | ported, each with "Cloudflare config" or `cloudflare.config.ts` in place of the Wrangler name |
| `cf-seed` | `delivery-dist-spawn.test.ts`: 'imports /internal with all sixteen names'; `media-seed-dist-spawn.test.ts`: 'reads the sole r2_buckets bucket_name from a fixture wrangler.jsonc…' | retitled, each test kept: 'seventeen' with the new export added, and the fixture is now a `cloudflare.config.ts` |
| `cf-catalog` | `demo.test.mjs`: 'the Wrangler file deploys the assets with no script, no route, and no workers.dev address' | ported as 'the config deploys the assets with no script, no route, and no workers.dev address' |

`gate-grade.test.ts` keeps its 43 tests; `cf-scaffold` changes the step names in its fixture.

**`cf-account`.** A scratch copy of `examples/showcase` outside the repository, converted by hand from
section C's diff, whose paths are shortened so it won't apply (less the `spike` route and `spike-scripts/`),
with the engine linked from the task's worktree. It adds one route, `/proof`, which answers with
`{ authTables, mediaBucket, keySet }`: the table names in `AUTH_DB`, whether `MEDIA_BUCKET.list()` answers,
and whether `GITHUB_APP_PRIVATE_KEY_B64` is a non-empty string. It never returns a value. Resources on the
test account carry the prefix `cairn-cf-proof-`: one Worker, two D1 databases, one R2 bucket. The Worker's
address is the workers.dev address `cf deploy` prints, since a config with no `domains` leaves workers.dev on.
The token is read in the command's own subshell as `CLOUDFLARE_API_TOKEN`
(`~/.claude/docs/test-accounts.md`, "Cloudflare"): `CF_WS_CAIRN_GATE_TOKEN` for every fact, and
`CF_WS_CAIRN_CLEANROOM_TOKEN` again for fact (e) if `cf auth whoami` accepts it (section 4).

The proof file holds one table row for each fact, in the form `| (a) | command | exit | quoted output | outcome |`,
where the outcome is one of the words given here:

- (a) A first `cf deploy --prebuilt` with both declared secrets unset. Outcome: `deploys` or `refuses`.
- (b) The same with `--secrets-file` carrying `GITHUB_APP_PRIVATE_KEY_B64` alone. Outcome: `deploys` or
  `refuses`.
- (c) A secret set with `cf workers secrets bulk-edit --file` under a name the config doesn't declare, then
  a deploy, then `/proof` extended to report that name. Outcome: `survives` or `dropped`.
- (d) `cf d1 migrations apply <id> --dir node_modules/@glw907/cairn-cms/migrations` against the remote
  database with `CI=1` and stdin closed. Outcome: `applies` or `prompts`. It also quotes how cf records an
  applied migration, for #757.
- (e) (a) and (d) with `CLOUDFLARE_ACCOUNT_ID` unset, then set, once for each token shape measured.
  Outcome: `needs none`, `needs the id`, or, for the second shape, `unmeasured`.
- (f) A declared secret set after the first deploy: whether it is live with no redeploy. Outcome: `live` or
  `needs a deploy`.

Then two lines, each quoting the row it rests on: `Secret branch: A, by fact (a): <outcome>` and
`Account branch: 2, by fact (e): <outcomes>`.

Its leftover check runs `cf auth whoami --json; echo $?` first, which must print `0` and name the test
account, then each list command with its own exit status, and only then reads the counts.

Its stop: if no form of `cf deploy --prebuilt` leaves the Worker answering 200 on `/` and `/admin/login`, or
no non-interactive form of (d) applies the migrations, the pull request says so under `## For Geoff` and
stays unmerged, and nothing after it launches.

**The scratch branches.** `cf-serve`, `cf-green`, `cf-scaffold`, and `cf-tools` build the switch in four
capped steps without merging any of it. The work never sits on a branch that merges, so `main`'s history never holds a
reverted copy of the switch, which a later merge would silently drop. Each step:

1. In its own worktree, runs `git switch -c cf-scratch-<k>`: from `origin/main` for the first, and from
   `origin/cf-scratch-<k-1>` after it. `cf-scaffold` and `cf-tools` then merge `origin/main`.
2. Commits the work, pushes that branch, and opens a draft pull request titled "Scratch <k>: never merge".
   CI runs there.
3. Reads the checks, closes that pull request, and leaves the branch on `origin`.
4. Switches back to its task branch, which holds the proof file alone, and writes
   `Scratch <k>: <full SHA>` in it.
5. Ends on its task branch. A tick that reads the worktree mid-work finds a working task and waits; it reads
   the task's pull request only once the session has ended.

Before step 3 the step runs `simplify` on the scratch branch and dispatches a fresh `standards:diff-reviewer`
over the range it added (`origin/cf-scratch-<k-1>..cf-scratch-<k>`, or `origin/main..` for the first). The
review's `reviewedSha` is the scratch SHA. `cf-scaffold` adds `standards:web-auth-security-reviewer` and
`standards:cloudflare-workers-reviewer`. So `cf-switch` lands work that four reviews have read, and its own
review reads the whole.

`cf-switch` merges `origin/cf-scratch-4`, an ordinary merge, since no scratch commit is in `main`.

**`cf-serve`.** `cf-scratch-1` holds the showcase conversion (by hand from section C's diff), the three
`webServer` entries, and the `e2e.yml` steps below. The versions are the spike's, `adapter-cloudflare` 10.0.1
and `cf` 1.1.0, until `cf-scaffold` takes `cf-survey`'s pins; that is the one exception to the rule that a
dependency moves by the survey. One CI push. Only the `e2e` check counts on that push; `test` is red
there, since the equality test compares generated files the branch hasn't yet changed in `src/lib/scaffold`.

The three entries, each `vite preview --port <n> --strictPort` with its switches in the environment:

- `fixtures`: `VITE_CAIRN_E2E=1 npm run build`, then the preview in `examples/showcase`, state in its
  `.cloudflare/state`.
- `empty`: `node e2e/pennant-copy.mjs <EMPTY_COPY>`, then in the copy `npm run build:admin-css`,
  `VITE_CAIRN_E2E=1 npx vite build --logLevel warn`, and the preview with `CAIRN_DEV_CONTENT=empty`. The copy
  sits in the temp folder, keyed by port as the Pennant copy is, so its state is `<EMPTY_COPY>/.cloudflare/state`
  and its Vite lock is its own. It starts after `fixtures`, since Playwright starts the entries in order.
- `pennant`: as today, with `vite preview` in place of `wrangler dev`.

The proof file records each as one line:
`Server <fixtures|empty|pennant>: port <n>, state <folder>, inspector <n>, command <text>`.

**`cf-green`.** From `cf-scratch-1`, at most two more pushes until `e2e` passes on CI, since a local run is
only a first look (the flakes research found local runs fail under load). Then the smoke on a build with no
`VITE_CAIRN_E2E`, served by `vite preview`, with the real guard. Its procedure starts as a copy of
`.claude/skills/cairn-build/references/admin-smoke-test.md` in the proof file, with each `wrangler` step
replaced:

- The auth migrations: `cf d1 migrations apply <auth id> --local --dir node_modules/@glw907/cairn-cms/migrations`.
- The seed rows, since `cf d1 query --local` is refused (mechanism 10): a scratch folder holding
  `0000_smoke.sql`, applied with `cf d1 migrations apply <auth id> --local --dir <folder> --table smoke_seed`:

  ```sql
  INSERT OR REPLACE INTO editor (email, display_name, role, created_at)
    VALUES ('smoke-owner@example.com', 'Smoke Owner', 'owner', 0);
  INSERT OR REPLACE INTO session (id, email, expires_at, created_at)
    VALUES ('2f835475beb44a1ef7d2dd3493edfe329861904f6b53987c26220fd6404db2bf', 'smoke-owner@example.com', 4070908800000, 0);
  ```

  The id is the SHA-256 of `smoke-owner`, as the reference gives it. This form is assembled from a probed
  piece and is itself unprobed; the task proves it or records what replaced it.
- The server: `npx vite preview --port <n> --strictPort`, started after `ss -ltn` shows the port free.
- The magic link: read from the local `send_email` output of the preview, whose place the task records.

It proves both of "Signed in"'s paths. Its stop: `e2e` isn't green after its two pushes, with each cause
named. Its row is then unmet, and the chain waits for Geoff.

The `e2e.yml` steps `cf-serve` writes, which `cf-switch` quotes under `## Before merge`:

```yaml
      - run: npm --prefix examples/showcase run build
      - name: Assert the dev backend is eliminated from the default build's deployable bundle
        working-directory: examples/showcase
        run: |
          bundle=.cloudflare/output/v1/workers/default/bundle
          test -f "$bundle/index.js" || { echo "FAIL: the build wrote no $bundle/index.js"; exit 1; }
          if grep -rlF --exclude='*.map' -f ../../scripts/checks/dev-fold-markers.txt "$bundle" 2>/dev/null; then
            echo "FAIL: dev-backend artifact in the deployable Worker"; exit 1
          fi
          echo "OK: no dev-backend artifact in the deployable Worker"
          npx cf deploy --prebuilt --dry-run
```

The size step tars the same folder, and the self-test greps it after `VITE_CAIRN_E2E=1 npm run build`. Each
step's comment is reworded for the Build Output.

**`cf-survey`.** Steps 1 to 3 of `standards:dependency-upgrade` over three manifests: the root, the showcase,
and `packages/cairn-cms-dev`. The before table today:

| Package | Manifest | Current | Latest |
| --- | --- | --- | --- |
| `@sveltejs/adapter-cloudflare` | showcase, `owner.ts` | 9.0.1 | 10.0.1 |
| `@cloudflare/vite-plugin` | showcase lockfile, through the adapter | 1.70.2 | 2.2.0 |
| `@cloudflare/vitest-plugin` | root | 1.10.1 (`^1.10.1`) | 1.13.0 |
| `wrangler` | root, showcase, `owner.ts` | 4.171.0 exact | 4.176.0; the direct dependency goes |
| `cf` | new | - | 1.1.0 |
| `@cloudflare/config` | through `cf` and the adapter | - | 1.3.0 |

Approving the spec approves the adapter's major and the new `cf` dependency. The survey also rules the Node
floor (section 5) and reads the showcase lockfile's `miniflare` and `workerd` moves.

The record's fixed lines, which later rows read: a before table whose first cell is the package in
backticks; `cf pin: <version>`, a version `npm view cf versions --json` lists; `adapter range: <range>`;
`Node floor: <ruling>`; a table `| Capability | Code | Ruling |` whose ruling is `take now`, `file`, or
`refactoring pass`; and one line `Gate risk <n>: <file:line>, <what to re-test>` for each. `cf-switch` adds
`## After`, with the lockfile's delta, and one line `Gate risk <n> result: pass` or `fail` with its command.

**`cf-admin-css`.** `ADMIN_LAYOUT` in `shell.ts` and the showcase's `src/routes/admin/+layout.svelte` import
`../../admin.css`. The four scripts go from `SCRIPTS` and the showcase. The comment above `npm run check` in
the three `check.yml` copies no longer names a precheck. `scripts/build/shipped-source.mjs:314` keeps its CLI
compile only if the shipped-source build still reads `.cairn/admin.css`. `cairn-audit.config.json` keeps
`.cairn/admin.css`. If a visual baseline moves, the task ends as a draft that says option 1 of section 6 is
needed; it doesn't switch options, and `src/lib/vite/**` is not in its files. Its sheet test reads the
showcase's build: the one emitted sheet that holds the admin classes opens with
`@layer theme,base,components,utilities`, as the CLI's sheet does, and no second emitted sheet holds them.

**`cf-scaffold`.** From `cf-scratch-2`, merged with `origin/main`, which by then holds `cf-pool`, `cf-writer`,
and `cf-admin-css`. It makes the scaffold equal: section 3's texts, `siteFiles` calling `cloudflareConfig` and
writing `cloudflare.config.ts`, `ownerTexts` taking the resources for the `migrate` script, and `wrangler.ts`
deleted with its two tests and its export. The equality test's resources become the showcase's own
(`00000000-0000-4000-8000-000000000000`; cf rejects an all-zero id). The showcase and `DEV_DEPENDENCIES` take
`cf-survey`'s pins, by step 4 of `standards:dependency-upgrade`, with the lockfile's delta recorded.
`scripts/gate/grade.mjs:56` matches `/\bcf (d1|deploy)\b|npm run migrate/i`, and its unit test's fixture
names the new steps, so the `test` job stays green. On its one push every check passes but the two jobs
that build a made site through the lab tools, `theme-tests` and `theme-catalog` in `test.yml`, and
`design`, which runs `test:theme` too. They are separate jobs, so a red one skips nothing else.

**`cf-tools`.** From `cf-scratch-3`, merged with `origin/main`. The tools
change at their call sites: `scripts/lab/made-site.mjs:62-116` writes the config, and a wrapper when a caller
serves with the dev backend, and drops the `wrangler types` step; `scripts/lab/theme-fixture.mjs:162` and
`scripts/theme/viewer/site.mjs:329` serve with `vite preview`; `scripts/catalog/demo.mjs:143,180` reads the
date from the made site's `cloudflare.config.ts` and copies the Build Output's `assets`. `demo.mjs` still
writes `wrangler.json` into its output folder, and `publish.mjs` still runs `wrangler deploy` there, so the
pair that `catalog.yml` deploys stays matched until `cf-catalog` converts both. Its scratch pull request
touches `scripts/theme/**` and `scripts/catalog/**`, so `catalog.yml` makes its proving deploy there
(mechanism 16). Every check passes on its one push, `catalog` among them.

**`cf-switch`.** Merges `origin/cf-scratch-4` into its branch. `admin-smoke-test.md` takes the procedure
`cf-green` proved, with #730 and #762's smoke half folded in, and cairn-build's `SKILL.md` names
`cloudflare.config.ts` and `cloudflare.*.config.ts` where it names `wrangler.*`, and `vite preview` where it
names `wrangler dev`. It runs the smoke on its final commit, finishes steps 5 and 6 of
`standards:dependency-upgrade`, writes the `Consumers must:` lines for the removed export, the config file,
the scripts, and the workflow, and carries `## Before merge`. Its review reads the whole switch.

The made-site probe, run from the repository root after `npm run package`:

```sh
node --input-type=module -e "const {siteFiles}=await import('./dist/scaffold/index.js');const r=JSON.parse((await import('node:fs')).readFileSync('examples/showcase/cairn-site.json','utf8'));const f=siteFiles(r,{resources:{workerName:'w',authDatabase:{name:'a',id:'00000000-0000-4000-8000-000000000000'},mediaBucket:'m'}});const p=JSON.parse(f.find(x=>x.path==='package.json').text);console.log(f.filter(x=>/^(cloudflare\.config\.ts|wrangler\.jsonc)$/.test(x.path)).map(x=>x.path).join(),p.scripts.preview,p.scripts.migrate,p.devDependencies.wrangler,p.devDependencies['@sveltejs/adapter-cloudflare'],p.devDependencies.cf)"
```

**`cf-seed`.** `readCloudflareConfig` (record 0016), the condition `config.cloudflare-config-unreadable`,
`wrangler-config.ts` deleted, `run.ts:138` running
`cf r2 objects put <key> --bucket-name <bucket> --file <path> --content-type <type> --local`, and the tests
that write a `wrangler.jsonc` fixture writing a `cloudflare.config.ts`. `demo.mjs` moves from its regular
expression to the reader, which triggers `catalog.yml`'s proving deploy on this pull request. The seeder's
proof clears `.cloudflare/state`, seeds, and reads one seeded key back with
`cf r2 objects get <key> --bucket-name <bucket> --local` (mechanism 10), comparing its bytes with the source.

**`cf-signin`.** In `cairnManifest()`'s dev server hook: copy the root `.dev.vars` to
`.svelte-kit/cloudflare/.dev.vars` before the adapter reads it, under a `// WATCH:` comment that names
mechanism 7 and says to delete the step once the adapter reads the root file. It logs nothing from the file.
Its proof: with `GITHUB_APP_PRIVATE_KEY_B64` unset in the shell and a root `.dev.vars` holding a throwaway key
(`openssl genrsa 2048 | base64 -w0`), `vite dev` answers `/healthz` with `checks.githubAppSigning.ok` true;
with no `.dev.vars` it answers false, which is the value at `<base>` either way.
The comments in `dev-gate.ts:26-58`, `guard.ts:258`, `dev-flag.ts:29,38`, and `handle.ts:63-166`, and
`handle.ts:108`'s message, name `vite preview` and a declared secret. #759 is reworded there.

**`cf-doctor`.** `config.site-record` and `config.observability`, as the command spec wrote them, reading
`readCloudflareConfig` for binding names and kinds, `observability.enabled`, and `PUBLIC_ORIGIN`, and the
site's `package.json` for the `migrate` script's id and folder. The two ids leave `RETIRED_TOOL_CHECK_IDS`.
The ten edge titles, kept here because the amendment removes the section that listed them: 'passes a local
PUBLIC_ORIGIN', 'fails an address that differs from deploy.publicOrigin', 'passes a binding the record does
not fix', 'fails a missing AUTH_DB', 'fails a missing ASSETS binding', 'fails EMAIL declared as a D1
binding', 'passes a media binding renamed to IMAGES in both the adapter and cloudflare.config.ts', 'fails
when the adapter names IMAGES and cloudflare.config.ts declares only MEDIA_BUCKET', 'fails a migrate script
whose folder is outside the package', and 'fails a record that breaks its schema without calling
cloudflareConfig'. `command-ids` may or may not have merged when this task runs: before it, the two ids sit
in the hand-kept `TOOL_CHECK_IDS`; after it, they sit in `RETIRED_TOOL_CHECK_IDS` and leave it here.

**`cf-catalog`.** Both halves in one task, so no pull request deploys a mismatched pair: `demo.mjs:181-189`
writes a `cloudflare.config.ts` as a plain object (`name`, `compatibilityDate`, and workers.dev and preview
addresses off; the field names come from the cf config reference, read that day), and
`publish.mjs:387-398` runs the checkout's `cf deploy ./assets` in that folder. It touches no account by
hand. Its proof is the `catalog` check on its own pull request (mechanisms 11 and 16): the proving publish,
the second no-op run, and the reference check, with the proving token, whose shape is production's. After
the merge, the `catalog` workflow's run on `main` is the live proof, and a red run is a revert. If
`ci-cairn-demos-proving`'s one-Worker permission is too narrow for `cf deploy`, the check fails with cf's
message, and the task says under `## For Geoff` which permission cf asked for.

**`cf-evals`.** `evals/run.mjs`, `run-site.test.mjs`, `site-fixture.mjs`, the five setups, the three cases,
and `durable-gotchas.md`. #774 folds: `s01` and `s14` add `APP_DB` to `cloudflare.config.ts`. Each setup
exports one function that takes a site's folder. The setup probe, run from the repository root after
`npm run package`, for `<name>` in `s01-custom-screen`, `s12-tidy-and-posture-bad`, `s14-debug-from-logs`,
`s14-debug-from-logs-bad`, and `s15-adopt-and-migrate`:

```sh
d=$(mktemp -d) && node scripts/build/write-site.mjs "$d/site" --new && cp -r "$d/site" "$d/before" \
  && node --input-type=module -e "const m=await import(process.argv[1]);await m.default(process.argv[2])" \
     "$PWD/.claude/skills/cairn-writing-docs/evals/setups/site/<name>.mjs" "$d/site"; echo $? \
  && diff -rq "$d/before" "$d/site"
```

**`cf-docs-admin` and `cf-docs-skills`.** Through `cairn-writing-docs`, case A, with the fact-check.
`conditions.ts`' fourteen lines say `cloudflare.config.ts`, `bindings.d1`, and `npm run migrate`; #758's
`conditions.ts` half folds. `rotate-the-github-app-key.md` teaches a file, `cf deploy --secrets-file` or
`cf workers secrets bulk-edit --file`, by fact (f), and never an inline value (mechanism 18).
`CairnTidySettings.svelte:622` names the same command. No baseline draws that line (the guards, above), so
none moves; if a reviewer finds one that does, it is regenerated by mechanism 17 and named. A flag a page
uses is checked against the text of that command's `--help`, with `grep -c -- '--<flag>'` printing 1 or more.
`cf-docs-skills` runs the site cases with
`node .claude/skills/cairn-writing-docs/evals/run.mjs HEAD --suite site --case <id> --trials 1`, once for each
of `s04`, `s12`, `s14`, and `s15`, as a background command, and quotes each case's pass rate from the table
the runner prints. It passes no `--plugin-dir`: a site case loads the packaged skills from the site it builds.

**`cf-guard`.** `.github/workflows/cf-canary.yml`, weekly and on dispatch, modeled on `tsgo.yml`:

```yaml
name: cf-canary

# Advisory: cairn builds on a pairing cf doesn't yet support in `cf migrate`. Each week this installs the
# newest cf, adapter, and Vite plugin over the showcase's lockfile, builds, and dry-run deploys. A red run
# means a release broke a made site before a site owner met it.
on:
  schedule:
    - cron: '0 17 * * 1' # Monday 17:00 UTC
  workflow_dispatch:

jobs:
  canary:
    name: "cf canary (weekly; red means a new cf, adapter, or plugin breaks the showcase)"
    runs-on: ubuntu-latest
    timeout-minutes: 30
    env:
      CF_SEND_TELEMETRY: "false"
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
      - uses: ./.github/actions/bounded-install
        timeout-minutes: 22
        with:
          command: npm ci
          clean: node_modules
      - uses: ./.github/actions/bounded-install
        timeout-minutes: 22
        with:
          command: npm ci --prefix examples/showcase
          clean: examples/showcase/node_modules
      - run: npm install --prefix examples/showcase --no-save --no-package-lock cf@latest @sveltejs/adapter-cloudflare@latest @cloudflare/vite-plugin@latest
      - run: npm --prefix examples/showcase ls cf @sveltejs/adapter-cloudflare @cloudflare/vite-plugin @cloudflare/config || true
      - run: npm --prefix examples/showcase run check
      - run: npm --prefix examples/showcase run build
      - working-directory: examples/showcase
        run: npx cf deploy --prebuilt --dry-run
      - run: npx vitest run src/tests/unit/cloudflare-config.test.ts
      - if: failure() || cancelled()
        uses: ./.github/actions/install-diagnostics
```

`.github/ci-green.json` lists it under `neverOnPullRequest`. By mechanism 15 the task can't dispatch it from
its branch, so it runs it there under a scratch `pull_request` trigger, once green and once with the
showcase's `AUTH_DB` id set to `not-a-uuid`, which cf refuses after the install, and reverts both commits.
The workflow file equals the block above byte for byte:
`awk '/^name: cf-canary$/,/install-diagnostics$/' docs/internal/plans/2026-12-17-cf-research.md | diff - .github/workflows/cf-canary.yml`
prints nothing. Your session dispatches it once after the merge.

**The theme ports.** By Question 4, a direct change in your session, since cairn-themes has no gate and no chain reaches another repository.

**`cf-final`'s made-site deploy.** The one row that deploys what `siteFiles` writes. In a scratch folder
outside the repository: write a site from the showcase's record with `siteFiles` and `cloudflareConfig`,
with resources it creates on the test account as `cairn-cf-proof-site-*` (one Worker, one D1 database, one
R2 bucket), with the engine packed from the task's worktree. Then the
generated workflow's own commands, in order, with no edit to any written file: `npm install`,
`npm run check`, `npm run build`, `npm run migrate`, `npx cf deploy --prebuilt`, the last two with the
token, and the key supplied by the form fact (b) or (f) proved. Then `/` and `/admin/login` answer `200`
at the address `cf deploy` prints, and everything is removed, under the leftover check `cf-account` uses.

**`cf-final`.** The root `wrangler` devDependency, the comment lines of section 2's `cf-final` rows, what is
left under `src/tests`, the Count at 0, and the rows the Ask-only list needs. That list lives outside the
repository, so the task writes the exact globs under `## For Geoff` for the workstation session:
`cloudflare.config.ts` and `cloudflare.*.config.ts` beside `wrangler.*`.

## 14. Backlog verdicts

The scoped sweep ran on 2026-12-17 at the measured commit, by `standards:backlog-sweep`, in a fresh read-only
subagent. `grep -n -i -E 'wrangler|worker-configuration|\.dev\.vars|cf-typegen' BACKLOG.md` gave 14 lines, one
in `## Won't do`. 39 On touch items match the spec's globs; 8 hold a claim this work changes, and the other 31
keep their placement.

| Item | Verdict | Reason |
| --- | --- | --- |
| #770 write `.dev.vars.example` into a new site | drop | The config declares the secret names, and the lines that named the file are rewritten. |
| #302 a `precheck` that runs `wrangler types --check` | drop | The build infers the types from the config, so none go stale. |
| #635 the showcase's second copy of wrangler | drop | The showcase's own dependency goes; which copy the adapter pulls is npm's choice. |
| #605 `--force` on the Workers Builds recipe | drop | `cf d1 migrations apply` has no `--force` and answers its prompt itself; `cf-docs-admin` rewrites the recipe. |
| #774 the S01 and S14 eval setups | fold into `cf-evals` | Both setups are rewritten to edit `cloudflare.config.ts`. 25 minutes. |
| #730 `APP_DB` in the admin smoke reference | fold into `cf-switch` | The line is a Wrangler command being rewritten. 10 minutes. |
| #762 stale calls and smoke gaps | reword | The smoke half folds into `cf-switch`; the `admin-access.md:15` half keeps its placement. |
| #758 copy-model text | reword | The `conditions.ts` half folds into `cf-docs-admin`; the `migrations/` half keeps on touch `migrations/`. |
| #423 deploy workflow installs with scripts on | reword | The path it cites is gone. Cut to: `generated.ts`' deploy workflow runs `npm install` with no lockfile, so an install script can replace the `cf` the token steps call. Milestone `setup design`. |
| #757 pin shipped migrations append-only | reword | It says Wrangler records migrations by file name; `cf-account` fact (d) quotes how cf records one, and `cf-final` rewords the item from that. |
| #759 the dev handle under a routed `wrangler dev` | reword | Trigger becomes "a scaffold or site emits `domains` in `cloudflare.config.ts`", naming `vite preview`. |
| #424 the deploy secret is the whole setup token | keep | cf changes nothing in it. Milestone `setup design`. |
| #756, #565, #552 | keep | In files the spec rewrites, on lines it doesn't. |
| #606 the stale citation at `engine-rulings.md:84` | keep | `cf-writer` adds an entry to that file and rewrites no cited line. |

Drops need your approval, which approving the spec gives. `cf-final` lands the four, since each stays true
until `cf-switch` merges; your session lands the rewords and keeps before the launch. The spec closes no milestone; it takes #770 and #302
from `setup design`. `check-backlog --due` prints 13 lines, so a full sweep is due in a separate session.

ROADMAP entries, re-read:

| Line | Entry | After this work |
| --- | --- | --- |
| 458 | Exercise a server-only subpath under real Wrangler in CI | reword: the bundler is the Vite plugin's, and `vite preview` runs workerd |
| 540 | `deploy.mjs` runs against id-less by-name bindings | stays; the id is now required, which closes half of it |
| 603 | The `worker-configuration.d.ts` regeneration command | gone with the file |
| 645 | `wrangler types --check` disagrees after a build | gone with the file |
| 656 | The media seed doc and `wrangler dev` | reworded by `cf-seed` |
| 1128 | Declare required Worker secrets | answered by section 4; `cf-account` records the facts |
| 2153 | A binding shape the scaffolder can write | reads `cloudflare.config.ts` |

`cf-final` makes these ROADMAP edits.

## 15. Today checks run in this worktree

| Check | Output |
| --- | --- |
| `ls docs/decisions/001[5-7]-*.md \| wc -l` | 0 |
| showcase `@sveltejs/adapter-cloudflare`, `wrangler`, `cf`, `scripts.preview` | `^9.0.1`, `4.171.0`, none, `wrangler dev` |
| `grep -cE '"(prebuild\|predev\|precheck\|dev:admin-css)"' examples/showcase/package.json` | 4; `owner.ts` holds the same 4 |
| `grep -c '\.cairn/admin\.css' src/lib/scaffold/shell.ts` | 1 |
| `grep -c 'wranglerConfig\|WranglerResources' scripts/checks/api-surface.md` | 3; `cloudflareConfig` 0 |
| `grep -c wrangler .github/workflows/e2e.yml`; `grep -c 'cloudflare/output'` | 9; 0 |
| `grep -c 'wrangler:' vitest.config.ts`; `ls cloudflare.test.config.ts` | 1; no file |
| root `wrangler`, `cf`, `@cloudflare/vitest-plugin` | `4.171.0`, none, `^1.10.1` |
| `grep -c wrangler scripts/gate/grade.mjs`; `grep -c platformProxy src/lib/scaffold/generated.ts` | 1; 1 |
| `ls packages/cairn-cms-dev/src/media-seed/wrangler-config.ts` | present |
| `grep -cE "^  '(config\.site-record\|config\.observability)'" scripts/checks/tool-check-ids.mjs` | 2, in the hand-kept list |
| `ls .github/workflows/cf-canary.yml` | no file |
| `node scripts/checks/run.mjs --list \| wc -l` | 48 |
| `grep -ci wrangler .claude/skills/cairn-build/references/admin-smoke-test.md` | 26 |
| `git -C ~/Projects/cairn-themes ls-files \| grep -c wrangler.jsonc` | 3 |
| Wrangler files in the tree (section 2's command) | 4 |
| `cf-final` row 3's grep for a Wrangler call | 53 |
| in the spike's showcase copy: `npx cf d1 query <id> --local --sql "select 1"` | "This command has no local equivalent." |
| in the same copy: `npx cf r2 objects get spike/probe.txt --bucket-name cairn-showcase-media --local` | the object's text |
| `ls examples/showcase/e2e/admin-visual.spec.ts-snapshots \| grep -ic settings` | 0 |
| `grep -cE "^\s*(it\|test)\("` on `scaffold-wrangler.test.ts`, `scaffold-wrangler-spawn.test.ts`, `gate-grade.test.ts` | 3; 1; 43 |
| Count for `.`; `cf-scaffold`'s paths; `cf-tools`'; `cf-switch`'s; `cf-seed`'s; `cf-signin`'s; `cf-evals`'; `cf-docs-admin`'s; `cf-docs-skills`'; `scripts/catalog` | 471; 103; 19; 151; 40; 12; 50; 57; 48; 25 |
| in the spike's showcase copy, with `.cairn` moved away: `npx vite build --logLevel warn; echo $?` | `1`, `[UNRESOLVED_IMPORT] Could not resolve '../../../.cairn/admin.css' in src/routes/admin/+layout.svelte` |

`main`'s CI at the measured commit: `test` (run 50142797106), `e2e` (50142797267), and `design`
(50142797104), each `success`. A Today cell that reads "green on `main`" rests on those runs, and is used
only for a check a workflow names: the node and component test projects, `test:theme`, `test:catalog`,
`check:errors`, `check:layers`, `check:dead-code`, `check:readiness`, `check:symbols`, `check:snippets`,
`check:rulings-format`, `check:consumers-must`, `check:docs-gate`, and the showcase's build and e2e suite.
`check:surface`, `check:public-skill`, `check:close`, and the showcase's `npm run check` are named in no
workflow file, so their cells read "unrun".
`check-backlog` prints `ok`.

Not run: `npm ci` and any build in this worktree. The spec's writer was barred from touching a Cloudflare
account, so every account fact is `cf-account`'s.

## 16. What the spike left open

From section A: a real deploy; whether an unset declared secret blocks one; the remote migration; the account
id; Playwright, with the inspector port (9229, which the adapter can't set) and Vite's lock; the Pennant
server; and `test:e2e`, whose `pretest:e2e` writes to the repository. `cf-serve`, `cf-green`, and
`cf-account` take all of them.

## A. The spike report, verbatim

Copied from the brainstorm scratchpad, which is deleted when the brainstorm ends. Home and scratch paths are shortened.

### cf spike report (2026-12-17)

A throwaway spike on a copy of `examples/showcase` at `origin/main` 4f429fa4f. It ran with telemetry off, no Cloudflare credentials, and the real repo untouched. Host Node 26.15; point 10 was rerun on 24.21. The folders sit beside this file: `showcase/` (git, 7 commits), `migrate-sandbox/`, `vitest-pool/`, `node-read/`, `fnform/`, `docs/`, and `*.log`.

#### Result: partial pass

The showcase runs and builds with no Wrangler CLI and no `wrangler.jsonc`, but only after hand conversion. `cf migrate` refuses SvelteKit. adapter-cloudflare 10.0.1 still has a hard dependency on `wrangler` and calls Wrangler's `getPlatformProxy` under `vite dev`.

#### Points

1. **Convert: FAIL for `cf migrate`; hand conversion passes.**
   - `cf migrate --dry-run` (after bumping to adapter-cloudflare 10.0.1 and `@cloudflare/vite-plugin` 2.1.1) exits 1: `cf does not support SvelteKit projects yet. You can still use Wrangler to develop and deploy this project.` In cf's framework table, SvelteKit is `supportsCf:!1` with `maximumKnownMajorVersion: 2`, and the showcase runs kit 3.
   - Workaround: run `cf migrate` on a copy of `wrangler.jsonc` in a sandbox whose package.json declares the vite plugin. It takes the generic Vite path and emits correct bindings: `bindings.d1({ name, id })`, `bindings.r2({ name })`, `bindings.sendEmail({})`, `bindings.assets()`, `bindings.text(...)`.
   - It left three `[required]` TODOs and a `throw`: `migrations_dir` per D1 binding and `dev.port`, plus one `[info]` on `upload_source_maps`. Resolutions: `migrations_dir` moves to `cf d1 migrations apply --dir`; `dev.port` is dropped; source maps need nothing (406 maps sit in `bundle/`, 0 in `assets/`).
   - `cf migrate` reported "Updated 1 file(s)" against 6 changed in `git status`, and its dry-run preview differed from the file it wrote.
   - **D1 by name with no id:** config, build, Build Output, and `cf deploy --prebuilt --dry-run` all accept it. But `vite dev` then opens a different, empty local database, and `cf d1 migrations apply <name> --local` is rejected with `Expected a D1 database ID ... Database names and binding names are not accepted.` A by-name database therefore has no local migration path.
   - **An all-zero placeholder id is rejected.** cf validates a v4 UUID shape; `00000000-0000-4000-8000-000000000000` works.
2. **Build: PASS.**
   - `vite build` and `cf build` (which delegates to vite build) both succeed. Output goes to `.cloudflare/output/v1/`; types go to `.cloudflare/types/index.d.ts`.
   - `worker.config.json` freezes `text` values such as `PUBLIC_ORIGIN` at build time.
   - `cf build` skips the npm `prebuild` step (admin CSS).
3. **Dev: PASS for bindings.** `vite dev` and `cf dev` serve 200, and a probe route read migrated D1 tables and an R2 key. Under dev, the adapter writes `.svelte-kit/cloudflare/wrangler.json` and calls `getPlatformProxy`; state lives in `.cloudflare/state/v3`.
   - **Secrets in dev:** the root `.dev.vars` and `.env` are ignored. Dev reads `.svelte-kit/cloudflare/.dev.vars` or the process environment. Only declared secrets reach the Worker. This contradicts the cf docs at `/cf/projects/`, "Local variables and secrets". No upstream issue was found.
   - `CAIRN_DEV_BACKEND=1 vite dev` still works through the environment.
   - `event.platform` is undefined in dev and preview, and nothing in the engine reads it (grep clean).
4. **Preview with overrides: PASS by hand; Playwright not run.**
   - Wrangler's `--var` has no equivalent, and undeclared vars never reach the Worker.
   - Workaround: under `VITE_CAIRN_E2E=1`, `cloudflare.config.ts` declares `PUBLIC_ORIGIN`, `CAIRN_DEV_BACKEND`, and `CAIRN_DEV_CONTENT` as `bindings.secret()`. `vite preview` reads declared secrets from the environment or the root `.dev.vars`.
   - Separate state comes from the adapter option `persistState: process.env.CAIRN_STATE_DIR ? { path } : true`.
   - Two concurrent previews of one build were served, with their own origin, content, and state: 5301 had migrated tables, 5303 was empty.
   - Gotchas: Vite 8.4 needs `--bypass-lock` for a second preview in one project. Starting two at once raced on inspector port 9229, and the adapter has no `inspectorPort` option, so start them one after the other.
   - The Pennant webServer entry and `test:e2e` (whose `pretest:e2e` writes to the real repo) were not converted or run.
5. **Types: PASS.**
   - `vite dev`, `vite build`, `svelte-kit sync`, and `cf workers types` write byte-identical `.cloudflare/types/index.d.ts`. It infers `Env` from `typeof import("../../cloudflare.config").default`, so a binding edit needs no regeneration.
   - `app.d.ts` references it with `/// <reference path="../.cloudflare/types/index.d.ts" />`, and `worker-configuration.d.ts` is deleted.
   - Secrets are typed only when declared with `bindings.secret()`. Deleting `GITHUB_APP_PRIVATE_KEY_B64` made `svelte-check` fail in `src/lib/env-check.ts`.
   - There is no `--check` flag and none is needed. `npm run check` ends `COMPLETED 761 FILES 0 ERRORS`.
6. **D1 migrations: PASS with a v4-shaped id.** `cf d1 migrations apply 00000000-0000-4000-8000-000000000000 --local --dir node_modules/@glw907/cairn-cms/migrations < /dev/null` exits 0 (`Using fallback value in non-interactive context: yes`) and applies 5 migrations. A rerun prints `[]`. It needs the id; names are refused. State is the same `.cloudflare/state/v3` that dev and preview read.
7. **R2 local put: PASS.** `cf r2 objects put <key> --bucket-name <bucket> --file <path> [--content-type …] --local [--persist-to <dir>]`. `--persist-to` and the adapter's `persistState` path share the `<dir>/v3` layout.
8. **Deploy dry run: PASS with no credentials.** `cf deploy --dry-run` and `cf deploy --prebuilt --dry-run` exit 0 and list the bindings (secrets are not listed). Still unknown, since it needs credentials: whether an unset declared secret (such as an optional `ANTHROPIC_API_KEY`) blocks a real deploy.
9. **Vitest pool: PASS.** `cloudflareTest({ config: './cloudflare.config.ts', miniflare: { bindings: { TEST_MIGRATIONS } } })` from `@cloudflare/vitest-plugin` 1.12.1, with `readD1Migrations`/`applyD1Migrations`, passed 2 tests. vitest-plugin 1.12.1 has no Wrangler dependency.
10. **Reading the config from Node: PASS on Node 24.21 and 26.**
    - `loadAndParseConfig(path, { isPreview: false, mode })` from `@cloudflare/config` 1.2.0 returns binding names and kinds, including function-form configs and secrets.
    - The package has only an `import` condition, so `require.resolve` fails from outside. `findPackageJSON` from `node:module`, then `import()` of `dist/index.mjs`, works (`node-read/read-loader-outside.mjs`).
    - A bare `import()` of the `.ts` file also works through type stripping, but breaks on `with { type: "cf-worker" }` imports.
    - `@cloudflare/config` reaches a site only transitively, and its package.json flags `"workers-sdk": {"prerelease": true}`, so the engine would declare it (or `cf`) as a peer.
11. **Workers Builds: PASS (docs only).**
    - https://developers.cloudflare.com/workers/platform/deploy-buttons/#repositories-that-use-cf: a repo is a cf project when it has `cloudflare.config.ts` and a `cf` dependency and no Wrangler config. Its defaults are build `npx cf build`, deploy `npx cf deploy --prebuilt`, preview `npx cf previews deploy`, "even if package.json defines build or deploy scripts". It says to leave resource ids out of bindings there.
    - https://developers.cloudflare.com/workers/ci-cd/builds/configuration/ says the deploy command is customizable and names `cloudflare.config.ts` as a source of truth.
12. **Wrangler left over: PARTIAL.**
    - After removing `wrangler.jsonc` and the `wrangler` devDependency, `npm ls wrangler` still shows `wrangler@4.171.0` from `@sveltejs/adapter-cloudflare@10.0.1`, a hard dependency used by `getPlatformProxy`.
    - Commands still naming Wrangler in the showcase: `playwright.config.ts:91` (Pennant), `.github/workflows/deploy.yml:29,32`, `scripts/design-probe.mjs`, and `scripts/record-build.test.mjs`.
    - Prose and comments still naming it: `.dev.vars.example`, `src/app.d.ts`, `src/lib/env-check.ts`, `src/site/cairn.config.ts`, `src/lib/signups.server.ts`, `src/lib/fixtures/test-routes.server.ts`, `migrations-app/0000_signups.sql`, `scaffold-exceptions.json`, `e2e/home-fixture.ts`, `e2e/pennant-copy.mjs`, `scripts/capture-surfaces.mjs`, `.gitignore`, `.prettierignore`.

#### Final cloudflare.config.ts (showcase copy)

```ts
import { bindings, defineConfig } from "cf/config";
const e2e = process.env.VITE_CAIRN_E2E === "1";
export default defineConfig({
	worker: {
		name: "cairn-showcase",
		compatibilityDate: "2026-08-21",
		observability: { enabled: true },
		assets: { notFoundHandling: "none" },
		env: {
			...(e2e
				? { PUBLIC_ORIGIN: bindings.secret(), CAIRN_DEV_BACKEND: bindings.secret(), CAIRN_DEV_CONTENT: bindings.secret() }
				: { PUBLIC_ORIGIN: bindings.text("http://localhost:4173") }),
			AUTH_DB: bindings.d1({ name: "cairn-showcase-auth", id: "00000000-0000-4000-8000-000000000000" }),
			APP_DB: bindings.d1({ name: "cairn-showcase-app", id: "00000000-0000-4000-8000-000000000001" }),
			MEDIA_BUCKET: bindings.r2({ name: "cairn-showcase-media" }),
			EMAIL: bindings.sendEmail({}),
			ASSETS: bindings.assets(),
			GITHUB_APP_PRIVATE_KEY_B64: bindings.secret(),
			ANTHROPIC_API_KEY: bindings.secret(),
		},
	},
});
```

In `vite.config.ts`, the adapter call is `adapter({ remoteBindings: false, persistState: process.env.CAIRN_STATE_DIR ? { path: process.env.CAIRN_STATE_DIR } : true })`. Adapter 10 removed `platformProxy`; its options are `persistState`, `remoteBindings`, and `worker`.

The scripts changed to: `"preview": "vite preview"`, `"types": "cf workers types"`, `"db:migrate:local": "cf d1 migrations apply <auth-id> --local --dir node_modules/@glw907/cairn-cms/migrations && cf d1 migrations apply <app-id> --local --dir migrations-app"`, and `"deploy:dry-run": "npm run build && cf deploy --prebuilt --dry-run"`. The devDependencies changed to `@sveltejs/adapter-cloudflare ^10.0.1`, `@cloudflare/vite-plugin ^2.1.1`, and `cf ^1.1.0`; `wrangler` was removed.

#### Surprises

1. cf refuses SvelteKit in `cf migrate`, yet `cf build`, `cf dev`, `cf deploy`, and `cf workers types` run fine on a hand-converted project.
2. Adapter 10 hard-depends on Wrangler and uses `getPlatformProxy` in dev, so dev and preview run different runtimes and read secrets differently.
3. Dev ignores the root `.dev.vars` and `.env`, which contradicts the cf docs; preview reads the root file.
4. Undeclared vars never reach the Worker, and `text` bindings are frozen in the Build Output.
5. A D1 id must be shaped like a v4 UUID, and a by-name database gets a separate local database that can't be migrated. The deploy-button docs, by contrast, say to omit ids.
6. Two previews in one project need `--bypass-lock` and must start one after the other (inspector port 9229).
7. `cf build` and the Workers Builds defaults skip npm `prebuild`.
8. `event.platform` is undefined under adapter 10.
9. `@cloudflare/config` blocks `require.resolve` and is flagged prerelease.
10. `cf migrate`'s output was unreliable.
11. npm 11.21 skipped install scripts (workerd, esbuild, the engine's `prepare`), and everything still ran.

## B. Decisive log lines from the spike

### `migrate-dry.log`

```text
Detected Project Settings:
 - Worker Name: cairn-showcase
 - Framework: SvelteKit
 - Build Command: vite build
 - Output Directory: build
┌ Error
│ cf does not support SvelteKit projects yet. You can still use Wrangler to
│ develop and deploy this project.
└
```

### `dev-1.log`

```text
11:20:42 AM [vite] (ssr) Re-optimizing dependencies because vite config has changed
Using secrets defined in process.env
▲ [WARNING] Missing required secrets: GITHUB_APP_PRIVATE_KEY_B64, ANTHROPIC_API_KEY. Add them to .dev.vars, .env, or set as environment variables.
11:20:43 AM [vite] (ssr) connected.
11:20:45 AM [vite] (client) Forced re-optimization of dependencies
  VITE v8.4.0  ready in 3405 ms
  ➜  Local:   http://localhost:5291/
  ➜  Network: use --host to expose
200 GET /
200 GET /spike
```

### `preview-1.log`

```text
Missing required secrets for Worker "cairn-showcase": ANTHROPIC_API_KEY. Add them to one of `.dev.vars.production`, `.dev.vars`, `.env.production.local`, `.env.production`, `.env.local`, or `.env`. Alternatively, set them as environment variables.
  ➜  Local:   http://localhost:5301/
  ➜  Network: use --host to expose
  ➜  Debug:   http://localhost:5301/__debug
The Cloudflare Vite plugin detected this preview session is running in an AI agent.
The Local Explorer API is available at http://localhost:5301/cdn-cgi/local/explorer/api
Useful routes:
  GET http://localhost:5301/cdn-cgi/local/explorer/api/local/workers - local Workers and bindings
  POST http://localhost:5301/cdn-cgi/local/explorer/api/local/scheduled?worker=<name> - invoke a Worker's scheduled handler; cron is required (see the OpenAPI schema for the full request)
  GET http://localhost:5301/cdn-cgi/local/explorer/api/storage/kv/namespaces - KV namespaces
  GET http://localhost:5301/cdn-cgi/local/explorer/api/d1/database - D1 databases
  GET http://localhost:5301/cdn-cgi/local/explorer/api/r2/buckets - R2 buckets
  GET http://localhost:5301/cdn-cgi/local/explorer/api/workers/durable_objects/namespaces - Durable Object namespaces
  GET http://localhost:5301/cdn-cgi/local/explorer/api/workflows - Workflows
  POST http://localhost:5301/cdn-cgi/local/explorer/api/local/observability/query - run a read-only SQL query (SELECT/WITH only) over captured request traces and console logs. Tables: spans, logs (read attributes via json(attributes)). Example:
    curl -X POST http://localhost:5301/cdn-cgi/local/explorer/api/local/observability/query -H 'Content-Type: application/json' -d '{"sql":"SELECT service, name, outcome, duration_ms FROM spans WHERE parent_id IS NULL LIMIT 20"}'
  POST http://localhost:5301/cdn-cgi/local/explorer/api/local/observability/clear - clear all captured traces and logs
If the routes above don't cover what you need, fetch the full OpenAPI schema (large - use only as a last resort):
  GET http://localhost:5301/cdn-cgi/local/explorer/api - OpenAPI schema
✨ Parsed 2 valid header rules.
GET / 200 OK (6ms)
GET /spike 200 OK (16ms)
GET /test/last-commit 404 Not Found (2ms)
```

### `preview-A.log`

```text
Missing required secrets for Worker "cairn-showcase": GITHUB_APP_PRIVATE_KEY_B64, ANTHROPIC_API_KEY. Add them to one of `.dev.vars.production`, `.dev.vars`, `.env.production.local`, `.env.production`, `.env.local`, or `.env`. Alternatively, set them as environment variables.
  ➜  Local:   http://localhost:5301/
  ➜  Network: use --host to expose
  ➜  Debug:   http://localhost:5301/__debug
The Cloudflare Vite plugin detected this preview session is running in an AI agent.
The Local Explorer API is available at http://localhost:5301/cdn-cgi/local/explorer/api
Useful routes:
  GET http://localhost:5301/cdn-cgi/local/explorer/api/local/workers - local Workers and bindings
  POST http://localhost:5301/cdn-cgi/local/explorer/api/local/scheduled?worker=<name> - invoke a Worker's scheduled handler; cron is required (see the OpenAPI schema for the full request)
  GET http://localhost:5301/cdn-cgi/local/explorer/api/storage/kv/namespaces - KV namespaces
  GET http://localhost:5301/cdn-cgi/local/explorer/api/d1/database - D1 databases
  GET http://localhost:5301/cdn-cgi/local/explorer/api/r2/buckets - R2 buckets
  GET http://localhost:5301/cdn-cgi/local/explorer/api/workers/durable_objects/namespaces - Durable Object namespaces
  GET http://localhost:5301/cdn-cgi/local/explorer/api/workflows - Workflows
  POST http://localhost:5301/cdn-cgi/local/explorer/api/local/observability/query - run a read-only SQL query (SELECT/WITH only) over captured request traces and console logs. Tables: spans, logs (read attributes via json(attributes)). Example:
    curl -X POST http://localhost:5301/cdn-cgi/local/explorer/api/local/observability/query -H 'Content-Type: application/json' -d '{"sql":"SELECT service, name, outcome, duration_ms FROM spans WHERE parent_id IS NULL LIMIT 20"}'
  POST http://localhost:5301/cdn-cgi/local/explorer/api/local/observability/clear - clear all captured traces and logs
If the routes above don't cover what you need, fetch the full OpenAPI schema (large - use only as a last resort):
  GET http://localhost:5301/cdn-cgi/local/explorer/api - OpenAPI schema
✨ Parsed 2 valid header rules.
GET / 200 OK (5ms)
GET /spike 200 OK (50ms)
GET /test/last-commit 200 OK (1ms)
GET / 200 OK (1ms)
GET /spike 200 OK (5ms)
GET /test/last-commit 200 OK (2ms)
GET /spike 200 OK (4ms)
```

### `preview-B.log`

```text
Default inspector port 9229 not available, using 9230 instead
Missing required secrets for Worker "cairn-showcase": GITHUB_APP_PRIVATE_KEY_B64, ANTHROPIC_API_KEY. Add them to one of `.dev.vars.production`, `.dev.vars`, `.env.production.local`, `.env.production`, `.env.local`, or `.env`. Alternatively, set them as environment variables.
  ➜  Local:   http://localhost:5303/
  ➜  Network: use --host to expose
  ➜  Debug:   http://localhost:5303/__debug
The Cloudflare Vite plugin detected this preview session is running in an AI agent.
The Local Explorer API is available at http://localhost:5303/cdn-cgi/local/explorer/api
Useful routes:
  GET http://localhost:5303/cdn-cgi/local/explorer/api/local/workers - local Workers and bindings
  POST http://localhost:5303/cdn-cgi/local/explorer/api/local/scheduled?worker=<name> - invoke a Worker's scheduled handler; cron is required (see the OpenAPI schema for the full request)
  GET http://localhost:5303/cdn-cgi/local/explorer/api/storage/kv/namespaces - KV namespaces
  GET http://localhost:5303/cdn-cgi/local/explorer/api/d1/database - D1 databases
  GET http://localhost:5303/cdn-cgi/local/explorer/api/r2/buckets - R2 buckets
  GET http://localhost:5303/cdn-cgi/local/explorer/api/workers/durable_objects/namespaces - Durable Object namespaces
  GET http://localhost:5303/cdn-cgi/local/explorer/api/workflows - Workflows
  POST http://localhost:5303/cdn-cgi/local/explorer/api/local/observability/query - run a read-only SQL query (SELECT/WITH only) over captured request traces and console logs. Tables: spans, logs (read attributes via json(attributes)). Example:
    curl -X POST http://localhost:5303/cdn-cgi/local/explorer/api/local/observability/query -H 'Content-Type: application/json' -d '{"sql":"SELECT service, name, outcome, duration_ms FROM spans WHERE parent_id IS NULL LIMIT 20"}'
  POST http://localhost:5303/cdn-cgi/local/explorer/api/local/observability/clear - clear all captured traces and logs
If the routes above don't cover what you need, fetch the full OpenAPI schema (large - use only as a last resort):
  GET http://localhost:5303/cdn-cgi/local/explorer/api - OpenAPI schema
✨ Parsed 2 valid header rules.
GET / 200 OK (5ms)
GET /spike 200 OK (13ms)
GET /test/last-commit 200 OK (3ms)
GET /spike 200 OK (4ms)
```

### `d1-auth.log`

```text
? About to apply 5 migration(s)
Your database may not be available to serve requests during the migration, continue?
  Using fallback value in non-interactive context: yes
[
  {
    "name": "0000_auth.sql",
    "status": "✅"
  },
  {
    "name": "0001_roles.sql",
    "status": "✅"
  },
  {
    "name": "0002_audit.sql",
    "status": "✅"
  },
  {
    "name": "0003_preview.sql",
    "status": "✅"
  },
  {
    "name": "0004_login_nonce.sql",
    "status": "✅"
  }
]
```

### `d1-app.log`

```text
? About to apply 1 migration(s)
Your database may not be available to serve requests during the migration, continue?
  Using fallback value in non-interactive context: yes
[
  {
    "name": "0000_signups.sql",
    "status": "✅"
  }
]
```

### `r2-put.log`

```text
{
  "key": "spike/probe.txt",
  "etag": "eb0a20489cdc0252450a2581fb3ea707",
  "size": 23,
  "version": "3a3949500dca700b186ac4527c26a698"
}
```

### `vitest-2.log`

```text
 RUN  v5.1.2 <scratch>/cf-spike/vitest-pool
 Test Files  1 passed (1)
      Tests  2 passed (2)
   Start at  11:28:26
   Duration  524ms (transform 49%, worker 18%, tests 16%, setup 12%, import 6%)
```

### `check-neg.log`

```text
1797538828718 START "<scratch>/cf-spike/showcase"
1797538828720 ERROR "src/lib/env-check.ts" 9:13 "Type 'Env' does not satisfy the expected type 'CairnPlatformBindings & CairnMediaBindings'.\n  Property 'GITHUB_APP_PRIVATE_KEY_B64' is missing in type '__Env' but required in type 'CairnPlatformBindings'."
1797538828721 COMPLETED 759 FILES 1 ERRORS 0 WARNINGS 1 FILES_WITH_PROBLEMS
```

### `final-check.log`

```text
> precheck
> npm run build:admin-css
> build:admin-css
> npx --no-install @tailwindcss/cli -i src/admin.css -o .cairn/admin.css
≈ tailwindcss v4.3.5
Done in 297ms
> check
> svelte-kit sync && svelte-check --tsconfig ./tsconfig.json
1797539433788 START "<scratch>/cf-spike/showcase"
1797539433793 COMPLETED 761 FILES 0 ERRORS 0 WARNINGS 0 FILES_WITH_PROBLEMS
```

### `cf-types.log`

```text
{
  "path": ".cloudflare/types/index.d.ts"
}
```

### `final-deploy-dry.log`

```text
●  Dry run: no traffic changes. A real deploy would replace any active traffic split with a 100% rollout to the new version.
├  Deploy
│  ✨ Read 551 files from the assets directory <scratch>/cf-spike/showcase/.cloudflare/output/v1/workers/default/assets
│  Total Upload: 18710.88 KiB / gzip: 3694.28 KiB
│  Your Worker has access to the following bindings:
│  Binding                                          Resource                  
│  env.EMAIL (unrestricted)                         Send Email                
│  env.AUTH_DB (cairn-showcase-auth)                D1 Database               
│  env.APP_DB (cairn-showcase-app)                  D1 Database               
│  env.MEDIA_BUCKET (cairn-showcase-media)          R2 Bucket                 
│  env.ASSETS                                       Assets                    
│  env.PUBLIC_ORIGIN ("http://localhost:4173")      Environment Variable      
│
│  --dry-run: exiting now.
```

### `deploy-prebuilt-dry.log`

```text
●  Dry run: no traffic changes. A real deploy would replace any active traffic split with a 100% rollout to the new version.
├  Deploy
│  ✨ Read 551 files from the assets directory <scratch>/cf-spike/showcase/.cloudflare/output/v1/workers/default/assets
│  Total Upload: 18760.81 KiB / gzip: 3709.09 KiB
│  Your Worker has access to the following bindings:
│  Binding                                          Resource                  
│  env.EMAIL (unrestricted)                         Send Email                
│  env.AUTH_DB (cairn-showcase-auth)                D1 Database               
│  env.APP_DB (cairn-showcase-app)                  D1 Database               
│  env.MEDIA_BUCKET (cairn-showcase-media)          R2 Bucket                 
│  env.ASSETS                                       Assets                    
│  env.PUBLIC_ORIGIN ("http://localhost:4173")      Environment Variable      
│
│  --dry-run: exiting now.
npm notice
npm notice New major version of npm available! 11.21.3 -> 12.2.3
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.3
npm notice To update run: npm install -g npm@12.2.3
npm notice
```

### `npm-uninstall-wrangler.log`

```text
removed 1 package in 11s
npm warn install-scripts 5 packages have install scripts not yet covered by allowScripts:
npm warn install-scripts   cairn-cms@0.99.0-rc.4 (prepare: npm run package)
npm warn install-scripts   @parcel/watcher@2.6.0 (install: node-gyp rebuild)
npm warn install-scripts   esbuild@0.28.2 (postinstall: node install.js)
npm warn install-scripts   workerd@1.20261210.1 (postinstall: node install.js)
npm warn install-scripts   workerd@1.20261201.1 (postinstall: node install.js)
npm warn install-scripts
npm warn install-scripts Run `npm install-scripts ls` to review, or `npm install-scripts approve <pkg>` to allow.
```

## C. The showcase conversion, as a diff

The spike's seven commits against its first, `package-lock.json` left out. The `src/routes/spike` route and `spike-scripts/` are probes, not part of the conversion.

```diff
diff --git a/.gitignore b/.gitignore
index 0fb39d9..ab1cd7c 100644
--- a/.gitignore
+++ b/.gitignore
@@ -12,3 +12,4 @@ test-results
 playwright-report
 blob-report
 .claude/agent-memory/
+.cloudflare/
diff --git a/cloudflare.config.ts b/cloudflare.config.ts
new file mode 100644
index 0000000..960d8cc
--- /dev/null
+++ b/cloudflare.config.ts
@@ -0,0 +1,48 @@
+import { bindings, defineConfig } from "cf/config";
+
+// Hand-placed: `cf migrate` refuses SvelteKit projects in cf 1.1.0. Body converted by `cf migrate`
+// in a non-SvelteKit sandbox from the showcase's wrangler.jsonc, TODOs resolved below.
+// - migrations_dir: moved to `cf d1 migrations apply --dir` (scripts in package.json).
+// - dev.port: dropped; vite preview defaults to 4173, and e2e passes --port.
+// - upload_source_maps: dropped; `cf deploy` uploads every map in the Build Output.
+// - secrets: declared with bindings.secret(), replacing .dev.vars.example as the types source.
+// An e2e build (VITE_CAIRN_E2E=1) declares the dev-backend flags and the origin as secrets, so each
+// `vite preview` process supplies its own values from its environment.
+const e2e = process.env.VITE_CAIRN_E2E === "1";
+
+export default defineConfig({
+	worker: {
+		name: "cairn-showcase",
+		compatibilityDate: "2026-08-21",
+		observability: {
+			enabled: true,
+		},
+		assets: {
+			notFoundHandling: "none",
+		},
+		env: {
+			...(e2e
+				? {
+						PUBLIC_ORIGIN: bindings.secret(),
+						CAIRN_DEV_BACKEND: bindings.secret(),
+						CAIRN_DEV_CONTENT: bindings.secret(),
+					}
+				: { PUBLIC_ORIGIN: bindings.text("http://localhost:4173") }),
+			AUTH_DB: bindings.d1({
+				name: "cairn-showcase-auth",
+				id: "00000000-0000-4000-8000-000000000000",
+			}),
+			APP_DB: bindings.d1({
+				name: "cairn-showcase-app",
+				id: "00000000-0000-4000-8000-000000000001",
+			}),
+			MEDIA_BUCKET: bindings.r2({
+				name: "cairn-showcase-media",
+			}),
+			EMAIL: bindings.sendEmail({}),
+			ASSETS: bindings.assets(),
+			GITHUB_APP_PRIVATE_KEY_B64: bindings.secret(),
+			ANTHROPIC_API_KEY: bindings.secret(),
+		},
+	},
+});
diff --git a/package.json b/package.json
index ae4b4f3..975617c 100644
--- a/package.json
+++ b/package.json
@@ -13,7 +13,7 @@
     "dev:admin-css": "npx --no-install @tailwindcss/cli -i src/admin.css -o .cairn/admin.css --watch",
     "build": "vite build --logLevel warn",
     "prebuild": "npm run build:admin-css",
-    "preview": "wrangler dev",
+    "preview": "vite preview",
     "cairn:manifest": "cairn-manifest",
     "build:admin-css": "npx --no-install @tailwindcss/cli -i src/admin.css -o .cairn/admin.css",
     "check": "svelte-kit sync && svelte-check --tsconfig ./tsconfig.json",
@@ -25,7 +25,10 @@
     "test:e2e": "playwright test",
     "pretest:unit": "svelte-kit sync",
     "test:unit": "vitest run",
-    "design:probe": "node scripts/design-probe.mjs"
+    "design:probe": "node scripts/design-probe.mjs",
+    "types": "cf workers types",
+    "db:migrate:local": "cf d1 migrations apply 00000000-0000-4000-8000-000000000000 --local --dir node_modules/@glw907/cairn-cms/migrations && cf d1 migrations apply 00000000-0000-4000-8000-000000000001 --local --dir migrations-app",
+    "deploy:dry-run": "npm run build && cf deploy --prebuilt --dry-run"
   },
   "dependencies": {
     "@glw907/cairn-cms": "file:~/Projects/cairn-cms",
@@ -34,16 +37,18 @@
   },
   "devDependencies": {
     "@axe-core/playwright": "^4.14.1",
+    "@cloudflare/vite-plugin": "^2.1.1",
     "@cloudflare/workers-types": "5.20261202.1",
     "@glw907/cairn-cms-dev": "file:~/Projects/cairn-cms/packages/cairn-cms-dev",
     "@playwright/test": "^1.65.1",
-    "@sveltejs/adapter-cloudflare": "^9.0.1",
+    "@sveltejs/adapter-cloudflare": "^10.0.1",
     "@sveltejs/kit": "^3.4.1",
     "@sveltejs/vite-plugin-svelte": "^7.3.2",
     "@tailwindcss/cli": "4.3.5",
     "@tailwindcss/vite": "4.3.5",
     "@types/hast": "^3.0.5",
     "@types/node": "^24.19.4",
+    "cf": "^1.1.0",
     "daisyui": "^5.8.3",
     "devalue": "^5.9.4",
     "prettier": "^3.10.1",
@@ -53,7 +58,6 @@
     "tailwindcss": "4.3.5",
     "typescript": "^6.0.3",
     "vite": "^8.4.0",
-    "vitest": "^5.1.2",
-    "wrangler": "4.171.0"
+    "vitest": "^5.1.2"
   }
 }
diff --git a/playwright.config.ts b/playwright.config.ts
index 9e3e2e8..9e3b3f4 100644
--- a/playwright.config.ts
+++ b/playwright.config.ts
@@ -63,14 +63,14 @@ export default defineConfig({
     {
       command: [
         'VITE_CAIRN_E2E=1 npm run build',
-        `npx wrangler dev --port ${E2E_PORT} --inspector-port ${Number(E2E_PORT) + 1} --var CAIRN_DEV_BACKEND:1 --var CAIRN_DEV_CONTENT:fixtures --var PUBLIC_ORIGIN:http://localhost:${E2E_PORT}`,
+        `CAIRN_DEV_BACKEND=1 CAIRN_DEV_CONTENT=fixtures PUBLIC_ORIGIN=http://localhost:${E2E_PORT} npx vite preview --port ${E2E_PORT} --strictPort`,
       ].join(' && '),
       port: Number(E2E_PORT),
       reuseExistingServer: !process.env.CI,
       timeout: 120_000,
     },
     {
-      command: `npx wrangler dev --port ${Number(E2E_PORT) + 2} --inspector-port ${Number(E2E_PORT) + 3} --persist-to .wrangler/state-empty --var CAIRN_DEV_BACKEND:1 --var CAIRN_DEV_CONTENT:empty --var PUBLIC_ORIGIN:http://localhost:${Number(E2E_PORT) + 2}`,
+      command: `CAIRN_STATE_DIR=.cloudflare/state-empty CAIRN_DEV_BACKEND=1 CAIRN_DEV_CONTENT=empty PUBLIC_ORIGIN=http://localhost:${Number(E2E_PORT) + 2} npx vite preview --port ${Number(E2E_PORT) + 2} --strictPort --bypass-lock`,
       port: Number(E2E_PORT) + 2,
       reuseExistingServer: !process.env.CI,
       timeout: 60_000,
diff --git a/spike-scripts/read-loader.mjs b/spike-scripts/read-loader.mjs
new file mode 100644
index 0000000..f9f4381
--- /dev/null
+++ b/spike-scripts/read-loader.mjs
@@ -0,0 +1,3 @@
+import { loadAndParseConfig } from '@cloudflare/config';
+const { config } = await loadAndParseConfig('cloudflare.config.ts', { isPreview: false, mode: undefined });
+console.log(JSON.stringify(Object.entries(config.worker.env ?? {}).map(([name, b]) => ({ name, type: b.type, ...(b.name ? { resource: b.name } : {}), ...(b.id ? { id: b.id } : {}) }))));
diff --git a/src/app.d.ts b/src/app.d.ts
index 3140e5d..4f41cf1 100644
--- a/src/app.d.ts
+++ b/src/app.d.ts
@@ -2,8 +2,7 @@
 // wrangler.jsonc and the secret names in .dev.vars.example; `cloudflare:workers` types its `env`
 // export with that `Env`, and the workers-types reference supplies the runtime types it names.
 // Regenerate it after any wrangler.jsonc change, with the command its first lines record.
-/// <reference types="@cloudflare/workers-types" />
-/// <reference path="../worker-configuration.d.ts" />
+/// <reference path="../.cloudflare/types/index.d.ts" />
 import type { NavNode } from '@glw907/cairn-cms';
 // App.Locals.cairnEditor (set by the engine's auth guard) ships with the engine.
 import '@glw907/cairn-cms/ambient';
diff --git a/src/routes/spike/+server.ts b/src/routes/spike/+server.ts
new file mode 100644
index 0000000..7bcdc88
--- /dev/null
+++ b/src/routes/spike/+server.ts
@@ -0,0 +1,25 @@
+import { env } from 'cloudflare:workers';
+import type { RequestHandler } from './$types';
+
+export const prerender = false;
+
+export const GET: RequestHandler = async (event) => {
+  const e = env as unknown as Record<string, unknown> & Env;
+  const tables = await e.AUTH_DB.prepare("select name from sqlite_master where type='table' order by name").all();
+  const appTables = await e.APP_DB.prepare("select name from sqlite_master where type='table' order by name").all();
+  const objects = await e.MEDIA_BUCKET.list();
+  const platform = (event as unknown as { platform?: Record<string, unknown> }).platform;
+  return Response.json({
+    platformKeys: platform === undefined ? 'undefined' : Object.keys(platform),
+    platformEnvIsWorkersEnv: platform?.env === env,
+    PUBLIC_ORIGIN: e.PUBLIC_ORIGIN,
+    CAIRN_DEV_BACKEND: e.CAIRN_DEV_BACKEND ?? null,
+    CAIRN_DEV_CONTENT: e.CAIRN_DEV_CONTENT ?? null,
+    GITHUB_APP_PRIVATE_KEY_B64: e.GITHUB_APP_PRIVATE_KEY_B64 ?? null,
+    ANTHROPIC_API_KEY: e.ANTHROPIC_API_KEY ?? null,
+    SPIKE_UNDECLARED: e.SPIKE_UNDECLARED ?? null,
+    authTables: tables.results.map((r) => r.name),
+    appTables: appTables.results.map((r) => r.name),
+    mediaKeys: objects.objects.map((o) => o.key),
+  });
+};
diff --git a/vite.config.ts b/vite.config.ts
index f1c32b4..3879f69 100644
--- a/vite.config.ts
+++ b/vite.config.ts
@@ -16,7 +16,10 @@ export default defineConfig({
       preprocess: vitePreprocess(),
       // remoteBindings: false keeps `vite dev`'s platform proxy local, so a binding marked
       // `remote` never asks for Cloudflare account credentials during development.
-      adapter: adapter({ platformProxy: { remoteBindings: false } }),
+      adapter: adapter({
+        remoteBindings: false,
+        persistState: process.env.CAIRN_STATE_DIR ? { path: process.env.CAIRN_STATE_DIR } : true,
+      }),
       prerender: {
         // The cairnManifest() plugin verifies the manifest in buildStart, outside the prerender
         // lifecycle, so a stale manifest fails the build red regardless of the policy below.
diff --git a/worker-configuration.d.ts b/worker-configuration.d.ts
deleted file mode 100644
index aeb534f..0000000
--- a/worker-configuration.d.ts
+++ /dev/null
@@ -1,46 +0,0 @@
-/* eslint-disable */
-// Generated by Wrangler by running `wrangler types --env-file=.dev.vars.example --include-runtime=false` (hash: ca5bb114041255e0611d038c0d5ec7d0)
-interface __BaseEnv_Env {
-	MEDIA_BUCKET: R2Bucket;
-	AUTH_DB: D1Database;
-	APP_DB: D1Database;
-	EMAIL: SendEmail;
-	ASSETS: Fetcher;
-	PUBLIC_ORIGIN: "http://localhost:4173";
-	GITHUB_APP_PRIVATE_KEY_B64: string;
-	ANTHROPIC_API_KEY: string;
-}
-declare namespace Cloudflare {
-	interface Env extends __BaseEnv_Env {}
-}
-interface Env extends __BaseEnv_Env {}
-type StringifyValues<EnvType extends Record<string, unknown>> = {
-	[Binding in keyof EnvType]: EnvType[Binding] extends string ? EnvType[Binding] : string;
-};
-declare namespace NodeJS {
-	interface ProcessEnv extends StringifyValues<Pick<Cloudflare.Env, "PUBLIC_ORIGIN" | "GITHUB_APP_PRIVATE_KEY_B64" | "ANTHROPIC_API_KEY">> {}
-}
-declare module "*.txt" {
-	const value: string;
-	export default value;
-}
-declare module "*.html" {
-	const value: string;
-	export default value;
-}
-declare module "*.sql" {
-	const value: string;
-	export default value;
-}
-declare module "*.bin" {
-	const value: ArrayBuffer;
-	export default value;
-}
-declare module "*.wasm" {
-	const value: WebAssembly.Module;
-	export default value;
-}
-declare module "*.wasm?module" {
-	const value: WebAssembly.Module;
-	export default value;
-}
\ No newline at end of file
diff --git a/wrangler.jsonc b/wrangler.jsonc
deleted file mode 100644
index 8a1f5b7..0000000
--- a/wrangler.jsonc
+++ /dev/null
@@ -1,62 +0,0 @@
-{
-  // The deployable template's Cloudflare Worker config. A scaffolded site keeps this shape and
-  // swaps the names and ids.
-  "name": "cairn-showcase",
-  "compatibility_date": "2026-08-21",
-  "observability": { "enabled": true },
-  // Source maps upload with each deploy so Workers Logs shows stack traces against the authored
-  // source. adapter-cloudflare 9 turns this on by default; it is set here so it is a decision.
-  // Cloudflare never serves a map publicly.
-  "upload_source_maps": true,
-  // No `main` and no `assets.directory`: `vite build` sets both in the Worker config it writes
-  // under .svelte-kit/cloudflare/worker/, and .wrangler/deploy/config.json points wrangler there.
-  // adapter-cloudflare 9 refuses a `main` that names its build output.
-  "assets": {
-    "binding": "ASSETS",
-    // "none" (the schema's default) is set explicitly: for a request that matches no static
-    // asset, Cloudflare passes it through to this Worker instead of intercepting it at the edge.
-    // The `(site)` route group prerenders every page, so SvelteKit strips its `[...path]`
-    // catch-all from the runtime-routable manifest entirely; an unmatched path therefore matches
-    // no route at request time, and the Worker's bundled SvelteKit server falls through to
-    // its built-in default-404 handling, which renders the root `+error.svelte`
-    // (src/routes/+error.svelte) through a real SSR response. Setting this to "404-page" would
-    // instead serve a static, unthemed file straight from the edge and never reach the Worker at
-    // all. A `fallback: 'spa'` adapter option fails the same way.
-    "not_found_handling": "none"
-  },
-  // Email Sending binding for magic links (arbitrary recipients). A real site sets remote = true
-  // so `wrangler dev` sends real mail; the dev backend fakes it locally.
-  "send_email": [{ "name": "EMAIL" }],
-  // cairn-cms self-owned magic-link auth store (editor allowlist, sessions, tokens). AUTH_DB
-  // applies the installed package's migrations in place, so an engine upgrade brings its new
-  // migrations with it and the site keeps no copies. Never create a migration against AUTH_DB:
-  // the file would land in node_modules, which here links to the engine's own migrations/.
-  // Each database gets a separate migrations_dir: two databases sharing one directory would
-  // cross-apply schemas neither side expects.
-  "d1_databases": [
-    {
-      "binding": "AUTH_DB",
-      "database_name": "cairn-showcase-auth",
-      "database_id": "00000000-0000-0000-0000-000000000000",
-      "migrations_dir": "node_modules/@glw907/cairn-cms/migrations"
-    },
-    {
-      // The developer's database, holding the signups table /admin/signups reads. Its own
-      // migrations_dir, never AUTH_DB's: `wrangler d1 migrations apply` walks one directory per
-      // database, so a shared directory applies every schema to both.
-      "binding": "APP_DB",
-      "database_name": "cairn-showcase-app",
-      "database_id": "00000000-0000-0000-0000-000000000001",
-      "migrations_dir": "migrations-app"
-    }
-  ],
-  // R2 bucket backing the media library; the /media route streams content-addressed bytes from here.
-  "r2_buckets": [{ "binding": "MEDIA_BUCKET", "bucket_name": "cairn-showcase-media" }],
-  // `wrangler dev` (the `preview` script) serves on the port PUBLIC_ORIGIN names below, so a magic
-  // link minted there points back at the running server. A --port flag overrides it.
-  "dev": { "port": 4173 },
-  "vars": {
-    // Canonical origin for magic-link confirmation links, never read from a request header.
-    "PUBLIC_ORIGIN": "http://localhost:4173"
-  }
-}
```

## D. `cf` 1.1.0 help for each command a task runs

Run on 2026-12-17 with `CF_SEND_TELEMETRY=false DO_NOT_TRACK=1`, the agent banner and blank lines removed.
`cf workers secrets put` is kept to show that it doesn't exist.

### `cf deploy --help`

```text
cf deploy [directory]
Deploy a Worker, static site, or full-stack application to Cloudflare
Positionals
  directory  Directory containing prebuilt static assets. Use only for
             assets-only projects; projects with server-side code require a
             delegated build.                                           [string]
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --dry-run                             Build a project and run checks
                                            without actually uploading the
                                            Worker    [boolean] [default: false]
      --prebuilt                            Deploy existing Build Output
                                            Specification files without building
                                                      [boolean] [default: false]
      --tag                                 A tag to associate with this Worker
                                            Version                     [string]
      --message                             A message to associate with this
                                            Worker Version              [string]
      --secrets-file                        Path to a file containing secrets to
                                            upload with the version (JSON or
                                            .env format). Dotenv values expand
                                            $VAR and ${VAR} using process
                                            environment values and earlier file
                                            values; process environment values
                                            override file values, including
                                            empty values. Only declared file
                                            keys are uploaded. Only use trusted
                                            dotenv secrets files: they can read
                                            and upload any process environment
                                            value. Escape literal dollar signs
                                            with \$ or use JSON.        [string]
      --worker                              Name of the Worker in the Build
                                            Output to use (defaults to the
                                            default Worker)             [string]
      --provision                           Automatically provision resources
                                            for bindings that need them
                                                       [boolean] [default: true]
  -f, --force                               Replace an active Worker traffic
                                            split without prompting and allow
                                            upload in CI despite conflicting
                                            remote Worker changes
                                                      [boolean] [default: false]
      --dispatch-namespace                  Name of a dispatch namespace to
                                            deploy the Worker to (Workers for
                                            Platforms)                  [string]
      --containers-rollout                  Rollout strategy for Container
                                            changes. Immediate rolls out to all
                                            instances in one step; none leaves
                                            deployed Containers unchanged.
                                       [choices: "immediate", "gradual", "none"]
      --durable-objects-code-update-mode    How to apply Durable Object code
                                            updates. `immediate` resets active
                                            objects and applies the new code
                                            right away. `deferred` lets active
                                            objects keep running their current
                                            code until they hibernate or the
                                            maximum delay passes.
                                              [choices: "immediate", "deferred"]
      --durable-objects-code-update-max-de  Maximum number of seconds, up to
      lay                                   86400, that an active Durable Object
                                            can keep running its current code
                                            before it resets and adopts the new
                                            code. Only valid with `deferred`.
                                            When omitted, the default maximum
                                            delay applies.              [number]
```

### `cf d1 migrations apply --help`

```text
cf d1 migrations apply <database>
Apply any unapplied D1 migrations
Positionals
  database  D1 database ID                                   [string] [required]
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --dry-run  Parse arguments and show the command without executing it
                                                      [boolean] [default: false]
      --dir      Directory containing migration files (default: ./migrations)
                                                                        [string]
      --pattern  Glob for discovering migration files under --dir. Defaults to
                 "<dir>/*.sql"; Drizzle's nested layout uses
                 "<dir>/*/migration.sql"                                [string]
      --table    Table recording applied migrations
                                             [string] [default: "d1_migrations"]
```

### `cf d1 create --help`

```text
cf d1 create
Create a new D1 database in your account.
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --jurisdiction           Specify the location to restrict the D1 database
                               to run and store data. If this option is present,
                               the location hint is ignored.
                                       [string] [choices: "eu", "fedramp", "us"]
      --name                   D1 database name.                        [string]
      --primary-location-hint  Specify the region to create the D1 primary, if
                               available. If this option is omitted, the D1 will
                               be created as close as possible to the current
                               user.
                [string] [choices: "wnam", "enam", "weur", "eeur", "apac", "oc"]
      --read-replication-mode  The read replication mode for the database. Use
                               'auto' to create replicas and allow D1
                               automatically place them around the world, or
                               'disabled' to not use any database replicas (it
                               can take a few hours for all replicas to be
                               deleted).  [string] [choices: "auto", "disabled"]
      --dry-run                Validate and show what would happen without
                               executing              [boolean] [default: false]
      --body                   Raw JSON request body (bypasses individual flags)
                                                                        [string]
To inspect the exact API request, run cf schema d1 create
```

### `cf d1 delete --help`

```text
cf d1 delete <database-id>
Delete a D1 database.
Positionals
  database-id  D1 database identifier (UUID).                [string] [required]
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --dry-run  Validate and show what would happen without executing
                                                      [boolean] [default: false]
  -f, --force    Skip confirmation (useful in scripts and CI)
                                                      [boolean] [default: false]
To inspect the exact API request, run cf schema d1 delete
```

### `cf r2 buckets create --help`

```text
cf r2 buckets create
Creates an R2 bucket in the account and selected jurisdiction, with an optional
location hint and default storage class.
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --cf-r2-jurisdiction  Jurisdiction where objects in this bucket are
                            guaranteed to be stored.                    [string]
      --location-hint       Location of the bucket.
                [string] [choices: "apac", "eeur", "enam", "weur", "wnam", "oc"]
      --name                Name of the bucket.                         [string]
      --storage-class       Storage class for newly uploaded objects, unless
                            specified otherwise.
        [string] [choices: "Standard", "InfrequentAccess"] [default: "Standard"]
      --dry-run             Validate and show what would happen without
                            executing                 [boolean] [default: false]
      --body                Raw JSON request body (bypasses individual flags)
                                                                        [string]
To inspect the exact API request, run cf schema r2 buckets create
```

### `cf r2 buckets delete --help`

```text
cf r2 buckets delete <bucket-name>
Deletes an empty R2 bucket and its configuration. The bucket must have no
objects, no in-progress multipart uploads, and no event notification rules;
otherwise the request fails.
Positionals
  bucket-name  Name of the bucket.                           [string] [required]
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --cf-r2-jurisdiction  Jurisdiction where objects in this bucket are
                            guaranteed to be stored.                    [string]
      --dry-run             Validate and show what would happen without
                            executing                 [boolean] [default: false]
  -f, --force               Skip confirmation (useful in scripts and CI)
                                                      [boolean] [default: false]
To inspect the exact API request, run cf schema r2 buckets delete
```

### `cf r2 objects put --help`

```text
cf r2 objects put <object-key>
Uploads an object to an R2 bucket. The object body is provided as the request
body. Returns metadata about the uploaded object. The maximum upload size for
this endpoint is 300 MB. For most workloads, we recommend using R2's
[S3-compatible API](https://developers.cloudflare.com/r2/api/s3/api/) or a
[Worker with an R2 binding](https://developers.cloudflare.com/r2/api/workers/wor
kers-api-reference/) instead.
Positionals
  object-key  The key (name) to assign to the object. May contain slashes for
              path-like keys. Slashes (`/`) within the key MUST be sent
              literally and MUST NOT be percent-encoded (i.e. `%2F`); other
              reserved characters should be percent-encoded as usual.
                                                             [string] [required]
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --bucket-name          Name of the bucket.             [string] [required]
      --cf-r2-jurisdiction   Jurisdiction where objects in this bucket are
                             guaranteed to be stored.                   [string]
      --content-type         The MIME type of the object being uploaded.[string]
      --content-length       The size of the object body in bytes.      [string]
      --cf-r2-storage-class  Storage class for this object. Overrides the bucket
                             default.                                   [string]
      --dry-run              Validate and show what would happen without
                             executing                [boolean] [default: false]
      --body                 The object body to upload.                 [string]
      --file                 Path to a file to upload as the request body
                                                                        [string]
To inspect the exact API request, run cf schema r2 objects put
```

### `cf workers secrets --help`

```text
cf workers secrets
Manage secrets bound to Worker scripts
Commands
  cf workers secrets bulk-edit             Patch multiple Worker script secrets
  cf workers secrets delete <secret-name>  Delete Worker script secret
  cf workers secrets get <secret-name>     Get a secret binding
  cf workers secrets list                  List secrets bound to a Worker script
  cf workers secrets update <name>         Add a secret to a Worker script
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
```

### `cf workers secrets put --help`

```text
┌ Error
│ Unknown command: put
└
For more information, run cf workers secrets --help
```

### `cf workers secrets update --help`

```text
cf workers secrets update <name>
Add a secret to a Worker script by creating a new version with that secret. When
changing more than one secret at a time, prefer the "Patch multiple script
secrets" API instead of changing many secrets individually.
Positionals
  name  A JavaScript variable name for the binding.          [string] [required]
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --worker, --script-name, --worker-id  Name of the script.         [string]
      --text                                The secret value to use.    [string]
      --type                                The kind of resource that the
                                            binding provides.
                                 [string] [choices: "secret_text", "secret_key"]
      --algorithm                           Algorithm-specific key parameters.
                                            [Learn more](https://developer.mozil
                                            la.org/en-US/docs/Web/API/SubtleCryp
                                            to/importKey#algorithm). Provide as
                                            a JSON object. Shape: {"<key>":
                                            unknown}.                   [string]
      --format                              Data format of the key. [Learn
                                            more](https://developer.mozilla.org/
                                            en-US/docs/Web/API/SubtleCrypto/impo
                                            rtKey#format).
                               [string] [choices: "raw", "pkcs8", "spki", "jwk"]
      --key-base64                          Base64-encoded key data. Required if
                                            `format` is "raw", "pkcs8", or
                                            "spki".                     [string]
      --key-jwk                             Key data in [JSON Web
                                            Key](https://developer.mozilla.org/e
                                            n-US/docs/Web/API/SubtleCrypto/impor
                                            tKey#json_web_key) format. Required
                                            if `format` is "jwk". Provide as a
                                            JSON object. Shape: {"<key>":
                                            unknown}.                   [string]
      --usages                              Allowed operations with the key.
                                            [Learn more](https://developer.mozil
                                            la.org/en-US/docs/Web/API/SubtleCryp
                                            to/importKey#keyUsages).     [array]
      --dry-run                             Validate and show what would happen
                                            without executing
                                                      [boolean] [default: false]
      --body                                Raw JSON request body (bypasses
                                            individual flags). A secret value
                                            accessible through a binding.
                                                                        [string]
To inspect the exact API request, run cf schema workers secrets update
```

### `cf workers delete --help`

```text
cf workers delete [worker]
Delete a Worker and its associated versions and deployments. Container
applications are only deleted with confirmation or --delete-containers.
Positionals
  worker, script-name, worker-id  Identifier for the Worker, which can be ID or
                                  name.                                 [string]
Options
      --worker, --script-name, --worker-id  Identifier for the Worker, which can
                                            be ID or name.              [string]
      --delete-with-references              Delete the Worker even when other
                                            Workers still reference it. Service
                                            bindings in those Workers may be
                                            left broken. Durable Object
                                            namespaces implemented by the
                                            deleted Worker are deleted even if
                                            other Workers reference them.
                                                                       [boolean]
      --delete-containers                   Also delete Container applications
                                            owned by this Worker.
                                                      [boolean] [default: false]
      --dry-run                             Preview the deletion without making
                                            API requests.
                                                      [boolean] [default: false]
  -f, --force                               Skip confirmation (useful in scripts
                                            and CI)   [boolean] [default: false]
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
To inspect the exact API request, run cf schema workers delete
```

### `cf workers types --help`

```text
cf workers types
Generate types from cloudflare.config.ts
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --dry-run          Parse arguments and show the command without executing
                         it                           [boolean] [default: false]
      --include-runtime  Include Cloudflare Workers runtime types
                                                       [boolean] [default: true]
```

### `cf build --help`

```text
cf build
Build a project for Cloudflare
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --dry-run  Parse arguments and show the command without executing it
                                                      [boolean] [default: false]
```

### `cf dev --help`

```text
cf dev [implArgs..]
Run the project's Cloudflare dev server
Positionals
  implArgs  Arguments forwarded to the selected development server
                                                           [array] [default: []]
Global flags
  -q, --quiet    Suppress non-essential output        [boolean] [default: false]
  -z, --zone     Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)  [string]
      --profile  Use a specific auth profile                            [string]
  -m, --mode     Mode used to evaluate project configuration            [string]
  -h, --help     Show help                                             [boolean]
  -v, --version  Show version number                                   [boolean]
Options
      --dry-run  Parse arguments and show the command without executing it
                                                      [boolean] [default: false]
cf dev starts the appropriate development server for your project. It runs your
framework's dev command when available, falling back to an installed Cloudflare
dev server.
Arguments are forwarded to the selected development server. Supported arguments
depend on that server. Use -- to separate server arguments from cf options; it
does not bypass server validation. --mode is forwarded when the selected
framework supports it.
```

### `cf previews deploy --help`

```text
cf previews deploy [directory]
Deploy a Worker Preview
Positionals
  directory  Directory containing prebuilt static assets. Use only for
             assets-only projects; projects with server-side code require a
             delegated build.                                           [string]
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --dry-run       Parse arguments and show the command without executing it
                                                      [boolean] [default: false]
      --preview-name  Preview name. Defaults to the current CI or Git branch;
                      required if no branch is available.               [string]
      --prebuilt      Use existing Preview Build Output Specification files
                      without building                [boolean] [default: false]
      --worker        Name of the Worker in the Build Output to use (defaults to
                      the default Worker)                               [string]
      --secrets-file  Path to a file containing secrets to upload with the
                      Preview deployment (JSON or .env format). Dotenv values
                      expand $VAR and ${VAR} using process environment values
                      and earlier file values; process environment values
                      override file values, including empty values. Only
                      declared file keys are uploaded. Only use trusted dotenv
                      secrets files: they can read and upload any process
                      environment value. Escape literal dollar signs with \$ or
                      use JSON.                                         [string]
```

### `cf auth whoami --help`

```text
cf auth whoami
Show current user and authentication status
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --dry-run  Parse arguments and show the command without executing it
                                                      [boolean] [default: false]
      --json     Show full JSON (default for CI, non-interactive runs and
                 agents; use --no-json for a summary)                  [boolean]
```

### `cf r2 buckets list --help`

```text
cf r2 buckets list
Lists a page of R2 buckets in the account and selected jurisdiction. Use the
returned cursor to retrieve the next page.
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --name-contains       Bucket names to filter by. Only buckets with this
                            phrase in their name will be returned.      [string]
      --start-after         Bucket name to start searching after. Buckets are
                            ordered lexicographically.                  [string]
      --per-page            Maximum number of buckets to return in a single
                            call.                                       [number]
      --order               Field to order buckets by.[string] [choices: "name"]
      --direction           Direction to order buckets.
                                               [string] [choices: "asc", "desc"]
      --cursor              Pagination cursor received during the last List
                            Buckets call. R2 buckets are paginated using cursors
                            instead of page numbers.                    [string]
      --cf-r2-jurisdiction  Jurisdiction where objects in this bucket are
                            guaranteed to be stored.                    [string]
      --dry-run             Validate and show what would happen without
                            executing                 [boolean] [default: false]
To inspect the exact API request, run cf schema r2 buckets list
```

### `cf d1 list --help`

```text
cf d1 list
List D1 databases in your account.
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --name      a database name to search for.                        [string]
      --page      Page number of paginated results.                     [number]
      --per-page  Number of items per page.                             [number]
      --fields    Comma-separated list of fields to include for each database.
                  When omitted, every field except `recommendation_count` is
                  returned.
      [array] [choices: "uuid", "name", "created_at", "version", "jurisdiction",
                              "num_tables", "file_size", "recommendation_count"]
      --dry-run   Validate and show what would happen without executing
                                                      [boolean] [default: false]
To inspect the exact API request, run cf schema d1 list
```

### `cf workers list --help`

```text
cf workers list
List all Workers for an account.
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --page      Current page.                                         [number]
      --per-page  Items per-page.                                       [number]
      --order-by  Property to sort results by.
           [string] [choices: "deployed_on", "updated_on", "created_on", "name"]
      --order     Sort direction.              [string] [choices: "asc", "desc"]
      --dry-run   Validate and show what would happen without executing
                                                      [boolean] [default: false]
To inspect the exact API request, run cf schema workers list
```

### `cf d1 query --help`

```text
cf d1 query <database-id>
Execute a SQL query against a D1 database and return results as objects.
Positionals
  database-id  D1 database identifier (UUID).                [string] [required]
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --params   The params field                                        [array]
      --sql      Your SQL query. Supports multiple statements, joined by
                 semicolons, which will be executed as a batch.         [string]
      --batch    The batch field. Provide as a JSON array of objects. Shape:
                 [{"sql": string, "params"?: [string]}]. ? marks optional keys.
                                                                        [string]
      --dry-run  Validate and show what would happen without executing
                                                      [boolean] [default: false]
      --body     Raw JSON request body (bypasses individual flags). A single
                 query object or a batch query object                   [string]
To inspect the exact API request, run cf schema d1 query
```

### `cf workers secrets bulk-edit --help`

```text
cf workers secrets bulk-edit
Create, update, or delete multiple secrets on a Worker script in a single
operation using JSON Merge Patch (RFC 7396). This operation creates a single
version with all changes included. Prefer this API instead of changing many
secrets individually. Usage: - To create or update a secret, set its value to a
secret object. - To delete a secret, set its value to `null`. - Secrets not
included in the request are left unchanged.
Global flags
  -q, --quiet       Suppress non-essential output     [boolean] [default: false]
  -z, --zone        Zone ID or domain name (overrides CLOUDFLARE_ZONE_ID)
                                                                        [string]
      --profile     Use a specific auth profile                         [string]
  -m, --mode        Mode used to evaluate project configuration         [string]
      --local       Use local resource simulations    [boolean] [default: false]
      --persist-to  Directory holding local persisted state (default:
                    .cloudflare/state next to cloudflare.config.ts)     [string]
  -h, --help        Show help                                          [boolean]
  -v, --version     Show version number                                [boolean]
Options
      --worker, --script-name, --worker-id  Name of the script.         [string]
      --secrets                             Map of secret names to secret
                                            values:
                                            - Set to a secret object to create
                                            or update.
                                            - Set to `null` to delete.
                                            - Omit to leave unchanged. Provide
                                            as a JSON object. Shape: {"<key>":
                                            ({...} | null)}.            [string]
      --version-tags                        Optional version tags to apply to
                                            the new script version. Provide as a
                                            JSON object. Shape: {"<key>":
                                            unknown}.                   [string]
      --dry-run                             Validate and show what would happen
                                            without executing
                                                      [boolean] [default: false]
      --body                                Raw JSON request body (bypasses
                                            individual flags). JSON Merge Patch
                                            (RFC 7396) request body for bulk
                                            secret changes.             [string]
      --file                                Path to a file to upload as the
                                            request body                [string]
To inspect the exact API request, run cf schema workers secrets bulk-edit
```
