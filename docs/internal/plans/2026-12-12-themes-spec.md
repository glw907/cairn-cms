# Approve round `themes`: Waymark and Pennant move into the package, and the catalog becomes a gallery

Status: proposed

This spec builds route round 7, `themes`, re-cut into fifteen tasks under the 90-minute cap: 1,095
planned minutes. Five are Show and ten are Ask, because each move into `src/lib/themes` changes the
published surface under `scripts/checks/`. The first night after approval runs seven tasks and stops at
your merge of `themes-rise`, `themes-readers`, and `themes-shell`. You merge at six sittings. Approval
covers the tasks and their tiers, the `Exempt:` lines, two decision records, the departures, the closeout, and the backlog edits.
`2026-12-12-themes-research.md` holds the evidence, measured at `55c8ea0a6`.

## Questions for Geoff

1. Does the first night after approval stop at your merge of `themes-rise`, `themes-readers`, and
   `themes-shell`? Drafted on yes. Passed over: an advance "Merge" for those three, as on 2026-12-10.
   It lets `themes-waymark` launch the same night and saves a sitting.
2. Does Pennant's 404 restyle wait for a mockup? Drafted on yes: `themes-chrome` gives each theme an
   `Error.svelte` view, and #535's restyle is reworded to that file. Passed over: `themes-chrome` restyles
   it from Pennant's tokens, graded with no mockup.

## Intent

The route's outcome: "Waymark and Pennant are folders under `src/lib/themes`, each a set of views and
named parts over the stock loaders. The top-level `themes/` folder is gone." Goals: route acceptance
items 1 to 8, the fold #535, and the drops #410, #488, and #415, each assigned below. Non-goals: the
request hook and `siteFiles` (round `made-site`), Survey, #657, #674, `stock/tokens.css`'s imports of
`prose.css` and `composition.css` (#367's question, kept as is), a version bump, and a publish.

The round fails, even green, if a test is loosened to pass, if a Waymark page renders differently, if
a Pennant page other than its home changes, or if an owner's file names a theme.

## Approaches

1. The route's two passes, 484 and 274 design minutes, each past the cap. Its cut can't stay green:
   `prepare` lays `themes/waymark` in at every `npm ci`, and `check:theme --catalog`, the viewer, the
   catalog, and the lab hard-code the folder, so no task can move a theme and leave its tools to a later
   one.
2. The pick: prep tasks first (one theme root for every tool and reader, fixed mode names, the
   record's key, `shellFor`), then one move per theme, then the views route by route, with the catalog's tasks
   interleaved once both themes are in. The plainest form, one serial chain, needs ten sittings.

## When it goes wrong

- A task reaches its time clause. Its draft says what's left, and its children don't launch.
- `themes-waymark` finds that a site's Tailwind entry importing the packaged sheet builds different
  CSS. Its row 3 fails, and the task stops with the diff under `## For Geoff`.
- Moves ran long in round `stock` (133 to 280 minutes against 90). These carry about two thirds of
  `stock-theme`'s files and name their importers and checks in advance (research section 5).
- The theme and catalog suites take 20 minutes together (research section 11), and each move runs
  them about twice. That wait is inside the move tasks' 90 minutes, and it is their likeliest overrun.
- The Pennant suite adds a second showcase build to the e2e job, its most-failed step (19 reds in five
  days). A retried test is listed, never counted green.
- Usage reaches the ceiling, 95 percent of `Current week (all models)`. Running tasks finish and nothing
  launches. At round `stock`'s 32 minutes a point the round spends about 34 points, the first night
  about 14. No Fable is spent.

## Mechanisms and assumptions

1. daisyUI 5 accepts a theme named `light` or `dark` when built-ins are off (documented, "Themes";
   `stock/tokens.css:58` sets `themes: false`).
2. A site's Tailwind entry can import a packaged theme sheet that carries `@source "."` for the theme's
   components, as `admin-sources.css` does, and build the same CSS (assembled from documented pieces;
   unprobed). `themes-waymark` proves it first.
3. Vite resolves `?url` on a package specifier (documented, "Static Asset Handling").
4. `releaseDirs` returns `[]` for a missing folder (`publish.mjs:72`), so a theme that leaves `themes/`
   stops publishing quietly, and `version-rise.mjs` stops diffing it (line 34).
5. A workflow edit is quoted under `## Before merge` (the ci-split call, confirmed 2026-12-01).
6. A theme outside the package is a stylesheet only. `test:theme-fixture` and `test:reskin` swap a
   sheet in for the site's entry, `src/theme/theme.css`, over the package theme's views. A fixture
   theme folder gets the static rules (manifest, tokens, paths, options); the rules that build a site
   run on package themes alone. `scope-verdict-361` puts outside themes out of scope.

## Departures

As in round `stock`, no task writes `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, or
`docs/STATUS.md`. Each pull request carries `## Changelog` and `## Findings outside the task`, and your
session writes them in the closeout. `check-backlog` failing on a placement this round made stale is
named under `## Findings outside the task` and doesn't hold the task (#361's `[conflict]`). Lines under
`.claude/**` that name a moved path wait for the closeout, which runs in your session.

## Rulings and records

`themes-modes` writes `0009-fixed-color-mode-names.md`; `themes-shell` writes
`0010-themes-reach-a-site-through-shells.md`. Drafts are in research section 10. No ruling changes:
`stock-published-paths` already places themes in `src/lib/themes`.

## Every task

The tick launches each task with its fenced block, byte for byte. The gate is `cairn-build` "The
gate", and the reviewers are `cairn-build` "Review checklists by path". The source is the route,
`~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`; where this spec departs from
it, the spec wins. "Item N" is the route's "Round 7: `themes`" "Acceptance". These rules bind every
task:

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request. A Today
  figure marked "after `<task>`" is re-measured at `<base>`, and both figures are quoted.
- **The test guard**: `git diff <base>...HEAD -- src/tests examples/showcase/e2e scripts | grep -cE '^\+.*\.(skip|skipIf|runIf|todo|only|fails)\b'`
  prints 0; a deleted test is one the section names or tests deleted code; a moved test keeps its count
  of `it(` and `test(`.
- **The check guard**: `node scripts/checks/run.mjs --list` at `HEAD` names every check it named at
  `<base>`, apart from those the section changes.
- **The pixel guard**: `git diff --name-only <base>...HEAD -- examples/showcase/e2e | grep -c -- '-snapshots/'`
  prints 0, apart from the baselines the section names, which the e2e workflow's `update_snapshots` run
  writes and `standards:visual-verifier` reads.
- **The importer rule**: a task that moves or deletes a file runs research section 2's searches for its
  paths at `<base>` and lists each hit as changed or dismissed in the pull request.
- **The engine-check rule**: a file moved into `src/lib` meets `check:errors`, `check:self-use`,
  `check:idioms`, `check:leaks`, `check:tiers`, `check:comments`, `check:surface`, and
  `check:view-imports`. Every new export carries a tier tag and a doc comment, and a renamed re-export
  gets its `check-self-use` row. Theme views type their data with the stock loader's type.
- **The version rule**: until `themes-rise` merges, a task that edits `themes/**` raises that theme's
  manifest version, and its merge publishes one archive.
- **The slot rule**: a task that adds a registry row takes the next free slot on `main` at `<base>`.
- A Show task changes only its `Files:`. An Ask task lists any other path under `## Decisions`.
- Words a person reads go through `register-check`. A held file changed goes under `## Before merge`
  as `git diff <base>...HEAD -- .github` in full, with the check `gh pr checks <n>` exits 0.
- Each pull request's opening follows `~/.claude/docs/voice/written-for-people.md`.

## Tasks

Stops: on the first night after approval, the Show tasks `themes-shots`, `themes-root`,
`themes-modes`, and `themes-record` merge in turn as each passes. Sitting 1: `themes-rise`, then
`themes-readers`, then `themes-shell`. Nothing waits on the first; `themes-waymark` needs the other two
and launches when `themes-shell` merges. If you send `themes-readers` back, send `themes-shell` back
too. Sitting 2: `themes-waymark`, which `themes-pennant` waits on. Sitting 3: `themes-pennant`.
`themes-chrome` and `themes-gallery-publish` wait on it. Sitting 4: `themes-chrome`, then
`themes-gallery-publish`. Its merge turns the live catalog into a gallery and starts
`themes-gallery-schema` (Show), and `themes-tools` waits on that Show merge; `themes-pages` waits on
`themes-chrome`. Sitting 5: `themes-pages` and `themes-tools`. `themes-preview` waits on the first.
Sitting 6: `themes-preview`.

### Record Pennant's pages as a second baseline suite

Name: themes-shots
Tier: show
Files: `examples/showcase/e2e/pennant-visual.spec.ts`, `examples/showcase/e2e/pennant-visual.spec.ts-snapshots/**`, `examples/showcase/playwright.config.ts`
Exempt: `examples/showcase/e2e/pennant-visual.spec.ts-snapshots/**`
Parent: none
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. Item 4's first half. A second Playwright server
builds a copy of the showcase with Pennant laid in (`makeShowcaseCopy`, then `layIn` of
`themes/pennant`), and `pennant-visual.spec.ts` captures home, article, archive page two, and the 404
at the five widths in both modes. The home baselines show Waymark's front page in Pennant's chrome,
the state since #370 (research section 1); `themes-pages` re-records them.

```text
Load `cairn-pass`. Build task themes-shots of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 4 suite | `ls examples/showcase/e2e/pennant-visual.spec.ts-snapshots \| grep -c 'linux.png$'` | 0 | 40 |
| 2 | It reads Pennant | the 1440 light home baseline shows Pennant's crest header, read by `standards:visual-verifier` | - | accept |
| 3 | Waymark kept | the test guard and the pixel guard, with only the new folder | - | hold |
| 4 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 5 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 6 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | - | 0 |
| 7 | CI | `gh pr checks <n>` | - | exit 0 |
| 8 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-12-themes-spec.md --task themes-shots --dry-run` | - | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Give every theme tool one way to find and lay a theme

Name: themes-root
Tier: show
Files: `scripts/theme/**`, `scripts/catalog/**`, `scripts/lab/**`, `scripts/build/bake-template.test.mjs`, `examples/showcase/e2e/home-fixture.ts`, `examples/showcase/e2e/pennant-visual.spec.ts`, `examples/showcase/playwright.config.ts`, `examples/showcase/scripts/**`, `package.json`
Parent: themes-shots
Launch: Sonnet at medium

Minutes: 50, time clause 100. Risk class `ordinary`. A preparatory refactor with no behavior change
(Fowler). `scripts/theme/roots.mjs` exports `themeDir(id)`, `themeIds()`, and `layTheme(siteDir, id)`,
which today calls `layIn(themeDir(id), siteDir)`. Every caller in research section 2's first two rows
goes through them, `themes-shots`'s Pennant server included, so each move changes one function. `publish.mjs` and `version-rise.mjs` keep their
`themes` literal, by mechanism 4.

```text
Load `cairn-pass`. Build task themes-root of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | One root | `git grep -lE "themes/(waymark\|pennant)" -- scripts/theme scripts/catalog scripts/lab scripts/build 'examples/showcase/e2e/*.ts' examples/showcase/scripts package.json ':!scripts/theme/roots.mjs' ':!scripts/catalog/publish.test.mjs' \| wc -l` | 16 at `55c8ea0a6`, plus any `themes-shots` adds | 0 |
| 2 | No behavior | `npm run test:theme && npm run test:catalog && npm run check:theme -- --catalog` | exit 0 | exit 0 |
| 3 | Guards | the test guard and the pixel guard | - | hold |
| 4 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 5 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 6 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | - | 0 |
| 7 | CI | `gh pr checks <n>` | - | exit 0 |
| 8 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-12-themes-spec.md --task themes-root --dry-run` | - | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 100 minutes.
```

### Name every theme's color modes `light` and `dark`

Name: themes-modes
Tier: show
Files: `themes/**`, `scripts/theme/**`, `scripts/catalog/archive.test.mjs`, `examples/showcase/e2e/*.spec.ts`, `examples/showcase/e2e/fixtures/home-golden/**`, `examples/showcase/src/app.html`, `skills/**`, `docs/decisions/0009-fixed-color-mode-names.md`
Exempt: `themes/*/tokens/tokens.css`, `examples/showcase/e2e/fixtures/home-golden/**`
Parent: themes-root
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary`. Record 0009. Both manifests' `colorModes` read
`light` and `dark`, the token sheets are rebuilt with `build-tokens.mjs`, and each test, spec, and
skill page that names `cairn`, `cairn-dark`, `pennant`, or `pennant-dark` as a mode follows; `cairn` the product name stays. Fixture
themes keep their names. Both themes raise their versions (the version rule). The lay-in then writes
one `app.html` for both themes.

```text
Load `cairn-pass`. Build task themes-modes of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Fixed names | `node -p "['waymark','pennant'].map(t=>Object.values(require('./themes/'+t+'/cairn-theme.json').colorModes).join(',')).join(' ')"` | `cairn,cairn-dark pennant,pennant-dark` | `light,dark light,dark` |
| 2 | One `app.html` | `t=$(mktemp) && npm run theme:lay-in && cp examples/showcase/src/app.html "$t" && node scripts/theme/lay-in.mjs themes/pennant examples/showcase && cmp "$t" examples/showcase/src/app.html; npm run theme:lay-in` | differ at the regex line | exit 0 |
| 3 | Toggle | `examples/showcase/e2e/theme-toggle.spec.ts` passes in CI, expecting `dark` | expects `cairn-dark` | pass |
| 4 | Record | `ls docs/decisions/0009-*.md \| wc -l` | 0 | 1 |
| 5 | Guards | the test guard and the pixel guard | - | hold |
| 6 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 7 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 8 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | - | 0 |
| 9 | CI | `gh pr checks <n>` | - | exit 0 |
| 10 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-12-themes-spec.md --task themes-modes --dry-run` | - | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Give the site record a `theme` key

Name: themes-record
Tier: show
Files: `schema/cairn-site-1.schema.json`, `src/lib/site/**`, `src/lib/vite/**`, `src/types/**`, `examples/showcase/cairn-site.json`, `docs/admin/**`, `skills/**`, `src/tests/**`
Exempt: `src/tests/**`
Parent: themes-modes
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary`. Item 6. The schema gains an optional `theme`, a
lowercase id, read as `waymark` when absent, so no consumer must act. The plugin's record check fails with one line when the record names a theme the installed package
doesn't hold, a folder under its `src/lib/themes`. The showcase's record names `waymark`, and
`virtual:site-config` exports the key by name. The parent orders the chain; this task reads nothing
`themes-modes` writes.

```text
Load `cairn-pass`. Build task themes-record of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 6 | `node -e "const s=require('./schema/cairn-site-1.schema.json');process.exit(s.properties.theme?0:1)"`; `node -p "require('./examples/showcase/cairn-site.json').theme"` | exit 1; undefined | exit 0; `waymark` |
| 2 | Check | titles 'fails the build with one line when the record names a theme the package lacks', 'passes a record naming a theme the package holds' grep to 1 under src/tests | 0 | 1 each |
| 3 | Guards | the test guard and the pixel guard | - | hold |
| 4 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 5 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 6 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | - | 0 |
| 7 | CI | `gh pr checks <n>` | - | exit 0 |
| 8 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-12-themes-spec.md --task themes-record --dry-run` | - | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Retire the version-rise rule

Name: themes-rise
Tier: ask
Files: `scripts/catalog/version-rise*`, `scripts/checks/**`, `.github/workflows/test.yml`, `package.json`, `skills/**`, `src/tests/**`
Parent: none
Launch: Sonnet at medium

Minutes: 45, time clause 90. Risk class `runner`. Themes ship in the package, so a theme's version
loses its job. `version-rise.mjs`, its test, its registry row, its `package.json` script, and the
`test.yml` step go; the check-names base records it as retired; the two skill pages drop the rule.
`publish.mjs` still keys on a version until `themes-gallery-publish`, so a theme left in `themes/`
publishes nothing new.

```text
Load `cairn-pass`. Build task themes-rise of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Gone | `git grep -l "version-rise" -- . ':!docs/internal' ':!BACKLOG*' ':!CHANGELOG.md' ':!MIGRATION-NOTES.md' \| wc -l` | 12 | 1: `src/tests/unit/fixtures/check-names-base.json` |
| 2 | Check guard | the lost line is `check:version-rise`'s | 49 checks | 48 |
| 3 | Held file | `npx vitest run --project unit src/tests/unit/workflow-yaml.test.ts` | exit 0 | exit 0 |
| 4 | Before merge | `gh pr view <n> --json body --jq .body \| grep -c '^## Before merge'` | - | 1 |
| 5 | Guards | the test guard and the pixel guard | - | hold |
| 6 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 7 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 90 minutes.
```

### Point every reader of the showcase's `src/theme/` at the file it means

Name: themes-readers
Tier: ask
Files: `scripts/checks/**`, `scripts/lab/**`, `scripts/theme/**`, `examples/showcase/e2e/public-theme-equivalence.spec.ts`, `examples/showcase/e2e/site-visual.spec.ts`, `src/tests/**`
Parent: themes-root
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class `runner`. A preparatory refactor with no behavior change
(Fowler), so `themes-waymark` changes no reader. A reader of a theme's source files (its sheet, tokens,
or manifest) reads it through `themeDir(id)`. A reader of the site's Tailwind entry keeps
`src/theme/theme.css`, which stays as a shell (record 0010). Today both name the same bytes, because
the lay-in mirrors the theme. The readers are research section 2's: `check-invisible-craft.mjs:89-90`,
`reskin-fixture.mjs:33-34`, `build-tokens.test.mjs:224`, `public-theme-equivalence.spec.ts:44`, and
`site-visual.spec.ts:371` read source; `check-public-skill.mjs`, `check-public-scope.mjs:45-46`,
`check-audit-pack.mjs:43`, `check-rules.mjs:321`, and `src/lib/audit/config.ts`'s default read the
entry. The pull request gives each one's call. No `design.yml` command changes.

```text
Load `cairn-pass`. Build task themes-readers of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Source readers | `git grep -nE "examples/showcase/src/theme/(theme\.css\|tokens/)\|\.\./src/theme/theme\.css\|'src', 'theme', 'cairn-theme\.json'" -- scripts 'examples/showcase/e2e/*.spec.ts' \| wc -l` | 7 | 0 |
| 2 | No behavior | `npm run check:public-tokens && npm run test:reskin && npm run test:theme` | exit 0 | exit 0 |
| 3 | Guards | the test guard, the check guard, and the pixel guard | - | hold |
| 4 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 5 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Write `shellFor` and the script that writes the showcase's shells

Name: themes-shell
Tier: ask
Files: `src/lib/scaffold/**`, `scripts/build/write-shells.mjs`, `scripts/checks/**`, `package.json`, `examples/showcase/src/routes/**`, `docs/decisions/0010-themes-reach-a-site-through-shells.md`, `src/tests/**`
Parent: themes-record
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `runner`. Item 8's frame. `src/lib/scaffold/shell.ts` exports
`shellFor(route, record)` and its table of shells so far: the stock server re-exports already in the
showcase and the home page shell, which reads `record.theme`. `write-shells.mjs` writes each row's text
into a site folder from its `cairn-site.json`, importing from `dist`. `layers.json` gains `scaffold`
above `themes`. A test fails when a showcase file differs from its row, and a repeat run writes nothing.
Record 0010.

```text
Load `cairn-pass`. Build task themes-shell of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 8 frame | `ls src/lib/scaffold/shell.ts`; `npm run package && node scripts/build/write-shells.mjs examples/showcase && git status --short examples \| wc -l` | missing; - | path; 0 |
| 2 | One writer | titles 'fails when a showcase shell differs from shellFor', 'writes the theme the record names into the home shell' grep to 1 under src/tests | 0 | 1 each |
| 3 | Layer | `grep -c '"scaffold"' scripts/checks/layers.json` | 0 | 1 |
| 4 | Record | `ls docs/decisions/0010-*.md \| wc -l` | 0 | 1 |
| 5 | Untouched | `git diff --quiet <base>...HEAD -- 'examples/showcase/src/routes/(site)/preview' examples/showcase/src/routes/admin/signups examples/showcase/src/hooks.server.ts` | - | exit 0 |
| 6 | Guards | the test guard, the check guard, and the pixel guard | - | hold |
| 7 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 8 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Move Waymark into the package, and take the showcase off the lay-in

Name: themes-waymark
Tier: ask
Files: `themes/waymark/**`, `src/lib/themes/waymark/**`, `src/lib/stock/theme-toggle.ts`, `src/lib/scaffold/**`, `examples/showcase/src/theme/**`, `examples/showcase/package.json`, `examples/showcase/.prettierignore`, `examples/showcase/vite.config.ts`, `.gitignore`, `package.json`, `scripts/checks/**`, `scripts/build/**`, `scripts/theme/**`, `scripts/lab/**`, `scripts/catalog/**`, `examples/showcase/e2e/**`, `examples/showcase/scripts/**`, `skills/**`, `src/tests/**`
Parent: themes-shell
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `runner`; `standards:svelte-reviewer` and
`standards:daisyui-a11y-reviewer` read it. The walking skeleton, and mechanism 2's proof, done first.
`themes/waymark` moves into `src/lib/themes/waymark` with relative imports; the two wrappers go, and
the theme's tests move to `src/tests`. `SiteHeader` takes its toggle config from
`stock/theme-toggle`. The tarball ships no `screenshots/`. The showcase's `src/theme/` becomes
committed shells by record 0010, plus one per component a route still imports; `.gitignore:34` and
every `theme:lay-in` call go. `layTheme` writes the record's key and the shells for a theme under
`src/lib/themes`, and lays any other theme in. `themes-readers` has already pointed every other
reader at the theme root.

```text
Load `cairn-pass`. Build task themes-waymark of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Moved | `git ls-files themes/waymark \| wc -l`; `ls src/lib/themes/waymark/cairn-theme.json` | 38; missing | 0; path |
| 2 | No lay-in | `git grep -h "theme:lay-in" -- package.json examples/showcase/package.json scripts/checks \| wc -l`; `git check-ignore -q examples/showcase/src/theme/theme.css; echo $?` | 7; 0 | 0; 1 |
| 3 | Same CSS | the showcase's built CSS at `<base>` and `HEAD`, with `svelte-<hash>` classes normalized as `normalizeBuildNoise` does, compared and quoted | 17 assets; `theme.DCdhbSTZ.css` 90,935 bytes, `site.DGTF1Xcq.css` 1,772 bytes | equal |
| 4 | Shells | `npm run package && node scripts/build/write-shells.mjs examples/showcase && git status --short examples \| wc -l` | no script | 0 |
| 5 | Tarball | `npm pack --dry-run --ignore-scripts 2>&1 \| grep -c 'screenshots/'` | 0 (no theme folder ships) | 0 |
| 6 | Tools | `npm run test:theme && npm run test:catalog && npm run check:theme -- --catalog` | exit 0 | exit 0 |
| 7 | Guards | the test guard, the check guard, and the pixel guard, both suites | - | hold |
| 8 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 9 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Move Pennant into the package, and build the showcase under either theme by its key

Name: themes-pennant
Tier: ask
Files: `themes/**`, `src/lib/themes/pennant/**`, `src/lib/scaffold/**`, `scripts/checks/**`, `scripts/theme/**`, `scripts/catalog/**`, `examples/showcase/e2e/**`, `examples/showcase/playwright.config.ts`, `skills/**`, `src/tests/**`
Parent: themes-waymark
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `runner`; `standards:svelte-reviewer` and
`standards:daisyui-a11y-reviewer` read it. Pennant moves as Waymark did: its package-specifier
imports become relative, `home-split.test.ts`, `admin-link.test.ts`, and `check.test.mjs`'s imports of
its modules move to `src/tests`, and the top-level `themes/` folder goes. The Pennant server builds the
showcase copy by the record's key and `write-shells.mjs`, not the lay-in (item 3). If the catalog's
proving run goes red with `themes/` gone, `publish.mjs` lists themes through `roots.mjs`.

```text
Load `cairn-pass`. Build task themes-pennant of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 1 | `ls -d themes; ls -d src/lib/themes/waymark src/lib/themes/pennant` | present; pennant missing | fails; both |
| 2 | Item 3 | in a showcase copy, the build with `theme` set to each id and the shells written: `cmp` of the two `app.html`; each built home page's sheet links | - | exit 0; each links its own theme's sheet and not the other's |
| 3 | Pennant by key | `git grep -c "layIn\|layTheme" -- examples/showcase/playwright.config.ts examples/showcase/e2e` | 1 or more, after `themes-shots` | 0 |
| 4 | Tools | `npm run test:theme && npm run test:catalog && npm run check:theme -- --catalog` | exit 0 | exit 0 |
| 5 | Guards | the test guard, the check guard, and the pixel guard, both suites | - | hold |
| 6 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 7 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Draw the layout and the 404 from each theme's views

Name: themes-chrome
Tier: ask
Files: `src/lib/themes/**`, `src/lib/scaffold/**`, `scripts/checks/**`, `examples/showcase/src/routes/+layout.svelte`, `examples/showcase/src/routes/+error.svelte`, `examples/showcase/src/routes/(site)/+layout.svelte`, `examples/showcase/src/theme/**`, `examples/showcase/e2e/**`, `skills/**`, `src/tests/**`
Parent: themes-pennant
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`; `standards:svelte-reviewer` and
`standards:daisyui-a11y-reviewer` read it. Each theme gains `Layout.svelte` and `Error.svelte` from
the showcase's route markup. Each takes a typed `parts` prop naming `SiteHeader` and `SiteFooter` and
falls back to the parts the theme ships. The three route files become `shellFor`'s rows. #535's cause goes: a
theme now owns its 404. No page renders differently.

```text
Load `cairn-pass`. Build task themes-chrome of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Views | `ls src/lib/themes/{waymark,pennant}/{Layout,Error}.svelte \| wc -l` | 0 | 4 |
| 2 | Shells | `git grep -h "#theme/components" -- examples/showcase/src/routes/+error.svelte 'examples/showcase/src/routes/(site)/+layout.svelte' \| wc -l`; the shell test passes over the three new rows | 4; - | 0; pass |
| 3 | Parts | title 'renders a site header the parts prop supplies in place of the theme header' under src/tests | 0 | 1 |
| 4 | Item 2 parts | `npm run check:view-imports`; title 'fails when a part imports a file the package does not publish' | exit 0; 0 | exit 0; 1 |
| 5 | Guards | the test guard, the check guard, and the pixel guard, both suites | - | hold |
| 6 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 7 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Draw the home, entry, and archive pages from each theme's views

Name: themes-pages
Tier: ask
Files: `src/lib/themes/**`, `src/lib/scaffold/**`, `scripts/checks/**`, `examples/showcase/src/routes/(site)/+page.svelte`, `examples/showcase/src/routes/(site)/[...path]/+page.svelte`, `examples/showcase/src/routes/(site)/archive/[page]/+page.svelte`, `examples/showcase/src/theme/**`, `examples/showcase/e2e/**`, `skills/**`, `src/tests/**`
Parent: themes-chrome
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`; `standards:svelte-reviewer`,
`standards:daisyui-a11y-reviewer`, and `standards:visual-verifier` read it. Each theme gains
`Archive.svelte`, and Pennant gains `Home.svelte` from its `ArticleView`'s `home` branch, which then
goes. `Home`, `ArticleView`, and `Archive` take `parts` naming `EntryRow`. The three routes become
`shellFor`'s rows, and a test pins page two's Newer link (#586). The pixel guard allows only `pennant-visual` `home-*`, read against
`themes/pennant/screenshots/home-*.png` at `<base>`.

```text
Load `cairn-pass`. Build task themes-pages of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Views | `ls src/lib/themes/waymark/{Home,ArticleView,Archive}.svelte src/lib/themes/pennant/{Home,ArticleView,Archive}.svelte \| wc -l` | 3, after `themes-pennant` | 6 |
| 2 | Shells | `git grep -h "#theme/" -- 'examples/showcase/src/routes/(site)' \| wc -l` | 7 at `55c8ea0a6`; 3 after `themes-chrome` | 1 (`preview`) |
| 3 | Pennant's home | `standards:visual-verifier` on the new `home-*` baselines against the manifest screenshots | Waymark's front page | accept |
| 4 | Parts | title 'renders an entry row the parts prop supplies in place of the theme row' | 0 | 1 |
| 5 | #586 | title 'links Newer on archive page two to page one' under src/tests or the e2e suite | 0 | 1 |
| 6 | Guards | the test guard, the check guard, and the pixel guard | - | hold |
| 7 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 8 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Make the preview page a shell, and finish the shell table

Name: themes-preview
Tier: ask
Files: `examples/showcase/src/routes/(site)/preview/[[]token[]]/+page.svelte`, `examples/showcase/src/theme/**`, `src/lib/scaffold/**`, `scripts/checks/**`, `src/tests/**`
Parent: themes-pages
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `auth-data` (`**/preview/[token]/**`);
`standards:web-auth-security-reviewer` reads it, and the live admin smoke of `cairn-build` runs. The
preview page becomes `shellFor`'s row over `ArticleView` with `preview`, the server file untouched. The
component shells in `src/theme/` go, leaving record 0010's five. Item 8 holds over every shell.

```text
Load `cairn-pass`. Build task themes-preview of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 8 | `git grep -l "#theme/components" -- examples/showcase/src \| wc -l`; `ls examples/showcase/src/theme/components` | 1, after `themes-pages`; shells | 0; missing |
| 2 | Server kept | `git diff --quiet <base>...HEAD -- 'examples/showcase/src/routes/(site)/preview/[token]/+page.server.ts'` | - | exit 0 |
| 3 | Smoke | the live admin smoke passes; `preview.spec.ts` passes in CI | - | pass; pass |
| 4 | Guards | the test guard, the check guard, and the pixel guard, both suites | - | hold |
| 5 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 6 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Publish the catalog as a gallery of demos

Name: themes-gallery-publish
Tier: ask
Files: `scripts/catalog/**`, `schema/cairn-catalog-1.schema.json`, `.github/workflows/catalog.yml`, `.github/workflows/catalog-check.yml`, `scripts/checks/**`, `skills/**`, `docs/admin/**`, `src/tests/**`
Parent: themes-pennant
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `runner`, held files. Item 7. The catalog lists each theme
under `src/lib/themes` once, with its demo, card, screenshots, kinds, options, and fonts, and no
releases, and reads no manifest `version`, `engine`, or `notes`. `archive.mjs` and its tests go. Each run rebuilds every demo and card in place, and
`reference-check.mjs` checks them with `cache-control: no-cache` (#370's finding). `catalog.yml`
filters on `src/lib/themes/**`. `catalog-check.yml` changes only if `reference-check.mjs`'s flags do.
The archives in the bucket stay, unlisted; nothing deletes one.

```text
Load `cairn-pass`. Build task themes-gallery-publish of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | No archive | `ls scripts/catalog/archive.mjs`; `node -p "Object.keys(require('./schema/cairn-catalog-1.schema.json').\$defs).filter(k=>/release/i.test(k)).length"` | path; 2 | missing; 0 |
| 2 | Item 7 | the `catalog.yml` pull-request run on `catalog-proving` passes, quoted with its run URL | - | pass |
| 3 | Filter | `grep -c "src/lib/themes/\*\*" .github/workflows/catalog.yml`; `grep -c "'themes/\*\*'" .github/workflows/catalog.yml` | 0; 2 | 2; 0 |
| 4 | Before merge | `gh pr view <n> --json body --jq .body \| grep -c '^## Before merge'` | - | 1 |
| 5 | Guards | the test guard, the check guard, and the pixel guard | - | hold |
| 6 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 7 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Drop the manifest fields a gallery doesn't use

Name: themes-gallery-schema
Tier: show
Files: `schema/cairn-theme-1.schema.json`, `schema/cairn-theme-contract-1.json`, `src/lib/themes/*/cairn-theme.json`, `scripts/theme/**`, `scripts/catalog/**`, `examples/showcase/e2e/*.spec.ts`, `skills/**`, `src/tests/**`
Exempt: `src/tests/**`
Parent: themes-gallery-publish
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary`. The theme manifest drops `version`, `engine`,
`notes`, and `colorModes`, which record 0009 fixed and the gallery no longer reads.
`build-tokens.mjs` names the blocks `light` and `dark` itself, and the `engine-range` rule goes
(#480).

```text
Load `cairn-pass`. Build task themes-gallery-schema of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Fields | `node -p "const p=require('./schema/cairn-theme-1.schema.json').properties;['version','engine','notes','colorModes'].filter(k=>p[k]).length"` | 4 | 0 |
| 2 | Rule | `git grep -h "'engine-range'" -- scripts/theme \| wc -l` | 6 | 0 |
| 3 | Tools | `npm run test:theme && npm run check:theme -- --catalog` | exit 0 | exit 0 |
| 4 | Guards | the test guard and the pixel guard | - | hold |
| 5 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 6 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 7 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | - | 0 |
| 8 | CI | `gh pr checks <n>` | - | exit 0 |
| 9 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-12-themes-spec.md --task themes-gallery-schema --dry-run` | - | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Delete the lay-in and the generated theme names

Name: themes-tools
Tier: ask
Files: `scripts/theme/**`, `scripts/lab/**`, `scripts/build/**`, `scripts/checks/**`, `.github/workflows/design.yml`, `examples/showcase/e2e/**`, `examples/showcase/scripts/**`, `examples/showcase/src/app.html`, `package.json`, `skills/**`, `src/tests/**`
Parent: themes-gallery-schema
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `runner`. Item 5. `lay-in.mjs`, `theme-names.mjs`,
`strip-lay-in.mjs`, and their tests go, with `layTheme`'s lay-in branch, the app.html markers, and the
two `test:emit` entries. By mechanism 6, a test that laid a fixture theme in runs that theme's static
rules, or the same build rule on a package theme, and `test:theme-fixture` loses its `--theme-dir`
overlay. The viewer's interactive mode rebuilds the package on a theme edit instead of relaying a
folder. Drops #410, #488, and #415. In `design.yml` the `test:reskin` and `test:theme-fixture` steps
keep their commands, and the comment above the second changes. The pull request carries this
`## Before merge`, filled in:

````text
## Before merge

This pull request changes a held path. `git diff <base>...HEAD -- .github` follows in full, and it
replaces only the comment above `- run: npm run test:theme-fixture` with:

      # The second-theme fixture, both arms: the showcase built with the fixture stylesheet in place
      # of its theme entry, src/theme/theme.css, over Waymark's packaged views and read in Chromium,
      # and the emitted template built under Waymark and under the fixture with the planted sentinel
      # proving the engine stylesheet's @source line. It launches Chromium and installs the
      # template's registry dependencies, so it runs after the browser install and stays out of
      # check:close, the way test:reskin does.

```diff
<that diff>
```

Check: `grep -c 'run: npm run test:theme-fixture\|run: npm run test:reskin' .github/workflows/design.yml` prints 2, and then `gh pr checks <n>` exits 0.
````

```text
Load `cairn-pass`. Build task themes-tools of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 5 | `ls scripts/theme/lay-in.mjs scripts/theme/theme-names.mjs scripts/build/strip-lay-in.mjs 2>/dev/null \| wc -l` | 3 | 0 |
| 2 | No reader | `git grep -lE "lay-in\|layIn\|mirrorTheme\|theme-names\|cairn-theme-names" -- . ':!docs/internal' ':!BACKLOG*' ':!CHANGELOG.md' ':!MIGRATION-NOTES.md' \| wc -l` | 34 at `55c8ea0a6` | 0 |
| 3 | Tools | `npm run test:theme && npm run test:catalog && npm run check:theme -- --catalog && npm run test:theme-fixture` | exit 0 | exit 0 |
| 4 | Guards | the test guard, the check guard, and the pixel guard, both suites | - | hold |
| 5 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l`; `gh pr view <n> --json body --jq .body \| grep -cE '^## (Changelog\|Findings outside the task)$'` | -; - | 0; 2 |
| 6 | Before merge | `gh pr view <n> --json body --jq .body \| grep -c '^## Before merge'` | - | 1 |
| 7 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

## Launch

From the main checkout, with this spec and its research file on `main` under `Status: approved`,
start your chain session with `claude-as chain`. It runs the launch checks and the usage read, then
arms:

```text
/loop 15m Run one chain tick for docs/internal/plans/2026-12-12-themes-spec.md, by building-from-specs "Chains".
```

Pass a usage ceiling of 95 percent in the start prompt. `themes-shots` and `themes-rise` launch
at the first tick.

## Backlog edits and the closeout

After the last merge your session opens one closeout pull request. It writes each pull request's
`## Changelog` under `## Unreleased`, a `MIGRATION-NOTES.md` note for each `Consumers must:` line,
each `## Findings outside the task` to `BACKLOG.md`, the `.claude/**` lines that name a moved path or
a mode name, and these verdicts:

- Archive #410, #488, and #415 (dropped), #480 (its rule gone), and #535's structural half.
- Archive #586 once `themes-pages` builds its test.
- Reword to `src/lib/themes` paths: #535's restyle, #539, #534, #412, #584, #588, and #591; #539 and
  #534 lose their release trigger. Reword #589 to `src/lib/stock/sitemap.ts`, #531 to
  `src/lib/audit/config.ts`, #483 to `demo.mjs` as it stands, and #417's trigger to an outside theme
  author asking to run the viewer.
- Name #486 as already archived. Keep #388, #416, #481, #484, #533, #573, #574, and #585.

No full sweep is due.

## Calls Claude made

- The route's two passes become fourteen tasks, with the catalog's work after both moves, and the
  gallery publishing before the manifest drops the fields it read.
- Color modes are fixed names (record 0009), since the hook option waits on round `made-site`.
- Theme wiring outside routes goes through shells in `src/theme/` (record 0010), so an owner's file
  names no theme.
- `themes-rise` runs the first night, so no theme edit after the first sitting publishes an archive.
- `themes-waymark` is split: `themes-readers` points each reader of the showcase's `src/theme/` at the
  theme it reads first, with no behavior change. It runs beside the Show chain, so the Stops line
  orders its merge before `themes-shell`'s.
- A theme outside the package is a stylesheet swapped for the site's entry (mechanism 6); a fixture
  theme folder gets the static rules only, and `test:theme-fixture`'s `--theme-dir` overlay goes.
- `themes-record`'s parent is `themes-modes` only to keep the chain serial, so no task launches before
  a second dependency merges (#365).
- Pennant gains a home view, ending the Waymark front page it has drawn since #370.
- Screenshots stay out of the tarball; fonts ship.
- The record's `theme` key is optional, read as `waymark`, so no site must act.
- The views keep the stock loaders' untyped data (#369); typing it is a finding, not this round.
- `stock/tokens.css` keeps importing `prose.css` and `composition.css` (#367's question).
- `test.yml` and `design.yml` are held files this round, beside `catalog.yml`.
- #586's test rides `themes-pages`, since the archive view moves there. #584, #588, and #591 are
  reworded, not fixed, because each fix changes pixels a move must keep.
- #417 keeps Geoff's 2026-11-09 wish under a trigger that can still fire, rather than being dropped.
