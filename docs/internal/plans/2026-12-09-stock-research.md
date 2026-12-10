# Round `stock`: research

Evidence for `2026-12-09-stock-spec.md`, measured on `main` at `21463ceb0` on 2026-12-09. Each search
gives its command, its count, and the hits that matter.

## 1. The brief's "Verify before designing" list

| Question | Command | Today |
| --- | --- | --- |
| `templates/` still 216 tracked files? | `git ls-files templates \| wc -l` | 216 (`templates/waymark` and `templates/catalog.json`) |
| Chassis still 28? | `git ls-files examples/showcase/src/chassis \| wc -l` | 28 |
| `./stock/*` and `./themes/*` unpublished? | `node -e "...exports...some(k=>k.startsWith('./stock'))&&...('./themes')..."` (route item 1) | exit 1; `src/lib/stock` and `src/lib/themes` absent; top-level `themes/` holds `pennant`, `waymark` |
| #546 still stands? | `grep -n "checkSiteRecord" examples/showcase/vite.config.ts` | `10:import { checkSiteRecord } from './src/site/record-check.ts';`, plugin `site-record` at line 16. Still site-side |
| Did `editor-2` or later change the files `stock-2` shares? | `wc -l src/lib/admin/EditPage.svelte`; `grep -rnF 'data.routable ? \`/${data.slug}\`' src/lib/admin` | 1,187 lines (2,909 before round `editor`). The short address moved to `EditDetails.svelte:143`; the rename sentence is `RenameDialog.svelte:96-98`; `EditPage.svelte:1059` only passes `routable` |
| Backlog items the round touches | `grep -nE 'stock\|chassis\|template' BACKLOG.md \| wc -l` | 44 hit lines, about 38 items; verdicts in section 9 |

## 2. The routing design's "Today" lines, re-measured

The routing design measured at `a85986dbc`. Each line re-run at `21463ceb0`:

| Item | Command | Today | Changed? |
| --- | --- | --- | --- |
| 1 | `grep -n "routing?:" src/lib/content/types.ts` | `105:  routing?: 'dated' \| 'page' \| 'embedded';` | line 123 became 105 |
| 2 | `grep -o 'routing?: [^;]*;' scripts/checks/api-surface.md` | `routing?: "dated" \| "page" \| "embedded";` | same |
| 2 | `grep -n 'RoutingRule\`' scripts/checks/api-surface.md` | ``79:- `RoutingRule`: { routable: boolean; dated: boolean }`` | line 86 became 79 |
| 2 | `PublicRoutes` in the snapshot | line 173: `entryLoad`, `entries`, `markdownEntries`, `markdownLoad` | same |
| 2 | resolvers in the snapshot | `TypedSiteResolver` 183 and `UntypedSiteResolver` 184: `concept`, `byPermalink`, `paths`, `all`, `routable` | same |
| 2 | `grep -rn conceptEntryLoad src/lib scripts/checks/api-surface.md` | nothing | same |
| 3 | `site-resolver.ts:116`, `:133-135` | index gated on `routable`; `paths()` returns every indexed address | same code, new lines |
| 5 | `public-routes.ts:243`, `:253`, `:263` | `entryLoad`, `entries()` = `site.paths()`, `markdownEntries` | same |
| 7 | `content-routes-entry-read.ts:76` | link targets keep `routing.routable`; `preview.ts:34` imports `readRenderTargets` from that file, so the preview needs no edit | `preview.ts` holds no `routable`; it reuses the filter |
| 8 | ``grep -nF 'url: `/${f.id}`' src/lib/sveltekit/nav-routes.ts`` | `95:` with the filter at `:90` (`routable && !dated`) | line 70 became 95 |
| 9 | as in section 1 | `EditDetails.svelte:141` legend, `:143` short address, `:150` button; `RenameDialog.svelte:96-98`; `ConceptList.svelte:597` create label | moved out of `EditPage.svelte` |
| 9 | `sed -n 250p scripts/checks/api-surface.md \| grep -c address` | 0. `EditData` is snapshotted, so adding `address` changes the surface | new fact |
| 12 | `grep -n "embedded" skills/cairn-extending-a-site/references/content-model.md` | `64:` (fragments) | same; `public-routes.md` has no routing text |
| 13 | `grep -c 'routable\|embedded' docs/internal/engine-rulings.md` | 0 | same |
| - | `grep -rlE "routable: (true\|false)" src/tests src/lib/reproductions \| wc -l` | 55 files, 91 lines; by AST, 64 literals in 39 files (section 10) | the design counted 57 in 35 files |
| - | `grep -rn "'custom'" src/lib/content` | nothing | same |

Items 4, 6, 10, 11, and 14 have no "Today" command; their tests and builds don't exist.

### Every place that reads the routing value

`grep -rnE "routing|routable|RoutingRule|\.dated\b" src/lib --include=*.ts --include=*.svelte | grep -v test`
gives 109 hits in 30 files. Twenty-one files read the value or the record (comments and unrelated words
dismissed: `site/compose.ts`, `delivery/sitemap.ts`, `delivery/site-descriptors.ts`,
`content/manifest.ts`, `admin/FragmentPicker.svelte`, `admin-toolkit/ToolbarDisclosure.svelte`,
`admin/client-ingest.ts`, `index.ts`).

| Design row | Today | Under `'custom'` |
| --- | --- | --- |
| `content/types.ts` key and `RoutingRule` | `:105`, `:235-237`, held at `:257` | changes (`stock-routing`) |
| `content/concepts.ts` table and unknown-value error | `ROUTING_SHORTHANDS` `:39-42`, error `:61-63`, resolve `:59-66` | changes (`stock-routing`) |
| fragments rule | `concepts.ts:241-243` | none |
| `content/identity.ts` | `:56` | none |
| `content/advisories.ts` | `:51-59` | none in code |
| `delivery/content-index.ts` | `:163` | none |
| `delivery/site-resolver.ts` index, `paths()`, `all()`/`routable()`, `cairn:` links | `:107-124`, `:133-134`, `:140-146`, `:229-235` | `paths()` and new `siteServed(id)` change (`stock-routing`) |
| `delivery/views.ts` sitemap | `:31` | none in code |
| `delivery/public-routes.ts` | `:179`, `:253`, `:263` | lists and refusal change (`stock-routing`) |
| link picker and preview targets | `content-routes-entry-read.ts:76` | none in code |
| edit screen data | `content-routes-entry-read.ts:146`, `:479` | sends `address` (`stock-address`) |
| labels | `content-routes-list.ts:54,139`, `content-routes-shared.ts:151`, `content-routes-entry-read.ts:289` | none |
| date handling | `content-routes-entry-destructive.ts:330`, `content-routes-entry-read.ts:293,325,334` | none |
| menu editor | `nav-routes.ts:90,95` | real address (`stock-route-prep`) |
| `EditPage.svelte`, `RenameDialog.svelte` | now `EditDetails.svelte:141-150`, `RenameDialog.svelte:92-107` | full address (`stock-address`) |
| `ConceptList.svelte` | `:296,467,509,597,606` | none |
| `reproductions/**` | `fixtures.ts:36`, `stories/support.ts:187,228` | builder (`stock-route-prep`) |
| new since the design | `admin-nav.ts:334,415`, `content-routes-shell.ts:197`, `CairnAdminShell.svelte:118` | read `routable`; none |

## 3. Probes

**Declaration maps for `.svelte` files (route A7).** `@sveltejs/package` 3.0.3 and `svelte2tsx`
0.7.63 are installed. `svelte2tsx/index.mjs:8910-8930` rewrites a `.d.ts.map`'s `sources` back to the
`.svelte` file. Two runs:

- A five-file package in the scratchpad, `svelte-package -i src/lib -o dist` with
  `declarationMap: true`: `dist/Home.svelte.d.ts.map` reads `"sources":["../src/lib/Home.svelte"]`
  and `dist/home.d.ts.map` reads `"sources":["../src/lib/home.ts"]`.
- The real package: `svelte-package -i src/lib -o <scratch>/dist --tsconfig <scratch tsconfig that
  extends the root with declarationMap: true>` ran in 4.7 seconds and wrote 352 `.d.ts.map` files,
  76 of them for `.svelte` components. `public/CairnHead.svelte.d.ts.map` names
  `src/lib/public/CairnHead.svelte`, and `delivery/site-resolver.d.ts.map` names
  `src/lib/delivery/site-resolver.ts`.

So the route's fallback (target under `dist` for a view) is unlikely. Still unproven: the map read
from the real tarball after `transpile-dist-svelte.mjs` runs, which `stock-probe` tests first.

**Go-to-definition in an extracted tarball.** The scratch package, packed with `files: ["dist",
"src/lib"]` and extracted as `node_modules/probe` in a scratch site: `ts.createLanguageService`'s
`getDefinitionAtPosition` on an imported `load` and `siteName` returned `dist/home.d.ts` and
`dist/stock/site.d.ts`. The bare language service doesn't follow declaration maps, so the script
reads each map: `home.d.ts.map -> ../src/lib/home.ts`, `Home.svelte.d.ts.map ->
../src/lib/Home.svelte`, and `stock/site.d.ts.map -> ../../src/lib/stock/site.ts`, each file present
in the tarball.

**An empty wildcard export.** The scratch package with `./stock/*` (one module) and `./themes/*`
(no file): `publint --strict` printed `pkg.exports["./themes/*"].types is ./dist/themes/*.d.ts but
does not match any files` and the same for `svelte`; `attw` printed "No problems found". So
`./themes/*` waits for `stock-theme`.
A build that sets `declarationMap` for the whole tree ships 352 maps, 349 pointing at source the
package won't ship; `stock-frame` keeps only the maps under `dist/{stock,features,themes}`.

**Modify/delete merge.** In a scratch repo, a branch that deletes `t/f` and a `main` that edits it:
`git merge-tree --write-tree main del` printed `CONFLICT (modify/delete)` and exited 1. After
`git merge main`, `git rm -r t`, and a commit, the same command exited 0. `SKILL.md` "Merging" step 2
covers only exit 0, so the deletion's `## Before merge` carries that resolution. A first draft,
`git rm -r -q templates`, failed on a file `main` added (`has changes staged in the index`), and
`git push` failed with no upstream. The spec's five lines (`git merge || true`, `git rm -r -q -f
--ignore-unmatch templates`, a commit when `MERGE_HEAD` exists or the index changed, `git push
origin HEAD`) ran against a bare remote in three cases: `main` modified a template file, added one,
or changed nothing under `templates/`. Each time `git ls-tree -r --name-only "$(git merge-tree
--write-tree origin/main HEAD)" | grep -c '^templates/'` printed 0.

**Pack today.** `npm pack --dry-run --ignore-scripts | grep -c '\.test\.ts'` prints 15, all under a
local `template/` that `pack-engine-template.mjs` writes (`git check-ignore template` prints
`template`). `npx tsc --showConfig | grep -c '"declarationMap": true'` prints 0.
`node -e "console.log(require('./package.json').files.filter(f=>f.startsWith('src')))"` prints `[]`.
`grep -c '"check:template"\|"emit:template"' package.json` prints 2.
`node scripts/checks/run.mjs --list | wc -l` prints 47.

**Usage.** `claude -p "/usage" --model haiku < /dev/null` at 2026-12-09: "Current week (all
models): 65% used", "Current week (Fable): 58% used", both resetting Dec 11, 11pm
(America/Anchorage).

**Rates.** `task-report --since 2026-12-01 --repo cairn-cms`: 69 scored tasks, planned median 85,
actual median 61, actual to planned 0.8 (p90 1.3). Round `fixes` measured 0.9; the spec uses 0.9.
Path minutes a point: 32 to 48 (round `fixes`).

**Calibration.** Route design minutes against spec planned minutes for the last four rounds:
`surface` 860 to 810, `layers` 740 to 705, `errors` 860 to 930, `editor` 980 to 1,990 (with polish
the route didn't hold). `stock`'s 1,031 design minutes against this spec's 1,080 is in line.

## 4. Searches

**Ask-only globs.** `claude-show-merge --ask-only glw907/cairn-cms` prints 23 globs, among them
`scripts/checks/**`, `scripts/gate/**`, `scripts/release/**`, `.github/workflows/**`,
`templates/*/migrations*/**`, `**/preview/[[]token[]]/**`, `**/admin/signups/**`,
`src/lib/sveltekit/{csrf*,auth-*,commit-log,guard,preview}.ts` (as separate globs), and `.claude/**`.
`claude-show-merge` matches each changed path against them (`check_files`, lines 524-541).

**What forces Ask.**

- `check-surface.mjs:28-40`: `surfaceSubpaths()` takes every `exports` key whose value has a `types`
  string. A new export, or a new module under a wildcard export, changes `api-surface.md`.
- `check-surface.mjs:32-38` hands the `types` path to `loadDts`, so a `./stock/*` key passes a `*`
  path; the exports task edits `check-surface.mjs` itself.
- `check-layers.mjs:205`: `no row for <layer>`. `layers.json` has no `stock`, `themes`, or `features`
  row (`grep -c '"stock"\|"themes"' scripts/checks/layers.json` prints 0), so creating either folder
  edits an Ask-only file.
- `EditData` (snapshot line 250), `RoutingRule` (79), `ConceptConfig` (`.` section), `PublicRoutes`
  (173), and both resolvers (183, 184) are snapshotted.

**Template references.** `git grep -ln "emit-template-dir\|pack-engine-template\|emit:template\|check:template\|templates/" -- ':!templates' ':!docs/internal/plans' ':!BACKLOG*' ':!CHANGELOG.md'`
prints 59 files. Deleted with the template: `scripts/build/{emit-template-dir,pack-engine-template}.mjs`
and their `.test.mjs`, `scripts/build/template-repo/**` (the emit's overlay, `OVERLAY_DIR`),
`src/tests/unit/emit-template-tree.test.ts`. Edited: `package.json` (lines 93, 94, 198),
`scripts/checks/registry.mjs` (the `check:template` row at 223; `check:package`'s command at 56 runs
`rm -rf template` and `pack-engine-template.mjs`), `scripts/checks/gate-table.json`,
`scripts/checks/{check-leaks,check-package-files,check-skill-budget,check-stable-source,check-symbols,check-symbols-allowlist}.mjs`
and `scripts/checks/fixtures/stable-source/*`, `scripts/gate/record.mjs:32` (`RERUN_PATHS`),
`scripts/release/bump.mjs:4,20,41,97-101`, `.github/workflows/test.yml:46-47,104-107`,
`.github/workflows/publish.yml:22,172-174,186-191,265`, `.github/workflows/design.yml:62-64`
(comment; `test:theme-fixture` uses `emit-template.mjs`, which stays),
`scripts/catalog/reference-check.test.mjs` (reads `templates/catalog.json`),
`scripts/theme/conformance.test.mjs:228-238` (asserts a template exists) and its README,
`scripts/theme/lay-in.mjs:4`, `.gitattributes:13`, `ROADMAP.md:657,1396,1862`,
`examples/showcase/{README.md:40,.prettierignore,scripts/record-build.test.mjs}`, the unit tests
`admin-sources-css`, `check-form`, `check-leaks`, `check-stable-source`, `check-symbols`,
`fixtures/check-names-base.json`, `gate-record` (`RERUN_PATHS` length 5 at `:150`), `gate-tier`,
`gate-verdict`, `guidance/bin`, `guidance-recipes-sync`, `manifest`, `release-bump`,
`workflow-yaml` (`:275-281` asserts the snapshot pack step), and the repo skills and rules
`.claude/rules/{docs-with-code,public}.md`, `.claude/skills/cairn-build/{SKILL.md,references/gate-tiers.md}`,
`.claude/skills/cairn-releasing/SKILL.md`, `.claude/skills/cairn-writing-docs/references/docs-register.md`,
`.claude/skills/cairn-writing-engine-code/references/durable-gotchas.md`. Kept until `made-site-3`
(route): `bake-template.mjs`, `emit-template.mjs`, the overlays, `check:chassis-boundary`.
`fixes-skills` (2026-12-09, `72866b6d6`) edited `.claude/skills/**` from a task session.

**Held paths.** `grep -rln template .github/ scripts/release/ scripts/gate/` prints 9 files:
`.github/workflows/{design,publish,test}.yml`, `scripts/gate/{browser.mjs,README.md,record.mjs,run-gate.sh,scripted.mjs}`,
`scripts/release/bump.mjs`. Of the gate files only `record.mjs:32` names `templates/**`; the rest say
"template" of the naive run's site and stay. `docs/STATUS.md` lists `.github/**` and
`scripts/release/**` as held. The ci-split spec's call (Geoff confirmed 2026-12-01): a workflow
edit lands on the branch and is quoted under `## Before merge`.

**The site record.** `examples/showcase/src/site/record-check.ts` imports `ajv/dist/2020.js`; `ajv`
is a root `devDependency` (`^8.20.0`, `package.json:279`) and absent from `dependencies`. The schema
holds no `"pattern"` (`grep -c` prints 0). `cairn.config.ts:31` default-imports `cairn-site.json`
(#548). Pages that name the check: `docs/admin/{site-record,README,is-it-working}.md`,
`skills/cairn-extending-a-site/references/debug.md`.

**Home route.** `(site)/+page.server.ts` (80 lines) imports `#chassis/{content,archive,public-routes,entry-data}.js`
and `#site/site-config.js`; `home.ts` (135) takes `HomeData` from `#theme/components/ArticleView.svelte`;
`+page.svelte` (354) imports `#chassis/date.js` and Waymark's `ArticleView` and `EntryRow`
(249 and 95 lines), which import `#chassis/{date,content}.js`. `hasHomePage` has 12 hits in 5 route
files (#590). `titleTemplate` is at `+page.svelte:55` (#526).

**Server route files.** 24 files under `examples/showcase/src/{routes,params}` and the hook. Site
fixtures, not stock: `styleguide`, `admin/{error-fixture,section-refusals,theme-kit}`, `test/*`.

**Rulings.** `grep '^## ' docs/internal/engine-rulings.md` lists 60 entries. Contradicted by this
round: `cleanup-starter-template` (472, `templates/waymark` stays committed),
`scope-verdict-361` (539, a theme "never becomes ... an npm export", and "a theme shipped as an npm
dependency that updates in place" out of scope), `scope-verdict-page-home` (557, "the route is
site-owned, so `src/lib/` does not change"), `scope-verdict-home-site-convention` (564, "adds nothing
to `src/lib/`"). `scope-verdict-cards` (551) names the chassis as the block's home; the block stands
and the word follows the move. `20261117-070713-d82261` from the route's "Rulings to record" has no
ledger entry.

**Denials, last 30 days.** `~/.local/state/claude-denials.jsonl`, 41 rows under cairn-cms since
2026-11-09. Classes a task here could meet: `kill`/`pkill` of a process (Interfere With Workloads,
six rows), `git stash drop` (two), `git restore --source` (one), and transient "Classifier
unavailable" (seven, one on `npm run emit:template -- --check` on 2026-12-09). No task here stops a
process it didn't start, drops a stash, or restores from a commit.

## 5. The night's reachable set

Tasks with no Ask ancestor (four launch at the first tick; `stock-frame` follows `stock-plugin`, and
`stock-routing` and `stock-address` follow `stock-route-prep`): `stock-delete` 90, `stock-probe` 75, `stock-plugin` 75, `stock-frame` 90,
`stock-route-prep` 60, `stock-routing` 90, `stock-address` 75: 555 planned, about 500 at 0.9, which
is 10 to 16 points at 48 to 32 minutes a point. Usage ends the night at 75 to 81 percent. The morning
merge binds the night, not the stop.

| Wave | Planned | Points at 48 / 32 | All-models after |
| --- | --- | --- | --- |
| Night (7 tasks) | 555 | 10.4 / 15.6 | 75 / 81 |
| After sitting 1: `stock-loader`, `stock-entry` | 165 | 3.1 / 4.6 | 79 / 85 |
| After sitting 2: `stock-theme`, `stock-move-render` | 180 | 3.4 / 5.1 | 82 / blocked |
| After sitting 3: `stock-move-content` | 90 | 1.7 | 84 |
| After sitting 4: `stock-move-endpoints` | 90 | 1.7 | 85 |

At 32 the stop blocks the third wave; at 48 the round fits under it if nothing else draws on the
week. Other work does, so plan on the reset (Dec 11, 23:00 Alaska) for the third wave on. Twelve of
the thirteen tasks run on Opus, and the 32 to 48 figure came from a mixed round, so the low end is
likelier. The stop gates launches, not spend: at the route's low of 15 minutes a point, the night's
500 path minutes are 33 points, all seven still launch below 85, and the week reaches about 98.

## 6. Decision records

Screened by `planning-a-system.md` "The screen". Two pass (tests 5 and 6):

- `0007-virtual-site-config.md`, written by `stock-plugin`: the Vite plugin serves
  `virtual:site-config` from the site's `cairn-site.json` and `src/site/cairn.config.ts`, and resolves
  it for `stock/site.ts` alone. Plainest option: each loader imports the site's config by a path
  alias, as the chassis does with `#site`. Cost to hold: one virtual id and one importer rule. Cost to
  undo after six months: every stock module's import. Evidence: the site-update spike ran the
  virtual config in a build and `vite dev` (route A2).
- `0008-published-stock-and-theme-paths.md`, written by `stock-frame`: stock loaders and theme views
  publish under wildcard subpaths with their source and declaration maps, and a site's route file
  re-exports or imports them. Plainest option: one barrel export per layer. Cost to hold: the
  surface snapshot grows a section per module. Cost to undo: every site's shells. Evidence: section 3
  and the `stock-probe` run.

Screened out: the routing value (ruled in `20261117-080523-be1fbe`, recorded in the ledger);
`conceptEntryLoad`'s name (the same ruling); `ajv` as a dependency (one package, plugin-only).

## 7. Ruling drafts

Both headings pass `parseEntries` from `scripts/checks/check-rulings-format.mjs` on a scratch copy
(slugs `stock-published-paths` and `routing-custom`, each with a `Reopens on:` line).

```markdown
## stock-published-paths: the package publishes `./stock/*` and `./themes/*` and ships their source with declaration maps  (accept, 2026-12-09, route 20261117-210356-a03b21)

- **Verdict:** accept. What every site runs lives in `src/lib/stock` and each theme's views in `src/lib/themes/<id>`, so a site's route file is a shell over a published path and an engine update reaches every page the site has not taken over.
- **Shape:** `stock/site.ts` is the one module that imports `virtual:site-config`. The package ships `src/lib/{stock,features,themes}` beside `dist`, with declaration maps for those folders only. Every relative import in a view resolves to a published path, and that list is the theme contract.
- **Reopens on:** a site that took over a stock page and can't take an update without rework, shown in code it has built.
- **Record:** Reverses `cleanup-starter-template` (keep), the `src/lib` clauses of `scope-verdict-page-home` and `scope-verdict-home-site-convention` (accept), and the npm-export clauses of `scope-verdict-361` (accept). Geoff approved the route on 2026-11-17.

## routing-custom: the fourth routing value `'custom'`, for a kind whose pages a site route serves  (accept, 2026-11-17, routing design 20261117-080523-be1fbe)

- **Verdict:** accept. `routable` means a kind's entries have addresses, and `siteServed` means a route in the site serves them. The catch-all lists only the pages it serves, so its lists and its loader agree by construction.
- **Reopens on:** a feature that needs a site route for dated content, or a markdown twin for a site-served page.
```

## 8. Backlog milestone

`BACKLOG.md:17-25` lists `setup design` (rounds `command`, `site-cmds`, `setup`) before `theme rounds`
(`stock`, `themes`, `made-site`, `features`, `basics`, `access`, `survey`). The route's "Builds on"
column has `command` on `made-site`, which comes after `stock`. `check-backlog --due` printed nothing.

## 9. Backlog verdicts

Scoped sweep of the `theme rounds` items and the On touch items whose paths the round's files match.

| Item | Verdict | Evidence |
| --- | --- | --- |
| #546 check in the plugin | fold, `stock-plugin` and `stock-loader` | `vite.config.ts:10,16` |
| #547 record patterns | fold, `stock-plugin` | schema `publicOrigin`, `emailFrom` are `type: string`, no pattern |
| #548 named keys from the record | fold, `stock-plugin` | `cairn.config.ts:31` default import |
| #590 (was #496a) `hasHomePage` in five files | fold, `stock-move-content` | 12 hits in 5 route files |
| #526 home `<title>` repeats the site name | fold, `stock-theme` | `+page.svelte:55` |
| #538 | landed | `BACKLOG-ARCHIVE.md:227`, closed 2026-12-03 |
| #496 (old number) | landed elsewhere | `BACKLOG-ARCHIVE.md:435`, Go tool deleted |
| #533 thumbnails need `image` in `summaryFields` | reword, though the route folds it: placement `examples/showcase/src/site/cairn.config.ts:97`; a thumbnail field changes what a theme draws, round `themes`' job | the item's `examples/showcase/cairn.config.ts` doesn't exist |
| #584, #585, #586, #588, #589, #591, #388, #535, #531 | reword: placement leaves `templates/waymark/` for the showcase path | each names a template path |
| #592, #593, #594, #595, #378 | reword to `src/lib/stock/` after `stock-move-render` | `vocabulary.ts`, `prose.css`, `tokens.css` move |
| #304, #302, #581 | reword: the template copy is gone | each names `templates/waymark/...` |
| #674 | reword: only the `skills/` copy remains; keep out of this round | `exemplar-kit.md:89-91` |
| #657 | keep, out of this round | `MediaOrphanTools.svelte:306` |
| #525, #410, #552, #423, #457, #333, #328, #707 | keep | real, outside the round's lines |

## 10. Probes behind the tightened rows

- **Routing literals by AST.** A TypeScript `createSourceFile` walk over `git ls-files src/tests
  src/lib/reproductions` counting object literals that hold both `routable` and `dated` printed
  `64` literals in 39 files. The line regex's 91 in 55 files also caught other shapes, such as
  `ListData`.
- **`ajv` in the Worker.** `npm --prefix examples/showcase run build` at `21463ceb0` exited 0;
  `grep -rlE "Ajv2020|ajv/dist" examples/showcase/.svelte-kit/cloudflare examples/showcase/.svelte-kit/output/server | wc -l`
  printed 0, while the same grep for `remark|unified` printed 39, so the grep reads real bundle
  files.
- **Schema patterns.** `node -p` on `properties.deploy.properties.{publicOrigin,emailFrom}.pattern`
  printed `undefined undefined`. The schema's `required` is `kind`, `features`, `themeOptions`,
  `scaffold`, `deploy`.
- **A broken record today.** With `kind` deleted from `examples/showcase/cairn-site.json` (restored
  after), the showcase build exited 1 with `Error: cairn-site.json: kind must have required property
  'kind'`, from the showcase's own `site-record` plugin.
- **Fixed allowlist for `stock-delete` row 2.** Of today's hits outside the files the task deletes,
  two stay: `docs-register.md:398` names an unrelated GitLab `templates/` URL, and
  `src/tests/unit/fixtures/check-names-base.json` is the recorded base the registry tests read.
- **The chassis README.** `examples/showcase/src/chassis/README.md` is the 28th tracked chassis file;
  route item 7's two-path row holds only once it goes.
