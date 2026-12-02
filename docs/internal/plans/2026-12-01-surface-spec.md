# Approve round `surface`: remove the published names nobody uses

Status: approved

This spec removes the options, props, and exports you ruled out on 2026-11-17 and 2026-11-30,
puts one `validate` hook where `refine` and `behavior` were, and builds three backlog items about
the checks on the published surface. It runs as five tasks. Four of them stack, so a child starts
when its parent's pull request is ready, and one night's run ends with five pull requests for one
sitting. Approving this page approves the five tasks, the stack, the backlog edits, and one rule:
a type that leaks through a published signature is published only when a site's code has to name
it. It keeps one prop you ruled out, `themeOverride`, because the docs figures use it, and "Calls
Claude made" opens with that call. `2026-12-01-surface-research.md` holds the evidence.

## Intent

The route's round: "The published names nobody should use are gone." Geoff, 2026-11-29: "clean and
organized seams, and no dead code". On 2026-12-01 he took #326, #249, and #311 into the spec
and asked that the tasks run overnight if possible.

Goals:

- Every name in "What Geoff ruled" of the research file is gone from the code, the showcase, the
  packaged skills, and the docs.
- A field set and a block definition each take one `validate` hook that fails closed.
- `check:surface` ignores union order, `check:symbols` fails a removed name that an unreleased
  entry still teaches, and the leak check walks a type alias's type arguments.

Non-goals: no version bump, no publish, no change to a sign-in path, no finding from rounds
`layers`, `errors`, or `editor`, and no backlog item built beyond #326, #249, #311, and #607.

The spec fails, even with green checks, if a removed name survives under an alias or a re-export,
if a test is loosened or deleted to let a removal pass, or if the snapshot gains or loses a name
its task's table doesn't give.

## Approaches

1. A chain as `building-from-specs` runs one, the plainest. Every task edits the snapshot under
   `scripts/checks/`, so every task is Ask, and the last task starts after four sittings.
2. Tasks side by side from `main`. Each edits the snapshot, so the second merge conflicts after
   its session has ended.
3. A stack, the pick, because the overnight run needs it. Each child builds on its parent's ready
   branch, so nothing conflicts, and the merges wait for one sitting.

## When it goes wrong

- A name that can't leave as written stays. Its reason goes under `## For Geoff`, its row is
  marked unmet, and the tasks stacked on it don't launch.
- A stacked task's merge of its parent is refused. It tries `git pull --ff-only origin
  worktree-<parent>` once, then ends with a draft.
- You send a parent back. After its fix merges, each task stacked on it is sent back with one
  instruction: merge `origin/main`, rerun the gate, and repair what the fix changed.
- A task reaches its time clause. Its draft says what is left, and no child launches.
- CI on `main` first runs the new `check:symbols` rule over the stack's entries after the
  merges. A red there is a wording fix, landed as a direct change.
- The leak rule doesn't settle a type. It stays unnamed, since publishing a name later breaks
  nothing.

## Mechanisms

The stack and the names script are assembled from documented pieces, and the leak rule comes
from the ruling `cleanup-hide-internals`. Everything else is documented. The research file quotes
each source.

## Shared assumptions

1. A stacked task can fast-forward its fresh worktree to its parent's branch under auto mode. It is
   the least proven, run today only in a scratch clone, and `surface-validate` tests it first.
2. No site uses a removed name. The audit searched the showcase, the skills, and the docs.

## Files and commands

`python3 -I docs/internal/plans/2026-12-01-surface-names.py --base <ref>` prints the names a branch
removed from the snapshot and the names it added. The research file's "Searches" gives each search
with its count. Every command in the tables ran today, and a guard row must still pass. The
approval commit pushes this spec, the research file, and the script to `main` before the chain
starts.

## Tasks

Stops: one sitting, after the run. `surface-checks`, Geoff's merge, which nothing waits on; then
`surface-options`, `surface-validate`, `surface-exports`, and `surface-leaks`, Geoff's merges in
that order, each stacked on the one before.

Geoff starts the chain in his session on Sonnet at medium. Every gate is `cairn-build` "The gate",
and every review follows `building-from-specs` "Gates and review" on Opus at high. Each goal ends
when its items hold and `gh pr checks` exits 0. The tasks read only this repository.

Each of the four stacked tasks removes every use of a name and leaves no alias. It writes its
`CHANGELOG.md` entry with one `Consumers must:` line for each thing a site changes, and the
matching `MIGRATION-NOTES.md` lines. An entry names a removed symbol only in a sentence that says
it is removed, renamed, or replaced. The task runs
`npm run check:surface -- --update` after a fresh `npm run package` and commits the snapshot. When
it changes the showcase or a packaged skill, it runs `npm run emit:template` bare from the worktree
root and commits `templates/waymark`. It loads `cairn-writing-docs` before it edits a page under
`docs/admin/`. Its table also holds these guards, measured from its base, which is `origin/main`
for `surface-options` and the parent's branch for the rest:

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| No test is skipped | `grep -rnE '\.(skip\|todo\|only)\(' src/tests \| wc -l` | 0 | 0 |
| The two checks are left to `surface-checks` | `git diff --name-only <base>...HEAD -- scripts/checks/check-surface.mjs scripts/checks/check-symbols.mjs src/tests/unit/check-surface.test.ts src/tests/unit/check-symbols.test.ts \| wc -l` | 0 | 0 |
| No sign-in path changed | `git diff --name-only <base>...HEAD \| grep -cE '^src/lib/(auth\|auth-crypto\|github)/\|^src/lib/sveltekit/(csrf\|auth-\|commit-log\|guard\|preview)\|^src/lib/admin/(csrf-context\.ts\|CsrfField\.svelte)\|hooks\.server\.ts\|admin/signups/'` | 0 | 0 |
| The template matches the showcase | `npm run check:template` | exit 0 | exit 0 |

### Fix the two checks the removals lean on

Name: surface-checks  
Tier: ask  
Files: `scripts/checks/check-surface.mjs`, `scripts/checks/check-symbols.mjs`, `src/tests/unit/check-surface.test.ts`, `src/tests/unit/check-symbols.test.ts`  
Parent: none  
Launch: Opus at medium  

Minutes: 120, time clause 240. Risk class: `runner`.

Build #326 and #249, one commit each, tests first. `check:surface` compares
the members of a union as a set, at any depth of a shape, and the snapshot file keeps its bytes.
`check:symbols` reads the names that the snapshot at the newest release tag has and the working
tree's snapshot lacks. It fails one of them written in code voice under `## Unreleased` of
`CHANGELOG.md` or `MIGRATION-NOTES.md`, unless the list item or paragraph says the name is
removed, renamed, or replaced, or carries a `Consumers must:` line. The task edits no backlog file
and no changelog.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| A reordered union nested in a shape passes | `grep -c 'ignores the order of union members nested in a shape' src/tests/unit/check-surface.test.ts` | 0 | 1 |
| A changed member still fails | `grep -c 'still fails a changed union member' src/tests/unit/check-surface.test.ts` | 0 | 1 |
| A stale removed name fails | `grep -c 'an unreleased entry still teaches' src/tests/unit/check-symbols.test.ts` | 0 | 1 |
| A removal note passes | `grep -c 'inside a removal note' src/tests/unit/check-symbols.test.ts` | 0 | 1 |
| A `Consumers must:` line passes | `grep -c 'on a Consumers must line' src/tests/unit/check-symbols.test.ts` | 0 | 1 |
| Both test files pass (guard) | `npx vitest run --project unit src/tests/unit/check-surface.test.ts src/tests/unit/check-symbols.test.ts` | exit 0 | exit 0 |
| No test is skipped (guard) | `grep -rnE '\.(skip\|todo\|only)\(' src/tests \| wc -l` | 0 | 0 |
| The snapshot keeps its bytes (guard) | `git diff --stat origin/main...HEAD -- scripts/checks/api-surface.md \| wc -l` | 0 | 0 |
| Both checks pass (guard) | `npm run check:surface` and `npm run check:symbols` | exit 0 | exit 0 |

### Remove the sidebar flags and the unused config names

Name: surface-options  
Tier: ask  
Files: `src/lib/sveltekit/**`, `src/lib/content/**`, `src/lib/nav/site-config.ts`, `src/lib/admin/spellcheck.ts`, `src/lib/admin/MarkdownEditor.svelte`, `src/lib/admin/EditPage.svelte`, `src/lib/reproductions/**`, `src/tests/**`, `examples/showcase/**`, `templates/waymark/**`, `skills/**`, `docs/admin/**`, `.claude/skills/cairn-writing-docs/evals/**`, `scripts/checks/api-surface.md`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, `BACKLOG-ARCHIVE.md`  
Parent: none  
Launch: Opus at medium  

Minutes: 180, time clause 360. `standards:svelte-reviewer` also reads it.

The sidebar reads the access map alone: `ownerOnly` and `roles` leave nav entries and sections,
and `navFilter` goes. `ownerOnly` stays on `section-action.ts` and `admin-action.ts`, where it is a
server gate, and `hidden` stays. `tidy: { client }` becomes `tidyClient`, and `timeoutMs` goes.
The guard that names the removed `preview` key goes, and so does the `ADAPTER_MISPLACEMENTS`
table: an adapter key in `site.config.yaml` then fails as any unknown key does.
`ContentRoutesConfig` and `HandleInput` leave `/sveltekit`, and `guard.ts` keeps its
import of the interface. The base dictionary's filename and the site dictionary's path each keep
one home: the `spellcheckDictionary` fields, `MarkdownEditor`'s prop of that name, and the
one-entry lookup in `spellcheck.ts` go, and `dictionaryPath` turns required. Backlog #102, #112,
#130, and #161 move from `## Won't do` to the archive, each with the words the research file
gives it and "Geoff, 2026-11-17". The showcase's signups route keeps its comment.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| `ownerOnly` is off the sidebar | `grep -c 'ownerOnly' src/lib/sveltekit/{admin-nav,content-routes-shell,content-routes-context}.ts src/lib/reproductions/fixtures.ts` | 10, 2, 1, 2 | 0 for each |
| `roles` is off the sidebar | `grep -c 'roles?: string\[\]' src/lib/sveltekit/admin-nav.ts` | 2 | 0 |
| `navFilter` is gone | `grep -rn 'navFilter' src/lib --include=*.ts --include=*.svelte \| grep -v '\.test\.' \| grep -v 'src/lib/auth/' \| wc -l` | 13 | 0 |
| The tidy option has its new name | `grep -c 'tidyClient' src/lib/sveltekit/cairn-admin.ts` | 0 | 1 or more |
| The old tidy block is gone | `grep -cE 'tidy\?:' src/lib/sveltekit/cairn-admin.ts src/lib/sveltekit/content-routes-context.ts` | 1, 1 | 0, 0 |
| `timeoutMs` is gone | `grep -c 'timeoutMs' src/lib/sveltekit/content-routes-context.ts` | 2 | 0 |
| No skill teaches a removed option | `grep -rlE '\bnavFilter\b\|\btimeoutMs\b\|tidy: \{ ?client' skills \| wc -l` | 5 | 0 |
| The leftover guards are gone | ``grep -c 'has no `preview` key' src/lib/sveltekit/cairn-admin.ts`` and `grep -c 'ADAPTER_MISPLACEMENTS' src/lib/nav/site-config.ts` | 1, 3 | 0, 0 |
| An editor sees no owner-only link | `grep -rl 'hides an owner-only link from an editor under the access map alone' src/tests \| wc -l` | 0 | 1 |
| Each dictionary value has one home | `grep -rl 'dictionary-en-us.txt' src/lib --include=*.ts --include=*.svelte \| grep -v '\.test\.' \| wc -l`, and the same for `\.cairn/dictionary.txt` | 6, 3 | 1, 1 |
| The dictionary fields and prop are gone | `grep -c 'spellcheckDictionary' src/lib/content/{types,compose}.ts src/lib/sveltekit/content-routes-entry-read.ts src/lib/admin/{MarkdownEditor,EditPage}.svelte` | 1, 1, 2, 3, 1 | 0 for each |
| The one-entry lookup is gone | `grep -cE 'DICTIONARY_URLS\|resolveDictionaryUrl' src/lib/admin/spellcheck.ts` | 4 | 0 |
| `dictionaryPath` is required | `grep -c 'dictionaryPath?' src/lib/content/types.ts` | 1 | 0 |
| The four items left "Won't do" | `awk '/^## Won.t do/{f=1;next} /^## /{f=0} f' BACKLOG.md \| grep -cE '#(102\|112\|130\|161)\b'` | 4 | 0 |
| The archive holds them with the ruling | `grep -A3 -E '\*\*#(102\|112\|130\|161)\*\*' BACKLOG-ARCHIVE.md \| grep -c 'Geoff, 2026-11-17'` | 0 | 4 |
| Exactly two names are gone | `python3 -I docs/internal/plans/2026-12-01-surface-names.py --base origin/main` | `removed: (none)`, `added: (none)` | `removed: ContentRoutesConfig HandleInput`, `added: (none)` |

### Replace `refine` and `behavior` with one `validate` hook

Name: surface-validate  
Tier: ask  
Files: `src/lib/index.ts`, `src/lib/content/**`, `src/lib/render/**`, `src/lib/log/**`, `src/lib/sveltekit/content-routes-*.ts`, `src/tests/**`, `examples/showcase/**`, `templates/waymark/**`, `skills/**`, `docs/admin/**`, `.claude/skills/cairn-writing-docs/evals/**`, `docs/internal/engine-rulings.md`, `scripts/checks/api-surface.md`, `scripts/checks/check-self-use-allowlist.json`, `CHANGELOG.md`, `MIGRATION-NOTES.md`  
Parent: surface-options  
Launch: Opus at high  

Minutes: 180, time clause 360. `standards:svelte-reviewer` also reads it.

The research file's "The `validate` hook's shape" is the source. A field set's `validate` takes the
front matter and the body, runs only after the per-field checks pass, and
returns a message for each field it refuses. A block definition's `validate` does the same over
its attributes. A failure refuses the save with the message on the field the hook named. A throw
isn't caught: the save fails with a server error and commits nothing, and the site's build fails.
`BehaviorTable`, `FieldBehavior`, and the log event `content.field_behavior_failed` go, with the
event's row in `log-events.md`, the `FieldBehavior` entry in `check-self-use-allowlist.json`, and
the `cairn-writing-docs` case that grades on `refine`. Write each of the five tests first and watch
it fail. The
ruling `cleanup-one-validate-hook` gains its `Executed` line.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| The old hooks are gone from the engine | `grep -rlE '\brefine\b\|BehaviorTable\|FieldBehavior\|field_behavior_failed' src/lib --include=*.ts --include=*.svelte \| grep -v '\.test\.' \| wc -l` | 8 | 0 |
| No `behavior` member is left | `grep -rnE '\bbehavior\??:' src/lib --include=*.ts --include=*.svelte \| grep -v '\.test\.' \| wc -l` | 9 | 0 |
| The snapshot names neither hook | `grep -cE 'behavior\|refine' scripts/checks/api-surface.md` | 5 | 0 |
| No skill, doc, or test case teaches them | ``grep -rlE '`behavior`\|`refine`\|behavior\.<\|field_behavior_failed\|refine\\\|behavior' skills examples/showcase/src docs/admin .claude/skills/cairn-writing-docs/evals \| wc -l`` | 5 | 0 |
| A failing `validate` refuses the save | `grep -rl 'refuses a save when validate returns a failure' src/tests/integration \| wc -l` | 0 | 1 |
| A throwing `validate` fails the save closed | `grep -rl 'fails a save closed when validate throws' src/tests/integration \| wc -l` | 0 | 1 |
| A throwing `validate` fails the build | `grep -rl 'fails the build when validate throws' src/tests \| wc -l` | 0 | 1 |
| `validate` waits for the per-field checks | `grep -rl 'skips validate when a per-field check fails' src/tests \| wc -l` | 0 | 1 |
| A block's `validate` refuses a bad block | `grep -rl 'returns a block validate failure keyed by attribute' src/tests/unit \| wc -l` | 0 | 1 |
| The ruling is marked carried out | `awk '/cleanup-one-validate-hook/{f=1;next} f&&/^#+ /{f=0} f' docs/internal/engine-rulings.md \| grep -c 'Executed'` | 0 | 1 |
| Exactly two names are gone | `python3 -I docs/internal/plans/2026-12-01-surface-names.py --base origin/worktree-surface-options` | not runnable until the parent's branch exists | `removed: BehaviorTable FieldBehavior`, `added: (none)` |

### Remove the unused component props and exports

Name: surface-exports  
Tier: ask  
Files: `src/lib/**`, `packages/cairn-cms-dev/**`, `src/tests/**`, `examples/showcase/**`, `templates/waymark/**`, `skills/**`, `.claude/skills/**`, `scripts/checks/check-self-use.mjs`, `scripts/checks/check-options.mjs`, `scripts/checks/api-surface.md`, `ROADMAP.md`, `CHANGELOG.md`, `MIGRATION-NOTES.md`  
Parent: surface-validate  
Launch: Opus at medium  

Minutes: 180, time clause 360. Risk class: `runner`. `standards:svelte-reviewer` and
`standards:daisyui-a11y-reviewer` also read it.

`ExpandableRow` goes, with every page that teaches it. The props `previewMint` and `formatExpiry`
go, and so does `Tooltip`'s `id`. The form action named `previewMint` stays. `themeOverride` stays:
`ReproContext.svelte:374` pins each figure's theme
through it. `check:self-use` stops passing a component because
a story file mentions it, with a new unit test. Apply the 15 findings the research file's table
gives this task: eight names leave the root entry, `/delivery`, and `/media` while their functions
stay for internal callers, `buildExcerpt` loses `maxChars`, the dev package's barrel narrows, and
three functions in `content` take the names the table gives. No rendered page may change.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| The two unused pieces are gone | `for n in ExpandableRow formatExpiry; do grep -rl $n src/lib skills .claude/skills \| wc -l; done` | 8, 2 | 0, 0 |
| The `previewMint` prop is gone | `grep -rnE 'previewMint(\?\| =\|: boolean\|=\{)\|\{previewMint\}' src/lib --include=*.svelte \| wc -l` | 6 | 0 |
| No page teaches the prop | `grep -rl 'previewMint={false}' skills examples \| wc -l` | 1 | 0 |
| `Tooltip` takes no `id` | `grep -c 'id?: string' src/lib/admin-toolkit/Tooltip.svelte` | 1 | 0 |
| A story alone no longer passes a component | `grep -c 'fails a component that only a story mentions' src/tests/unit/check-self-use.test.ts` | 0 | 1 |
| `maxChars` is gone | `grep -rn 'maxChars' src/lib \| wc -l` | 3 | 0 |
| The dev package's barrel is narrow | `grep -c 'export \*' packages/cairn-cms-dev/src/index.ts` | 5 | 1 |
| The barrel names no fake store | `grep -cE 'fake-auth-db\|fake-app-db\|fake-r2\|createFake(AuthDb\|AppDb\|R2)' packages/cairn-cms-dev/src/index.ts` | 3 | 0 |
| No old name is left | `grep -rnwE 'extractReferenceEdges\|unlistedTags\|permalinkUsesDateToken' src ROADMAP.md \| wc -l` | 36 | 0 |
| The new names are in use | `grep -rlwE 'readReferenceEdges\|findUnlistedTags\|hasPermalinkDateToken' src/lib \| wc -l` | 0 | 3 or more |
| Exactly nine names are gone | `python3 -I docs/internal/plans/2026-12-01-surface-names.py --base origin/worktree-surface-validate` | not runnable until the parent's branch exists | `removed: BlockRegistry ExpandableRow ManifestProblem SiteManifestBuild buildExcerpt buildSiteManifest defineRegistry formatMediaToken parseMediaToken`, `added: (none)` |
| No baseline image changed (guard) | `git diff --name-only origin/worktree-surface-validate...HEAD -- examples/showcase/e2e \| grep -c '\.png$'` | 0 | 0 |
| The self-use check passes (guard) | `npm run check:self-use` | exit 0 | exit 0 |

### Adopt the generic leak walk and rule on each leak

Name: surface-leaks  
Tier: ask  
Files: `scripts/checks/check-surface-leaks.mjs`, `scripts/checks/check-surface-leaks.json`, `scripts/checks/api-surface.md`, `src/lib/**`, `src/tests/unit/check-surface-leaks.test.ts`, `docs/internal/engine-rulings.md`, `CHANGELOG.md`, `BACKLOG.md`, `BACKLOG-ARCHIVE.md`  
Parent: surface-exports  
Launch: Opus at high  

Minutes: 150, time clause 300. Risk class: `runner`.

Record the leak rule in the rulings ledger as `surface-leak-rule` before any code. A type the walk
finds is published only when a site's code has to name it. The evidence is a workaround in the
showcase, a packaged skill, or a page under `docs/admin`: an indexed access such as
`CairnAdminConfig['tidy']`, a `ReturnType` or `Parameters`, a cast, or a copied shape. Every other
type gets an entry in `check-surface-leaks.json` whose note says why it stays unnamed. Then make
the leak check walk a type alias's type arguments (#311), with a unit test that fails first, and
give each type it finds its verdict. A published type takes the tier tag of the types beside it and
a changelog line. Repoint the stale note the sweep found (#607). List every verdict
under `## For Geoff`, each with the use that decided it, and archive #311 and #607.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| The rule is recorded | `grep -c '^## surface-leak-rule' docs/internal/engine-rulings.md` | 0 | 1 |
| The walk follows alias arguments | `grep -c 'aliasTypeArguments' scripts/checks/check-surface-leaks.mjs` | 0 | 1 or more |
| Its test exists | `grep -c 'follows the type arguments of a type alias' src/tests/unit/check-surface-leaks.test.ts` | 0 | 1 |
| Its test file passes (guard) | `npx vitest run --project unit src/tests/unit/check-surface-leaks.test.ts` | exit 0 | exit 0 |
| The stale note is repointed | `grep -c 'src/lib/media/usage.ts' scripts/checks/check-surface-leaks.json` and `grep -c 'src/lib/content/cross-branch-index.ts' scripts/checks/check-surface-leaks.json` | 1, 0 | 0, 1 or more |
| The two items are closed | `grep -cE '^- \[ \] \*\*#(311\|607)\*\*' BACKLOG.md` and `grep -cE '\*\*#(311\|607)\*\*' BACKLOG-ARCHIVE.md` | 2, 0 | 0, 2 |
| No name is gone, and each added name has a verdict | `python3 -I docs/internal/plans/2026-12-01-surface-names.py --base origin/worktree-surface-exports` | not runnable until the parent's branch exists | `removed: (none)`, and `added:` lists only names under `## For Geoff` |
| The leak and surface checks pass (guard) | `npm run check:surface` | exit 0 | exit 0 |

## The stack

Approving this spec grants one departure from `building-from-specs` "Chains", for this chain only.

- A tick launches a child once its parent is ready by `chains.md` "A tick" step 3. It doesn't wait
  for the merge.
- Before any edit, a stacked task runs `git fetch origin` and then
  `git merge --ff-only origin/worktree-<parent>`, as two plain calls from its worktree root.
- That branch is its base for the gate's range, for `simplify`, and for its reviewer, who reads
  `origin/worktree-<parent>..HEAD`.
- Its pull request targets `main`, and its first paragraph names the pull request it sits on.
- At the sitting, the pull requests merge in the order the `Stops:` line gives, and one "Merge"
  may cover them.

The launch prompt in `docs/STATUS.md` is `/loop 15m Run one chain tick for
docs/internal/plans/2026-12-01-surface-spec.md, by building-from-specs "Chains" and the spec's
"The stack".` Without the grant, each child waits for its parent's merge and every
`origin/worktree-` ref in the tables reads `origin/main`.

## Decision record

This spec proposes no record. The rulings ledger holds the `validate` hook and the leak rule, and
the records plan turns its seam choices into records after the cleanup.

## Backlog edits

Approving this spec approves these edits. Your session archives #326, #249, and #572 after the
sitting's last merge, so no stacked branch conflicts. #607 is reworded to name
`src/lib/content/cross-branch-index.ts:55`. #585 is reworded to what the code shows: `setMenu`
keeps the commented example, and after an actions save the "uncomment it" block offers a second
`actions:` key. One item is filed on touch of the showcase's signups route, whose comment calls
the removed `ownerOnly` nav flag cosmetic. The other 15 items of the milestone's section keep, as
do #605, #555, and #418.

## Calls Claude made

- `themeOverride` stays, against the 2026-11-17 ruling. Rule otherwise and `surface-exports`
  moves the figures to an unpublished context.
- The route's "three guards for misplaced adapter keys" is read as the `ADAPTER_MISPLACEMENTS`
  table, which its check names. The throws for the removed `components` key stay
  (`pipeline.ts:125`, `adapter.ts:69`), since without them a site publishes with no blocks.
- `check:surface` compares unions as sets, though #326 also offers a sorted writer. Four tasks
  edit the snapshot the same night.
- `MarkdownEditor`'s `spellcheckDictionary` prop goes with the runtime field, a point the
  2026-11-17 design left open. Every producer passes one value.
- Two comments that name a removed flag stay, in `src/lib/auth/access.ts:152` and the showcase's
  signups route. Editing either makes its task a sign-in task.
