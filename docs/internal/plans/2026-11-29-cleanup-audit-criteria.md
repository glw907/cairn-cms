# Cleanup audit: criteria and ledger

The `audit` task of `2026-11-29-cleanup-audit-spec.md` reads the engine against this file. A reader
agent applies the tests to one unit of code. A refuter agent tries to overturn each finding. The audit
session writes what survives to the ledger. Nobody changes code, and the session never edits this
file. The reader and refuter briefs are in `2026-11-29-cleanup-audit-briefs.md`.

Every test below rests on a published source or a rule Geoff approved, quoted beside it. A reader
that wants to report something no test covers leaves it out.

## What a finding is

A finding names one path, one line, one symbol, one test id from this file, and evidence a second
agent can run again: a search with its hit count, or a quoted line. It carries one verdict.

| Verdict | Means |
| --- | --- |
| `keep` | The code earns its place as it stands. |
| `reshape` | The code is needed and its form is wrong: it moves, merges, splits, or loses a part. |
| `retire` | The code goes, and nothing replaces it. |

These are never findings:

- Style, naming taste, or comment wording.
- Anything ESLint, `svelte-check`, or a check in `scripts/checks/registry.mjs` already fails on.
- A proposal that adds a layer, a file, an option, a type parameter, or a test. Claude Code's best
  practices warn that "A reviewer that's asked to find problems will always find *something*. If you
  fix every finding, you end up with extra abstraction layers and tests for cases that can't happen."
  (<https://code.claude.com/docs/en/best-practices>). A fix here removes or moves code.
- A guess. A finding with no search or quoted line behind it is dropped.

A unit with nothing to report is a good result. Report nothing rather than reach.

## Part A: does the code need to exist

| Id | Test | Source | Exception |
| --- | --- | --- | --- |
| X1 | No production code calls it. A search finds callers only in `src/tests`, in a `*.test.ts` file, or in `scripts/`, or finds none. | "A variable, parameter, field, method or class is no longer used (usually because it's obsolete)." and "Delete unused code and unneeded files." (<https://refactoring.guru/smells/dead-code>). "when code is imported by test, technically this code is not 'unused'." (<https://dev.to/saleor/cleaning-up-large-frontend-codebase-1ani>) | A name published through an entry point: use D2. |
| X2 | A parameter, option, hook, branch, or type parameter exists for a caller that isn't there. No call site passes it, or every call site passes one value. | "some capability we presume our software needs in the future should not be built now because "you aren't gonna need it"." (<https://martinfowler.com/bliki/Yagni.html>). "There's an unused class, method, field or parameter." (<https://refactoring.guru/smells/speculative-generality>) | "If you're working on a framework, it's eminently reasonable to create functionality not used in the framework itself, as long as the functionality is needed by the frameworks's users." (same page). A documented site seam is such functionality. |
| X3 | Shared code serves callers that steer it with flags or conditional paths, or an interface has one implementation. | "If you find yourself passing parameters and adding conditional paths through shared code, the abstraction is incorrect." (<https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>). "any abstraction that makes it harder to understand the code for current requirements is presumed guilty." (Fowler, Yagni) | An interface that a test double or a site implements. |
| X4 | A module or function only hands its work to another. | "If a class performs only one action, delegating work to another class, why does it exist at all?" (<https://refactoring.guru/smells/middle-man>) | "A middle man may have been added to avoid interclass dependencies." (same page). A pass-through that holds a layer boundary of the target stays. |
| X5 | A file, component, or helper does too little to justify a reader opening it. | "if a class doesn't do enough to earn your attention, it should be deleted." (<https://refactoring.guru/smells/lazy-class>) | An entry point, a type-only module an entry point needs, or a file a build tool requires by name. |
| X6 | Two fragments do the same job in nearly the same words. | "Two code fragments look almost identical." (<https://refactoring.guru/smells/duplicate-code>) | "prefer duplication over the wrong abstraction" (Metz). Report a pair only when the two would change together. |
| X7 | The engine hand-rolls what an installed dependency provides, and the sweep's leverage list names the code. | "every upgrade carries a refactor decision", over "features to leverage (code the repo hand-rolls that the package now provides)" (the `standards:dependency-upgrade` skill, Geoff's standing rule) | Taking the dependency's form would change behavior a test pins. |

For X1, give the class: `dead` (no caller), `test-only`, or `script-only`.

## Part B: is it idiomatic SvelteKit

| Id | Test | Source |
| --- | --- | --- |
| K1 | A packaged module runs code at import time, or a module that non-Kit code can reach imports `$app/*`. | "It is a best practice to avoid side effects in your code." and "You should avoid using SvelteKit-specific modules like `$app/env` in your packages unless you intend for them to only be consumable by other SvelteKit projects." (<https://svelte.dev/docs/kit/packaging>) |
| K2 | Server-only code is reachable from a browser entry point, or carries no server marking. | "Add a `server` segment to the filename, e.g. `server.js` or `secrets.server.ts`." and "Place it in a `server` directory anywhere in your project" (<https://svelte.dev/docs/kit/server-only-modules>) |
| K3 | A server module keeps request data in a module-level variable, or state lives in a shared module where context would hold it. | "it's important not to store data in shared variables." (<https://svelte.dev/docs/kit/state-management>). "Consider using context instead of declaring state in a shared module." (<https://svelte.dev/docs/svelte/best-practices>) |
| K4 | A `load` has side effects, or awaits its parent before work that doesn't need it. | "your `load` functions should be _pure_" (state management page). "Take care not to introduce waterfalls when using `await parent()`." (<https://svelte.dev/docs/kit/load>) |
| K5 | Request-handling code signals a condition the user should see with a plain `throw`. | "An app error is one thrown from your app code using the `error` function imported from `@sveltejs/kit`" and "An _unknown_ error is any other exception that occurs while handling a request." (<https://svelte.dev/docs/kit/errors>) |
| K6 | A form action reports a validation failure some way other than `fail`, or a form the admin posts lacks `use:enhance` with no stated reason. | "The `fail` function lets you return an HTTP status code (typically 400 or 422, in the case of validation errors) along with the data." and "The easiest way to progressively enhance a form is to add the `use:enhance` action" (<https://svelte.dev/docs/kit/form-actions>) |
| K7 | Several `handle` functions are chained by hand. | "You can define multiple `handle` functions and execute them with the `sequence` helper function." (<https://svelte.dev/docs/kit/hooks>) |
| K8 | An `$effect` copies state into other state, or computes a value `$derived` would. | "Effects are an escape hatch and should mostly be avoided. In particular, avoid updating state inside effects." and "To compute something from state, use `$derived` rather than `$effect`" (<https://svelte.dev/docs/svelte/best-practices>) |

## Part C: the idiom charter

`.claude/skills/cairn-writing-engine-code/references/code-idioms.md` holds the engine's rules,
E1 to S4. Cite a rule by its id when the code breaks it and no check enforces it. M3 covers a
re-export left behind by a move.

## Part D: seams

| Id | Test | Source |
| --- | --- | --- |
| D1 | A module imports from a layer above the one it sits in. The order is "Layers in dependency order" in `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-target.md`. | The target (Geoff approved it on 2026-11-17). |
| D2 | A published name has no user: the showcase, `templates/`, `docs/`, and `skills/` never name it. | Speculative generality, with its framework exception. A published name stays when a doc or a packaged skill teaches a site to use it. |

A `retire` or a rename under D2 breaks sites: "if you remove any paths from `exports` or any
`export` conditions inside them from your existing library, that should be regarded as a breaking
change." (<https://svelte.dev/docs/kit/packaging>). Mark it `risk: seam`.

## Rules that bind every finding

1. A finding in a sign-in or data path (`risk: auth-data`, the paths in `cairn-build` "Risk classes")
   is never `retire` unless the refuter names the test that covers the behavior.
2. A finding gets a round. `delete` is a removal no caller notices. `surface`, `layers`, `errors`,
   and `editor` are work those rounds own. `stock` is code that round replaces or deletes, which the
   delete spec leaves alone. `none` goes with `keep`. The rounds are lines 84 to 91 of
   `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`.
3. Evidence runs to 60 words at most.

## The ledger

`docs/internal/record/2026-11-29-cleanup-ledger.jsonl` holds one JSON object a line. Anthropic's
harness write-up landed on JSON for such a file "as the model is less likely to inappropriately change
or overwrite JSON files compared to Markdown files."
(<https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents>). The session
appends a unit's lines when that unit's refuter returns. A restarted session skips every unit whose
`unit` line has the status `read`.

A `unit` line, for a unit that was read and for one that was not:

```json
{"kind":"unit","unit":"src/lib/delivery#1","status":"read","reader":"opus high","findings":3,"overturned":1}
{"kind":"unit","unit":"src/lib/github#1","status":"unread","reason":"the reader's lines failed check 2 twice"}
```

A `finding` line:

```json
{"kind":"finding","id":"delivery-1-02","unit":"src/lib/delivery#1","path":"src/lib/delivery/xml.ts","line":41,"symbol":"escapeCdata","test":"X1","class":"dead","reader_verdict":"retire","verdict":"retire","evidence":"grep -rn escapeCdata src packages: 1 hit, the definition","refuter":"upheld","refuter_evidence":"same search, same count; not in api-surface.md","round":"delete","lines":12,"risk":"ordinary","baseline":"src/lib/delivery/xml.ts::exports::escapeCdata"}
```

| Key | Value |
| --- | --- |
| `id` | `<folder>-<unit number>-<two digits>`, unique in the file |
| `symbol` | The name, or `*` for a finding on a whole file |
| `test` | One id from this file, or a charter rule id |
| `class` | `dead`, `test-only`, `script-only`, `over-built`, `misplaced`, `non-idiomatic`, or `seam` |
| `reader_verdict` | What the reader proposed |
| `verdict` | What stands after the refuter: an overturned finding becomes `keep` |
| `refuter` | `upheld`, `narrowed`, or `overturned`; `none` only when `reader_verdict` is `keep` |
| `round` | `delete`, `surface`, `layers`, `errors`, `stock`, `editor`, or `none` |
| `lines` | Lines the change removes or moves, to the nearest ten |
| `risk` | `ordinary`, `auth-data`, `runner`, or `seam` |
| `baseline` | The matching entry of `scripts/checks/dead-code-baseline.json`, or `null`. An entry reads `<file>::<kind>::<name>`. The kind is `files`, `exports`, or `types`, and an unused file's name is its path. |

Every entry of the dead-code baseline gets a finding line, in the unit that holds its file. A tool
finding is still read: the reader confirms it with a search, and `keep` is the verdict when the tool
is wrong.

A `pilot` line records one attempt at the three-unit step:

```json
{"kind":"pilot","attempt":1,"proposed":14,"standing":11,"percent":78}
```

`proposed` counts the findings on `src/lib/audit#1`, `src/lib/sveltekit#1`, and
`src/lib/admin-toolkit#1` whose `reader_verdict` is `reshape` or `retire`. `standing` counts those
the refuter upheld or narrowed. `percent` is `standing` over `proposed`, rounded down, or 100 when
nothing was proposed. Below 70, the session revises the briefs file, removes those three units' lines,
reads them again, and appends a second `pilot` line. Both `pilot` lines stay.

### Ledger checks

Check 1 prints `true` or `false`, and the others print a count. The spec's done items say what each
must print. The count of unread units comes from the unit script:
`python3 -I docs/internal/plans/2026-11-29-cleanup-units.py --unread $L`.

```sh
L=docs/internal/record/2026-11-29-cleanup-ledger.jsonl
# 1. The last pilot line met the 70 percent bar.
jq -s '[.[] | select(.kind=="pilot")] | last | .percent >= 70' $L
# 2. Finding lines with a missing or empty required key.
jq -s '[.[] | select(.kind=="finding") | select([.id,.unit,.path,.symbol,.test,.class,.reader_verdict,.verdict,.evidence,.refuter,.round,.risk] | all(type=="string" and length>0) | not)] | length' $L
# 3. Proposed changes no refuter answered.
jq -s '[.[] | select(.kind=="finding" and .reader_verdict!="keep") | select(.refuter | IN("upheld","narrowed","overturned") | not)] | length' $L
# 4. Baseline entries with no finding line.
jq -s --slurpfile b scripts/checks/dead-code-baseline.json '[.[] | select(.kind=="finding") | .baseline] as $seen | [$b[0][] | select(IN($seen[]) | not)] | length' $L
```

## Units

A unit is what one reader takes. `docs/internal/plans/2026-11-29-cleanup-units.py` holds the rule and
prints the table. It takes every `.ts`, `.svelte`, and `.css` file under `src/lib` and
`packages/cairn-cms-dev/src`, with test files left out, and sorts them within a top-level folder. A
unit holds at most 4,000 lines, and a file over 2,000 lines is a unit alone. The files directly in
`src/lib` and every folder under 600 lines are read together as `src/lib/small-folders`. Run with
`--files <unit>`, the script prints that unit's files.

The table is the script's output on 2026-11-29: 29 units over 72,633 lines. The `audit` task runs
the script on its checkout and reads what it gets.

| Unit | First file | Last file | Files | Lines |
| --- | --- | --- | --- | --- |
| `packages/cairn-cms-dev/src#1` | `packages/cairn-cms-dev/src/env.d.ts` | `packages/cairn-cms-dev/src/repository-backend.ts` | 15 | 2524 |
| `src/lib/admin#1` | `src/lib/admin/CairnAdmin.svelte` | `src/lib/admin/ComponentForm.svelte` | 7 | 3850 |
| `src/lib/admin#2` | `src/lib/admin/ComponentInsertDialog.svelte` | `src/lib/admin/DetailsPanel.svelte` | 6 | 1437 |
| `src/lib/admin#3` | `src/lib/admin/EditPage.svelte` | `src/lib/admin/EditPage.svelte` | 1 | 2924 |
| `src/lib/admin#4` | `src/lib/admin/EditorToolbar.svelte` | `src/lib/admin/MarkdownHelpDialog.svelte` | 11 | 3900 |
| `src/lib/admin#5` | `src/lib/admin/MediaAltFillDialog.svelte` | `src/lib/admin/MediaReplaceDialog.svelte` | 9 | 3758 |
| `src/lib/admin#6` | `src/lib/admin/MediaUploadDialog.svelte` | `src/lib/admin/admin-nav-icons.ts` | 16 | 2594 |
| `src/lib/admin#7` | `src/lib/admin/cairn-admin.css` | `src/lib/admin/editor-modes.ts` | 14 | 3785 |
| `src/lib/admin#8` | `src/lib/admin/editor-placeholder.ts` | `src/lib/admin/spellcheck-worker.ts` | 22 | 3281 |
| `src/lib/admin#9` | `src/lib/admin/spellcheck.ts` | `src/lib/admin/typed-confirm.ts` | 7 | 2034 |
| `src/lib/admin-toolkit#1` | `src/lib/admin-toolkit/AdminTable.svelte` | `src/lib/admin-toolkit/pagination-window.ts` | 14 | 2946 |
| `src/lib/audit#1` | `src/lib/audit/bin.ts` | `src/lib/audit/rules/static/motion-property.ts` | 20 | 3762 |
| `src/lib/audit#2` | `src/lib/audit/rules/static/motion-vocabulary.ts` | `src/lib/audit/sheet.ts` | 18 | 3886 |
| `src/lib/audit#3` | `src/lib/audit/suppress.ts` | `src/lib/audit/types.ts` | 2 | 418 |
| `src/lib/auth#1` | `src/lib/auth/access.ts` | `src/lib/auth/types.ts` | 6 | 1212 |
| `src/lib/content#1` | `src/lib/content/adapter.ts` | `src/lib/content/reference-index.ts` | 23 | 3978 |
| `src/lib/content#2` | `src/lib/content/references.ts` | `src/lib/content/url-policy.ts` | 8 | 997 |
| `src/lib/delivery#1` | `src/lib/delivery/CairnHead.svelte` | `src/lib/delivery/xml.ts` | 18 | 1769 |
| `src/lib/github#1` | `src/lib/github/backend.ts` | `src/lib/github/types.ts` | 6 | 968 |
| `src/lib/guidance#1` | `src/lib/guidance/bin.ts` | `src/lib/guidance/install.ts` | 3 | 1066 |
| `src/lib/media#1` | `src/lib/media/bulk-delete-plan.ts` | `src/lib/media/usage.ts` | 14 | 1207 |
| `src/lib/render#1` | `src/lib/render/collect-headings.ts` | `src/lib/render/table-scroll.ts` | 17 | 2332 |
| `src/lib/reproductions#1` | `src/lib/reproductions/ReproContext.svelte` | `src/lib/reproductions/validate.ts` | 12 | 2516 |
| `src/lib/small-folders#1` | `src/lib/admin-sources.css` | `src/lib/public/index.ts` | 30 | 2413 |
| `src/lib/sveltekit#1` | `src/lib/sveltekit/admin-action.ts` | `src/lib/sveltekit/content-routes-entry-destructive.ts` | 14 | 3679 |
| `src/lib/sveltekit#2` | `src/lib/sveltekit/content-routes-entry-read.ts` | `src/lib/sveltekit/content-routes-shared.ts` | 12 | 4000 |
| `src/lib/sveltekit#3` | `src/lib/sveltekit/content-routes-shell.ts` | `src/lib/sveltekit/static-admin-page.ts` | 21 | 3958 |
| `src/lib/sveltekit#4` | `src/lib/sveltekit/tidy-key-health.ts` | `src/lib/sveltekit/workers-env.ts` | 5 | 512 |
| `src/lib/vite#1` | `src/lib/vite/assemble.ts` | `src/lib/vite/resolve-root.ts` | 5 | 927 |

`src/lib/small-folders#1` is the files directly in `src/lib` plus the folders `auth-crypto`,
`cloudflare`, `design`, `diagnostics`, `islands`, `log`, `nav`, and `public`.

## Target brief

One more reader checks the 17 November target's premises against today's code, after the last unit.

```text
You are checking four claims in ~/Projects/initiatives/theme-garden/specs/2026-11-17-route-target.md,
section "Reuse or rewrite, part by part", against the cairn-cms checkout you are in. You change
nothing.

The claims: 32 upward imports; 169 plain throws; published names nobody uses; a 2,924-line
src/lib/admin/EditPage.svelte to split. The rounds that fix them are surface, layers, errors, and
editor. Lines 84 to 91 of ~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md list
all eight rounds: tool-delete and checks, which are merged, then surface, layers, errors, stock,
editor, and themes.

For each claim give the count today, the command that produced it, and whether the round planned for
it still fits. Then read docs/internal/record/2026-11-29-cleanup-ledger.jsonl. Say which findings no
round covers, which sit in code round stock replaces, and which planned round work the ledger shows
is not needed. At most 500 words, counts first.
```
