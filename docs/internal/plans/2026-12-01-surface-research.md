# Round `surface`: the evidence behind the spec

Read on 2026-12-01 at `bb2d05f81`, where `main` and `origin/main` are level. Every command ran once
in Claude Code's shell, where `grep` is ugrep.

## Sources

- The scope: `~/Projects/initiatives/theme-garden/plans/2026-11-17-route-surface-conductor-prompt.txt`
  and the four planner prompts beside it. They are written for the retired pass process. The spec
  takes their content (the names, the rulings, the acceptance greps) and none of their process.
- The route design: `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, "Round
  2: `surface`", lines 385 to 482.
- Geoff's answers of 2026-11-17, in
  `~/.local/state/approval-queue/store/20261117-091516-5c3656/decision-1.json`: "The access map
  alone", "`tidyClient`", and "Remove all four groups".
- The audit ruling `cleanup-audit-rulings` in `docs/internal/engine-rulings.md` (2026-11-30), and
  the 19 findings tagged `surface` in `docs/internal/record/2026-11-29-cleanup-ledger.jsonl`.
- The delete spec, `2026-11-30-cleanup-delete-spec.md`, with its "Planning misses".

## What Geoff ruled, in his options' words

- The sidebar: "A sidebar entry is `{ label, icon, href }`. `ownerOnly`, `roles`, and `navFilter`
  are removed. A person sees a link only when the access map lets them open the page." `hidden`
  stays for the engine's screens, and the form action's `ownerOnly` stays as a server gate.
- Tidy: "The line becomes `createCairnAdmin({ runtime, tidyClient: client })`, and `timeoutMs` is
  removed."
- The removed names: `ExpandableRow`, the props `themeOverride`, `previewMint`, and `formatExpiry`,
  `ContentRoutesConfig`, `CairnRuntime.spellcheckDictionary`, and `EditData.spellcheckDictionary`.
  The form action named `previewMint` stays. The other two groups of that question belong to round
  `errors`.
- The hook, ruled 2026-11-01 (`cleanup-one-validate-hook`): "One fail-closed `validate` hook
  replaces `refine` and `behavior`." `BehaviorTable`, `FieldBehavior`, and the log event
  `content.field_behavior_failed` go with it.
- The audit, 2026-11-30: `surface` gains 13 findings on published names and three internal renames
  in `content`, and `surface` still removes `ExpandableRow` and edits the skill that teaches it.

## The four items that leave "Won't do"

Each archive entry ends with its words and "Geoff, 2026-11-17".

- #102 and #130: Geoff picked "The access map alone".
- #161: Geoff picked "`tidyClient`".
- #112: the page Geoff approved that day says "#112 needs no answer, because the option it wanted
  renamed has since been removed." The guard that still names the old `preview` key goes in
  `surface-options`.

## Two readings the code forced

- The route's row says "the three guards for misplaced adapter keys are deleted", and its check
  greps `ADAPTER_MISPLACEMENTS` in `src/lib/nav/site-config.ts`, which prints 3 for a table of six
  keys. The spec deletes that table. `parseSiteConfig` (`site-config.ts:328-335`) still throws on
  an adapter key, as on any unknown key, and lists the known ones. The three throws that name the
  removed `components` key and a passed registry (`render/pipeline.ts:125-130`,
  `content/adapter.ts:69-70`) stay: their doc comment says a site would otherwise publish with no
  blocks, because `vite build` does not type-check.
- `themeOverride` has a user the 2026-11-17 count missed. `reproductions/ReproContext.svelte:374`
  mounts `CairnAdminShell` with `themeOverride={resolvedTheme}` for every shell figure, and
  `CairnAdminShell.svelte:313-338` drops its own theme reads and its toggle under the prop. The
  ruling `cleanup-live-figures` keeps `/reproductions`. The audit's ledger holds no finding on the
  prop. Removing it means the figures pin their theme through a context no subpath exports.

## The `validate` hook's shape

From `~/Projects/initiatives/theme-garden/specs/2026-11-17-structure-round-design.md`, lines 256 to
262, which Geoff approved:

> A fieldset's `validate` takes the front matter and the body, as `refine` does, and returns a
> message for each field it refuses. It runs after the per-field checks pass. A block definition
> gets the same hook over its attributes, where it had a `behavior` table. A throw isn't caught, as
> with `refine` today: the save fails with a server error, and the build fails. That is the
> fail-closed form the ruling asks for. The log event `content.field_behavior_failed` reported a
> `behavior` hook that threw and was let through. Nothing can raise it after the pass, so it goes
> with no replacement.

## What the delete spec already took

`grep -rn 'trigger={false}' src/lib --include=*.svelte | wc -l` and
`grep -rlE 'trigger\?: boolean' src/lib --include=*.svelte | wc -l` both print 0, and
`createContentRoutes` has no whole-word hit under `src/lib`. The built-in triggers and the
hand-mount factory are gone, so no task here names them.

## The 16 findings the audit added

`python3 -I` over the ledger, `round == "surface"`, prints 19. Three are the dictionary findings the
scope already covered (`content-2-15`, `content-2-16`, `admin-9-05`). The other 16:

| Finding | What changes | Task |
| --- | --- | --- |
| `sveltekit-4-10` | `HandleInput` leaves the `/sveltekit` barrel (`index.ts:78`); the interface stays for `guard.ts:228` | `surface-options` |
| `admin-toolkit-1-05` | `Tooltip`'s `id` prop goes; all 21 call sites pass only `text` | `surface-exports` |
| `render-1-08` | `defineRegistry` and `BlockRegistry` leave the root entry (`index.ts:87`, `:90`); internal callers keep their relative imports | `surface-exports` |
| `content-1-22`, `delivery-1-09` | `buildExcerpt` leaves `/delivery` (`delivery/index.ts:23`); three internal callers stay | `surface-exports` |
| `content-1-23` | `buildExcerpt`'s `maxChars` option goes; every caller passes only `description` | `surface-exports` |
| `delivery-1-10` | `buildSiteManifest`, `SiteManifestBuild`, and `ManifestProblem` leave `/delivery`; `internal.ts:5` keeps the one path the generated code imports; `delivery-dist-spawn.test.ts:73` moves | `surface-exports` |
| `media-1-08`, `media-1-09` | `parseMediaToken` and `formatMediaToken` leave `/media` (`media/index.ts:12`) | `surface-exports` |
| `cairn-cms-dev-1-09` | The dev package's `export * from './fake-github.js'` narrows to `lastRecordedCommit` and `committedFile`, the two names the showcase imports | `surface-exports` |
| `cairn-cms-dev-1-10` to `1-12` | `createFakeAuthDb`, `createFakeAppDb`, and `createFakeR2` leave the dev package's barrel with their types; `handle.ts` and the tests import them by path | `surface-exports` |
| `content-2-12` | `extractReferenceEdges` becomes `readReferenceEdges` | `surface-exports` |
| `content-2-13` | `unlistedTags` becomes `findUnlistedTags` | `surface-exports` |
| `content-2-14` | `permalinkUsesDateToken` becomes `hasPermalinkDateToken` | `surface-exports` |

The dev package has no section in `scripts/checks/api-surface.md`, so its four findings change no
snapshot line.

## Searches

Each search ran over `src packages examples/showcase/src examples/showcase/e2e skills docs/admin
docs/editors templates scripts README.md MIGRATION-NOTES.md ROADMAP.md .claude/skills`, less
`node_modules`, `dist`, and the snapshot. `templates/waymark` is generated by
`npm run emit:template`, so its hits change when their source does.

| Search | Lines | Files that change |
| --- | --- | --- |
| `navFilter` | 57 | `sveltekit/{admin-nav,cairn-admin,content-routes-context,content-routes-shell}.ts`, four test files, three pages of the `cairn-building-admin-screens` skill. `src/lib/auth/access.ts:152` keeps its comment, "`navFilter`-free visibility", which stays true |
| `timeoutMs` | 38 | `content-routes-context.ts:233` and `:395`, three test files, and two pages of the `cairn-extending-a-site` skill. `tidy-key-probe.ts`, `scripts/release/wait.mjs`, and `scripts/theme/viewer/site.mjs` use the word for other timers and stay. The two `cairn-writing-docs` eval files are read and changed only if they set the option |
| `tidy?:` and `tidy: { client` | 56 | `sveltekit/{cairn-admin,content-routes-context}.ts`, `examples/showcase/src/chassis/cairn.server.ts:24` and `:34`, three test files, `tidy-and-ai-posture.md`. `content/types.ts` and `nav/site-config.ts` hold the other `tidy` block, which stays |
| ``has no `preview` key`` | 1 | `sveltekit/cairn-admin.ts` |
| `ADAPTER_MISPLACEMENTS` | 3 | `nav/site-config.ts` |
| `ContentRoutesConfig` | 16 | `sveltekit/{content-routes,content-routes-context,cairn-admin,index}.ts`, two test files |
| `spellcheckDictionary` | 26 | `admin/{MarkdownEditor,EditPage}.svelte`, `content/{types,compose}.ts`, `sveltekit/content-routes-entry-read.ts`, `reproductions/stories/support.ts`, 15 test files |
| `dictionaryPath` | 7 | `content/{types,compose}.ts`, `sveltekit/content-routes-context.ts`, two test files |
| `resolveDictionaryUrl`, `DICTIONARY_URLS` | 4 | `admin/spellcheck.ts` |
| `HandleInput` | 4 | `sveltekit/index.ts`. `guard.ts` and `types.ts` stay |
| `refine`, `BehaviorTable`, `FieldBehavior`, `behavior?:`, `field_behavior_failed` in `src/lib` | 8 files | `index.ts`, `content/{concepts,fieldset,types,taxonomy-enforce}.ts`, `render/registry.ts`, `log/{events,events-list}.ts` |
| `refine`, `behavior.<`, `field_behavior_failed` in `skills`, the showcase, `docs/admin` | 3 files | `content-model.md`, `debug.md`, and `log-events.md` of the `cairn-extending-a-site` skill |
| `ExpandableRow` | 27 | `admin-toolkit/{ToolbarDisclosure.svelte,index.ts}`, two audit rules (comments), two test files, two pages of `cairn-building-admin-screens`, `.claude/skills/cairn-following-admin-design/references/admin-design-system.md`, and one `cairn-writing-docs` eval case |
| `themeOverride` | 19 | `admin/{topbar-context.ts,CairnAdminShell.svelte,MarkdownEditor.svelte}`, `reproductions/ReproContext.svelte`, two test files, `.claude/skills/cairn-judging-scope/references/extending-developer-lens.md` |
| `formatExpiry` | 8 | `admin/ShareLinkPanel.svelte`, `public/PreviewBanner.svelte`, one test file |
| The `previewMint` prop | 7 | `admin/{CairnAdmin,ShareLinkPanel,EditPage}.svelte`, `draft-preview.md` of `cairn-extending-a-site` |
| `defineRegistry`, `BlockRegistry` | 124 | `index.ts` loses two export lines. `render-exports.test.ts` and `scripts/checks/check-options.mjs` are read for a use of the root path. The other 34 files import by relative path and stay |
| `buildExcerpt` | 29 | `delivery/index.ts`, `delivery-exports.test.ts`, one comment in `examples/showcase/e2e/golden-path.spec.ts` |
| `maxChars` | 8 | `content/excerpt.ts`, `content-excerpt.test.ts` |
| `buildSiteManifest`, `SiteManifestBuild`, `ManifestProblem` | 57 | `delivery/index.ts`, `delivery-dist-spawn.test.ts` |
| The three old names in `content` | 36 | ten files under `src/lib`, three test files, `ROADMAP.md` |

Where each removed name sits in the snapshot: `BehaviorTable` 11, `BlockRegistry` 14,
`defineRegistry` 37, `FieldBehavior` 44, `ExpandableRow` 116, `buildExcerpt` 160,
`buildSiteManifest` 168, `ManifestProblem` 185, `SiteManifestBuild` 194, `formatMediaToken` 215,
`parseMediaToken` 219, `ContentRoutesConfig` 259, `HandleInput` 269. The other changes edit a
member inside a line: `CairnRuntime` 20, `ConceptConfig` 27, `Fieldset` 47, the two log lines 207
and 208, `CairnAdminConfig` 253, and `EditData` 267.

## Today's output of each done item

| Check | Today |
| --- | --- |
| `grep -c 'ownerOnly'` over `admin-nav.ts`, `content-routes-shell.ts`, `content-routes-context.ts`, `reproductions/fixtures.ts` | 10, 2, 1, 2 |
| `grep -c 'roles?: string\[\]' src/lib/sveltekit/admin-nav.ts` | 2 |
| The `navFilter` count outside tests and `src/lib/auth/` | 13 |
| `grep -c 'tidyClient' src/lib/sveltekit/cairn-admin.ts` | 0 |
| `grep -cE 'tidy\?:'` over `cairn-admin.ts` and `content-routes-context.ts` | 1, 1 |
| `grep -c 'timeoutMs' src/lib/sveltekit/content-routes-context.ts` | 2 |
| The `preview` guard and `ADAPTER_MISPLACEMENTS` | 1, 3 |
| #102, #112, #130, #161 under `## Won't do`, and in `BACKLOG-ARCHIVE.md` | 4, 0 |
| `grep -c 'ContentRoutesConfig' scripts/checks/api-surface.md` | 1 |
| Files naming `dictionary-en-us.txt`, and `.cairn/dictionary.txt` | 6, 3 |
| `grep -c 'spellcheckDictionary'` over `content/{types,compose}.ts` and `content-routes-entry-read.ts` | 1, 1, 2 |
| The old hooks in `src/lib`, and in the skills, showcase, and `docs/admin` | 8, 3 |
| `Executed` under `cleanup-one-validate-hook` | 0 |
| `ExpandableRow` and `formatExpiry` files under `src/lib`, `skills`, and `.claude/skills` | 8, 2 |
| Skill files that teach `navFilter`, `timeoutMs`, or `tidy: { client` | 5 |
| `DICTIONARY_URLS` and `resolveDictionaryUrl` lines in `spellcheck.ts`, and `dictionaryPath?` in `content/types.ts` | 4, 1 |
| `spellcheckDictionary` in `MarkdownEditor.svelte` and `EditPage.svelte` | 3, 1 |
| `behavior` members in `src/lib`, and snapshot lines naming either hook | 9, 5 |
| Skill, doc, and eval files that teach the old hooks, code voice included | 5 |
| Fake-store names in the dev package's barrel, and files using the three new `content` names | 3, 0 |
| Skipped tests, and the stacked guards over `origin/main...HEAD` | 0, 0, 0 |
| `npm run check:symbols`, `check:self-use`, `check:template`, and `check:surface` | exit 0 for each |
| The `previewMint` prop lines, and `previewMint={false}` files | 6, 1 |
| `grep -c 'id?: string' src/lib/admin-toolkit/Tooltip.svelte` | 1 |
| `grep -rn 'maxChars' src/lib \| wc -l` | 3 |
| `grep -c 'export \*' packages/cairn-cms-dev/src/index.ts` | 5 |
| The three old `content` names, whole word, over `src` and `ROADMAP.md` | 36 |
| `grep -c 'aliasTypeArguments' scripts/checks/check-surface-leaks.mjs` | 0 |
| `grep -c 'src/lib/media/usage.ts' scripts/checks/check-surface-leaks.json` | 1 |
| `python3 -I docs/internal/plans/2026-12-01-surface-names.py --base origin/main` | `removed: (none)`, `added: (none)` |
| `npx vitest run --project unit src/tests/unit/check-surface.test.ts` | exit 0, 15 tests |
| Each new test's name, by `grep -c` in its file | 0 |

## Mechanisms

- Task sessions, the fresh reviewer, the chain's tick, and the Ask tier: documented, in
  `building-from-specs`.
- `npm run check:surface -- --update`, `npm run emit:template`, and the `Consumers must:` line:
  documented, in `cairn-build` "Close checklist" and `CONTRIBUTING.md`.
- The stack: assembled from documented pieces. `chains.md` "A tick" step 3 defines a ready task.
  `git merge --ff-only` brings a parent's branch into a fresh worktree. A pull request against
  `main` that holds its parent's commits shows only its own once the parent merges with a merge
  commit. `claude-git-guard` denies `gh pr merge`, the REST merge call, and `claude-show-merge` in
  a task session, and no other git command (its lines 4 to 14). `git merge --ff-only origin/main`
  ran today in a scratch clone, on a branch three commits behind, and printed `Fast-forward`. No
  task session has run it under auto mode, so the first stacked task proves it. The stack departs
  from step 5 of "A tick", which launches a child once its parent has merged.
- `2026-12-01-surface-names.py`: assembled for this spec from `git show` and one regular
  expression, and run today.
- The leak rule: from the ruling `cleanup-hide-internals`, which reopens on "A site needs a hidden
  name, shown in code it has built."

## Why every task is Ask

`claude-show-merge --ask-only glw907/cairn-cms` lists `scripts/checks/**` and `.claude/**`. Each
task edits `scripts/checks/api-surface.md` or a check script, and two edit a page under
`.claude/skills/`.

## The denials log

`~/.local/state/claude-denials.jsonl`, 189 lines. The 12 entries since 2026-11-30 add no command
form a task here runs. The four forms in the delete research file's "The denials log" still hold:
run `npm run emit:template` bare from the worktree root, redirect a `vitest` run to a file, and run
git as plain, separate calls.

## Minutes

`gh pr view` over the delete chain's five pull requests gives planned and measured minutes of 120
and 115, 150 and 113, 180 and 270, 150 and 157, and 120 and 146. The four removal tasks touched 50
to 122 files and wrote no docs. A task here also writes a changelog entry, migration notes, skill
pages, and new tests, so each is priced above them. `delete-tooling`, the one task in check
scripts, built six items in 270 minutes.

## The backlog sweep

A scoped sweep read the milestone's section and the 61 open items under `## On touch`, of which
four match a path the spec changes and one is borderline.

| Item | Verdict | Why |
| --- | --- | --- |
| #326, #249, #311 | fold | Each description matches the code: `check-surface.mjs:55-58` sorts no union, `check-symbols.mjs` reads no surface diff and not `CHANGELOG.md`, and `check-surface-leaks.mjs:150-215` has no `aliasTypeArguments` walk |
| #607 | fold into `surface-leaks` | The note at `check-surface-leaks.json:247` cites `src/lib/media/usage.ts:34`; `UsageOrigin` is at `src/lib/content/cross-branch-index.ts:55` |
| #585 | reword | `setMenu` keeps the commented example, and after an actions save the "uncomment it" block sits under the new `actions:` key and offers a second one |
| #611, #612, #323, #320 | keep | Rounds `editor` and `errors` hold them. #320 is a contract change in sign-in code |
| #298, #297, #296, #295, #294, #293, #292, #545, #544, #542, #64 | keep | Admin items in files round `editor` rewrites |
| #605, #555, #418 | keep | Each changes behavior or a baseline image, and none is a name removal |

## Decision records

Geoff named the seam contract as the requirement that carries the most value or risk
(`2026-11-29-cleanup-brief.md`). Two choices here meet the screen's first two tests. The fail-closed
`validate` hook is recorded in the rulings ledger and gains its `Executed` line. The leak rule is
new, and `surface-leaks` records it in the ledger before its code. The records plan, which resumes
after the cleanup, turns the ledger's seam choices into records, so this spec proposes none under
`docs/decisions/`. The stack is a way of running one chain and binds no later work.
