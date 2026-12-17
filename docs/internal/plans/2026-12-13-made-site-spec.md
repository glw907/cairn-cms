# Approve round `made-site`: the hook and the admin move into stock, and the showcase equals `scaffold`

Status: approved 2026-12-13 (Geoff: "1. Yes. 2. yes. 3. Yes.")

This spec builds route round 8, `made-site`, re-cut into eleven tasks under the 90-minute cap: 850
planned minutes, all Ask. It launches only once round `themes` has closed, and it builds on five things
that don't exist on `main` today: `shellFor` and `shellPaths`, `write-shells.mjs`, the record's
`theme` key, the showcase's `src/theme/` shells, and `src/lib/themes/`. With the advance "Merge" below,
you merge at four sittings. Approval covers the tasks, their tiers, two records, the departures, the
closeout, and the backlog edits. `2026-12-13-made-site-research.md` holds the evidence, measured at
`f21ce1780`.

## Rulings

Geoff answered the three questions on 2026-12-13: "1. Yes. 2. yes. 3. Yes." Each yes takes the drafted
option, so the spec stands as written.

1. **Advance "Merge."** It covers `made-site-wrangler`, `made-site-files`, `made-site-firsts`,
   `made-site-equal`, `made-site-publish`, `made-site-writer`, and `made-site-tools`. Each merges once it
   is ready by `chains.md` "A tick" step 3 with no `## For Geoff`, by "Merging" steps 1 to 5 in chain
   order. `made-site-hook`, `made-site-migrations`, `made-site-admin`, and `made-site-delete` wait for his
   sitting, and the advance "Merge" covers no `## Before merge` section. His rulings for round `themes`
   were "Yes on the advanced merge" (2026-12-12) and "Yes, extend the advange merge." (2026-12-13).
2. **Sets in the package.** `files` gains `sets`, so a made site's command can read a kind's starter set.
   The catalog's set archives and the set version-rise rule stay until round `basics` writes the second
   set.
3. **The Ask-only list.** The closeout adds `src/lib/stock/{hooks,admin}.ts` and
   `src/lib/sveltekit/dev-gate.ts` to `claude-show-merge`'s `ASK_ONLY` for `glw907/cairn-cms`, as a direct
   change in `~/.dotfiles` (research section 7).
4. **The launch amendment (2026-12-15).** Launch rows 10 and 17 differed. `made-site-files`
   iterates `shellPaths(record)`, and `made-site-writer`'s `Files:` gains `src/lib/scaffold/shell.ts`.
5. **The dev-host amendment (2026-12-16).** `made-site-hook` found that under `vite dev` the opt-in reads the
   shell while the dev handle's non-local refusal reads only the Worker env, so
   `CAIRN_DEV_BACKEND=1 npm run dev --host` serves an owner session to any client that reaches the port. It
   merged without the fix. Geoff: "Please do" to `made-site-devhost`, which builds beside
   `made-site-migrations`.

## Intent

The route's outcome: "`scaffold` says what a made site contains, the showcase equals it, and what is left
of the template's build is deleted." Goals: route items 1 to 6, the folds #551, #728, #711, #721, and
#725, and the parts of #481 and #388 assigned below. Non-goals: a blog set and its starter posts (#481's
rest, #484, round `basics`); `cairn new`, `update`, and `doctor` (rounds 9 and 10); `shellFor`'s `taken`
argument (round 10); any remote migration; a version bump; a publish.

The round fails, even green, if a test is loosened, if the dev backend reaches a deployable Worker, if a
showcase page renders differently, if nothing builds a site from `siteFiles` output, or if a database
that applied the showcase's migrations would apply one twice.

## Approaches

1. The route's three passes, each past the cap. Its second deletes the shell script while three tools
   still emit sites the old way (research section 4).
2. The pick: the pure builders first, then the hook, the migrations, and the admin mount, then the
   equality test, one writer for every made site, the tools, and the deletion, in one serial chain.

## When it goes wrong

- A task reaches its time clause: its draft says what's left, and its children wait.
- `made-site-hook` finds the define doesn't fold inside a package module. Row 1 fails, and the task stops
  with the bundle grep under `## For Geoff`; nothing after it launches.
- `auth-data` moves ran long in round `stock` (90 planned, 280 actual), so two tasks split that work here.
- The e2e job fails most often, 20 reds in a week, and five tasks run it twice each.
- A first-write text builds nowhere until `made-site-tools` row 2, which may fix a broken one.
- Usage reaches 95 percent of `Current week (all models)`: running tasks finish, and nothing launches.
  At round `stock`'s 32 minutes a point the round spends about 27 points. No Fable is spent.

## Mechanisms and assumptions

1. Vite replaces `define` keys in every module the build transforms, and the engine is in
   `ssr.noExternal` (`src/lib/vite/internal.ts:254`), so `__CAIRN_DEV_BUILD__` folds inside
   `dist/stock/hooks.js` (assembled from documented pieces; unprobed, the least-proven assumption).
   `made-site-hook` proves it first, through the `file:` link and from packed tarballs.
2. Wrangler records applied migrations by file name, so a database that applied the showcase's four
   copies applies only `0002_audit.sql` from the package (probed, research section 6).
3. A `file:` engine resolves `migrations_dir` through `node_modules/@glw907/cairn-cms/migrations` (probed).
4. The showcase reads an unset `CAIRN_DEV_CONTENT` as `fixtures` (`chassis/dev-gate.ts:50-52`). The
   packaged gate leaves it unset, so `devBackendHandle` falls to `repository` (`handle.ts:97`), which it
   refuses under workerd (`handle.ts:103`). A launcher that wants fixtures must name them.
5. `wrangler types --config` validates a config and fails on a bad field (probed, research section 13).

## Departures

- As in round `themes`, no task writes `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, or
  `docs/STATUS.md`.
- Prose lines under `.claude/**` that name a moved path wait for the closeout. Code under
  `.claude/skills/*/evals/` changes in the task that breaks it.
- From the route, `check:chassis-boundary` goes with the chassis in `made-site-admin`.
- From the route, `write-shells.mjs` goes in `made-site-writer`, once a replacement serves its readers.
- From the route target, `package.json` is an owner's file, not a generated one. Round 10's `update`
  merges its scripts (research section 5).

## Records

`made-site-files` writes `0011-site-files-returns-every-file-with-its-kind.md`, and `made-site-hook` writes
`0012-the-packaged-request-hook-holds-the-dev-gate.md`. Drafts are in research section 12. Record 0009
does not reopen: fixed names already make the no-flash script constant, so a hook-written one gains
nothing. `made-site-publish` adds the ruling `scaffold-published-entry`.

## Every task

The tick launches each task with its fenced block, byte for byte. The gate is `cairn-build` "The gate",
and the reviewers are `cairn-build` "Review checklists by path". Where this spec departs from the
route, the spec wins. "Item N" is the route's "Round 8" "Acceptance". No task takes outside input.
Research section 17 holds each task's detail. These rules bind every task:

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request. A Today
  figure marked "after `<task>`" is re-measured at `<base>`, and both figures are quoted.
- **The test guard**: `git diff <base>...HEAD -- src/tests examples/showcase/e2e examples/showcase/src/lib examples/showcase/scripts scripts packages '.claude/skills/*/evals' | grep -cE '^\+.*(\.(skip|skipIf|runIf|todo|only|fails|fail|fixme)\b|\b(skip|todo):)'`
  prints 0. A task deletes a test only if its section names the test or the test covers deleted code.
  A moved test keeps its count of `it(` and `test(`.
- **The check guard**: `node scripts/checks/run.mjs --list` at `HEAD` names every check it named at
  `<base>`, apart from those the section changes, and the registry's hand-kept counts follow (#732).
- **The pixel guard**: `git diff --name-only <base>...HEAD -- examples/showcase/e2e | grep -c -- '-snapshots/'`
  prints 0, and `git diff <base>...HEAD -- examples/showcase/playwright.config.ts 'examples/showcase/e2e/*visual*.spec.ts' | grep -cE '^[-+].*(maxDiffPixel|threshold|mask|retries|toHaveScreenshot)'`
  prints 0. A visual test the CI run retried fails the item when the task's diff touches what its
  suite draws; any other retry is listed under `## Findings outside the task`, and one green rerun of
  the failed job clears it (Geoff, 2026-12-12).
- **The sign-in rule**: a task whose `Files:` reach the hook, the admin mount, the dev gate,
  `routes/admin/**`, or a migration writes the failing test first, is read by
  `standards:web-auth-security-reviewer` and `standards:cloudflare-workers-reviewer`, and runs the live
  admin smoke of `cairn-build`. It stops any `wrangler dev` it started, by that process's id.
- **The revert proof**: each "(revert proof)" title fails with its subject reverted, one quoted run per
  title.
- **The importer rule**: a task that moves or deletes a file runs research section 3's searches for its
  paths at `<base>` and lists each hit as changed or dismissed. A bake or emit test it breaks is deleted
  by it and named; research section 15 says where each claim worth keeping goes.
- **The engine-check rule**: a file new under `src/lib` meets `check:errors`, `check:self-use`,
  `check:idioms`, `check:leaks`, `check:tiers`, `check:comments`, `check:surface`, `check:layers`, and
  `check:dead-code`, and every new export carries a tier tag and a doc comment.
- An Ask task lists any path outside its `Files:` under `## Decisions`. Words a person reads go through
  `register-check`.

Rows every table names by these words:

- **Files**: `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md docs/STATUS.md | wc -l`
  prints 0, and the body holds `## Changelog` and `## Findings outside the task`, each with a line.
- **Review**: the body's `task-score` reads `"verdict":"accept"` with `reviewedSha` equal to
  `git rev-parse HEAD`.
- **Body**: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0.
- **Before merge**: the body holds `## Before merge`, a `diff` fence equal to
  `git diff <base>...HEAD -- .github`, and the section's check line.
- **CI**: `gh pr checks <n>` exits 0.
- **Guards**: the test and pixel guards hold, and the check guard where the table says so.

## Tasks

Stops: your advance "Merge" takes `made-site-wrangler`, `made-site-files`, and `made-site-firsts`.
`made-site-hook` waits for your first sitting. `made-site-migrations` and `made-site-devhost` build side by
side and wait for your second, and `made-site-admin`, which waits on `made-site-migrations`, for your third;
nothing waits on `made-site-devhost`, and each later task waits on the one before. Your advance "Merge" then
takes `made-site-equal`, `made-site-publish`, `made-site-writer`, and `made-site-tools` in turn.
`made-site-delete` waits for your fourth sitting, and only the closeout waits on it.

### Serialize a site's first `wrangler.jsonc`

Name: made-site-wrangler
Tier: ask
Files: `src/lib/scaffold/wrangler.ts`, `knip.jsonc`, `scripts/checks/errors.json`, `src/tests/**`
Parent: none
Launch: Sonnet at medium

Minutes: 55, time clause 110. Risk class `runner`. Item 3 and #551. `wranglerConfig(record, resources)`
builds a first `wrangler.jsonc` as an object and serializes it, never by string splicing, with the
resources type, bindings, and model file of research section 17. For a record with no `deploy`, it
throws a plain `Error` whose message opens `cairn: `. `errors.json` lists it as an engine mistake
(record 0003, research section 16). `knip.jsonc` copies `themes-shell`'s entry form.

```text
Load `cairn-pass`. Build task made-site-wrangler of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #551 | titles 'writes an address holding a quote and a backslash as a JSON string', 'throws for a record with no deploy block' (revert proof) | 0 | 1 each |
| 2 | Item 3 | title 'round-trips the address, AUTH_DB with migrations_dir, MEDIA_BUCKET, send_email EMAIL, ASSETS, upload_source_maps, compatibility date, Worker name, and resource ids' (revert proof); the output for the showcase's record written to a scratch folder, then `npx --prefix examples/showcase wrangler types --config <dir>/wrangler.jsonc <dir>/env.d.ts` | 0; no function | 1; exit 0, `env.d.ts` naming `AUTH_DB`, `MEDIA_BUCKET`, `EMAIL`, `ASSETS` |
| 3 | Pure | `grep -cE "from ['\"](node:)?(fs\|path\|child_process)\|import\\(\|process\\." src/lib/scaffold/wrangler.ts`; `npm run check:dead-code && npm run check:errors` | no file; exit 0 | 0; exit 0 |
| 4 | Guards (with the check guard), Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 110 minutes.
```

### Say in `siteFiles` which shells and generated files a made site holds

Name: made-site-files
Tier: ask
Files: `src/lib/scaffold/**`, `knip.jsonc`, `docs/decisions/0011-site-files-returns-every-file-with-its-kind.md`, `src/tests/**`
Parent: made-site-wrangler
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`; Ask for its size, since its texts pass 400 lines.
Record 0011. `siteFiles(record, options)` returns each path once with its kind: every shell
`shellPaths` lists, and research section 5's generated texts, among them the setup overlay's two
workflows with `check.yml` running `npm run test:unit`. Texts are string constants, so the function
stays pure. `shell.ts` is read, not changed.

```text
Load `cairn-pass`. Build task made-site-files of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Kinds | titles 'gives every generated path of research section 5 the kind generated', 'returns every path of shellPaths as a shell', 'returns each path once' (revert proof) | 0 | 1 each |
| 2 | Texts | titles 'generates check.yml running npm run test:unit', 'generates the same app.html for every theme', 'generates vite.config.ts with Kit dedupe and no fs.allow' (revert proof) | 0 | 1 each |
| 3 | Pure | `git grep -lE "from ['\"](node:)?(fs\|path\|child_process)\|import\\(\|process\\." -- src/lib/scaffold \| wc -l`; `npm run check:dead-code` | 0, after `themes-shell`; exit 0 | 0; exit 0 |
| 4 | Record | `ls docs/decisions/0011-*.md \| wc -l` | 0 | 1 |
| 5 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Give `siteFiles` the owner's first-write files and a kind's set

Name: made-site-firsts
Tier: ask
Files: `src/lib/scaffold/**`, `package.json`, `scripts/checks/**`, `src/tests/**`
Parent: made-site-files
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `runner`. `siteFiles` gains research section 5's owner's files,
written once: `site.config.yaml` carries no tag vocabulary (#388's part), and `wrangler.jsonc` comes
from `wranglerConfig` when `resources` are given. A set's files arrive as package paths and leave as
owner's entries at the site root (#481's part); `files` gains `sets`, and `check:package` follows. Four
of the emitter tests' six claims become `siteFiles` tests (research section 15).

```text
Load `cairn-pass`. Build task made-site-firsts of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Set (#481) | title 'lays sets/organization as owner files at the site root' (revert proof); `node -p "require('./package.json').files.includes('sets')"` | 0; `false` | 1; `true` |
| 2 | #388 | title 'writes a first site.config.yaml with no tag vocabulary' (revert proof) | 0 | 1 |
| 3 | Ported | titles 'writes no showcase fixture token', 'writes AUTH_DB as the only D1 binding', 'writes neither the sign-up screen nor its migrations', 'writes no secrets declaration in wrangler.jsonc', and from `plugin-manifests.test.mjs` 'declares the vendor marketplaces, their plugins, and the Svelte server' (revert proof) | 0 | 1 each |
| 4 | Guards (with the check guard), Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Move the request hook and the dev gate into stock

Name: made-site-hook
Tier: ask
Files: `src/lib/stock/**`, `src/lib/sveltekit/dev-gate.ts`, `src/lib/internal.ts`, `src/lib/scaffold/shell.ts`, `src/lib/ambient.ts`, `src/types/**`, `examples/showcase/src/hooks.server.ts`, `examples/showcase/src/chassis/**`, `examples/showcase/src/app.d.ts`, `examples/showcase/src/lib/fixtures/**`, `examples/showcase/playwright.config.ts`, `examples/showcase/scripts/capture-surfaces.mjs`, `packages/cairn-cms-dev/**`, `scripts/lab/**`, `scripts/build/**`, `scripts/checks/**`, `package.json`, `skills/**`, `docs/admin/**`, `docs/decisions/0012-the-packaged-request-hook-holds-the-dev-gate.md`, `src/tests/**`
Parent: made-site-firsts
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `auth-data`. The walking skeleton: mechanism 1 is proved first.
Record 0012: `stock/hooks.ts` exports `createSiteHandle(config)` and `handle`. The runtime gate lives in
`src/lib/sveltekit/dev-gate.ts`, off the public surface, and the showcase's test routes read it from
`./internal`. The showcase's `hooks.server.ts` becomes `shellFor`'s one-line row, and the chassis's
`dev-gate.ts` goes. The engine names the dev package as an optional peer. Each launcher that wants
fixtures passes `--var CAIRN_DEV_CONTENT:fixtures`. The four pages row 5 measures show
`createSiteHandle` (research section 17 names them).

```text
Load `cairn-pass`. Build task made-site-hook of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | The fold | from `examples/showcase`: the default build, `npx wrangler deploy --dry-run --outdir=<dir>`, `grep -rlF --exclude='*.map' -f ../../scripts/checks/dev-fold-markers.txt <dir> \| wc -l`; the same after `VITE_CAIRN_E2E=1 npm run build`; the same default leg in a site installed from `npm pack` tarballs (research section 17); each locally on the final commit, the first two also in CI's e2e job | `0`; 1 or more; - | `0`; 1 or more; `0` |
| 2 | Optional peer | `node -p "const p=require('./package.json');JSON.stringify([!!p.peerDependencies['@glw907/cairn-cms-dev'],p.peerDependenciesMeta['@glw907/cairn-cms-dev']?.optional ?? null])"` | `[false,null]` | `[true,true]` |
| 3 | Shell | `wc -l < examples/showcase/src/hooks.server.ts`; `git ls-files examples/showcase/src/chassis \| wc -l`; `node scripts/build/write-shells.mjs examples/showcase --check; echo $?`, then the same after appending a blank line to `src/hooks.server.ts`, restored | 49; 2; `0`, after `themes-preview` | 1; 1; `0`, then `1` |
| 4 | Gate | titles 'runs the guard with the before handles when the dev gate is closed', 'returns the dev handle when the build flag and the opt-in are set', 'serves fixtures when CAIRN_DEV_CONTENT is fixtures', 'gives siteFiles a hook shell that names only stock/hooks' (revert proof); `grep -c devBackendOptIn scripts/checks/api-surface.md`; `node -p "Object.keys(require('./package.json').exports).length"` | 0; 0; 24 | 1 each; 0; 24 |
| 5 | Docs | `git grep -l "createAuthGuard(" -- skills docs/admin \| wc -l` | 4 | 0 |
| 6 | Smoke | the live admin smoke passes; `npm run test:theme-fixture` passes | - | pass; pass |
| 7 | Record | `ls docs/decisions/0012-*.md \| wc -l` | 0 | 1 |
| 8 | Guards (with the check guard), Files, Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Refuse every non-local host while the dev handle is mounted

Name: made-site-devhost
Tier: ask
Files: `packages/cairn-cms-dev/**`, `src/lib/dev-flag.ts`, `skills/cairn-extending-a-site/references/log-events.md`, `scripts/checks/errors.json`, `src/tests/**`
Parent: made-site-hook
Launch: Opus at medium

Minutes: 45, time clause 90. Risk class `auth-data` by its subject, so the sign-in rule applies. Rulings item 5.
`createDevHandle`'s refusal (`handle.ts:163`) pairs the flag in the Worker env with a non-local host, but the
stock hook mounts the handle when the flag reaches it through the shell alone. The handle now refuses every
non-local host whenever it is mounted. A Worker env that carries the flag keeps today's 503, message, and
`dev_backend_in_prod` reason. Without it, the 503 names the fix in a new `dev-flag.ts` message (open the site
at `localhost`), and `guard.refused` logs `dev_backend_non_local`, a new row value in the log table. The
package README's list of safeguards says so. It shares no file with `made-site-migrations`, and its smoke
takes a free port when 8787 is held.

```text
Load `cairn-pass`. Build task made-site-devhost of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | The hole | title 'refuses a non-local host when the Worker env lacks the flag' in `packages/cairn-cms-dev/src/handle.test.ts` (revert proof: 503, never resolves, no `cairnEditor`); title 'with the dev flag set on a non-local host, the handle refuses with a 503 and never resolves' | 0; passes | 1; passes unchanged |
| 2 | Log | `grep -c dev_backend_non_local skills/cairn-extending-a-site/references/log-events.md`; row 1's new title asserts `guard.refused` with that reason | 0; - | 1; holds |
| 3 | Local | title 'with the dev flag set on localhost, the handle still mounts the dev backend'; the live admin smoke | passes; - | passes; pass |
| 4 | Guards (with the check guard), Files, Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 90 minutes.
```

### Apply the package's migrations in the showcase

Name: made-site-migrations
Tier: ask
Files: `examples/showcase/migrations/**`, `examples/showcase/wrangler.jsonc`, `.gitattributes`, `docs/admin/**`, `skills/**`, `src/tests/**`
Parent: made-site-hook
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `auth-data`. Item 6, by mechanisms 2 and 3. The showcase's four
copies go, `AUTH_DB`'s `migrations_dir` reads `node_modules/@glw907/cairn-cms/migrations`, `APP_DB`
keeps `migrations-app`, and `wrangler.jsonc` drops its exclude markers. A database that applied the four
copies applies `0002_audit.sql` alone next time, and nothing here applies remotely. Pages that tell a
site to keep a `migrations/` copy name the package's folder.

```text
Load `cairn-pass`. Build task made-site-migrations of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 6 | `ls -d examples/showcase/migrations`; the `AUTH_DB` entry's `migrations_dir` read from `examples/showcase/wrangler.jsonc` with comments stripped; `ls examples/showcase/node_modules/@glw907/cairn-cms/migrations/*.sql \| wc -l`; from `examples/showcase`, `npx wrangler d1 migrations apply AUTH_DB --local --persist-to <fresh dir>` | present; `migrations`; 5; applies 4 | fails; `node_modules/@glw907/cairn-cms/migrations`; 5; applies 5, `0002_audit.sql` among them |
| 2 | Applied once | the same `--persist-to <dir>` applied at `<base>`, then at `HEAD`, the config still naming the `node_modules` path | - | the second applies `0002_audit.sql` alone |
| 3 | Smoke | the live admin smoke passes, its tables applied from the package's folder | - | pass |
| 4 | Guards, Files, Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Move the admin mount into stock, and delete the chassis

Name: made-site-admin
Tier: ask
Files: `src/lib/stock/**`, `src/lib/admin/**`, `src/lib/scaffold/shell.ts`, `examples/showcase/src/chassis/**`, `examples/showcase/src/routes/admin/**`, `examples/showcase/e2e/fixtures/**`, `examples/showcase/package.json`, `examples/showcase/vite.config.ts`, `examples/showcase/vitest.config.ts`, `examples/showcase/scripts/capture-surfaces.mjs`, `scripts/checks/**`, `scripts/build/**`, `.github/workflows/test.yml`, `.claude/skills/cairn-writing-docs/evals/**`, `package.json`, `skills/**`, `src/tests/**`
Parent: made-site-migrations
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `auth-data`, held file. Item 5 and #728. `stock/admin.ts`
exports `shellLoad`, `adminLoad`, and `adminActions` from `createCairnAdmin`, with the dev tidy stub
under the gate. The admin's error page becomes `CairnAdminError` in `src/lib/admin`. The five admin
route files become `shellFor` rows, `cairn.server.ts` and `#chassis/*` go, `check:chassis-boundary` goes
with its subject, and the checks that scan `src/chassis` drop the root (research section 3).
`check-route-reexports.mjs` loses its `EXEMPT` set and requires `prerender = false` (row 3). The eval
setups `s04` and `s12` follow (#725), and so does the frozen preview fixture's `#chassis` import
(research section 17). `## Before merge` deletes `test.yml:92`. Its check: `grep -c chassis-boundary
.github/workflows/test.yml` prints 0, then `gh pr checks <n>` exits 0.

```text
Load `cairn-pass`. Build task made-site-admin of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 5 | `ls src/lib/stock/admin.ts`; `git ls-files examples/showcase/src/chassis \| wc -l`; `grep -c '#chassis' examples/showcase/package.json` | fails; 1, after `made-site-hook`; 1 | present; 0; 0 |
| 2 | Shells | `node scripts/build/write-shells.mjs examples/showcase --check; echo $?`; then for each of the five admin route files in research section 17: append a blank line, run the same, restore | `0`, after `themes-preview` | `0`; `1` five times |
| 3 | #728 | `grep -c "EXEMPT" scripts/checks/check-route-reexports.mjs`; titles 'fails on adminLoad without prerender = false', 'fails on healthCheck without prerender = false', 'fails on previewPageLoad without prerender = false' (revert proof) | 2; 0 | 0; 1 each |
| 4 | Error page | titles 'shows the No access rule message for a 403 that carries it', moved to `CairnAdminError`, and 'gives siteFiles the admin error shell over CairnAdminError' (revert proof) | 0 | 1 each |
| 5 | Smoke | the live admin smoke passes; then with the smoke's session, `curl -s -o /dev/null -w '%{http_code}\n'` on `/admin/signups`, and `curl -s` on `/admin/no-such-view` grepped for `data-cairn-admin-error` | - | pass; `200`; 1 |
| 6 | Before merge, Guards (with the check guard, less `check:chassis-boundary`), Files, Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Hold the showcase equal to `siteFiles`

Name: made-site-equal
Tier: show
Files: `examples/showcase/scaffold-exceptions.json`, `examples/showcase/package.json`, `examples/showcase/package-lock.json`, `examples/showcase/tsconfig.json`, `examples/showcase/vite.config.ts`, `examples/showcase/worker-configuration.d.ts`, `examples/showcase/.github/**`, `examples/showcase/.gitignore`, `examples/showcase/.prettier*`, `examples/showcase/.gitattributes`, `examples/showcase/cairn-audit.config.json`, `examples/showcase/src/app.html`, `examples/showcase/src/admin.css`, `src/lib/scaffold/**`, `src/tests/**`
Exempt: `src/tests/**`, `examples/showcase/package-lock.json`
Parent: made-site-admin
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`. Item 2, by record 0011. A test under
`src/tests/integration` compares `siteFiles` for the showcase's record with the showcase both ways:
every shell and generated file byte for byte, and every showcase file one of those, an owner's file, or
an entry of `examples/showcase/scaffold-exceptions.json` (research section 5). The showcase's generated
files are rewritten to match, with the folds #711 and #721 (row 3).

```text
Load `cairn-pass`. Build task made-site-equal of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 2 | title 'the showcase equals siteFiles for its own record' passes on the real showcase; titles 'fails when a shell is deleted from the showcase', 'fails when a showcase file is on no list', 'fails when a generated file differs' (revert proof) | 0 | pass; 1 each |
| 2 | List | `node -e` over `scaffold-exceptions.json`: entries whose path is a folder, holds `*`, is a shell, or is a path `siteFiles` generates; entries without a reason | no file | 0; 0 |
| 3 | Folds | `grep -c "npm run test:unit" examples/showcase/.github/workflows/check.yml`; `sed -n 2p examples/showcase/worker-configuration.d.ts \| grep -c template-repo`; `grep -c '"ajv"' examples/showcase/package.json` | 0; 1; 1 | 1; 0; 0 |
| 4 | Untouched | `git diff --quiet <base>...HEAD -- examples/showcase/src/hooks.server.ts examples/showcase/wrangler.jsonc examples/showcase/src/routes/admin ':(literal)examples/showcase/src/routes/(site)/preview'; echo $?` | - | `0` |
| 5 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Publish the `scaffold` entry

Name: made-site-publish
Tier: ask
Files: `package.json`, `src/lib/scaffold/**`, `knip.jsonc`, `scripts/checks/layers.json`, `scripts/checks/api-surface.md`, `scripts/checks/check-surface-leaks.json`, `scripts/checks/**`, `docs/internal/engine-rulings.md`, `skills/**`, `src/tests/**`
Parent: made-site-equal
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class `runner`. Item 1, which ends `shellFor`'s internal status. This
task writes `src/lib/scaffold/index.ts`, and `exports` gains `./scaffold` over it, with `siteFiles`,
`shellFor`, and `wranglerConfig` and their types, each tagged `@beta`. `api-surface.md`, the leak
records, `knip.jsonc`, and `check:package` follow. The ruling `scaffold-published-entry` records the
entry under route approval `20261117-210356-a03b21`.

```text
Load `cairn-pass`. Build task made-site-publish of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 1 | `npm run package && npm ci --prefix examples/showcase`, then from `examples/showcase` `node -e "import('@glw907/cairn-cms/scaffold').then(m=>console.log(['siteFiles','shellFor','wranglerConfig'].map(k=>typeof m[k]).join(' ')))"` | fails, no entry | `function function function` |
| 2 | Surface | `awk '/^## .\/scaffold/{p=1;next} /^## /{p=0} p' scripts/checks/api-surface.md \| grep -cE '^- .(siteFiles\|shellFor\|wranglerConfig).:'`; for each of the three, the doc comment above its declaration grepped for `@beta`; `npm run check:package && npm run check:tiers` | 0; 0; exit 0 | 3; 3; exit 0 |
| 3 | Ruling | `grep -c '^## scaffold-published-entry' docs/internal/engine-rulings.md` | 0 | 1 |
| 4 | Guards (with the check guard), Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Write every made site with one script

Name: made-site-writer
Tier: ask
Files: `scripts/build/**`, `scripts/theme/**`, `scripts/lab/**`, `scripts/catalog/**`, `scripts/checks/**`, `examples/showcase/e2e/**`, `examples/showcase/playwright.config.ts`, `src/lib/scaffold/shell.ts`, `package.json`, `skills/**`, `src/tests/**`
Parent: made-site-publish
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class `runner`. `scripts/build/write-site.mjs <dir>` writes
`siteFiles`' shell and generated entries, `--new` adds the owner's entries for an empty folder, and
`--check` exits 1 on any difference. For the showcase it skips every entry of `scaffold-exceptions.json`
in both modes and never overwrites one. `write-shells.mjs` goes, and its readers move: `layTheme`,
`pennant-copy.mjs`, and the gate's e2e map in `gate-tier.mjs` (PR #376's miss). `shell.ts` and
`errors.json` stop naming the script.

```text
Load `cairn-pass`. Build task made-site-writer of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | One writer | `ls scripts/build/write-shells.mjs`; `git grep -l "write-shells" -- . ':!docs/internal' ':!docs/decisions' ':!BACKLOG*' ':!CHANGELOG.md' ':!MIGRATION-NOTES.md' \| wc -l`; `node scripts/build/write-site.mjs <empty dir> --new`, then `ls <dir>/src/app.html <dir>/vite.config.ts <dir>/.github/workflows/check.yml <dir>/src/hooks.server.ts <dir>/cairn-site.json \| wc -l` | present, after `themes-shell`; 1 or more; no script | fails; 0; 5 |
| 2 | Same site | `node scripts/build/write-site.mjs examples/showcase --check; echo $?`; then the same after appending a blank line to `src/hooks.server.ts`, and again to `src/app.html`, each restored; title 'never overwrites a listed path' (revert proof) | no script | `0`; `1`; `1`; 1 |
| 3 | Both themes | `npm run test:theme && npm run test:catalog`; the Pennant and site visual suites pass in CI with no retry | exit 0 | exit 0; pass |
| 4 | Guards (with the check guard), Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Build the tools' sites from `siteFiles`

Name: made-site-tools
Tier: ask
Files: `scripts/theme/**`, `scripts/catalog/**`, `scripts/lab/**`, `scripts/checks/check-symbols.mjs`, `src/lib/scaffold/**`, `examples/showcase/e2e/home-fixture.ts`, `examples/showcase/scripts/**`, `.claude/skills/cairn-writing-docs/evals/site-fixture.mjs`, `src/tests/**`
Parent: made-site-writer
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`. Every builder that emits the showcase writes a
fresh site with `write-site.mjs --new` and copies the starter overlay's content in: the viewer's
`composeSite` and so the catalog demo, `test:theme-fixture`'s template arm, `home-fixture.ts`, and the
docs evals' `site-fixture.mjs`. `record-build.test.mjs` runs on such a site, and
`starter-build.test.mjs` goes, since the template arm proves the same prerender. `check-symbols.mjs` and
`workflow-yaml.test.ts` read `siteFiles`' texts, not the setup overlay.

```text
Load `cairn-pass`. Build task made-site-tools of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | No emit | `git grep -lE "emit-template\|emitTemplate\|stripMarkedBlocks\|cairn-template:exclude\|bake-template\|setup-overlay\|cairn-template\\.json" -- scripts/theme scripts/catalog scripts/lab scripts/checks/check-symbols.mjs examples/showcase/e2e examples/showcase/scripts .claude/skills/cairn-writing-docs/evals src/tests/unit/workflow-yaml.test.ts \| wc -l` | 8, re-measured after `themes-tools` | 0 |
| 2 | A site builds | `npm run test:theme-fixture` | `theme-fixture: PASS`, the template arm emitting | `theme-fixture: PASS`, its log naming `write-site --new`, the Waymark and Pennant builds, and the two installed `npm pack` tarballs |
| 3 | Tools | `npm run test:theme && npm run test:catalog`; `site-visual.spec.ts` passes in CI with no retry | exit 0; pass | exit 0; pass |
| 4 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Delete the rest of the template's build

Name: made-site-delete
Tier: ask
Files: `scripts/build/**`, `scripts/checks/**`, `scripts/catalog/**`, `scripts/theme/**`, `scripts/gate/record.mjs`, `examples/showcase/src/site/**`, `examples/showcase/vitest.config.ts`, `examples/showcase/README.md`, `examples/showcase/.cairn-template.json`, `examples/showcase/.prettierignore`, `examples/showcase/e2e/home-fixture.ts`, `.claude/skills/cairn-writing-docs/evals/site-fixture.mjs`, `.github/workflows/test.yml`, `.github/workflows/catalog.yml`, `.github/workflows/design.yml`, `.gitattributes`, `package.json`, `ROADMAP.md`, `skills/**`, `src/tests/**`
Parent: made-site-tools
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `runner`, held files. Item 4. `bake-template.mjs`,
`emit-template.mjs`, `starter-content.mjs`, `starter-manifest.mjs`, both overlays, their tests,
`.cairn-template.json`, `emit-template.test.ts`, and the `emit-template` script go. The starter
overlay's 14 files move to `scripts/catalog/demo-content/` with their surviving tests, and its readers
follow. The remaining marker lines go and their contents stay. `test:emit` keeps `emit-definitions` and
the theme and eval tests, and `RERUN_PATHS` drops the setup overlay. `## Before merge` rewrites
`test.yml`'s `test:emit` comment, drops `catalog.yml`'s two `scripts/build/starter-overlay/**` filters
(`scripts/catalog/**` covers the new folder), and makes `design.yml`'s template-arm comment name
`siteFiles`. Its check: `grep -c starter-overlay .github/workflows/catalog.yml` prints 0, then `gh pr
checks <n>` exits 0.

```text
Load `cairn-pass`. Build task made-site-delete of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 4 | `ls scripts/build/{bake-template,emit-template,starter-content,starter-manifest}.mjs 2>/dev/null \| wc -l`; `git grep -l "cairn-template:exclude" -- examples scripts \| wc -l`; `ls -d scripts/build/setup-overlay scripts/build/starter-overlay examples/showcase/.cairn-template.json 2>/dev/null \| wc -l`; `grep -c defineAccess examples/showcase/src/site/cairn.config.ts`; `grep -c Styleguide examples/showcase/src/site/site.config.yaml` | 4; 12, 6 after `made-site-equal`; 3; 3; 1 | 0; 0; 0; 3; 1 |
| 2 | Content | `git ls-files scripts/catalog/demo-content \| grep -cE '^scripts/catalog/demo-content/(src/content/(\.cairn/(index\|site-facts)\.json\|fragments/sample-content-note\.md\|pages/(about\|author\|contact)\.md\|posts/2026-11-0[1-7]-[a-z-]+\.md)\|static/images/starter-cairn\.svg)$'`; `npm run test:theme && npm run test:catalog` | 0; exit 0 | 14; exit 0 |
| 3 | No reader | `git grep -lE "emit-template\|bake-template\|setup-overlay\|starter-overlay\|starter-content\|starter-manifest\|cairn-template" -- . ':!docs/internal' ':!docs/decisions' ':!BACKLOG*' ':!CHANGELOG.md' ':!MIGRATION-NOTES.md' ':!.claude' \| wc -l` | 41, fewer after `made-site-tools` | 0 |
| 4 | Before merge, Guards (with the check guard, `test:emit` narrowed), Files, Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

## Launch

The round launches when your session, from a main checkout that is level with `origin/main`, runs
the 18 rows of research section 14 and every row prints its "At launch" value:

- Rows 1 and 2: round `themes` has closed. Today they print 0, and 1 and 0.
- Rows 3 to 5: the pieces this round builds on exist. Today they print 0, `undefined`, and 2.
- Rows 13 to 18: the themes outputs this round reads. Today none has landed.
- Rows 6 to 12: every "after" figure and search, re-measured.

Any difference holds the launch until you approve an amendment. The amendment screens the tiers again
and rewrites the `Stops:` line.

It then reads usage, arms the loop, and passes a ceiling of 95 percent:

```text
/loop 15m Run one chain tick for docs/internal/plans/2026-12-13-made-site-spec.md, by building-from-specs "Chains".
```

`made-site-wrangler` launches at the first tick.

## Backlog edits and the closeout

After the last merge your session opens one closeout pull request. It writes:

1. Each pull request's `## Changelog` under `## Unreleased`.
2. A `MIGRATION-NOTES.md` note for each `Consumers must:` line, such as the hook shell.
3. Each `## Findings outside the task` to `BACKLOG.md`.
4. The `.claude/**` lines that name the chassis, the emitter, or the showcase's `migrations/`.
5. `cairn-build`'s `auth-data` class, gaining `src/lib/stock/{hooks,admin}.ts` and
   `src/lib/sveltekit/dev-gate.ts`.
6. The `ASK_ONLY` edit, under ruling 3.
7. These backlog verdicts:

   - Archive #551, #728, #711, #721, #725, and #614 (done); drop #709 and #712 with their files.
   - Reword #481 and #388 to what `basics` still owes, #484 to `scripts/catalog/demo-content/`, #716 without
     its emit half, and #647 to three sites.
   - Keep #560 for round `setup`, and keep #732. The rest of research section 11 stays as it is. #410, #480,
     #535, and #586 are the themes closeout's.

No full sweep is due.

## Calls Claude made

- Eleven tasks in one serial chain (PR #365's miss). The pure builders run first, and the hook still
  builds the first night.
- `createSiteHandle(config)` takes the guard's options and the site's `before` handles, so a site that
  customizes its guard keeps the dev gate and never calls `createAuthGuard`. The admin exposes no
  factory.
- The dev gate lives where the `./stock/*` wildcard doesn't reach (record 0012).
- The packaged gate keeps reading `CAIRN_DEV_CONTENT`, but unset now means `repository`, not `fixtures`.
  The flag read uses `isDevBackendFlagSet`'s rule (ruling `dev-flag-strict-read`).
- `wranglerConfig` throws a plain `Error` for a record with no `deploy`, the smaller form record 0003
  allows. Listing it puts `scripts/checks/errors.json` in the task's diff. That path is Ask-only, so the
  task is Ask, and the round has no Show task.
- `siteFiles` is pure: texts are string constants, and a set's files arrive as paths (record 0011).
- The showcase's exceptions live in one file, `examples/showcase/scaffold-exceptions.json`. Each entry
  names one path and never a shell or a generated one. The equality test, `write-site.mjs`, and the
  stable-source test read it.
- `package.json`, `vitest.config.ts`, and `record.test.ts` are owner's files. `vite.config.ts` is
  generated, with Kit `dedupe` and no `fs.allow`.
- The starter overlay becomes demo content until `basics` writes `sets/blog`.
- The fold is also proved on a site installed from packed tarballs.
- The delete task's reader search skips `.claude/**`.
- The launch reads `shellPaths` and `themes-shell`'s `knip.jsonc` form.
- `made-site-admin` repoints the frozen preview fixture's `#chassis` import.
