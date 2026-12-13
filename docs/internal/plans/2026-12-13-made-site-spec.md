# Approve round `made-site`: the hook and the admin move into stock, and the showcase equals `scaffold`

Status: proposed

This spec builds route round 8, `made-site`, re-cut into eleven tasks under the 90-minute cap: 850
planned minutes. One is Show and ten are Ask. It launches only once round `themes` has closed, and it
builds on five things that don't exist on `main` today: `shellFor`, `write-shells.mjs`, the record's
`theme` key, the showcase's `src/theme/` shells, and `src/lib/themes/`. With the advance "Merge" below,
you merge at four sittings. Approval covers the tasks, their tiers, two records, the departures, the
closeout, and the backlog edits. `2026-12-13-made-site-research.md` holds the evidence, measured at
`f21ce1780`.

## Questions for Geoff

1. **An advance "Merge"?** For round `themes` you ruled "Yes on the advanced merge" (2026-12-12) and "Yes,
   extend the advange merge." (2026-12-13). Drafted: your yes covers `made-site-files`,
   `made-site-firsts`, `made-site-equal`, `made-site-publish`, `made-site-writer`, and `made-site-tools`,
   each once it is ready by `chains.md` "A tick" step 3 with no `## For Geoff`, merged by "Merging" steps 1 to 5 in chain
   order. These touch no sign-in or data path and no held file. Passed over: also covering
   `made-site-hook`, `made-site-admin`, `made-site-migrations`, and `made-site-delete`, which are
   `auth-data` or carry a `## Before merge`, without your sitting.
2. **Sets in the package?** Drafted: `files` gains `sets`, so a made site's command can read a kind's
   starter set, and the catalog's set archives and the set version-rise rule stay until round `basics`
   writes the second set. Passed over: retiring both now, as round `themes` did for themes.
3. **The Ask-only list?** Once the hook lives in `src/lib/stock`, no Ask-only glob covers it (research
   section 7). Drafted: the closeout adds `src/lib/stock/{hooks,admin,dev-gate}.ts` to
   `claude-show-merge`'s `ASK_ONLY` for `glw907/cairn-cms`, a direct change in `~/.dotfiles` on your
   yes. Passed over: no change, leaving each later spec to mark them Ask.

## Intent

The route's outcome: "`scaffold` says what a made site contains, the showcase equals it, and what is left
of the template's build is deleted." Goals: route items 1 to 6, the folds #551, #728, #711, #721, and
#725, and the parts of #481 and #388 assigned below. Non-goals: a blog set and its starter posts (#481's
rest, #484, round `basics`); `cairn new`, `update`, and `doctor` (rounds 9 and 10); `shellFor`'s `taken`
argument (round 10); any remote migration; a version bump; a publish.

The round fails, even green, if a test is loosened, if the dev backend reaches a deployable
Worker, if a showcase page renders differently, if nothing builds a site from `siteFiles` output, or if a
database that applied the showcase's migrations would apply one twice.

## Approaches

1. The route's three passes, 265, 380, and 185 design minutes, each past the cap. Its second pass
   deletes the shell script while the theme tools, the catalog demo, and the template arm still emit
   sites the old way (research section 4).
2. The pick: the pure builders first, then the hook, the migrations, and the admin mount, then the
   equality test, one writer for every made site, the tools, and the deletion, in one serial chain.

## When it goes wrong

- A task reaches its time clause: its draft says what's left, and its children wait.
- `made-site-hook` finds the define doesn't fold inside a package module. Row 1 fails, and the task stops
  with the bundle grep under `## For Geoff`; nothing after it launches.
- `auth-data` moves ran long in round `stock` (`stock-move-endpoints`, 90 planned, 280 actual). Two
  tasks split that work here and name every importer.
- The e2e job is the most-failed step (20 reds in a week), and five tasks run it about twice each.
- A first-write text builds nowhere until `made-site-tools` writes a fresh site with it; that task's
  row 2 is the proof, and it may fix a text it finds broken.
- Usage reaches 95 percent of `Current week (all models)`: running tasks finish, and nothing launches.
  At round `stock`'s 32 minutes a point the round spends about 27 points, and no Fable.

## Mechanisms and assumptions

1. Vite replaces `define` keys in every module the build transforms, and the engine is in
   `ssr.noExternal` (`src/lib/vite/internal.ts:254`), so `__CAIRN_DEV_BUILD__` folds inside
   `dist/stock/hooks.js` (assembled from documented pieces; unprobed, the least-proven assumption).
   `made-site-hook` proves it first with `e2e.yml`'s dry-run grep.
2. Wrangler records applied migrations by file name, so a database that applied the showcase's four
   copies applies only `0002_audit.sql` from the package (probed, research section 6).
3. A `file:` engine resolves `migrations_dir` through `node_modules/@glw907/cairn-cms/migrations` (probed).
4. `devBackendHandle` refuses its `repository` mode under workerd (`handle.ts:103`), so the showcase's
   e2e server must ask for fixtures by name once the hook reads the mode from `CAIRN_DEV_CONTENT`.

## Departures

As in round `themes`, no task writes `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, or
`docs/STATUS.md`. Prose lines under `.claude/**` that name a moved path wait for the closeout; code under
`.claude/skills/*/evals/` changes in the task that breaks it. From the route: `check:chassis-boundary`
goes with the chassis in `made-site-admin`, not `made-site-3`; `write-shells.mjs` goes in
`made-site-writer`, once a replacement serves its readers; the equality test's list may also name a
generated path the showcase keeps its own text for, five named in research section 5, since a linked
engine needs config a made site must not carry.

## Records

`made-site-hook` writes `0011-the-packaged-request-hook-holds-the-dev-gate.md`; `made-site-files` writes
`0012-site-files-returns-every-file-with-its-kind.md`. Drafts are in research section 12. Record 0009
does not reopen: fixed names already make the no-flash script constant, so a hook-written one gains
nothing. `made-site-publish` adds the ruling
`scaffold-published-entry`.

## Every task

The tick launches each task with its fenced block, byte for byte. The gate is `cairn-build` "The gate",
and the reviewers are `cairn-build` "Review checklists by path". Where this spec departs from the
route, the spec wins. "Item N" is the route's "Round 8" "Acceptance". No task takes outside input.
These rules bind every task:

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request. A Today
  figure marked "after `<task>`" is re-measured at `<base>`, and both figures are quoted.
- **The test guard**: `git diff <base>...HEAD -- src/tests examples/showcase/e2e examples/showcase/src/lib examples/showcase/scripts scripts packages | grep -cE '^\+.*\.(skip|skipIf|runIf|todo|only|fails|fail|fixme)\b'`
  prints 0; a deleted test is one the section names or tests deleted code.
- **The check guard**: `node scripts/checks/run.mjs --list` at `HEAD` names every check it named at
  `<base>`, apart from those the section changes, and the registry's hand-kept counts follow (#732).
- **The pixel guard**: `git diff --name-only <base>...HEAD -- examples/showcase/e2e | grep -c -- '-snapshots/'`
  prints 0. A visual test the CI run retried fails the item when the task's diff touches what its suite
  draws; any other retry is listed under `## Findings outside the task`, and one green rerun of the
  failed job clears it (Geoff, 2026-12-12).
- **The sign-in rule**: a task whose `Files:` reach `src/lib/stock/{hooks,admin,dev-gate}.ts`, the hook,
  `routes/admin/**`, or a migration writes the failing test first, is read by
  `standards:web-auth-security-reviewer` and `standards:cloudflare-workers-reviewer`, and runs the live
  admin smoke of `cairn-build`. It stops the `wrangler dev` it started by that process's id.
- **The revert proof**: a "(revert proof)" row's test fails with its subject reverted, quoted once.
- **The importer rule**: a task that moves or deletes a file runs research section 3's searches for its
  paths at `<base>` and lists each hit as changed or dismissed. A bake or emit test the task breaks is
  deleted by it and named, and research section 15 says where each claim worth keeping goes.
- **The engine-check rule**: a file new under `src/lib` meets `check:errors`, `check:self-use`,
  `check:idioms`, `check:leaks`, `check:tiers`, `check:comments`, `check:surface`, and `check:layers`,
  and every new export carries a tier tag and a doc comment.
- A Show task changes only its `Files:`. An Ask task lists any other path under `## Decisions`.
- Words a person reads go through `register-check`.

Rows every table names by these words:

- **Files**: `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md docs/STATUS.md | wc -l`
  prints 0, and the body holds `## Changelog` and `## Findings outside the task`, each with a line.
- **Review**: the body's `task-score` reads `"verdict":"accept"` with `reviewedSha` equal to
  `git rev-parse HEAD`.
- **Body**: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0.
- **Before merge**: the body holds `## Before merge`, a `diff` fence equal to
  `git diff <base>...HEAD -- .github`, and the section's check line.
- **CI**: `gh pr checks <n>` exits 0.
- **Show**: `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-13-made-site-spec.md --task <name> --dry-run`
  passes review, body, files, size, and current. It runs last.
- **Guards**: the test and pixel guards hold, and the check guard where the table says so.

## Tasks

Stops: `made-site-wrangler` (Show) merges itself, and your advance "Merge" takes `made-site-files` and
`made-site-firsts`. `made-site-hook` waits for your first sitting, `made-site-migrations` for your
second, and `made-site-admin` for your third; each later task waits on the one before. Your advance
"Merge" then takes `made-site-equal`, `made-site-publish`, `made-site-writer`, and `made-site-tools` in
turn. `made-site-delete` waits for your fourth sitting, and only the closeout waits on it.

### Serialize a site's first `wrangler.jsonc`

Name: made-site-wrangler
Tier: show
Files: `src/lib/scaffold/wrangler.ts`, `knip.jsonc`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Launch: Sonnet at medium

Minutes: 55, time clause 110. Risk class `ordinary`. Item 3 and #551. `wranglerConfig(record,
resources)` returns the text of a first `wrangler.jsonc` built as an object and serialized, never by
string splicing: the Worker name, `AUTH_DB` with the database name and id it was given and
`migrations_dir` `node_modules/@glw907/cairn-cms/migrations`, the media bucket, `send_email`, the assets
block with `not_found_handling: "none"`, `upload_source_maps`, the compatibility date, and
`vars.PUBLIC_ORIGIN` from `record.deploy.publicOrigin`. A record without `deploy` throws one line.
`knip.jsonc` marks the module as `themes-shell` marks `shell.ts` (research section 16).

```text
Load `cairn-pass`. Build task made-site-wrangler of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #551 | titles 'writes an address holding a quote and a backslash as a JSON string', 'throws one line for a record with no deploy block' (revert proof) | 0 | 1 each |
| 2 | Item 3 | title 'round-trips the address, bindings, migrations_dir, assets, compatibility date, Worker name, and resource ids' (revert proof), parsing the output after stripping comments | 0 | 1 |
| 3 | Pure | `git grep -cE "from 'node:\|process\\." -- src/lib/scaffold/wrangler.ts \| wc -l`; `npm run check:dead-code` | no file; exit 0 | 0; exit 0 |
| 4 | Guards, Files, Review, Body, CI, Show | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 110 minutes.
```

### Say in `siteFiles` which shells and generated files a made site holds

Name: made-site-files
Tier: ask
Files: `src/lib/scaffold/**`, `knip.jsonc`, `docs/decisions/0012-site-files-returns-every-file-with-its-kind.md`, `src/tests/**`
Parent: made-site-wrangler
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`; Ask for its size, since its texts pass 400 lines.
Record 0012. `siteFiles(record, options)` returns each path once with its kind: every shell `shellFor`
holds, and the generated texts in research section 5's table, among them the setup overlay's two
workflows with `check.yml` running `npm run test:unit`, and `record.test.ts`. Texts are string
constants, so the function stays pure. `shell.ts` is read, not changed.

```text
Load `cairn-pass`. Build task made-site-files of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Kinds | titles 'returns each path once, as owner, shell, or generated', 'returns every shellFor row as a shell' (revert proof) | 0 | 1 each |
| 2 | Texts | titles 'generates check.yml running npm run test:unit', 'generates the same app.html for every theme' (revert proof) | 0 | 1 each |
| 3 | Pure | `git grep -lE "from 'node:\|process\\." -- src/lib/scaffold \| wc -l`; `npm run check:dead-code` | 0, after `themes-shell`; exit 0 | 0; exit 0 |
| 4 | Record | `ls docs/decisions/0012-*.md \| wc -l` | 0 | 1 |
| 5 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Give `siteFiles` the owner's first-write files and a kind's set

Name: made-site-firsts
Tier: ask
Files: `src/lib/scaffold/**`, `package.json`, `scripts/checks/**`, `src/tests/**`
Parent: made-site-files
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `runner`. `siteFiles` gains the owner's first-write files: the
record, `site.config.yaml` with no tag vocabulary (#388's part), `cairn.config.ts`, the two site sheets,
`README.md`, `.mcp.json`, `.claude/settings.json`, and `wrangler.jsonc` by `wranglerConfig` when
`resources` are given. A set's files arrive as package paths and leave as owner's entries at the site
root (#481's part); `files` gains `sets`, and `check:package` follows. The emitter tests' claims about a
made site become `siteFiles` tests (research section 15).

```text
Load `cairn-pass`. Build task made-site-firsts of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Set (#481) | title 'lays sets/organization as owner files at the site root' (revert proof); `node -p "require('./package.json').files.includes('sets')"` | 0; `false` | 1; `true` |
| 2 | #388 | title 'writes a first site.config.yaml with no tag vocabulary' (revert proof) | 0 | 1 |
| 3 | Ported | titles 'writes no showcase fixture token', 'writes AUTH_DB as the only D1 binding', 'writes no sign-up screen', 'declares the vendor marketplaces and the Svelte server' | 0 | 1 each |
| 4 | Guards (with the check guard), Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Move the request hook and the dev gate into stock

Name: made-site-hook
Tier: ask
Files: `src/lib/stock/**`, `src/lib/scaffold/shell.ts`, `src/lib/ambient.ts`, `src/types/**`, `examples/showcase/src/hooks.server.ts`, `examples/showcase/src/chassis/**`, `examples/showcase/src/app.d.ts`, `examples/showcase/src/lib/fixtures/**`, `examples/showcase/playwright.config.ts`, `examples/showcase/scripts/capture-surfaces.mjs`, `packages/cairn-cms-dev/**`, `scripts/lab/**`, `scripts/build/**`, `scripts/checks/**`, `package.json`, `skills/**`, `docs/admin/**`, `docs/decisions/0011-the-packaged-request-hook-holds-the-dev-gate.md`, `src/tests/**`
Parent: made-site-firsts
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `auth-data`. The walking skeleton, with mechanism 1 proved
first. Record 0011. `stock/dev-gate.ts` holds `devBackendOptIn` and the content mode from
`CAIRN_DEV_CONTENT`. `stock/hooks.ts` exports `createSiteHandle({ guard })`, naming the define inside
it, and `handle`, its default over `createAuthGuard({ runtime })`. The hook becomes `shellFor`'s
one-line row; the chassis's `dev-gate.ts` goes, and `cairn.server.ts` and the test routes import the
stock gate. The engine names the dev package as an optional peer. Each `wrangler dev` launcher that
relies on fixtures passes `--var CAIRN_DEV_CONTENT:fixtures` (research section 3), which replaces
`theme-fixture.mjs:350`'s regex. Skill pages that edit a hook show `createSiteHandle`.

```text
Load `cairn-pass`. Build task made-site-hook of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | The fold | from `examples/showcase`, the default build, `npx wrangler deploy --dry-run --outdir=<dir>`, and `grep -rlF --exclude='*.map' -f ../../scripts/checks/dev-fold-markers.txt <dir> \| wc -l`; the same after `VITE_CAIRN_E2E=1 npm run build`; both run locally on the final commit and in CI's e2e job | `0`; 1 or more | `0`; 1 or more |
| 2 | Shell | `wc -l < examples/showcase/src/hooks.server.ts`; `git ls-files examples/showcase/src/chassis \| wc -l`; `node scripts/build/write-shells.mjs examples/showcase --check; echo $?` | 49; 2; `0`, after `themes-preview` | 1; 1; `0` |
| 3 | Gate | titles 'returns the guard it is given when the dev gate is closed', 'returns the dev handle when the build flag and the opt-in are set', 'serves fixtures when CAIRN_DEV_CONTENT is fixtures' (revert proof) | 0 | 1 each |
| 4 | Docs | `git grep -l "createSiteHandle" -- skills \| wc -l` | 0 | 4 or more |
| 5 | Smoke | the live admin smoke passes; `npm run test:theme-fixture` passes | - | pass; pass |
| 6 | Record | `ls docs/decisions/0011-*.md \| wc -l` | 0 | 1 |
| 7 | Guards (with the check guard), Files, Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Apply the package's migrations in the showcase

Name: made-site-migrations
Tier: ask
Files: `examples/showcase/migrations/**`, `examples/showcase/wrangler.jsonc`, `.gitattributes`, `docs/admin/**`, `skills/**`, `src/tests/**`
Parent: made-site-hook
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `auth-data`. Item 6, by mechanisms 2 and 3. The showcase's four
copies go, and `AUTH_DB`'s `migrations_dir` reads `node_modules/@glw907/cairn-cms/migrations`; `APP_DB`
keeps `migrations-app`, and the file's exclude markers go. A database that applied the four copies
applies `0002_audit.sql` alone next time, and nothing here applies remotely. Pages that tell a site to
keep a `migrations/` copy name the package's folder.

```text
Load `cairn-pass`. Build task made-site-migrations of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 6 | `ls -d examples/showcase/migrations`; from `examples/showcase`, `npx wrangler d1 migrations apply AUTH_DB --local --persist-to <fresh dir>` | present; applies 4 | fails; applies 5, `0002_audit.sql` among them |
| 2 | Applied once | the same `--persist-to <dir>` applied at `<base>`, then at `HEAD` | - | the second applies `0002_audit.sql` alone |
| 3 | Smoke | the live admin smoke passes, its tables applied from the package's folder | - | pass |
| 4 | Guards, Files, Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Move the admin mount into stock, and delete the chassis

Name: made-site-admin
Tier: ask
Files: `src/lib/stock/**`, `src/lib/admin/**`, `src/lib/scaffold/shell.ts`, `examples/showcase/src/chassis/**`, `examples/showcase/src/routes/admin/**`, `examples/showcase/package.json`, `examples/showcase/vite.config.ts`, `examples/showcase/vitest.config.ts`, `examples/showcase/scripts/capture-surfaces.mjs`, `scripts/checks/**`, `scripts/build/**`, `.github/workflows/test.yml`, `.claude/skills/cairn-writing-docs/evals/**`, `package.json`, `skills/**`, `src/tests/**`
Parent: made-site-migrations
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `auth-data`, held file. Item 5 and #728. `stock/admin.ts`
exports `shellLoad`, `adminLoad`, and `adminActions` from `createCairnAdmin({ runtime, tidyClient })`,
with the dev tidy stub under the stock gate. The admin's error page becomes `CairnAdminError` in
`src/lib/admin`. The five admin route files become `shellFor` rows, `cairn.server.ts` and `#chassis/*`
go, and `check:chassis-boundary` goes with its subject; the checks that scan `src/chassis` drop the root
(research section 3). `check:route-reexports` drops its exemption and requires `prerender = false`
beside `adminLoad`, `healthCheck`, and `previewPageLoad`. The eval setups `s04` and `s12` follow (#725).
`## Before merge` deletes `test.yml:92`, with the check `grep -c chassis-boundary
.github/workflows/test.yml` printing 0, then `gh pr checks <n>` exiting 0.

```text
Load `cairn-pass`. Build task made-site-admin of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 5 | `git ls-files examples/showcase/src/chassis \| wc -l`; `grep -c '#chassis' examples/showcase/package.json` | 1, after `made-site-hook`; 1 | 0; 0 |
| 2 | Shells | `node scripts/build/write-shells.mjs examples/showcase --check; echo $?`, then the same after appending a blank line to `routes/admin/+layout.server.ts`, restored | `0`, after `themes-preview` | `0`; `1` |
| 3 | #728 | `grep -c "admin/+layout.server.ts" scripts/checks/check-route-reexports.mjs`; title 'fails on adminLoad re-exported without prerender = false' (revert proof) | 1; 0 | 0; 1 |
| 4 | Error page | title 'shows the No access rule message for a 403 that carries it' (revert proof), moved from the route to `CairnAdminError` | 0 | 1 |
| 5 | Smoke | the live admin smoke passes; then `curl -s -o /dev/null -w '%{http_code}\n'` with the smoke's session on `/admin/signups` and on `/admin/no-such-view` | - | pass; `200`, `404` |
| 6 | Before merge, Guards (with the check guard, less `check:chassis-boundary`), Files, Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Hold the showcase equal to `siteFiles`

Name: made-site-equal
Tier: ask
Files: `examples/showcase/package.json`, `examples/showcase/package-lock.json`, `examples/showcase/tsconfig.json`, `examples/showcase/worker-configuration.d.ts`, `examples/showcase/.github/**`, `examples/showcase/.gitignore`, `examples/showcase/.prettier*`, `examples/showcase/.gitattributes`, `examples/showcase/cairn-audit.config.json`, `examples/showcase/src/app.html`, `examples/showcase/src/admin.css`, `src/lib/scaffold/**`, `src/tests/**`
Parent: made-site-admin
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`. Item 2, by record 0012. A test under
`src/tests/integration` compares `siteFiles` for the showcase's record with the showcase both ways, over
research section 5's table: every shell and generated file byte for byte, unless listed; every showcase
file one of those, an owner's file, or on the list. The list holds literal paths with a reason each. The
showcase's generated files are rewritten to match, `tsconfig.json`'s marked comment goes, `check.yml`
gains `npm run test:unit`, `worker-configuration.d.ts` is regenerated (#711), and `ajv` goes (#721).

```text
Load `cairn-pass`. Build task made-site-equal of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 2 | titles 'fails when a shell is deleted from the showcase', 'fails when a showcase file is on no list', 'fails when a generated file differs and is not listed' (revert proof) | 0 | 1 each |
| 2 | List | the list's entries with `*` in them; its generated entries | - | none; `package.json`, `vite.config.ts`, `vitest.config.ts`, `worker-configuration.d.ts`, `src/site/record.test.ts` |
| 3 | Folds | `grep -c "npm run test:unit" examples/showcase/.github/workflows/check.yml`; `sed -n 2p examples/showcase/worker-configuration.d.ts \| grep -c template-repo`; `grep -c '"ajv"' examples/showcase/package.json` | 0; 1; 1 | 1; 0; 0 |
| 4 | Untouched | `git diff --quiet <base>...HEAD -- examples/showcase/src/hooks.server.ts examples/showcase/wrangler.jsonc examples/showcase/src/routes/admin ':(literal)examples/showcase/src/routes/(site)/preview'; echo $?` | - | `0` |
| 5 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Publish the `scaffold` entry

Name: made-site-publish
Tier: ask
Files: `package.json`, `src/lib/scaffold/**`, `scripts/checks/**`, `docs/internal/engine-rulings.md`, `skills/**`, `src/tests/**`
Parent: made-site-equal
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class `runner`. Item 1, which ends `shellFor`'s internal status.
`exports` gains `./scaffold` over `dist/scaffold/index.js`, exporting `siteFiles`, `shellFor`, and
`wranglerConfig` and their types, each tagged `@beta`. The surface snapshot, the leak records, and
`check:package` follow. The ruling `scaffold-published-entry` records the entry under route approval
`20261117-210356-a03b21`.

```text
Load `cairn-pass`. Build task made-site-publish of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 1 | `npm run package`, then from `examples/showcase` `node -e "import('@glw907/cairn-cms/scaffold').then(m=>console.log(['siteFiles','shellFor','wranglerConfig'].map(k=>typeof m[k]).join(' ')))"` | fails, no entry | `function function function` |
| 2 | Surface | `grep -c 'scaffold' scripts/checks/api-surface.md`; `npm run check:package && npm run check:tiers` | 0; exit 0 | 1 or more; exit 0 |
| 3 | Ruling | `grep -c '^## scaffold-published-entry' docs/internal/engine-rulings.md` | 0 | 1 |
| 4 | Guards (with the check guard), Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Write every made site with one script

Name: made-site-writer
Tier: ask
Files: `scripts/build/**`, `scripts/theme/**`, `scripts/lab/**`, `scripts/catalog/**`, `scripts/checks/**`, `examples/showcase/e2e/**`, `examples/showcase/playwright.config.ts`, `package.json`, `skills/**`, `src/tests/**`
Parent: made-site-publish
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class `runner`. `scripts/build/write-site.mjs <dir>` writes
`siteFiles`' shell and generated entries for a site's record, `--new` adds the owner's entries for an
empty folder, and `--check` exits 1 on any difference. `write-shells.mjs` goes, and each reader moves to
the new script: `layTheme` in `scripts/theme/roots.mjs`, `pennant-copy.mjs`, and the gate's e2e map in
`gate-tier.mjs` (#376's miss). No baseline changes.

```text
Load `cairn-pass`. Build task made-site-writer of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | One writer | `ls scripts/build/write-shells.mjs`; `git grep -l "write-shells" -- . ':!docs/internal' ':!docs/decisions' ':!BACKLOG*' ':!CHANGELOG.md' ':!MIGRATION-NOTES.md' \| wc -l` | present, after `themes-shell`; 1 or more | fails; 0 |
| 2 | Same site | `node scripts/build/write-site.mjs examples/showcase --check; echo $?`, then with a blank line appended to `src/hooks.server.ts`, restored | no script | `0`; `1` |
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
`composeSite` and so the catalog demo, `test:theme-fixture`'s template arm (packed tarballs, both
themes), `home-fixture.ts`, and the docs evals' `site-fixture.mjs`. `record-build.test.mjs` runs on such
a site, and `starter-build.test.mjs` goes, since the template arm proves the same prerender.
`check-symbols.mjs` and `workflow-yaml.test.ts` read `siteFiles`' texts, not the setup overlay.

```text
Load `cairn-pass`. Build task made-site-tools of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | No emit | `git grep -lE "emit-template\|emitTemplate\|stripMarkedBlocks\|bake-template\|setup-overlay\|cairn-template\\.json" -- scripts/theme scripts/catalog scripts/lab scripts/checks/check-symbols.mjs examples/showcase/e2e examples/showcase/scripts .claude/skills/cairn-writing-docs/evals src/tests/unit/workflow-yaml.test.ts \| wc -l` | 8, re-measured after `themes-tools` | 0 |
| 2 | A site builds | `npm run test:theme-fixture`, its template arm logging `write-site` | `theme-fixture: PASS`, emitted | `theme-fixture: PASS` |
| 3 | Tools | `npm run test:theme && npm run test:catalog`; `site-visual.spec.ts` passes in CI with no retry | exit 0; pass | exit 0; pass |
| 4 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Delete the rest of the template's build

Name: made-site-delete
Tier: ask
Files: `scripts/build/**`, `scripts/checks/**`, `scripts/catalog/**`, `scripts/theme/**`, `scripts/gate/record.mjs`, `examples/showcase/src/site/**`, `examples/showcase/vite.config.ts`, `examples/showcase/vitest.config.ts`, `examples/showcase/README.md`, `examples/showcase/.cairn-template.json`, `examples/showcase/.prettierignore`, `examples/showcase/e2e/home-fixture.ts`, `.claude/skills/cairn-writing-docs/evals/site-fixture.mjs`, `.github/workflows/test.yml`, `.github/workflows/catalog.yml`, `.github/workflows/design.yml`, `.gitattributes`, `package.json`, `ROADMAP.md`, `skills/**`, `src/tests/**`
Parent: made-site-tools
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `runner`, held files. Item 4. `bake-template.mjs`,
`emit-template.mjs`, `starter-content.mjs`, `starter-manifest.mjs`, both overlays, their tests,
`.cairn-template.json`, `emit-template.test.ts`, and the `emit-template` script go. The starter
overlay's 14 files move to `scripts/catalog/demo-content/` with their surviving tests, and its readers
follow. The remaining marker lines go and their contents stay. `test:emit` keeps `emit-definitions` and
the theme and eval tests. `RERUN_PATHS` drops the setup overlay. `## Before merge` rewrites `test.yml`'s
`test:emit` comment, drops `catalog.yml`'s two `scripts/build/starter-overlay/**` filters, which
`scripts/catalog/**` now covers, and makes `design.yml`'s template-arm comment say the site is written
from `siteFiles`. Its check: `grep -c starter-overlay .github/workflows/catalog.yml` prints 0, then `gh
pr checks <n>` exits 0.

```text
Load `cairn-pass`. Build task made-site-delete of docs/internal/plans/2026-12-13-made-site-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 4 | `ls scripts/build/{bake-template,emit-template,starter-content,starter-manifest}.mjs 2>/dev/null \| wc -l`; `git grep -l "cairn-template:exclude" -- examples scripts \| wc -l`; `ls -d scripts/build/setup-overlay scripts/build/starter-overlay examples/showcase/.cairn-template.json 2>/dev/null \| wc -l` | 4; 12, 7 after `made-site-equal`; 3 | 0; 0; 0 |
| 2 | Content | `git ls-files scripts/catalog/demo-content \| wc -l`; `npm run test:theme && npm run test:catalog` | 0; exit 0 | 14; exit 0 |
| 3 | No reader | `git grep -lE "emit-template\|bake-template\|setup-overlay\|starter-overlay\|starter-content\|starter-manifest\|cairn-template" -- . ':!docs/internal' ':!docs/decisions' ':!BACKLOG*' ':!CHANGELOG.md' ':!MIGRATION-NOTES.md' \| wc -l` | 44, fewer after `made-site-tools` | 0 |
| 4 | Before merge, Guards (with the check guard, `test:emit` narrowed), Files, Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

## Launch

The round launches when your session, from the main checkout level with `origin/main`, runs each
row of research section 14 and every row prints its "At launch" value. Rows 1 and 2 show that round
`themes` has closed, its closeout merged; rows 3 to 5, that the pieces this round builds on exist; the
rest re-measure every "after" figure and search. On 2026-12-13 rows 1 to 5 printed 0, 1, 0,
`undefined`, and 2. A difference holds the launch for an amendment from you, which screens the tiers
again and rewrites the `Stops:` line.

It then reads usage, arms the loop, and passes a ceiling of 95 percent:

```text
/loop 15m Run one chain tick for docs/internal/plans/2026-12-13-made-site-spec.md, by building-from-specs "Chains".
```

`made-site-wrangler` launches at the first tick.

## Backlog edits and the closeout

After the last merge your session opens one closeout pull request. It writes each pull request's
`## Changelog` under `## Unreleased`, a `MIGRATION-NOTES.md` note for each `Consumers must:` line (a
site's hook becomes the shell, its `migrations_dir` points into the package), each
`## Findings outside the task` to `BACKLOG.md`, the `.claude/**` lines that name the chassis, the
emitter, or the showcase's `migrations/`, `cairn-build`'s `auth-data` class gaining
`src/lib/stock/{hooks,admin,dev-gate}.ts`, the `ASK_ONLY` edit on your yes to question 3, and these
verdicts:

- Archive #551, #728, #711, #721, #725, and #614 (done); drop #709 and #712 with their files.
- Reword #481 and #388 to what `basics` still owes, #484 to `scripts/catalog/demo-content/`, #716 without
  its emit half, and #647 to three sites.
- Keep #560 for round `setup`, #732, and the rest of research section 11. #410, #480, #535, and #586 are
  the themes closeout's.

No full sweep is due.

## Calls Claude made

- Eleven tasks in one serial chain (#365), so every builder of a site works until its replacement
  lands. The pure builders run first, and the hook still builds the first night.
- The hook exposes `createSiteHandle({ guard })`, so a site that customizes its guard keeps the dev gate.
  The admin exposes no factory: a site needing `attention` or `rateLimit` calls `createCairnAdmin`.
- The dev content mode moves to `CAIRN_DEV_CONTENT`, and the flag read uses `isDevBackendFlagSet`'s rule
  (ruling `dev-flag-strict-read`).
- `siteFiles` is pure: texts are string constants, and a set's files arrive as paths (record 0012).
- The showcase list holds folder and file paths, never patterns, and five generated paths keep the
  showcase's text.
- The starter overlay becomes demo content until `basics` writes `sets/blog`.
- `made-site-files` is Ask for its size, past the Show limit of 400 lines.
