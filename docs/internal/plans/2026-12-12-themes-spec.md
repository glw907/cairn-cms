# Approve round `themes`: Waymark and Pennant move into the package, and the catalog becomes a gallery

Status: approved 2026-12-12 (Geoff: "approved.")

This spec builds route round 7, `themes`, re-cut into seventeen tasks under the 90-minute cap: 1,240
planned minutes. Six are Show and eleven are Ask, because each move into `src/lib/themes` changes the
published surface under `scripts/checks/`. The first night after approval runs eight tasks, merging
three Ask tasks under your advance "Merge", and stops at `themes-waymark`. You merge at five sittings.
Approval covers the tasks and their tiers, two decision records, the departures, the closeout, and the
backlog edits. `2026-12-12-themes-research.md` holds the evidence, measured at `55c8ea0a6`.

## Rulings

Geoff's rulings for this round (2026-12-12): his advance "Merge" ("Yes on the advanced merge") covers
`themes-shots`, `themes-readers`, and `themes-shell`, each once it is ready by `chains.md` "A tick"
step 3 with no `## For Geoff`, merged by "Merging" steps 1 to 5 in chain order. Unlike 2026-12-10, it
covers `themes-shots`' `## Before merge`: the chain session applies that exact `e2e.yml` text and runs
its check before it merges. It merges `themes-shell` only after the other two have merged.

On 2026-12-13 Geoff extended the advance "Merge" ("Yes, extend the advange merge."). It now covers
`themes-waymark`, `themes-pennant`, `themes-chrome`, `themes-pages`, and `themes-404`, each once it is
ready by `chains.md` "A tick" step 3 with no `## For Geoff`, merged by "Merging" steps 1 to 5 in chain
order. Three Ask tasks stay outside it and wait for his sitting: `themes-preview`, which is `auth-data`;
`themes-gallery-publish`, which changes held files and the live catalog; and `themes-tools`, whose
`## Before merge` edits `design.yml`. The extension covers no `## Before merge` section.

On Pennant's 404 he ruled: "You can just create the 404 restyle after a research round of what makes a
good 404 page." No mockup is waited for. `themes-404` researches published 404-page practice, cites it,
and restyles Pennant's 404 from it in Pennant's tokens and voice.

## Intent

The route's outcome: "Waymark and Pennant are folders under `src/lib/themes`, each a set of views and
named parts over the stock loaders. The top-level `themes/` folder is gone." Goals: route acceptance
items 1 to 8, the fold #535, and the drops #410, #488, and #415, each assigned below. Non-goals: the
request hook, `siteFiles`, a published `scaffold` entry, and `sets/**` (round `made-site`); Survey;
#657; #674; `stock/tokens.css`'s imports of `prose.css` and `composition.css` (#367's question, kept);
a version bump; and a publish of the package.

The round fails, even green, if a test is loosened to pass, if a Waymark page renders differently, if
a Pennant page other than its home changes, or if an owner's file names a theme.

## Approaches

1. The route's two passes, 484 and 274 design minutes, each past the cap. Its cut can't stay green:
   `prepare` lays `themes/waymark` in at every `npm ci`, and `check:theme --catalog`, the viewer, the
   catalog, and the lab hard-code the folder, so no task can move a theme and leave its tools to a later
   one.
2. The pick: prep tasks first (one theme root for every tool and reader, fixed mode names, the
   record's key, `shellFor`, the Pennant suite), then one move per theme, then the views route by
   route, with the catalog's tasks once both themes are in. One serial chain would need ten sittings.

## When it goes wrong

- A task reaches its time clause. Its draft says what's left, and its children don't launch.
- `themes-waymark` finds that a site's Tailwind entry importing the packaged sheet builds different
  CSS. Its row 3 fails, and the task stops with the diff under `## For Geoff`.
- Moves ran long in round `stock` (133 to 280 minutes against 90). These carry about two thirds of
  `stock-theme`'s files and name their importers and checks in advance (research section 5).
- The theme and catalog suites take 20 minutes together (research section 11), and each move runs
  them about twice. That wait is inside the move tasks' 90 minutes, and it is their likeliest overrun.
- The Pennant suite adds a second showcase build to the e2e job, its most-failed step (19 reds in five
  days), so `themes-shots` raises the job's limit from 25 to 40 minutes.
- Usage reaches the ceiling, 95 percent of `Current week (all models)`. Running tasks finish and nothing
  launches. At round `stock`'s 32 minutes a point the round spends about 39 points, the first night
  about 16. No Fable is spent.

## Mechanisms and assumptions

1. daisyUI 5 accepts a theme named `light` or `dark` when built-ins are off (documented, "Themes";
   `stock/tokens.css:58` sets `themes: false`).
2. A site's Tailwind entry can import a packaged theme sheet that carries `@source "."` for the
   theme's components, as `admin-sources.css` does, and build the same CSS (assembled from documented
   pieces; unprobed). `themes-waymark` proves it first.
3. Vite resolves `?url` on a package specifier (documented, "Static Asset Handling").
4. `releaseDirs` returns `[]` for a missing folder (`publish.mjs:72`), so a theme that leaves `themes/`
   stops publishing quietly until `themes-gallery-publish`.
5. A workflow edit is quoted under `## Before merge` (the ci-split call, confirmed 2026-12-01). A
   `workflow_dispatch` run uses the workflow file on the dispatched branch (documented, GitHub Actions
   "Events that trigger workflows"), so a branch's `update_snapshots` run reads that branch's `e2e.yml`.
6. A theme outside the package is a stylesheet only. `test:theme-fixture` and `test:reskin` swap a
   sheet in for the site's entry, `src/theme/theme.css`, over the package theme's views. A fixture
   theme folder gets the static rules (manifest, tokens, paths, options); the rules that build a site
   run on package themes alone. `scope-verdict-361` puts outside themes out of scope.

## Departures

As in round `stock`, no task writes `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, or
`docs/STATUS.md`. Each pull request carries `## Changelog` and `## Findings outside the task`, and your
session writes them in the closeout. `check-backlog` failing on a placement this round made stale is
named under `## Findings outside the task` and doesn't hold the task (#361's `[conflict]`). Lines under
`.claude/**` that name a moved path wait for the closeout. Two departures from the route: the sign-up
page stays a showcase route, untouched (#371 kept it so), and `shellFor` stays internal until round
`made-site` publishes `scaffold`.

## Records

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
- **The test guard**: `git diff <base>...HEAD -- src/tests examples/showcase/e2e scripts src/lib/themes themes | grep -cE '^\+.*\.(skip|skipIf|runIf|todo|only|fails|fail|fixme)\b'`
  prints 0; a deleted test is one the section names or tests deleted code; a moved test keeps its count
  of `it(` and `test(`.
- **The check guard**: `node scripts/checks/run.mjs --list` at `HEAD` names every check it named at
  `<base>`, apart from those the section changes.
- **The pixel guard**: `git diff --name-only <base>...HEAD -- examples/showcase/e2e | grep -c -- '-snapshots/'`
  prints 0, apart from the baselines the section names, which the e2e workflow's `update_snapshots` run
  writes and `standards:visual-verifier` reads. `git diff <base>...HEAD -- examples/showcase/playwright.config.ts 'examples/showcase/e2e/*visual*.spec.ts' | grep -cE '^[-+].*(maxDiffPixel|threshold|mask|retries|toHaveScreenshot)'`
  prints 0, apart from the lines the section names. A visual test the CI run retried fails the item when the task's diff touches what its suite draws:
  `admin-visual.spec.ts` draws `src/lib/admin`, `src/lib/admin-toolkit`, and `src/lib/cairn-admin.css`, and
  every other visual spec draws `src/lib/themes`, `src/lib/stock`, `themes/`, and `examples/showcase/src`.
  A change to the retried test's spec or baselines also fails it. Any other retry is listed by test name
  under `## Findings outside the task`, and one green rerun of the failed job clears it (Geoff, 2026-12-12).
- **The owner-file guard**: `git grep -nE "themes/(waymark|pennant)|cairn-cms/themes/" -- examples/showcase/src/site examples/showcase/src/content examples/showcase/cairn-site.json | wc -l`
  prints 0 (today 0).
- **The revert proof**: a row marked "(revert proof)" holds only when its test fails with its subject
  reverted or stubbed. The pull request quotes one such run per row, restoring the file by copy.
- **The importer rule**: a task that moves or deletes a file runs research section 2's searches for its
  paths at `<base>` and lists each hit as changed or dismissed in the pull request.
- **The engine-check rule**: a file moved into `src/lib` meets `check:errors`, `check:self-use`,
  `check:idioms`, `check:leaks`, `check:tiers`, `check:comments`, `check:surface`, and
  `check:view-imports`. Every new export carries a tier tag and a doc comment, and a renamed re-export
  gets its `check-self-use` row.
- **The slot rule**: a task that adds a registry row takes the next free slot on `main` at `<base>`.
- A Show task changes only its `Files:`. An Ask task lists any other path under `## Decisions`.
- Words a person reads go through `register-check`. Each pull request's opening follows
  `~/.claude/docs/voice/written-for-people.md`.

Rows every table names by these words:

- **Files**: `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md docs/STATUS.md | wc -l`
  prints 0, and `gh pr view <n> --json body --jq .body | grep -A2 -E '^## (Changelog|Findings outside the task)$' | grep -cvE '^(## |--|\s*$)'`
  prints 2 or more.
- **Review**: `gh pr view <n> --json body --jq .body | grep -o 'task-score {.*}' | cut -c12- | node -e "const s=JSON.parse(require('fs').readFileSync(0,'utf8'));process.exit(s.verdict==='accept'&&s.reviewedSha===process.argv[1]?0:1)" "$(git rev-parse HEAD)"`
  exits 0.
- **Before merge**: the body holds `## Before merge`, a `diff` fence equal to
  `git diff <base>...HEAD -- .github`, and the section's check line.
- **Body**: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0.
- **CI**: `gh pr checks <n>` exits 0.
- **Show**: `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-12-themes-spec.md --task <name> --dry-run`
  passes review, body, files, size, and current. It runs last.
- **Guards**: the test, pixel, and owner-file guards hold, and the check guard where the table says so.

## Tasks

Stops (amended 2026-12-13 by the extended "Merge"): the Show tasks `themes-rise`, `themes-root`,
`themes-modes`, and `themes-record` merge in turn as each passes. Your advance "Merge" takes
`themes-shots`, `themes-readers`, and last `themes-shell`, then `themes-waymark`, `themes-pennant`,
`themes-chrome`, `themes-pages`, and `themes-404`, each as it is ready. `themes-gallery-index` (Show)
merges itself once `themes-pennant` has merged. Three wait for your sitting: `themes-gallery-publish`,
which `themes-gallery-schema` (Show) and then `themes-tools` wait on; `themes-tools`; and
`themes-preview`, which waits on `themes-pages`. A task that isn't ready waits for you, and its children
with it.

### Narrow the version-rise rule to sets

Name: themes-rise
Tier: show
Files: `scripts/catalog/version-rise.mjs`, `scripts/catalog/version-rise.test.mjs`, `skills/**`
Parent: none
Launch: Sonnet at medium

Minutes: 35, time clause 70. Risk class `ordinary`. Themes ship in the package, so a theme's version
loses its job; sets keep theirs until round `made-site`. `version-rise.mjs` diffs and reads `sets`
alone, and the two skill pages drop the rule for themes. The registry row, the script, and the
`test.yml` step stay, so no held file changes. No later task raises a theme version.

```text
Load `cairn-pass`. Build task themes-rise of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Sets only | `grep -c "themes" scripts/catalog/version-rise.mjs` | 3 | 0 |
| 2 | Behavior | titles 'passes a theme folder change with no version rise', 'fails a set change with no version rise' (revert proof) | 0 | 1 each |
| 3 | Guards, Files, Review, Body, CI, Show | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 70 minutes.
```

### Give every theme tool one way to find and lay a theme

Name: themes-root
Tier: show
Files: `scripts/theme/**`, `scripts/catalog/**`, `scripts/lab/**`, `scripts/build/bake-template.test.mjs`, `examples/showcase/e2e/home-fixture.ts`, `examples/showcase/scripts/**`, `package.json`
Parent: themes-rise
Launch: Sonnet at medium

Minutes: 50, time clause 100. Risk class `ordinary`. A preparatory refactor with no behavior change
(Fowler). `scripts/theme/roots.mjs` exports `themeDir(id)`, `themeIds()`, and `layTheme(siteDir, id)`,
which today calls `layIn(themeDir(id), siteDir)`. Every caller in research section 2's first two rows
goes through them, so each move changes one function. `publish.mjs` keeps its `themes` literal by
mechanism 4.

```text
Load `cairn-pass`. Build task themes-root of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | One root | `git grep -lE "themes/(waymark\|pennant)" -- scripts/theme scripts/catalog scripts/lab scripts/build 'examples/showcase/e2e/*.ts' examples/showcase/scripts package.json ':!scripts/theme/roots.mjs' ':!scripts/catalog/publish.test.mjs' \| wc -l`; `git grep -nE "join\((ROOT\|root), 'themes'\)" -- scripts/theme scripts/lab \| wc -l` | 16; 2 (`check.mjs:80`, `viewer/site.mjs:45`) | 0; 0 |
| 2 | No behavior | `npm run test:theme && npm run test:catalog && npm run check:theme -- --catalog \| grep -cE '^check:theme: (waymark\|pennant) pass$'` | exit 0, 2 | exit 0, 2 |
| 3 | Guards, Files, Review, Body, CI, Show | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 100 minutes.
```

### Name every theme's color modes `light` and `dark`

Name: themes-modes
Tier: show
Files: `themes/**`, `scripts/theme/**`, `scripts/lab/**`, `scripts/catalog/archive.test.mjs`, `src/tests/unit/audit/rules/theme-contrast.test.ts`, `examples/showcase/e2e/*.spec.ts`, `examples/showcase/e2e/fixtures/home-golden/**`, `examples/showcase/src/app.html`, `skills/**`, `docs/decisions/0009-fixed-color-mode-names.md`
Exempt: `themes/*/tokens/tokens.css`, `examples/showcase/e2e/fixtures/home-golden/**`
Parent: themes-root
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary`. Record 0009. Both manifests' `colorModes` read
`light` and `dark`, the token sheets are rebuilt with `build-tokens.mjs`, and the lab fixture's
blocks take the same names. Each test, spec, and skill page that names `cairn`, `cairn-dark`,
`pennant`, or `pennant-dark` as a mode follows; `cairn` the product name stays. Other fixture themes
keep their names. The lay-in then writes one `app.html` for both themes.

```text
Load `cairn-pass`. Build task themes-modes of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Fixed names | `node -p "['waymark','pennant'].map(t=>Object.values(require('./themes/'+t+'/cairn-theme.json').colorModes).join(',')).join(' ')"` | `cairn,cairn-dark pennant,pennant-dark` | `light,dark light,dark` |
| 2 | One `app.html` | `t=$(mktemp); npm run theme:lay-in && cp examples/showcase/src/app.html "$t" && node scripts/theme/lay-in.mjs themes/pennant examples/showcase && cmp "$t" examples/showcase/src/app.html; r=$?; npm run theme:lay-in; echo "cmp $r"` | `cmp 1` (byte 998, line 17) | `cmp 0` |
| 3 | Toggle | `examples/showcase/e2e/theme-toggle.spec.ts` passes in CI, expecting `dark`, with no retry | expects `cairn-dark` | pass |
| 4 | Record | `ls docs/decisions/0009-*.md \| wc -l` | 0 | 1 |
| 5 | Guards, Files, Review, Body, CI, Show | the named rows | - | hold |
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
lowercase id, read as `waymark` when absent, so no consumer must act. The plugin's record check fails
with one line when the record names a theme the installed package doesn't hold, a folder under its
`src/lib/themes`. The showcase's record names `waymark`, and `virtual:site-config` exports the key by
name. The parent orders the chain; this task reads nothing `themes-modes` writes.

```text
Load `cairn-pass`. Build task themes-record of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 6 | `node -p "const t=require('./schema/cairn-site-1.schema.json').properties.theme;t&&t.type+' '+t.pattern"`; `node -p "require('./examples/showcase/cairn-site.json').theme"` | `undefined`; `undefined` | `string` and a lowercase-id pattern; `waymark` |
| 2 | Check | with `theme` set to `nope` in a copy of `cairn-site.json`, `npm --prefix examples/showcase run build` exits non-zero with one line naming `theme` and `nope`; record restored, the build exits 0 | builds | fails, then passes |
| 3 | Tests | titles 'fails the build when the record names a theme the package lacks', 'passes a record with no theme key' (revert proof) | 0 | 1 each |
| 4 | Guards, Files, Review, Body, CI, Show | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Record Pennant's pages as a second baseline suite

Name: themes-shots
Tier: ask
Files: `examples/showcase/e2e/pennant-visual.spec.ts`, `examples/showcase/e2e/pennant-visual.spec.ts-snapshots/**`, `examples/showcase/playwright.config.ts`, `.github/workflows/e2e.yml`
Parent: themes-root
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `runner`, held file. Item 4's first half. A second Playwright
server builds a showcase copy with `layTheme(copy, 'pennant')`, and `pennant-visual.spec.ts` captures
home, article, archive page two, and the 404 at the five widths in both modes. The home baselines
show Waymark's front page in Pennant's chrome, the state since #370 (research section 1);
`themes-pages` re-records them. The pull request carries this `## Before merge`, filled in:

````text
## Before merge

This pull request changes a held path. `git diff <base>...HEAD -- .github` follows in full. It sets
the `e2e` job's `timeout-minutes: 25` to `timeout-minutes: 40`, adds `e2e/pennant-visual.spec.ts` to
the regenerate step's spec list, says "all three visual specs" in that step's comment, and makes the
commit step read:

          git add examples/showcase/e2e/admin-visual.spec.ts-snapshots/ examples/showcase/e2e/site-visual.spec.ts-snapshots/ examples/showcase/e2e/pennant-visual.spec.ts-snapshots/
          if git diff --staged --quiet; then
            echo "No baseline changes to commit."
          else
            git commit -m "chore(e2e): regenerate the admin-visual, site-visual, and pennant-visual baselines"

```diff
<that diff>
```

Check: `grep -c 'pennant-visual' .github/workflows/e2e.yml` prints 3, and then `gh pr checks <n>` exits 0.
````

```text
Load `cairn-pass`. Build task themes-shots of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 4 suite | `ls examples/showcase/e2e/pennant-visual.spec.ts-snapshots \| grep -c 'linux.png$'`; the same list with `-(light\|dark)-[0-9]+-linux.png` cut, sorted and unique | 0; none | 40; `pennant-archive2 pennant-article pennant-error404 pennant-home` |
| 2 | It is Pennant | `grep -l big-shoulders-display` over the Pennant copy's built CSS, and over the showcase's; `standards:visual-verifier` on the 1440 light home against `themes/pennant/screenshots/home-light.png`, chrome only | - | 1 file, 0 files; accept |
| 3 | Before merge, Guards, Files, CI | the named rows; the pixel guard allows only the new folder and the new spec's lines | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Point every reader of the showcase's `src/theme/` at the file it means

Name: themes-readers
Tier: ask
Files: `scripts/checks/**`, `scripts/lab/**`, `scripts/theme/**`, `examples/showcase/e2e/public-theme-equivalence.spec.ts`, `examples/showcase/e2e/site-visual.spec.ts`, `src/tests/**`
Parent: themes-root
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class `runner`. A preparatory refactor with no behavior change
(Fowler), so `themes-waymark` changes no reader. A reader of a theme's source files (its sheet,
tokens, or manifest) reads them through `themeDir(id)`. A reader of the site's Tailwind entry keeps
`src/theme/theme.css`, which stays as a shell (record 0010). Today both name the same bytes, because
the lay-in mirrors the theme. Source readers: `check-invisible-craft.mjs:89-90`,
`reskin-fixture.mjs:33-34`, `build-tokens.test.mjs:224`, `public-theme-equivalence.spec.ts:44`, and
`site-visual.spec.ts:371`. Entry readers: `check-public-skill.mjs`, `check-public-scope.mjs:45-46`,
`check-audit-pack.mjs:43`, `check-rules.mjs:321`, and `src/lib/audit/config.ts`'s default. No
`design.yml` command changes.

```text
Load `cairn-pass`. Build task themes-readers of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Source readers | `git grep -nE "examples/showcase/src/theme/(theme\\.css\|tokens/)\|\\.\\./src/theme/theme\\.css\|'src', 'theme', 'cairn-theme\\.json'" -- scripts 'examples/showcase/e2e/*.spec.ts' \| wc -l`; `git grep -l "themeDir(" -- scripts/checks/check-invisible-craft.mjs scripts/lab/reskin-fixture.mjs scripts/theme/build-tokens.test.mjs examples/showcase/e2e/public-theme-equivalence.spec.ts examples/showcase/e2e/site-visual.spec.ts \| wc -l` | 7; 0 | 0; 5 |
| 2 | No behavior | the output of `npm run check:invisible-craft`, `npm run check:public-scope`, `npm run check:audit-pack`, and `npm run test:reskin` at `<base>` and `HEAD`, diffed | each exits 0 | each exits 0; no diff |
| 3 | Guards (with the check guard), Files, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Write `shellFor` and the script that writes the showcase's shells

Name: themes-shell
Tier: ask
Files: `src/lib/scaffold/**`, `scripts/build/write-shells.mjs`, `scripts/checks/**`, `package.json`, `examples/showcase/src/routes/**`, `docs/decisions/0010-themes-reach-a-site-through-shells.md`, `src/tests/**`
Parent: themes-record
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `runner`. Item 8's frame, internal to the package.
`src/lib/scaffold/shell.ts` exports `shellFor(route, record)` over a table of shells so far: the
stock server re-exports already in the showcase, and the home page shell. Views come from a per-theme
table; Pennant's home row names Waymark's `Home.svelte` until `themes-pages` switches it. No row
writes under `src/theme/`, which the lay-in still owns. `write-shells.mjs` writes each row into a site
from its `cairn-site.json`, importing from `dist`, and `--check` exits 1 on any difference.
`layers.json` gains `scaffold` above `themes`. Record 0010.

```text
Load `cairn-pass`. Build task themes-shell of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 8 frame | `npm run package && node scripts/build/write-shells.mjs examples/showcase --check; echo $?`; the same after appending a blank line to `(site)/+page.svelte`, then restored | no script | `0`; `1` |
| 2 | Tests | titles 'writes the view the theme table names into the home shell', 'names Waymark's home view for Pennant until Pennant has one', 'writes no file under src/theme' (revert proof) | 0 | 1 each |
| 3 | Layer | `grep -c '"scaffold"' scripts/checks/layers.json`; title 'fails when a lower layer imports scaffold' (revert proof) | 0; 0 | 1; 1 |
| 4 | Untouched | `git diff --quiet <base>...HEAD -- ':(literal)examples/showcase/src/routes/(site)/preview' examples/showcase/src/routes/admin/signups examples/showcase/src/hooks.server.ts` | - | exit 0 |
| 5 | Record | `ls docs/decisions/0010-*.md \| wc -l` | 0 | 1 |
| 6 | Guards (with the check guard), Files, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Move Waymark into the package, and take the showcase off the lay-in

Name: themes-waymark
Tier: ask
Files: `themes/waymark/**`, `src/lib/themes/waymark/**`, `src/lib/stock/theme-toggle.ts`, `src/lib/scaffold/**`, `examples/showcase/src/theme/**`, `examples/showcase/package.json`, `examples/showcase/.prettierignore`, `examples/showcase/vite.config.ts`, `.gitignore`, `package.json`, `scripts/checks/**`, `scripts/build/**`, `scripts/theme/**`, `scripts/lab/**`, `scripts/catalog/**`, `examples/showcase/e2e/**`, `examples/showcase/scripts/**`, `skills/**`, `src/tests/**`
Parent: themes-shell
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `runner`; `standards:svelte-reviewer` and
`standards:daisyui-a11y-reviewer` read it. The walking skeleton, with mechanism 2's proof first.
`themes/waymark` moves into `src/lib/themes/waymark` with relative imports; the two wrappers go, and
the theme's test moves to `src/tests`. `SiteHeader` takes its toggle config from
`stock/theme-toggle`. `screenshots/` moves too, and `files` negates it under both `src/lib/themes`
and `dist/themes`. `shellFor` gains Waymark's `src/theme/` rows: record 0010's five, plus one per
component a route still imports. `.gitignore:34`, every `theme:lay-in` call, and the copy's lay-in in
`theme-fixture-copy.mjs:97` go. `layTheme` writes the record's key and the shells for a theme under
`src/lib/themes`, and lays any other theme in.

```text
Load `cairn-pass`. Build task themes-waymark of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Moved | `git ls-files themes/waymark \| wc -l`; `git ls-files src/lib/themes/waymark \| wc -l`; `ls src/lib/themes/waymark/{cairn-theme.json,SiteHeader.svelte,SiteFooter.svelte,theme.css} \| wc -l` | 38; 4; 0 | 0; 39; 4 |
| 2 | No lay-in | `git grep -h "theme:lay-in" -- package.json examples/showcase/package.json scripts/checks \| wc -l`; `git ls-files examples/showcase/src/theme \| wc -l` | 7; 0 | 0; 5 or more |
| 3 | Same CSS | every CSS asset of the showcase build at `<base>` and `HEAD`, with `svelte-<hash>` classes normalized as `normalizeBuildNoise` does, diffed | 17 assets; `theme.DCdhbSTZ.css` 90,935 bytes | no diff |
| 4 | Shells | `npm run package && node scripts/build/write-shells.mjs examples/showcase --check; echo $?` | no script | `0` |
| 5 | Tarball | `npm pack --dry-run --ignore-scripts > p.log 2>&1; grep -c 'screenshots/' p.log; grep -c 'themes/waymark/fonts/' p.log` | 0; 0 | 0; 1 or more |
| 6 | Tools | `npm run test:theme && npm run test:catalog && npm run check:theme -- --catalog \| grep -cE '^check:theme: (waymark\|pennant) pass$'` | exit 0, 2 | exit 0, 2 |
| 7 | Guards (with the check guard, both suites), Files, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Move Pennant into the package, and build the showcase under either theme by its key

Name: themes-pennant
Tier: ask
Files: `themes/**`, `src/lib/themes/pennant/**`, `src/lib/scaffold/**`, `scripts/checks/**`, `scripts/theme/**`, `scripts/catalog/**`, `scripts/lab/**`, `examples/showcase/e2e/**`, `examples/showcase/playwright.config.ts`, `package.json`, `skills/**`, `src/tests/**`
Parent: themes-waymark
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `runner`; `standards:svelte-reviewer` and
`standards:daisyui-a11y-reviewer` read it. Pennant moves as Waymark did: its package-specifier
imports become relative, `home-split.test.ts`, `admin-link.test.ts`, and `check.test.mjs`'s imports of
its modules move to `src/tests`, and the top-level `themes/` folder goes. `shellFor` gains Pennant's
`src/theme/` rows. The Pennant server builds its copy by the record's key and `write-shells.mjs`
(item 3). If the catalog's proving run goes red with `themes/` gone, `publish.mjs` lists themes
through `roots.mjs`.

```text
Load `cairn-pass`. Build task themes-pennant of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 1 | `ls -d themes; ls -d src/lib/themes/waymark src/lib/themes/pennant` | present; pennant missing | fails; both |
| 2 | Item 3 | two showcase copies, `theme` set to each id and shells written, each built: `cmp` of the two `app.html`; in each built home page, the sheet its `<link>` names, grepped for `big-shoulders-display` (Pennant's face) and `figtree` (Waymark's) | - | exit 0; Pennant's sheet holds only the first, Waymark's only the second |
| 3 | Pennant by key | `git grep -h "layIn\|layTheme" -- examples/showcase/playwright.config.ts examples/showcase/e2e scripts/lab/theme-fixture-copy.mjs \| wc -l` | 1 or more, after `themes-shots` | 0 |
| 4 | Tools | `npm run test:theme && npm run test:catalog && npm run check:theme -- --catalog \| grep -cE '^check:theme: (waymark\|pennant) pass$'` | exit 0, 2 | exit 0, 2 |
| 5 | Guards (with the check guard, both suites), Files, CI | the named rows | - | hold |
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
falls back to the parts the theme ships. A view imports no sheet: the layout and error shells keep
their `#theme/*.css?url` imports and pass the hrefs as props (record 0010). The three route files
become `shellFor`'s rows for both themes. #535's cause goes: a theme now owns its 404. No page renders
differently.

```text
Load `cairn-pass`. Build task themes-chrome of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Views | `ls src/lib/themes/{waymark,pennant}/{Layout,Error}.svelte \| wc -l`; `git grep -h "\\.css" -- 'src/lib/themes/*/Layout.svelte' 'src/lib/themes/*/Error.svelte' \| wc -l` | 0; - | 4; 0 |
| 2 | Shells | `git grep -h "#theme/components" -- examples/showcase/src/routes \| wc -l`; `node scripts/build/write-shells.mjs examples/showcase --check; echo $?` with `theme` set to each id in a copy | 7; - | 3; `0` each |
| 3 | Parts | title 'renders a site header the parts prop supplies in place of the theme header' (revert proof) | 0 | 1 |
| 4 | Item 2 parts | `npm run check:view-imports`; title 'fails when a part imports a file the package does not publish' (revert proof) | exit 0; 0 | exit 0; 1 |
| 5 | Guards (with the check guard, both suites), Files, CI | the named rows | - | hold |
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
goes; Pennant's home row in `shellFor` names it. `Home`, `ArticleView`, and `Archive` take `parts`
naming `EntryRow`. The three routes become `shellFor`'s rows, and a test pins page two's Newer link
(#586). The pixel guard allows only `pennant-visual`'s `pennant-home-*`.

```text
Load `cairn-pass`. Build task themes-pages of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Views | `ls src/lib/themes/{waymark,pennant}/{Home,ArticleView,Archive}.svelte \| wc -l` | 3, after `themes-pennant` | 6 |
| 2 | Shells | `git grep -h "#theme/components" -- examples/showcase/src/routes \| wc -l` | 7; 3 after `themes-chrome` | 1 (`preview`) |
| 3 | Pennant's home | `standards:visual-verifier` on the new `pennant-home-*` baselines against `src/lib/themes/pennant/screenshots/home-{light,dark,mobile}.png` at `<base>`; `git diff --name-only <base>...HEAD -- examples/showcase/e2e \| grep -- '-snapshots/' \| grep -cv 'pennant-home-'` | Waymark's front page | accept; 0 |
| 4 | Parts | title 'renders an entry row the parts prop supplies in place of the theme row' (revert proof) | 0 | 1 |
| 5 | #586 | title 'links Newer on archive page two to page one' (revert proof) | 0 | 1 |
| 6 | Guards (with the check guard), Files, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Restyle Pennant's 404 from published practice

Name: themes-404
Tier: ask
Files: `src/lib/themes/pennant/**`, `scripts/checks/**`, `examples/showcase/e2e/pennant-visual.spec.ts-snapshots/**`, `src/tests/**`
Parent: themes-chrome
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class `ordinary`; `standards:svelte-reviewer`,
`standards:daisyui-a11y-reviewer`, and `standards:visual-verifier` read it. Geoff's ruling of
2026-12-12, and #535's restyle. The task first reads published 404-page practice, at least the GOV.UK
Design System's "Page not found pages" pattern and Nielsen Norman Group's guidance on error pages, and
writes what it takes from each under `## Research` with its URL. Pennant's `Error.svelte` then follows
those points in Pennant's tokens, faces, and voice. The words go through `register-check`. A
full-page render at 320, 390, 768, 1440, and 2560 is read by the task's main loop, not a subagent, and the pixel
guard allows only `pennant-visual`'s `pennant-error404-*`.

```text
Load `cairn-pass`. Build task themes-404 of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Research | `gh pr view <n> --json body --jq .body \| awk '/^## Research$/{p=1;next} /^## /{p=0} p' \| grep -oE 'https://[^ )]+' \| sort -u \| wc -l`, with one URL under `design-system.service.gov.uk` and one under `nngroup.com` | - | 2 or more |
| 2 | Five renders | the five full-page light renders of Pennant's 404, one per width, linked in the pull request | - | 5 |
| 3 | Graded | `standards:visual-verifier` on the five renders against the `## Research` points and Pennant's home baselines | - | accept |
| 4 | Only Pennant's 404 | `git diff --name-only <base>...HEAD -- examples/showcase/e2e \| grep -- '-snapshots/' \| grep -c 'pennant-error404-'`; the same with `grep -cv 'pennant-error404-'` | 0; 0 | 10; 0 |
| 5 | Copy | `register-check` on the page's words, quoted in the pull request | - | clean |
| 6 | Guards, Files, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Make the preview page a shell, and finish the shell table

Name: themes-preview
Tier: ask
Files: `examples/showcase/src/routes/(site)/preview/[[]token[]]/+page.svelte`, `examples/showcase/src/theme/**`, `src/lib/scaffold/**`, `scripts/checks/**`, `src/tests/**`
Parent: themes-pages
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `auth-data` (`**/preview/[token]/**`);
`standards:web-auth-security-reviewer` reads it, and the live admin smoke of `cairn-build` runs. The
preview page becomes `shellFor`'s row over `ArticleView` with `preview`, the server file untouched.
The component rows and shells go, leaving record 0010's five per theme. Item 8 holds over every shell.

```text
Load `cairn-pass`. Build task themes-preview of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 8 | `git grep -h "#theme/components" -- examples/showcase/src \| wc -l`; `git ls-files examples/showcase/src/theme/components \| wc -l`; `node scripts/build/write-shells.mjs examples/showcase --check; echo $?` | 1, after `themes-pages`; 1 or more; `0` | 0; 0; `0` |
| 2 | Server kept | `git diff --quiet <base>...HEAD -- ':(literal)examples/showcase/src/routes/(site)/preview/[token]/+page.server.ts'; echo $?` | - | `0` |
| 3 | Smoke | the live admin smoke passes; `preview.spec.ts` passes in CI with no retry | - | pass; pass |
| 4 | Guards (with the check guard, both suites), Files, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Give the catalog index a gallery shape that reads the old one

Name: themes-gallery-index
Tier: show
Files: `schema/cairn-catalog-1.schema.json`, `scripts/catalog/index.mjs`, `scripts/catalog/index.test.mjs`, `scripts/catalog/publish.mjs`, `scripts/catalog/publish.test.mjs`, `scripts/catalog/fixtures/**`, `src/tests/**`
Exempt: `scripts/catalog/fixtures/**`, `src/tests/**`
Parent: themes-pennant
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. The index's shape and bucket paths may change,
since nothing reads the catalog yet (`docs/STATUS.md`). A theme entry lists each theme once, with its
demo, card, screenshots, kinds, options, fonts, and a `source` digest of its folder, and no releases.
Sets keep `release` and their releases until round `made-site`. `readIndex` accepts the old shape:
its theme entries are dropped and rewritten on the first publish, and its sets carry forward. Until
`themes-gallery-publish`, no theme is listed for publishing (mechanism 4), so this merge's run on
`main` publishes nothing.

```text
Load `cairn-pass`. Build task themes-gallery-index of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Shape | `node -p "const d=require('./schema/cairn-catalog-1.schema.json').\$defs;['themeRelease','release'].map(k=>k in d).join(' ')"` | `true true` | `false true` |
| 2 | Old index | titles 'reads a release-shaped index and keeps its sets', 'drops a release-shaped theme entry on the next publish' (revert proof), over a fixture copied from the live `index.json` | 0 | 1 each |
| 3 | Guards, Files, Review, Body, CI, Show | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Publish the catalog as a gallery of demos

Name: themes-gallery-publish
Tier: ask
Files: `scripts/catalog/**`, `scripts/theme/check-rules.mjs`, `.github/workflows/catalog.yml`, `.github/workflows/catalog-check.yml`, `scripts/checks/**`, `skills/**`, `docs/admin/**`, `src/tests/**`
Parent: themes-gallery-index
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `runner`, held files. Item 7. `publish.mjs` lists the themes
under `src/lib/themes` and publishes each whose `source` digest differs from the index's: its demo
and card are rebuilt in place, and a second run with nothing changed prints `catalog: nothing to
publish`. `buildThemeArchive` and its tests go; set archives stay. `reference-check.mjs` reads with
`cache-control: no-cache` (#370's finding) and checks no theme version history. `catalog.yml` filters
on `src/lib/themes/**`; `catalog-check.yml` changes only if `reference-check.mjs`'s flags do. The
archives in the bucket stay, unlisted; nothing deletes one. The pull request carries `## Before merge`
as the named row says, with the check `grep -c "src/lib/themes/\*\*" .github/workflows/catalog.yml`
printing 2, then `gh pr checks <n>` exiting 0.

```text
Load `cairn-pass`. Build task themes-gallery-publish of docs/internal/plans/2026-12-12-themes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | No theme archive | `git grep -c "buildThemeArchive" -- scripts \| wc -l`; `git grep -l "buildSetArchive" -- scripts/catalog/archive.mjs \| wc -l` | 4; 1 | 0; 1 |
| 2 | Item 7 | the `catalog.yml` pull-request run on `catalog-proving` passes, quoted with its URL; its log's second publish prints `catalog: nothing to publish`; its `index.json` lists `waymark` and `pennant`, each with a `demo` answering 200 | - | pass; printed; both |
| 3 | Filter | `grep -c "src/lib/themes/\*\*" .github/workflows/catalog.yml`; `grep -c "'themes/\*\*'" .github/workflows/catalog.yml` | 0; 2 | 2; 0 |
| 4 | Before merge, Guards (with the check guard), Files, CI | the named rows | - | hold |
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
| 1 | Fields | `node -p "const p=require('./schema/cairn-theme-1.schema.json').properties;['version','engine','notes','colorModes'].filter(k=>p[k]).length"`; `node -p "['waymark','pennant'].map(t=>Object.keys(require('./src/lib/themes/'+t+'/cairn-theme.json')).filter(k=>['version','engine','notes','colorModes'].includes(k)).length).join(' ')"` | 4; after `themes-pennant`, `4 4` | 0; `0 0` |
| 2 | Rule | `git grep -hF engine-range -- scripts/theme \| wc -l` | 8 | 0 |
| 3 | Tools | `npm run test:theme && npm run test:catalog && npm run check:theme -- --catalog \| grep -cE '^check:theme: (waymark\|pennant) pass$'` | exit 0, 2 | exit 0, 2 |
| 4 | Guards, Files, Review, Body, CI, Show | the named rows | - | hold |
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
| 2 | No reader | `git grep -lE "lay-in\|layIn\|mirrorTheme\|theme-names\|cairn-theme-names" -- . ':!docs/internal' ':!docs/decisions' ':!BACKLOG*' ':!CHANGELOG.md' ':!MIGRATION-NOTES.md' \| wc -l` | 34 | 0 |
| 3 | Tools | `npm run test:theme && npm run test:catalog && npm run test:theme-fixture && npm run check:theme -- --catalog \| grep -cE '^check:theme: (waymark\|pennant) pass$'` | exit 0, 2 | exit 0, 2 |
| 4 | Before merge, Guards (with the check guard, both suites), Files, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

## Launch

From the main checkout, with this spec and its research file on `main` under `Status: approved`,
start your chain session with `claude-as chain`. It runs the launch checks and the usage read, then
arms:

```text
/loop 15m Run one chain tick for docs/internal/plans/2026-12-12-themes-spec.md, by building-from-specs "Chains".
```

Pass a usage ceiling of 95 percent in the start prompt. `themes-rise` launches at the first tick.

## Backlog edits and the closeout

After the last merge your session opens one closeout pull request. It records the first `main` run
of `catalog.yml` after `themes-gallery-publish` (its URL and its conclusion), since the route counts
round 7 landed only then. It writes each pull request's `## Changelog` under `## Unreleased`, a
`MIGRATION-NOTES.md` note for each `Consumers must:` line, each `## Findings outside the task` to
`BACKLOG.md`, the `.claude/**` lines that name a moved path or a mode name, and these verdicts:

- Archive #410, #488, and #415 (dropped), #480 (its rule gone), and #535 once `themes-404` lands.
- Archive #586 once `themes-pages` builds its test.
- Reword to `src/lib/themes` paths: #539, #534, #412, #584, #588, and #591; #539 and
  #534 lose their release trigger. Reword #589 to `src/lib/stock/sitemap.ts`, #531 to
  `src/lib/audit/config.ts`, #483 to `demo.mjs` as it stands, and #417's trigger to an outside theme
  author asking to run the viewer.
- Name #486 as already archived. Keep #388, #416, #481, #484, #533, #573, #574, and #585.

No full sweep is due.

## Calls Claude made

- The route's two passes become seventeen tasks, with the catalog's work after both moves, and the
  gallery publishing before the manifest drops the fields it read.
- Color modes are fixed names (record 0009), since the hook option waits on round `made-site`.
- Theme wiring outside routes goes through shells in `src/theme/` (record 0010), so an owner's file
  names no theme. A view imports no sheet; the shells pass sheet hrefs as props (the coordinator's
  ruling).
- `themes-rise` narrows version-rise to sets rather than deleting it: it is the smaller change, it
  touches no held file, and so it runs Show at the head of the first night (the coordinator's ruling on
  sets). With it first, no theme edit raises a version. The `test.yml` step's name still says "theme
  and set", a finding for the closeout.
- `themes-shots` is Ask for its `e2e.yml` edit and builds on `themes-root`, so the Show chain keeps
  four tasks on the first night (the coordinator's ruling).
- `shellFor` holds a per-theme view table, and Pennant's home row names Waymark's view until
  `themes-pages`; `themes-waymark` and `themes-pennant` add each theme's `src/theme/` rows, and
  `themes-preview` drops the component rows (the coordinator's ruling).
- `themes-gallery-publish` is split: `themes-gallery-index` (Show) reshapes the index and reads the
  old one, so the first `main` run passes against the live release-shaped `index.json`. A theme
  republishes when its `source` digest changes, which keeps the second publish a no-op.
- Sets stay untouched until round `made-site` (the coordinator's ruling).
- `themes-readers` points each reader of the showcase's `src/theme/` at the theme it reads, with no
  behavior change, so `themes-waymark` stays under the cap.
- A theme outside the package is a stylesheet swapped for the site's entry (mechanism 6); a fixture
  theme folder gets the static rules only, and `test:theme-fixture`'s `--theme-dir` overlay goes.
- `themes-record`'s parent is `themes-modes` only to keep the chain serial, so no task launches before
  a second dependency merges (#365).
- Pennant gains a home view, ending the Waymark front page it has drawn since #370.
- `themes-404` is a separate task, since `themes-chrome` is at 90 minutes. It is Ask so you see its renders
  at sitting 4, which you already have, and its 80 minutes come from `stock-address` (75, 85) and the
  editor's screenshot tasks (80, 103; 85, 102).
- Screenshots live at `src/lib/themes/<id>/screenshots/`, and a `files` negation keeps them out of the
  tarball (the coordinator's ruling); fonts ship.
- The record's `theme` key is optional, read as `waymark`, so no site must act.
- The views keep the stock loaders' untyped data, as #369 did (the coordinator's ruling).
- `shellFor` stays internal, and the sign-up page stays untouched (the coordinator's ruling).
- `stock/tokens.css` keeps importing `prose.css` and `composition.css` (#367's question).
- `e2e.yml`, `catalog.yml`, and `design.yml` are this round's held files.
- #586's test rides `themes-pages`, since the archive view moves there. #584, #588, and #591 are
  reworded, not fixed, because each fix changes pixels a move must keep.
- #417 keeps Geoff's 2026-11-09 wish under a trigger that can still fire, rather than being dropped.
