# Evidence for the cleanup's delete spec

This file holds the evidence behind `2026-11-30-cleanup-delete-spec.md`. Every count was measured on
2026-11-30 at `origin/main` `62222aa4b`, from the worktree `delete-spec`.

## How the findings split into tasks

The ledger `docs/internal/record/2026-11-29-cleanup-ledger.jsonl` holds 434 findings: 288 reshape,
108 keep, and 38 retire. Round `delete` holds 236 of them, 206 reshape and 30 retire. The refuter
upheld 227 and narrowed 9. The 30 retires remove about 240 lines.

`python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py` splits the 236 by a rule it
reads from the ledger alone, so the split gives the same answer after a task changes the code. A
finding on a sign-in or data path goes to `signin`. Any other finding goes to `exports` when it
names a dead-code baseline entry or its file holds one. The rest go to `admin` under
`src/lib/admin` and `src/lib/admin-toolkit`, and to `engine` everywhere else.

| Task | Findings | Reshape | Retire | Baseline entries | Files | Renames | Narrowed |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `exports` | 133 | 116 | 17 | 121 | 36 | 3 | 4 |
| `signin` | 27 | 26 | 1 | 4 | 15 | 6 | 1 |
| `engine` | 42 | 39 | 3 | 0 | 36 | 4 | 2 |
| `admin` | 34 | 25 | 9 | 0 | 23 | 0 | 2 |

By class, the 236 are 114 dead, 70 over-built, 29 test-only, 19 non-idiomatic, 3 misplaced, and
1 script-only. By the criteria file's test, they are X1 133, X6 37, X2 27, N1 13, X4 9, X5 7, M3 4,
K8 2, and one each of A1, A4, M2, and T5.

The baseline `scripts/checks/dead-code-baseline.json` holds 218 entries. The ledger gives 125 of
them to round `delete` (121 in `exports`, 4 in `signin`), 91 to keep, and 2 to round `layers`.
The spec holds `audit-2-01`, so the baseline ends at 94.

The 91 keeps carry the round `none`, so this spec moves none of them. Decision record 0001 says a
keep moves from the baseline to a `knip.jsonc` rule that states its reason
(`docs/decisions/0001-dead-internal-code-check.md:18`). No task's `Files:` line holds `knip.jsonc`,
and #599 carries the move.

The spec holds three `engine` findings as well, and the task records each as declined.

- `delivery-1-07` retires `src/lib/delivery/xml.ts` for `escapeHtml`, which also turns `'` into
  `&#39;`. Feeds and sitemaps would serve different bytes, and these tasks write no changelog entry.
- `vite-1-15` moves `resolveViteRoot` into `src/lib/vite/internal.ts`. Its other importer is
  `manifest-bin-root.test.ts:2`, so the export would have no production caller. `knip.jsonc` does
  not set `ignoreExportsUsedInFile`, and the baseline already lists 14 exports of that file, 12
  of them ruled a keep.
- `content-2-06` moves `unreachable` into `src/lib/content/frontmatter.ts`, where
  `content-unreachable.test.ts` would be its only importer. The reason is the same.

A probe tested the rule the two declines rest on. An export added to
`src/lib/content/frontmatter.ts` and called twice in that file, with no importer, made
`npm run check:dead-code` exit 1 with `new finding: src/lib/content/frontmatter.ts::exports::zzProbe`.
The probe was reverted. Neither move itself was run.

`exports` reaches 12 folders: `src/lib/audit` (79 findings), `guidance` (14), `sveltekit` (13),
`admin` (5), `render` (5), `reproductions` (4), `log` (3), `delivery` (3), `vite` (2),
`diagnostics` (2), `nav` (1), and `packages/cairn-cms-dev/src` (2). `signin` reaches
`src/lib/auth`, `src/lib/github`, and `src/lib/sveltekit`.

## The outcome file

Each finding task writes `docs/internal/record/2026-11-30-delete-<task>.jsonl`, one JSON line per
finding. The script reads it for five of its modes and exits 1 on a line for another task's
finding, a second line for one finding, an outcome other than `applied` or `declined`, a decline
with no reason, or a `retired` list on a finding whose class is not `test-only`. A scratch file
tested each refusal, and the last run printed:

```text
admin-toolkit-1-07 test-only exit 0 admin-toolkit-1-07	x.test.ts: a case
admin-toolkit-1-06 dead exit 1 docs/internal/record/2026-11-30-delete-admin.jsonl:1: only a test-only finding may delete a test case
```

Today's output, by task in the order `exports`, `signin`, `engine`, `admin`: `--open` lists 133,
27, 42, and 34 ids. `--declined` and `--gained` print no line. `--gained` reads
`git show origin/main:scripts/checks/dead-code-baseline.json` and lists each entry the working
tree's baseline adds to it. `--old-names` prints 34, 114, 84, 0. `--baseline`
prints 121, 4, 0, 0. `--retired` prints no line.

## The test-only findings

Geoff reads a measured list before any test is retired (2026-11-13). These 29 findings are the
only ones for which a task may delete a test case, and the script refuses a `retired` list on any
other. In each, a symbol or branch has no production caller, and its tests exercise that symbol
alone.

| Finding | Task | Verdict | Symbol | File |
| --- | --- | --- | --- | --- |
| `admin-6-01` | `exports` | retire | `ChevronLeftIcon` | `src/lib/admin/admin-icons.ts` |
| `admin-6-02` | `exports` | retire | `PencilIcon` | `src/lib/admin/admin-icons.ts` |
| `admin-7-08` | `exports` | reshape | `normalizeDataTransfer` | `src/lib/admin/client-ingest.ts` |
| `audit-2-01` | `exports` | retire, held | `motionVocabularyAbstentions` | `src/lib/audit/rules/static/motion-vocabulary.ts` |
| `audit-2-04` | `exports` | reshape | `CONTRAST_FLOOR` | `src/lib/audit/rules/static/theme-contrast.ts` |
| `cairn-cms-dev-1-01` | `exports` | retire | `*` | `packages/cairn-cms-dev/src/media-seed/index.ts` |
| `render-1-01` | `exports` | reshape | `emptyValues` | `src/lib/render/registry.ts` |
| `render-1-02` | `exports` | reshape | `isElement` | `src/lib/render/rehype-dispatch.ts` |
| `render-1-03` | `exports` | reshape | `strProp` | `src/lib/render/rehype-dispatch.ts` |
| `render-1-04` | `exports` | retire | `MakeIcon` | `src/lib/render/rehype-dispatch.ts` |
| `small-folders-1-01` | `exports` | reshape | `REGISTRY` | `src/lib/diagnostics/conditions.ts` |
| `small-folders-1-03` | `exports` | retire | `allConditions` | `src/lib/diagnostics/index.ts` |
| `small-folders-1-10` | `exports` | reshape | `defaultTidyConventions` | `src/lib/nav/site-config.ts` |
| `sveltekit-1-01` | `exports` | reshape | `ADMIN_NAV_ICON_NAMES` | `src/lib/sveltekit/admin-nav.ts` |
| `sveltekit-3-02` | `exports` | retire | `createContentRoutes` | `src/lib/sveltekit/content-routes.ts` |
| `sveltekit-3-03` | `exports` | retire | `ContentRoutes` | `src/lib/sveltekit/content-routes.ts` |
| `sveltekit-3-12` | `exports` | reshape | `RateLimitLike` | `src/lib/sveltekit/section-action.ts` |
| `sveltekit-4-02` | `exports` | retire | `defaultTidyConventions` | `src/lib/sveltekit/tidy-prompt.ts` |
| `vite-1-06` | `exports` | retire | `readAdapterFacts` | `src/lib/vite/internal.ts` |
| `sveltekit-3-06` | `signin` | retire | `validateCsrfToken` | `src/lib/sveltekit/csrf.ts` |
| `media-1-03` | `engine` | reshape | `MediaStore.get` | `src/lib/media/store.ts` |
| `admin-1-13` | `admin` | reshape | three `data-cairn-*` test hooks | `src/lib/admin/CairnMediaLibrary.svelte` |
| `admin-2-02` | `admin` | retire | `trigger` | `src/lib/admin/ComponentInsertDialog.svelte` |
| `admin-2-04` | `admin` | retire | `trigger` | `src/lib/admin/DeleteDialog.svelte` |
| `admin-4-02` | `admin` | reshape | `trigger` and its built-in button | `src/lib/admin/EntryPicker.svelte` |
| `admin-4-03` | `admin` | reshape | `disabled`, `trigger`, and the built-in button | `src/lib/admin/LinkPicker.svelte` |
| `admin-4-04` | `admin` | reshape | `disabled`, `trigger`, and the built-in button | `src/lib/admin/FragmentPicker.svelte` |
| `admin-9-02` | `admin` | retire | `spellcheckRanges` | `src/lib/admin/spellcheck.ts` |
| `admin-toolkit-1-07` | `admin` | reshape | `AppliedFilterPill.id` | `src/lib/admin-toolkit/list-toolbar.ts` |

Three rows need a note.

`audit-2-01` is held. The refuter found that the tests at `motion-vocabulary.test.ts:314-339`
assert each abstention's reason, and that `check()` returns an empty list for an abstention and
for a miss alike. Retiring the function drops the only tests that tell the two apart. The task
records it as declined, and its baseline entry stays.

`sveltekit-3-02` deletes no test. Its 36 test files move to `createContentRoutesInternal`, which
the wrapper's body already returns.

`sveltekit-3-06` deletes the cases that only call `validateCsrfToken`, and moves one. The case at
`csrf.test.ts:239`, "leaves the original body readable by the action", is the only test of the
body clone that `guard.ts:305` relies on, so it moves to `csrfTokenVerdict`.

## The narrowed findings

A task applies each of these as its `refuter_evidence` narrows it. `--show <id>` prints the whole
line.

| Finding | Task | What the refuter changed |
| --- | --- | --- |
| `admin-toolkit-1-08` | `admin` | `tick().then` has 23 sites in `src/lib`, so the fix belongs to the pattern, and it rewrites code. An async `$effect` drops its cleanup. |
| `admin-1-13` | `admin` | `.cairn-ml-name` stays, because a layout assertion reads it. The three `data-cairn-*` hooks go. |
| `guidance-1-31` | `exports` | `IMPORT_LINE` has three more literal copies: `bake-template.mjs:163`, `templates/waymark/CLAUDE.md:1`, and `claude/snippets/claude-md-import.txt:1`. Deriving it stops no staleness. |
| `audit-2-01` | `exports` | The redundancy claim fails. The spec holds it. |
| `audit-2-21` | `exports` | The `DAISY_THEME_BLOCK` regex twin stands. A merged parse would change behavior. |
| `small-folders-1-01` | `exports` | The map-freeze test at `conditions.test.ts:225` goes with the export. |
| `sveltekit-3-06` | `signin` | The body-clone test moves. `csrf.ts:163-164` and `admin-smoke-test.md:199` also cite the name. |
| `content-1-18` | `engine` | Only `content/manifest.ts:10` and `media/usage.ts:30` import `extractMediaRefs`. |
| `content-1-20` | `engine` | Only `content/manifest.ts:9` and `content-routes-entry-write.ts:12` import `extractCairnLinks`. |

## Renames

Thirteen findings rename an internal name under the criteria file's N1. None has a hit in
`scripts/checks/api-surface.md`. `--old-names <task>` counts the lines under `src` and the dev
package that still hold an old name.

| Task | Old names | Lines today |
| --- | --- | --- |
| `exports` | `keyKnownUnhealthy`, `tidyKeyPresent`, `cachedProbeResult` | 34 |
| `signin` | `sessionCookieName`, `csrfCookieName`, `roleHome`, `noRuleReason`, `targetFromRouteId`, `recentlyIssued` | 114 |
| `engine` | `extractMediaRefs`, `extractIncludes`, `extractCairnLinks`, `deriveGettingStarted` | 84 |

The four `engine` names sit in 19 files. Every one matches a glob on `delete-engine`'s `Files:`
line, and none matches an Ask-only glob.

## Show tasks against the Ask-only list

`claude-show-merge --ask-only glw907/cairn-cms` prints 25 globs. `claude-show-merge` matches a path
with `PurePosixPath(path).full_match(glob)`, and a scratch script ran the same call over each
task's paths.

- `engine`: 0 of 36 finding paths fall outside the task's globs, and 0 fall in an Ask-only glob.
- `admin`: 0 of 23 finding paths fall outside, and 0 in an Ask-only glob. The globs
  `src/lib/admin/[!Cc]*` and `src/lib/admin/[Cc][!s]*` skip two files in that folder,
  `CsrfField.svelte` and `csrf-context.ts`. Both are Ask-only.
- `exports`: 0 of 36 finding paths fall in an Ask-only glob. The task is Ask because it prunes the
  baseline under `scripts/checks/` and edits a `.claude` skill line.
- `signin`: 13 of 15 paths are Ask-only.

`admin-1-13`'s hooks are read by `src/tests/component/CairnMediaLibrary.test.ts` and
`examples/showcase/e2e/media-pass-b.spec.ts`, so `delete-admin`'s globs include the e2e specs.

## File-list searches

| Search | Hits | What changes |
| --- | --- | --- |
| `grep -rnw --exclude-dir=fixtures 'createContentRoutes' src packages skills docs/admin docs/editors .claude/skills README.md vitest.config.ts ROADMAP.md` | 504 | 36 test files (477 lines) move to the internal name. `vitest.config.ts:179` is a comment. `ROADMAP.md:47` lists the name among the public seams, and `scripts/checks/api-surface.md` has 0 hits for it. 24 hits under `src/lib` and `packages` are the wrapper and comments. `.claude/skills/cairn-writing-engine-code/references/code-idioms.md:188` is repointed. One more hit, in the release-body fixture under `src/tests/unit/fixtures/`, is a copy of a published release note and stays. |
| `grep -rnw 'validateCsrfToken' src packages skills docs/admin docs/editors .claude/skills README.md` | 12 | `csrf.ts:36,163,164,200`, seven lines of `csrf.test.ts`, and `.claude/skills/cairn-build/references/admin-smoke-test.md:199`. |
| `grep -rn 'trigger={false}' src/lib --include=*.svelte` | 15 | All go. |
| `grep -rlE 'trigger\?: boolean' src/lib --include=*.svelte` | 8 files | All lose the prop. With the search above, 11 files, all under `delete-admin`'s globs. `DeleteDialog.test.ts:53` passes `trigger: false`, and the six cases of `RenameDialog.test.ts` click the built-in button. Each of the eight components exports `open()`. No example, template, skill, or doc passes the prop. |
| `grep -rnE "(resolve\|join\|new URL)\(.*'\.\./\.\." scripts --include=*.mjs`, less `scripts/repo-root.mjs` | 38 in 34 files | All move to `repoRoot`: 31 under `scripts/build` and `scripts/theme` (16 of them in `.test.mjs` files), 6 under `scripts/release`, and `scripts/lab/reskin-fixture.mjs:32`. |
| the self-name search in the spec's `delete-tooling` table | 55 in 30 files | Each string loses its leading check name. Some report no problem, such as `check-editor-quotes.mjs:251` and `:271`, and lose it too: `runCheck` (`scripts/checks/shared.mjs:16`) prints the name in its verdict line. |
| the `FAIL` search in the same table | 3 | `check-audit-pack.mjs:252`, `check-custom-surface.mjs:215`, `check-public-scope.mjs:122`. |
| `grep -rl 'removeOwnerIfNotLast' migrations examples/showcase/migrations templates/waymark/migrations` | 3 | The comment in each `0003_preview.sql`. The name has 0 hits in `src/lib`, scripts, skills, docs, and packages. |

## The eight backlog items

The scoped sweep read each item under `### delete` against the code.

| Item | Verdict | The mechanism today |
| --- | --- | --- |
| #582 | keep, built by `delete-tooling` | `scripts/build/setup-overlay/.github/workflows/deploy.yml:29` runs `npx wrangler d1 migrations apply AUTH_DB --remote`. wrangler is 4.168.0 here, in the template, and in the showcase. `npx wrangler d1 migrations apply --help` prints `-y, --force  Automatically apply all pending migrations without prompt`. The workflow lives only in the overlay. |
| #578 | reword | See "Branches". |
| #570 | reword, built by `delete-tooling` | `scripts/repo-root.mjs` exports `repoRoot(moduleUrl)`, which climbs two levels and whose header names this item. 28 files import it. 38 lines in 34 other files still compute the root inline: 31 under `scripts/build` and `scripts/theme`, 6 under `scripts/release`, and 1 under `scripts/lab`. `scripts/catalog/` has none, and 9 of its files import `repoRoot`. Two sources sit three levels deep: `scripts/theme/conformance/manifest.mjs:15` and `scripts/theme/viewer/fixture.mjs:13`. |
| #569 | reword, built by `delete-tooling` | `scripts/checks/shared.mjs:25` prints `<name>: OK` or `<name>: FAIL`. 55 returned, pushed, or thrown strings open with a check's name, and 3 hold a `FAIL` word. The rule `CONSOLE_STRING_ARG` at `check-idioms.mjs:146` reads only the first argument of `console.log` and `console.error`. Three unit test files pin a self-name leader. |
| #567 | keep, built by `delete-tooling` | `eslint.config.js` (`SCRIPT_FILES`), `scripts/checks/check-comments.sh`, and the `lint` script at `package.json:67` each list the scripts. `fast-lane.mjs` is in `package.json` only, and `shared.mjs` in the other two only. |
| #310 | reword, split between two tasks | `src/tests/unit/check-self-use.test.ts` holds 4 lines with an `IfNotLast` name. The comment in three `0003_preview.sql` copies names `removeOwnerIfNotLast`. `src/lib/auth/store.ts` has no such helper, and the surviving function is `deleteEditor`. The migrations are Ask-only, so that half goes to `delete-signin`. |
| #306 | keep, built by `delete-tooling` | `npm run test:coverage` prints `Missing script: "test:coverage"`. vitest is `^5.1.2` and `@vitest/coverage-v8` is absent. With `@vitest/coverage-v8@5.1.2` installed unsaved, `npx vitest run --project <p> <file> --coverage --coverage.provider=v8 --coverage.include=src/lib/**/*.ts --coverage.reportOnFailure --coverage.reporter=text-summary` exits 0 on the `unit`, `integration`, and `component` projects. |
| #303 | drop | The two wrappers share `scopeReport` in `audit-gate.mjs` and must keep distinct scopes, because the `no-uncompiled-class` rule gives 128 errors under the wider one. A fold would save about 50 lines. The strongest case for keeping the item is one script fewer to maintain, and the shared module already holds the logic both use. |

The highest id in `BACKLOG.md` and the archive is 598, so this spec files #599 and #600. A task files no item. Its declines stay in its outcome
file, because two tasks running side by side would take the same id, and `claude-show-merge`
refuses a pull request when `main` changed a file it also changes.

## Branches

`python3 -I docs/internal/plans/2026-11-30-cleanup-delete-branches.py`, run after
`git fetch --prune origin`, reads every remote branch and every local `worktree-agent-*` branch.
It deletes nothing. A branch is proven by the first test that holds: its tip is an ancestor of
`origin/main` (`ancestor`), `git cherry` finds every commit on `origin/main` as an equal patch
(`patches`), its tree equals the tree it forked from (`empty`), or merging it leaves
`origin/main`'s tree unchanged (`no change`).

Today 55 remote branches are proven, 54 by `ancestor` and `gate-related` by `patches`. No local
branch is proven. This spec's branch, `worktree-delete-spec`, stays until it merges. These stay
too, each with the count of commits `origin/main` lacks:

- Remote, 14: `cairn-tool-a-probe2` 1, `docs-2b-close-handoff` 1, `docs-final-5` 1,
  `docs-final-capture` 1, `docs-reset-2a` 19, `docs-reset-2a-audiences` 7, `draft-docs-plans` 3,
  `pass-d-phase-1` 5, `pass-d-phase-3` 10, `reviewed-pages` 7, `theme-b-plan` 5,
  `wayfinder-retheme-lab` 4, `wayfinder-review-fixtures` 2, `worktree-status-close-overnight` 1.
- Local `worktree-agent-*`, 11: `a1564d8d2fe9d4d05`, `a1de51606a6b77ba7`, `a46caef05561ae211`,
  `a715dbae1a4d19b50`, `a77053bc8cf143a04`, `a80bcad226f68c0bf`, `a943e5950e64668fd`,
  `ac366357df99afbeb`, `ae4c12c022fb9ae00` (2 commits), `ae6c1cb02f56181a6` (2), and
  `af671d59d784abdfd`. Each other one has 1.
- Local, not read by the script: `ev1` to `ev4` and `rc-0.98.1-rc.2`.
- The stash `foundation3-task3-wip`.

The record `~/.local/state/cairn-removed-worktrees/deleted-branches.txt` holds 52 lines in the form
`<name> <sha>`. The prune appends one line per branch before it deletes that branch, so each
deletion can be undone with `git push origin <sha>:refs/heads/<name>`.

## Sources and labels

| Mechanism | Label | Source |
| --- | --- | --- |
| A task session under `/goal`, a fresh reviewer, a pull request | documented | `building-from-specs`, which cites Claude Code's best practices: "A fresh reviewer does help" (<https://code.claude.com/docs/en/best-practices>). |
| Show and Ask merge tiers | documented | Wilsenach, Ship/Show/Ask (<https://www.martinfowler.com/articles/ship-show-ask.html>). |
| knip in production mode behind a baseline that only shrinks | documented in this repo | `docs/decisions/0001-dead-internal-code-check.md`: "each existing finding as one named baseline entry in a list that only shrinks". `npm run check:dead-code` exits 0 today with `check:dead-code: OK`. |
| The ancestor proof for a branch | documented | `git help merge-base`: "Check if the first \<commit\> is an ancestor of the second \<commit\>, and exit with status 0 if true, or with status 1 if not." |
| The equal-patch proof | documented | `git help cherry`: "Determine whether there are commits in \<head\>..\<upstream\> that are equivalent to those in the range \<limit\>..\<head\>." |
| `--force` on `d1 migrations apply` | documented | The `--help` line quoted under #582. |
| The v8 coverage provider | documented, and probed | The probe under #306. |
| A failing test first and a live admin smoke on sign-in work | repo rule | `cairn-build`, "Conventions" and "Close checklist". |
| One outcome line per finding, read by a script | assembled | After the audit's ledger and its `--unread` check, which this repo ran on 2026-11-29. |
| The four-way split | assembled | From the ledger's `risk` and `baseline` keys and the Ask-only list. |
| The decline limit of one finding in ten | invented | No source. The audit's refuter upheld or narrowed every `delete` finding, so a task that declines more than a tenth is meeting something the audit missed. |

## The screen

Each choice got Zimmermann's seven tests. None passes, so the spec proposes no decision record.

- Applying the ledger's verdicts: Geoff ruled on them in `cleanup-audit-rulings`, and the dead-code
  record already covers the baseline.
- The four-way split and the outcome file: scaffolding that ends with the spec's last merge.
- `repoRoot` climbing to the engine's `package.json`: one helper with 28 importers, and reversing
  it edits that one file.
- A leading check name barred from every problem string: the rule already exists for `console`
  calls, and this widens it.
- `@vitest/coverage-v8` as a devDependency: it is vitest's first-party provider, pinned to
  vitest's version, and it runs only on request.
- `--force` in the starter deploy workflow: one flag, undone by removing it.

## Minutes

`task-report --repo cairn-cms --since 2026-11-10` gives a median actual path of 138.5 minutes
(p90 223) over 18 tasks, actual over planned at 0.7, a median CI wait on a pull request of 41.1
minutes, and a median of 1.5 fix rounds. Like tasks: `deps-sweep` planned 150 and took 47,
`audit` planned 270 and took 83, and `adapter-major` planned 120 and took 180.

`delete-exports` (150) and `delete-signin` (150) sit above the median for the baseline prune and
for the failing test and the smoke. `delete-tooling` (180) holds six small builds across 34 files with an
inline root and 30 with a self-name string. `delete-engine` and `delete-admin` (120 each) match `adapter-major`'s plan.

## The denials log

`~/.local/state/claude-denials.jsonl`, 182 lines, read for 2026-10-31 to 2026-11-30. Nothing was
refused for `check:dead-code`, `check:surface`, `npm run lint`, `npm install`, or a coverage run.
Four refusals bear on the tasks, and each has a plain form that runs:

- `npm run emit:template` inside a compound line with `cd` and a redirect (2026-11-30). Run it
  bare from the worktree root.
- `wrangler dev` started in a compound line that opened with `pkill` (2026-11-30). Follow
  `admin-smoke-test.md`, which starts it alone.
- `git push origin --delete` in a compound line (2026-11-02). The prune runs one plain call per
  branch, in Geoff's session, after he confirms the dry run.
- A `vitest` line piped to `grep` (2026-11-13). Redirect to a file and read the file.

In a worktree, git runs as plain, separate calls (`cairn-build`, "Set up a worktree").

## Live sessions

On 2026-11-30 cairn-cms has no open pull request, and no session is working in it. The
backlog-setup session works in the standards repo. The workstation backlog spec has not landed,
so this spec files its two new items under `## Unplaced`.
