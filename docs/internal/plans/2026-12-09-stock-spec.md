# Approve round `stock`: the template goes, stock and theme paths publish, and routing gains `'custom'`

Status: approved 2026-12-09 (Geoff: "approved")

This spec builds route round 5, `stock`, re-cut so the overnight run keeps moving. Thirteen tasks,
1,080 planned minutes, about 970 at the measured 0.9. Seven run tonight in three lanes: the template
deletion, the frame, and routing. Six follow your merges. Three tasks are Show and ten are Ask,
because nearly every write here reaches `scripts/checks/**`: a new export, a new module under one, and
a new `src/lib` folder each change an Ask-only file. You merge at five sittings. Approval covers the
tasks and their tiers, the `Exempt:` lines, two decision records, two ruling entries and four
reversals, the departures, the closeout, and the backlog edits. `2026-12-09-stock-research.md` holds
the evidence, measured at `21463ceb0`.

## Intent

The route's outcome: "Everything a site runs, whatever its look, lives in `src/lib/stock` and is
reached by a published path. The showcase still holds its routes, now thin. The template's generated
tree is gone." Your playback of 2026-12-09 ("1", then "Nope. Write it up."): independent lanes run
tonight; `conceptEntryLoad` and then `stock-3` follow your morning merge; the 85 percent stop will
likely cut the run; #657 and #674 stay out; the two-runtimes window stands; the exports are recorded
as a ruling that cites `20261117-210356-a03b21` and reverses each ruling the round contradicts.

Goals: route acceptance items 1 to 8 hold, with folds #546, #547, #548, #590, and #526, and the
routing design's 14 items hold (route rule 4), each assigned to one task below. Non-goals: the request
hook and `cairn.server.ts` (round `made-site`), moving the top-level `themes/` (round `themes`), a
`features` folder beyond its `files` entry, #657, #674, a version bump, and a publish. This round
follows the route's order, though `BACKLOG.md` lists milestone `setup design` first: the route builds
`command` on `made-site`, which comes after `stock`.

The round fails, even green, if a test is loosened to pass, if a showcase page renders differently
where its section doesn't say so, or if a stock module and its chassis copy disagree.

## Approaches

1. The route's three passes, one task each: 475, 200, and 356 minutes, each past the 90-minute cap.
2. Three Show-headed lanes that end in Ask merges, as the playback sketched. The files forbid it:
   the frame can't create `src/lib/stock` without an Ask-only `layers.json` row
   (`check-layers.mjs:205`), and routing's first edit changes four snapshotted types.
3. The pick: a wide first wave of seven tasks with no Ask ancestor, then waves of one or two after
   each sitting. The plainest form, one serial chain, needs ten sittings.

## When it goes wrong

- A task reaches its time clause. Its draft says what's left, and its children don't launch.
- `stock-frame` conflicts with `stock-delete` at the first sitting. Both edit `package.json`,
  `registry.mjs`, and `check-package-files.mjs`, and `stock-frame` keeps its lines apart from the
  deletion's. If `git merge-tree` still exits 1, you send it back with "merge main".
- A file under `templates/` changes on `main` while `stock-delete` is open. Its `## Before merge`
  resolves that.
- `stock-probe` finds no `.svelte` map in the tarball. The view's target is its `dist` file,
  `stock-theme` says so under `## Decisions`, and the closeout corrects the route target's sentence.
- Usage reaches 85 percent. Running tasks finish and nothing launches. Tonight's seven spend 10 to
  16 points from 65, so your merge binds the night, not the stop. At 32 minutes a point the stop
  falls after the second sitting's pair, and `stock-theme` onward waits for the reset, Dec 11 at
  23:00 Alaska. The stop gates launches, not spend: at the route's low of 15 minutes a point all
  seven still launch, and the week reaches about 98 percent. No Fable is spent.

## Mechanisms and assumptions

1. `svelte-package` 3.0.3 writes a `.d.ts.map` for each `.svelte` file whose `sources` name the
   component. Probed: 352 maps on the real tree, 76 for components, and in an extracted test tarball
   each map's `sources` named a shipped file. The TypeScript language service's
   `getDefinitionAtPosition` returned the `.d.ts` there, so a script reads the map itself. The
   real tarball after `transpile-dist-svelte.mjs` is the least-proven step, so `stock-probe` runs
   first.
2. `publint --strict` fails a wildcard export that matches no file (probed), so `./themes/*` lands
   with the first theme file, in `stock-theme`.
3. A route file of re-exports builds, prerenders, and runs under `vite dev`: route A2, the site-update
   spike.
4. Vite's `resolveId(source, importer)` names the importer, so the plugin can refuse other importers
   (documented, Rollup plugin API).
5. A workflow edit lands on its branch and is quoted under `## Before merge` (the ci-split call, which
   you confirmed 2026-12-01).
6. `git merge-tree` exits 1 on a modify/delete. The `## Before merge` below, rehearsed on a
   modify, a new file, and no change under `templates/`, leaves the merged tree with none.

## Departures

As in round `fixes`, no task writes `CHANGELOG.md`, `MIGRATION-NOTES.md`, or `BACKLOG.md`. Each pull
request carries `## Changelog` and `## Findings outside the task`, and your session writes them in the
closeout pull request. This overrides `cairn-build` "Close checklist" for this chain. Approval also
accepts `Exempt: src/tests/**` on the three Show tasks, as for round `fixes`.

## Rulings and records

`stock-frame` writes `stock-published-paths` and `0008-published-stock-and-theme-paths.md`. It
removes `cleanup-starter-template`, and strikes the `src/lib` clauses of `scope-verdict-page-home` and
`scope-verdict-home-site-convention` and the npm-export clauses of `scope-verdict-361`.
`stock-routing` writes `routing-custom` after the `ical-builder` entry, apart from the frame's edits.
`stock-plugin` writes `0007-virtual-site-config.md`. The research file holds the drafts, which pass
the format check.

## Every task

The tick launches each task with its fenced block, byte for byte. The gate is `cairn-build` "The
gate", and the reviewers are `cairn-build` "Review checklists by path". The sources are the route,
`~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, and the routing design,
`~/Projects/initiatives/theme-garden/specs/2026-11-17-routing-design.md`; where this spec departs
from either, the spec wins. "Route item N" is the route's "Round 5: `stock`" "Acceptance", "errors
item 6" its "Round 4: `errors`" "Acceptance", "standing answer 16" its "Standing answers", and "A2"
its "Shared assumptions". "Routing item N" is the routing design's "Acceptance", and in
`stock-route-prep`, `stock-routing`, `stock-address`, and `stock-entry` a bare "Item N" means it;
elsewhere a bare "Item N" is a route item. Two departures from the routing design: item 6's loader
lives in a stock module, not on `createPublicRoutes`, and item 13's changelog lands in the closeout,
not the same pull request. These rules bind every task:

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request. A task with
  a parent re-measures each "today" figure at `<base>` and quotes both.
- **The template rule**: until `stock-delete` merges, a task edits nothing under `templates/`,
  `skills/`, `claude/`, `themes/`, or `examples/showcase/` outside `e2e/`, because each one
  regenerates the template.
- **The test guard**: `git diff <base>...HEAD -- src/tests examples/showcase/e2e scripts | grep -cE '^\+.*\.(skip|skipIf|runIf|todo|only|fails)\b'`
  prints 0; a deleted test file is one the section names, or the test of deleted code; a moved test
  keeps its count of `it(` and `test(`.
- **The check guard**: `node -e "import('./scripts/checks/registry.mjs').then(m=>m.CHECKS.forEach(c=>console.log(c.name,c.command)))"`
  at `HEAD` holds every line it printed at `<base>`, apart from the lines the section changes.
- **The revert proof**: a row that names a test holds only when that test fails with its subject
  reverted or stubbed. The pull request quotes one such run per row, as `git stash` of the source
  change, the failing output, and `git stash pop`.
- **The pixel guard**: `git diff --name-only <base>...HEAD -- examples/showcase/e2e | grep -c -- '-snapshots/'`
  prints 0, apart from the baselines `stock-address` names.
- A Show task changes only its `Files:`. An Ask task lists any other path under `## Decisions`
  (route standing answer 16).
- Words a person reads go through `register-check`, and admin copy follows
  `cairn-following-admin-design` "Voice". A page that quotes a changed string changes too.
- Every new export carries a tier tag and a doc comment.
- A test that needs a routing record builds it with `stock-route-prep`'s builder.
- Each pull request's opening follows `~/.claude/docs/voice/written-for-people.md` (routing item 14).

## Tasks

Stops: at your first sitting, in order, `stock-delete`, `stock-frame`, `stock-routing`, and
`stock-address`; `stock-loader` waits on `stock-frame`, and `stock-entry` on `stock-routing`. At the
second, `stock-loader` then `stock-entry`; `stock-theme` waits on the first and `stock-move-render`
on the second. At the third, `stock-theme`, which nothing waits on, and `stock-move-render`, which
`stock-move-content` waits on. At the fourth, `stock-move-content`, which `stock-move-endpoints`
waits on. At the fifth, `stock-move-endpoints`. Merge in the order given and stop at the first
pull request you send back, apart from `stock-address`, which nothing reads: `stock-loader` and
`stock-entry` edit `skills/` after `stock-delete`, `stock-entry` reads `stock-frame`, `stock-loader`
runs `stock-probe`'s script, and `stock-move-content` reads `stock-loader`.

### Delete the generated template and every reader of it

Name: stock-delete
Tier: ask
Files: `templates/**`, `scripts/build/**`, `scripts/checks/**`, `scripts/catalog/**`, `scripts/theme/**`, `scripts/gate/record.mjs`, `scripts/release/bump.mjs`, `.github/workflows/test.yml`, `.github/workflows/publish.yml`, `.github/workflows/design.yml`, `.claude/**`, `package.json`, `ROADMAP.md`, `.gitattributes`, `.gitignore`, `examples/showcase/README.md`, `examples/showcase/.prettierignore`, `examples/showcase/scripts/record-build.test.mjs`, `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 90, time clause 180. Risk classes `auth-data` (the template's migration copies) and
`runner`; `standards:web-auth-security-reviewer` reads it. No code that runs changes, so no live
smoke runs. Delete `templates/` (with `catalog.json`), `emit-template-dir.mjs`,
`pack-engine-template.mjs`, their tests, `scripts/build/template-repo/**`,
`emit-template-tree.test.ts`, the `emit:template` and `check:template` scripts and registry row, the
`template` entry in `files`, and `check:package`'s two template steps. Every other reader in the
research file's list drops its template line: `RERUN_PATHS` loses `templates/**`, the bump writes
five files and runs no emit, the publish build packs with `npm pack` alone, and `test.yml` loses the
`check:template` step. `bake-template.mjs`, `emit-template.mjs`, the overlays, and
`check:chassis-boundary` stay until `made-site-3`; the setup overlay's README says so. A bake test this
breaks is deleted and named. The pull request carries this `## Before merge`, filled in:

````text
## Before merge

This pull request changes held paths. `git diff <base>...HEAD -- .github scripts/release` follows in full.

```diff
<that diff>
```

Run in this branch's worktree, so a template file `main` changed since the branch was cut stays deleted:

    git fetch -q origin
    git merge -q --no-edit origin/main || true
    git rm -r -q -f --ignore-unmatch templates
    if git rev-parse -q --verify MERGE_HEAD >/dev/null || ! git diff --cached --quiet; then git commit -q -m "Merge main, keeping templates/ deleted"; fi
    git push -q origin HEAD

Check: `git ls-tree -r --name-only "$(git merge-tree --write-tree origin/main HEAD)" | grep -c '^templates/'` prints 0, and then `gh pr checks <n>` exits 0.
````

```text
Load `cairn-pass`. Build task stock-delete of docs/internal/plans/2026-12-09-stock-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 8 | `git ls-files templates \| wc -l`; `grep -c '"check:template"\|"emit:template"' package.json`; `node -p "require('./package.json').files.includes('template')"` | 216; 2; true | 0; 0; false |
| 2 | No reader | `git grep -l "templates/\|emit-template-dir\|pack-engine-template\|emit:template\|check:template" -- ':!templates' ':!docs/internal' ':!BACKLOG*' ':!CHANGELOG.md' ':!MIGRATION-NOTES.md' ':!scripts/build/bake-template*' ':!scripts/build/emit-template.*' ':!scripts/build/setup-overlay' ':!scripts/build/starter-overlay*' \| wc -l` | 50 | 2: `.claude/skills/cairn-writing-docs/references/docs-register.md` (an unrelated GitLab URL) and `src/tests/unit/fixtures/check-names-base.json` (a recorded base) |
| 3 | Held paths | `npx vitest run --project unit src/tests/unit/release-bump.test.ts src/tests/unit/gate-record.test.ts src/tests/unit/workflow-yaml.test.ts`, the last asserting the pack step runs no template script | exit 0 on today's shape | exit 0 |
| 4 | Check guard | `node scripts/checks/run.mjs --list \| wc -l`; the check guard's lines lost are `check:template`'s and `check:package`'s old command | 47 | 46 |
| 5 | Before merge | `gh pr view <n> --json body --jq .body \| grep -c '^## Before merge'` | - | 1 |
| 6 | Guards | the test guard and the pixel guard | - | hold |
| 7 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 8 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Prove declaration maps reach readable source from an installed tarball

Name: stock-probe
Tier: show
Files: `scripts/build/shipped-source.mjs`, `src/tests/unit/shipped-source.test.ts`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. `shipped-source.mjs` builds `dist` with the
package step's own commands, `svelte-package` taking a temporary tsconfig that extends the root's
with `declarationMap: true` and `transpile-dist-svelte.mjs` after it, so `tsconfig.json` doesn't
change. It packs a tarball that ships the named source folders and extracts it into a temporary
site. For each named export it finds the installed `.d.ts`, reads its `.d.ts.map`, and resolves the
map's `sources` inside the tarball. It prints each target and exits 1 on a `.d.ts` target or one the
tarball lacks. Tonight it runs with `src/lib/delivery` and `src/lib/public` shipped, on
`createSiteResolver` and `CairnHead.svelte`. `stock-loader` registers it as a check.

```text
Load `cairn-pass`. Build task stock-probe of docs/internal/plans/2026-12-09-stock-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | A `.ts` target | the script's run on the two exports exits 0 and prints `src/lib/delivery/site-resolver.ts` inside the extracted tarball for `createSiteResolver` | no script | exit 0; printed |
| 2 | A `.svelte` target | the same run exits 0 and prints a target for `CairnHead.svelte`; the body says whether it is `src/lib/public/CairnHead.svelte` | no script | exit 0; printed |
| 3 | Fails right | titles 'fails when a map names a .d.ts file', 'fails when a map names a file the tarball lacks' grep to 1 in src/tests/unit/shipped-source.test.ts | 0 | 1 each |
| 4 | Repo unchanged | `git diff --quiet <base>...HEAD -- tsconfig.json package.json svelte.config.js` | - | exit 0 |
| 5 | Guards | the template rule, the test guard, and the pixel guard | - | hold |
| 6 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 7 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 8 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | - | 0 |
| 9 | CI | `gh pr checks <n>` | - | exit 0 |
| 10 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-09-stock-spec.md --task stock-probe --dry-run` | - | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Check the site record in the Vite plugin, and serve the virtual site config

Name: stock-plugin
Tier: show
Files: `src/lib/vite/**`, `src/lib/site/**`, `schema/cairn-site-1.schema.json`, `package.json`, `package-lock.json`, `docs/admin/**`, `docs/decisions/0007-virtual-site-config.md`, `src/tests/**`
Exempt: `src/tests/**`, `package-lock.json`
Parent: none
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. #546: `cairnManifest()` checks
`cairn-site.json` at `buildStart` when the file exists, through the record's type and one validate
function in `src/lib/site`. `ajv` moves from `devDependencies` to `dependencies`, and only that
module and the plugin import it. #547: the schema gains patterns for `deploy.publicOrigin` (an
`https` origin) and `deploy.emailFrom` (an address). The plugin resolves `virtual:site-config` for an
importer whose path ends in `stock/site.ts` or `stock/site.js`, and refuses any other with one line
naming it. The module exports the site's adapter and site config from `src/site/cairn.config.ts`
and, for #548, the record's keys by name. With no record it fails with one line. `docs/admin`
pages that name the check say the engine runs it. The showcase keeps its own check until
`stock-loader`.

```text
Load `cairn-pass`. Build task stock-plugin of docs/internal/plans/2026-12-09-stock-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #546 | titles 'fails the build with one line when cairn-site.json breaks its rules', 'passes a valid record', 'skips the check when the site has no record' grep to 1 under src/tests | 0 | 1 each |
| 2 | Dependency | `node -p "require('./package.json').dependencies.ajv"`; `npm run package && npm --prefix examples/showcase run build && grep -rlE "Ajv2020\|ajv/dist" examples/showcase/.svelte-kit/cloudflare examples/showcase/.svelte-kit/output/server \| wc -l` | undefined; 0 | `^8.20.0`; 0 |
| 3 | #547 | `node -p "const d=require('./schema/cairn-site-1.schema.json').properties.deploy.properties; [d.publicOrigin.pattern, d.emailFrom.pattern].join(' ')"`; titles 'refuses a publicOrigin that is not an https origin', 'refuses an emailFrom that is not an address' | `undefined undefined`; 0 | `^https://[^/?#]+$ ^[^@\s]+@[^@\s]+$`; 1 each |
| 4 | Virtual id | titles 'serves virtual:site-config to stock/site', 'refuses virtual:site-config to any other importer', 'fails with one line when the site has no record' | 0 | 1 each |
| 5 | #548 | title 'exports the record keys by name' | 0 | 1 |
| 6 | Record | `ls docs/decisions/0007-*.md \| wc -l` | 0 | 1 |
| 7 | Guards | the template rule, the test guard, and the pixel guard | - | hold |
| 8 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 9 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 10 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | - | 0 |
| 11 | CI | `gh pr checks <n>` | - | exit 0 |
| 12 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-09-stock-spec.md --task stock-plugin --dry-run` | - | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Publish the stock paths, and add `stock/site.ts`

Name: stock-frame
Tier: ask
Files: `scripts/checks/**`, `scripts/build/**`, `package.json`, `tsconfig.json`, `vitest.config.ts`, `src/lib/stock/**`, `docs/internal/engine-rulings.md`, `docs/decisions/0008-published-stock-and-theme-paths.md`, `docs/admin/**`, `src/tests/**`
Parent: stock-plugin
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `runner`. `layers.json` gains `stock` after `public`, and
`check:layers` fails when any file but `stock/site.ts` names the virtual id (item 4). `package.json`
publishes `./stock/*` with `types` and `svelte` conditions, and `files` gains `src/lib/stock`.
`tsconfig.json` sets `declarationMap`, and the package step keeps only the maps under
`dist/{stock,features,themes}`. Every check that enumerates `exports` expands a wildcard key over
`dist`: surface (a section per module), tiers, options, layers, and package files, which also
refuses a packed `.test.ts` under `src/` and an `exports` target `npm pack` doesn't list (items 1
and 2). `cairn-error-closed.test.ts` covers the new paths (errors item 6). `vitest.config.ts`
aliases `virtual:site-config` to a fixture record module under `src/tests`, so engine tests import
`stock/site.ts` without the plugin.
`stock/site.ts` exports the composed runtime, the content resolver, and the site's metadata. New
`package.json` lines go after `"dist",` and after `check:errors`, apart from the deletion's lines.

```text
Load `cairn-pass`. Build task stock-frame of docs/internal/plans/2026-12-09-stock-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 1, stock half | `node -e "process.exit(Object.keys(require('./package.json').exports).some(k=>k.startsWith('./stock'))?0:1)"`; `npm run check:package` | exit 1; exit 0 | exit 0; exit 0, and title 'refuses an exports target the tarball does not ship' |
| 2 | Item 2 | `npx tsc --showConfig \| grep -c '"declarationMap": true'`; `node -e "console.log(require('./package.json').files.filter(f=>f.startsWith('src')))"`; `npm run package && npm pack --dry-run --ignore-scripts 2>&1 \| grep -E ' src/.*\.test\.ts\| dist/.*\.d\.ts\.map' \| grep -cvE 'dist/(stock\|features\|themes)/'`; `npm pack --dry-run --ignore-scripts 2>&1 \| grep -c ' dist/stock/.*\.d\.ts\.map'` | 0; []; 0; 0 | 1; `src/lib/stock`; 0; 1 or more |
| 3 | Item 4 | `grep -c '"stock"' scripts/checks/layers.json`; title 'fails when a file other than stock/site.ts names virtual:site-config' | 0; 0 | 1; 1 |
| 4 | site.ts | `ls src/lib/stock/site.ts`; `npm run check:tiers && npm run check:options`; titles 'check:tiers fails an untagged export under ./stock/*', 'check:options fails an undocumented option under ./stock/*'; `grep -c '^## \`/stock/site' scripts/checks/api-surface.md` | missing; exit 0; 0; 0 | path; exit 0; 1 each; 1 |
| 5 | Errors item 6 | `npx vitest run --project unit src/tests/unit/cairn-error-closed.test.ts` with `./stock/*` in its list | exit 0 without it | exit 0 with it |
| 6 | Rulings | `grep -c '^## stock-published-paths:' docs/internal/engine-rulings.md`; `grep -c '^## cleanup-starter-template:' docs/internal/engine-rulings.md`; `npm run check:rulings-format` | 0; 1; exit 0 | 1; 0; exit 0 |
| 7 | Record | `ls docs/decisions/0008-*.md \| wc -l` | 0 | 1 |
| 8 | Guards | the template rule, the test guard, the check guard, and the pixel guard | - | hold |
| 9 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 10 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Build test routing records in one place, and list menu pages at their real address

Name: stock-route-prep
Tier: show
Files: `src/lib/sveltekit/nav-routes.ts`, `src/lib/reproductions/fixtures.ts`, `src/lib/reproductions/stories/support.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class `ordinary`. A preparatory refactor with no behavior change
(Fowler): one builder makes every hand-built `RoutingRule` in the tests, and one function makes the
reproductions' records, so `stock-routing`'s new flag lands in two places, not 64. The builder is
`routingRule()` in `src/tests/helpers/routing.ts`. Routing item 8:
the menu editor offers each entry of a non-dated kind with an address at its resolved permalink,
not at a slash and its id.

```text
Load `cairn-pass`. Build task stock-route-prep of docs/internal/plans/2026-12-09-stock-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | One builder | `node -e "const ts=require('typescript'),fs=require('fs'),cp=require('child_process');let n=0;for(const f of cp.execSync('git ls-files src/tests src/lib/reproductions').toString().split('\n').filter(f=>/\.ts$/.test(f))){const sf=ts.createSourceFile(f,fs.readFileSync(f,'utf8'),99,true);(function v(x){if(ts.isObjectLiteralExpression(x)){const k=x.properties.map(p=>p.name&&p.name.getText());if(k.includes('routable')&&k.includes('dated'))n++}ts.forEachChild(x,v)})(sf)}console.log(n)"`; `git grep -l "routingRule(" -- src/tests \| wc -l` | 64; 0 | 2 or fewer; 1 or more |
| 2 | Item 8 | ``grep -cF 'url: `/${f.id}`' src/lib/sveltekit/nav-routes.ts``; title 'offers a page at its permalink when the kind sets one' | 1; 0 | 0; 1 |
| 3 | Guards | the template rule, the test guard, and the pixel guard | - | hold |
| 4 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 5 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 6 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | - | 0 |
| 7 | CI | `gh pr checks <n>` | - | exit 0 |
| 8 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-09-stock-spec.md --task stock-route-prep --dry-run` | - | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Add the routing value `'custom'`

Name: stock-routing
Tier: ask
Files: `src/lib/content/**`, `src/lib/delivery/**`, `scripts/checks/api-surface.md`, `docs/internal/engine-rulings.md`, `docs/admin/**`, `src/tests/**`
Parent: stock-route-prep
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`. The routing design's method calls hold, with
the value `'custom'`. Routing items 1, 2 (the routing type, `RoutingRule.siteServed`, and each
resolver's `siteServed(id)`), 3, 4, 5, 7, 10, and the ruling of 13. `PublicRoutes` doesn't change:
`conceptEntryLoad` is `stock-entry`'s. The owner's refusal line goes through `register-check`.
`preview.ts` stays untouched, since it reuses the link picker's filter. The skill references wait
for `stock-entry`, by the template rule.

```text
Load `cairn-pass`. Build task stock-routing of docs/internal/plans/2026-12-09-stock-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 1 | `grep -n "routing?:" src/lib/content/types.ts` | `105:  routing?: 'dated' \| 'page' \| 'embedded';` | names `'custom'` too |
| 2 | Item 2 | `grep -o 'routing?: [^;]*;' scripts/checks/api-surface.md`; `grep -c siteServed scripts/checks/api-surface.md` | three values; 0 | four values; 3 |
| 3 | Item 3 | title 'indexes a custom kind at its permalink and leaves it out of paths()' | 0 | 1 |
| 4 | Item 4 | titles 'resolves a cairn: link to a custom entry', 'lists a custom entry in the sitemap' | 0 | 1 each |
| 5 | Item 5 | titles 'leaves a custom kind out of entries() and markdownEntries()', 'refuses a custom address in entryLoad with one line', 'answers 404 for the markdown twin of a custom entry' | 0 | 1 each |
| 6 | Item 7 | title 'offers a custom entry to the link picker and the preview targets' | 0 | 1 |
| 7 | Item 10 | title 'drives every reader from one config with a kind under each routing value' in src/tests/integration | 0 | 1 |
| 8 | Ruling | `grep -c '^## routing-custom:' docs/internal/engine-rulings.md`; `npm run check:rulings-format` | 0; exit 0 | 1; exit 0 |
| 9 | Untouched | `git diff --quiet <base>...HEAD -- src/lib/sveltekit/preview.ts` | - | exit 0 |
| 10 | Guards | the template rule, the test guard, and the pixel guard | - | hold |
| 11 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 12 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Show an entry's full address on the edit screen and in the rename dialog

Name: stock-address
Tier: ask
Files: `src/lib/sveltekit/content-routes-entry-read.ts`, `src/lib/admin/EditDetails.svelte`, `src/lib/admin/RenameDialog.svelte`, `src/lib/admin/EditPage.svelte`, `scripts/checks/api-surface.md`, `docs/editors/**`, `examples/showcase/e2e/admin-visual.spec.ts-snapshots/**`, `src/tests/**`
Parent: stock-route-prep
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. Routing item 9: `EditData` gains `address`,
the entry's resolved permalink, or null for a kind with no address. The edit screen's Address shows
it, and the rename dialog names the full new address. The pixel guard allows only
`admin-edit-details-1440`, `admin-edit-details-390`, and `admin-dialog-rename`, regenerated by the
e2e workflow's `update_snapshots` run and read by `standards:visual-verifier`.

```text
Load `cairn-pass`. Build task stock-address of docs/internal/plans/2026-12-09-stock-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 9 data | `sed -n '/^- \`EditData\`/p' scripts/checks/api-surface.md \| grep -c 'address'` | 0 | 1 |
| 2 | Item 9 screen | ``grep -rcF 'data.routable ? `/${data.slug}`' src/lib/admin/EditDetails.svelte``; titles 'shows a post at its full address', 'shows an event at /events/spring-regatta', 'names the full new address in the rename dialog' | 1; 0 | 0; 1 each |
| 3 | Copy | `register-check` on each changed string, quoted in the pull request | - | clean |
| 4 | Guards | the test guard and the pixel guard, with the three baselines above | - | hold |
| 5 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 6 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Serve the home page from a stock loader

Name: stock-loader
Tier: ask
Files: `src/lib/stock/**`, `scripts/checks/**`, `scripts/build/shipped-source.mjs`, `package.json`, `examples/showcase/src/chassis/**`, `examples/showcase/src/routes/(site)/**`, `examples/showcase/vite.config.ts`, `examples/showcase/src/site/**`, `skills/**`, `docs/admin/**`, `src/tests/**`
Parent: stock-frame
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `runner`. `stock/home.ts` exports `load` and its data type:
the `home` page with the newest posts, or archive page one, as the showcase's route does today. Its
helpers become `stock/{archive,entry-data,public-routes,date}.ts` over `stock/site.ts`. No two
copies carry logic: each chassis file becomes a re-export of its stock module, or, where the builder
finds the shapes too far apart, stays with a test that runs both on one fixture and asserts equal
output until `stock-move-content` deletes it. The showcase's `+page.server.ts` becomes a shell, and `home.ts` and its test
move into the package. The showcase drops its own record check, which the plugin now runs, and
`debug.md` says so. `check:shipped-source` joins the registry in group `full`: it reads every
`./stock/*` and `./themes/*` module's map inside the tarball, then builds and prerenders a copy of
the showcase that installs the tarball, printing `shipped-source: prerendered <n> pages from the
installed tarball` (items 3 and 5).

```text
Load `cairn-pass`. Build task stock-loader of docs/internal/plans/2026-12-09-stock-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Shell | `grep -vE "^export \{ load \} from '@glw907/cairn-cms/stock/home';$\|^export const prerender = true;$\|^$" 'examples/showcase/src/routes/(site)/+page.server.ts' \| wc -l` | 75 | 0 |
| 2 | Item 3, `.ts` | `npm run check:shipped-source` | Missing script | exit 0, naming a `.ts` target under `src/lib/stock` for `stock/home` |
| 3 | Item 5 | `npm run check:shipped-source 2>&1 \| grep -cE '^shipped-source: prerendered [1-9][0-9]* pages from the installed tarball$'` | Missing script | 1 |
| 4 | #546 | `grep -c "checkSiteRecord" examples/showcase/vite.config.ts`; `git ls-files examples/showcase/src/site/record-check.ts \| wc -l`; with `kind` deleted from a copy of `cairn-site.json`, `npm --prefix examples/showcase run build` exits non-zero with a line holding `cairn-site.json: kind` (record restored after) | 2; 1; exit 1, `Error: cairn-site.json: kind must have required property 'kind'`, from the showcase's own plugin | 0; 0; fails through the engine's plugin |
| 5 | Home kept | the showcase e2e home specs pass in CI | pass | pass |
| 6 | Guards | the test guard, the check guard, and the pixel guard | - | hold |
| 7 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 8 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Add `conceptEntryLoad` to stock

Name: stock-entry
Tier: ask
Files: `src/lib/stock/**`, `src/lib/delivery/**`, `scripts/checks/api-surface.md`, `skills/cairn-extending-a-site/references/content-model.md`, `skills/cairn-extending-a-site/references/public-routes.md`, `docs/admin/**`, `src/tests/**`
Parent: stock-routing
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. Routing items 2 (the loader's half), 6, 11,
and 12, written once. `conceptEntryLoad(kind, event)` lives in one stock module, reads the site
through `stock/site.ts`, and returns the catch-all's typed entry data. It answers 404 for a missing
entry and throws one line for the owner when the kind's routing isn't `'custom'`. Item 11 builds the
showcase once with an `events` kind and route, quotes the commands and output, and throws the
changes away. Both skill references name the value, show the route file, and follow
`cairn-writing-docs` (item 14).

```text
Load `cairn-pass`. Build task stock-entry of docs/internal/plans/2026-12-09-stock-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Route item 6 | `grep -rnE "export (async )?function conceptEntryLoad" src/lib/stock \| wc -l`; the same grep over the rest of `src/lib` | 0; 0 | 1; 0 |
| 2 | Item 6 | titles 'returns the entry data at a custom address', 'answers 404 for a custom entry that does not exist', 'refuses a kind whose routing is not custom' | 0 | 1 each |
| 3 | Item 2 | `grep -c conceptEntryLoad scripts/checks/api-surface.md`; the `PublicRoutes` line holds none | 0; 0 | 1; 0 |
| 4 | Item 11 | on the throwaway tree, after `npm --prefix examples/showcase run build`: `ls examples/showcase/.svelte-kit/cloudflare/events/spring-regatta.html`; `grep -c '<loc>https://showcase.test/events/spring-regatta</loc>' examples/showcase/.svelte-kit/cloudflare/sitemap.xml`; `ls examples/showcase/.svelte-kit/cloudflare/events/spring-regatta.md`; then, with the route removed and a page linking the event, the build's exit code and its first line starting `cairn:`; last, `git status --short examples` | - | the path; 1; no such file; non-zero and the line; empty |
| 5 | Item 12 | `grep -c "'custom'" skills/cairn-extending-a-site/references/content-model.md skills/cairn-extending-a-site/references/public-routes.md`; `grep -c conceptEntryLoad skills/cairn-extending-a-site/references/public-routes.md` | 0, 0; 0 | 1 or more each; 1 or more |
| 6 | Guards | the test guard and the pixel guard | - | hold |
| 7 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 8 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Draw the home page with Waymark's stock view

Name: stock-theme
Tier: ask
Files: `src/lib/themes/**`, `src/lib/stock/**`, `scripts/checks/**`, `package.json`, `examples/showcase/src/routes/(site)/+page.svelte`, `themes/waymark/**`, `skills/**`, `docs/admin/**`, `src/tests/**`
Parent: stock-loader
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `runner`; `standards:svelte-reviewer` and
`standards:daisyui-a11y-reviewer` read it. Waymark's home view becomes
`src/lib/themes/waymark/Home.svelte`, with `ArticleView` and `EntryRow`, which it imports
relatively; their chassis imports resolve to stock modules. The top-level `ArticleView` and
`EntryRow` become wrappers that render the package's components, so one copy carries markup.
`+page.svelte` becomes the target's shell. `layers.json` gains `themes`, `package.json` publishes
`./themes/*`, and `files` gains `src/lib/themes`. A new check fails when a relative import under
`src/lib/themes` names a file the package doesn't publish. #526: the home `<title>` is the site
name alone. The home page renders pixel for pixel as before.

```text
Load `cairn-pass`. Build task stock-theme of docs/internal/plans/2026-12-09-stock-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Shell | `grep -c "from '@glw907/cairn-cms/themes/waymark/Home.svelte'" 'examples/showcase/src/routes/(site)/+page.svelte'`; `wc -l < 'examples/showcase/src/routes/(site)/+page.svelte'` | 0; 354 | 1; under 15 |
| 2 | Item 1 | `node -e "const e=Object.keys(require('./package.json').exports);process.exit(e.some(k=>k.startsWith('./stock'))&&e.some(k=>k.startsWith('./themes'))?0:1)"`; `grep -c '"themes"' scripts/checks/layers.json` | exit 1; 0 | exit 0; 1 |
| 3 | Item 3, `.svelte` | `npm run check:shipped-source` names the target for `themes/waymark/Home.svelte`; if it is under `dist`, `## Decisions` says so | - | named |
| 4 | View imports | the new check exits 0; title 'fails when a view imports a file the package does not publish' | missing; 0 | exit 0; 1 |
| 5 | #526 | `grep -c titleTemplate 'examples/showcase/src/routes/(site)/+page.svelte'`; a test reads the home `<title>` as the site name | 1; 0 | 0; 1 |
| 6 | Item 5 | the showcase builds, prerenders, and passes its e2e suite in CI with the home route as a shell | - | pass |
| 7 | Guards | the test guard, the check guard, and the pixel guard | - | hold |
| 8 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 9 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Move the directive vocabulary, the renderer, and the base style sheets into stock

Name: stock-move-render
Tier: ask
Files: `src/lib/stock/**`, `scripts/checks/**`, `package.json`, `examples/showcase/src/**`, `themes/waymark/**`, `skills/**`, `docs/admin/**`, `src/tests/**`
Parent: stock-entry
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `runner`. Route item 7's first part: the 15 chassis files
under `directives/`, `render`, `theme-toggle`, `prose.css`, `tokens.css`, and `composition.css` move
into stock modules, and the showcase and Waymark import them by published paths. Their tests move
to `src/tests`. `check:chassis-boundary` loses their rows and stays until `made-site-3`. The pull
request lists each old and new path and the routes on each runtime.

```text
Load `cairn-pass`. Build task stock-move-render of docs/internal/plans/2026-12-09-stock-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Moved | `git ls-files examples/showcase/src/chassis/directives examples/showcase/src/chassis/render.ts examples/showcase/src/chassis/render.test.ts examples/showcase/src/chassis/theme-toggle.ts examples/showcase/src/chassis/theme-toggle.test.ts examples/showcase/src/chassis/prose.css examples/showcase/src/chassis/tokens.css examples/showcase/src/chassis/composition.css \| wc -l` | 15 | 0 |
| 2 | Deleted | `git diff --no-renames --diff-filter=D --name-only <base>...HEAD -- examples/showcase/src/chassis \| wc -l` | - | 15 |
| 3 | Checks | `npm run check:chassis-boundary && npm run check:layers && npm run check:surface` | exit 0 | exit 0 |
| 4 | Guards | the test guard, the check guard, and the pixel guard | - | hold |
| 5 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 6 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Move the content loaders into stock, and make the site's server routes re-exports

Name: stock-move-content
Tier: ask
Files: `src/lib/stock/**`, `scripts/checks/**`, `examples/showcase/src/**`, `themes/waymark/**`, `skills/**`, `docs/admin/**`, `src/tests/**`
Parent: stock-move-render
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `runner`. The ten chassis files for `content`,
`archive`, `entry-data`, `public-routes`, `feed`, `feed-items`, and `date`, with their tests, go:
`content`'s job is `stock/site.ts`, and the rest end in `stock/<same name>.ts`. The
catch-all, its markdown twin, the archive, both feeds, the sitemap, `robots.txt`, and the two layout
loaders become re-exports. #590: one stock function answers whether the site has a home page.

```text
Load `cairn-pass`. Build task stock-move-content of docs/internal/plans/2026-12-09-stock-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | One copy | `git ls-files examples/showcase/src/chassis \| wc -l`; `ls src/lib/stock/{site,archive,entry-data,public-routes,feed,feed-items,date}.ts \| wc -l`; `git ls-files examples/showcase/src/chassis \| grep -cE '/(content\|archive\|entry-data\|public-routes\|feed\|feed-items\|date)\.ts$'` | 13 after `stock-move-render`; 5; 7 | 3; 7; 0 |
| 2 | #590 | titles 'serves the home page at / when an entry has id home', 'serves archive page one at / when none does', 'leaves the home entry out of the sitemap and the markdown twins' under src/tests | 0 | 1 each |
| 3 | Deleted | `git diff --no-renames --diff-filter=D --name-only <base>...HEAD -- examples/showcase/src/chassis \| wc -l` | - | 10 |
| 4 | Pages kept | the showcase e2e suite passes in CI | pass | pass |
| 5 | Guards | the test guard, the check guard, and the pixel guard | - | hold |
| 6 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 7 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Move the endpoints, the preview, and the sign-up page into stock

Name: stock-move-endpoints
Tier: ask
Files: `src/lib/stock/**`, `scripts/checks/**`, `package.json`, `examples/showcase/src/**`, `skills/**`, `docs/admin/**`, `src/tests/**`
Parent: stock-move-content
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `auth-data`; `standards:web-auth-security-reviewer` reads
it, and the live admin smoke of `cairn-build` runs. The health, media, preview, sign-up, and admin
catch-all loaders and endpoints and the param matchers move into stock, and their route files
become re-exports. The chassis keeps `cairn.server.ts` and `dev-gate.ts`; its `README.md` goes,
and what a reader needs from it moves into those two files' doc comments. The showcase's own
fixture routes (`styleguide`, `admin/error-fixture`, `admin/section-refusals`, `admin/theme-kit`,
`test/*`) re-export from showcase modules, since no made site runs them. A registered check fails on
a server route file holding more than re-exports and literal page options, apart from
`hooks.server.ts` and `routes/admin/+layout.server.ts`.

```text
Load `cairn-pass`. Build task stock-move-endpoints of docs/internal/plans/2026-12-09-stock-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 7 | `git ls-files examples/showcase/src/chassis` | 28 paths at `21463ceb0` | `cairn.server.ts` and `dev-gate.ts` only |
| 2 | Re-exports | the new check exits 0; titles 'fails on a server route file with logic', 'passes a route file of re-exports and literal page options' | missing; 0 | exit 0; 1 each |
| 3 | Deleted | `git diff --no-renames --diff-filter=D --name-only <base>...HEAD -- examples/showcase/src/chassis` | - | `examples/showcase/src/chassis/README.md` |
| 4 | Smoke | the live admin smoke passes on port 8801; then `curl -s -o /dev/null -w '%{http_code}\n'` on the minted preview link and on `/admin/signups` with the smoke's session cookie | - | pass; `200` twice |
| 5 | Guards | the test guard, the check guard, and the pixel guard | - | hold |
| 6 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 7 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

## Launch

From the main checkout, with this spec and its research file on `main` under `Status: approved`,
start your chain session with `claude-as chain`. It runs the launch checks and the usage read, then
arms:

```text
/loop 15m Run one chain tick for docs/internal/plans/2026-12-09-stock-spec.md, by building-from-specs "Chains".
```

`stock-delete`, `stock-probe`, `stock-plugin`, and `stock-route-prep` launch at the first tick.

## Backlog edits and the closeout

After the last merge your session opens one closeout pull request. It writes each pull request's
`## Changelog` under `## Unreleased`, a `MIGRATION-NOTES.md` note for any `Consumers must:` line, and
each `## Findings outside the task` to `BACKLOG.md`, and applies these verdicts. The routing
entry's `MIGRATION-NOTES.md` note says no site has to change (routing item 13).

- Archive #546, #547, #548, #590, and #526 once built, and #538, already in the archive.
- Reword to their showcase paths: #533, #584, #585, #586, #588, #589, #591, #388, #535, #531, #304,
  #302, #581, and #674's template copy. Reword #592 to #595 and #378 to their stock paths.
- Keep #657 and #674 out of this round, and keep #525, #410, #552, #423, #457, #333, #328, and #707.

No full sweep is due.

## Calls Claude made

- The night is the seven tasks with no Ask ancestor, and your morning merge, not the usage stop,
  ends it. This departs from the playback, where the rest of `stock-1` ran tonight.
- The playback's "`conceptEntryLoad`, then `stock-3`" becomes five sittings, because Ask children
  wait on Ask parents and each task stays under 90 minutes.
- The deletion runs beside the frame, guarded by the template rule and its `## Before merge`, so no
  Show task re-emits the template.
- This round writes the rulings the route left to `release-2`, as your playback asked.
- The plugin checks the record only when it exists, so no consumer must act.
- `files` gains `src/lib/features` in round `features`, with the folder, so route item 2 lists two
  folders here.
- #533 stays a reword, not the route's fold: a thumbnail field changes what a theme draws.
- A chassis or Waymark file the stock copy replaces becomes a re-export or a wrapper, never a
  second copy with logic.
- The showcase's fixture routes meet route item 7 by re-exporting showcase modules, not stock ones.
- `stock-delete` runs no live smoke, since nothing it changes runs.
- `stock-probe` builds with a temporary tsconfig, so `tsconfig.json` changes first in `stock-frame`.
- `stock-plugin` has no parent, so a failed probe holds nothing tonight.
- Each task carries one parent; the Stops line orders the second dependency.
