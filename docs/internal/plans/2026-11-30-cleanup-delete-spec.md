# Approve the cleanup's second part: the audit's deletions and the tooling backlog

Status: proposed

The audit of 2026-11-29 recorded 434 findings in its ledger and marked 236 for deletion. This
spec applies those in four tasks, and a fifth task builds six tooling items from the backlog.
`delete-admin` and `delete-engine` merge without you once every check passes. `delete-exports`,
`delete-tooling`, and `delete-signin` wait for your merge. Approving this page approves the five
tasks, the backlog edits, and a prune of the 55 remote branches whose work is on `main`.
`2026-11-30-cleanup-delete-research.md` holds the evidence, with the list of tests that may be
retired.

## Intent

Geoff, 2026-11-29: "make sure the the cairn engine is cleaned up with idiomatic sveltekit
architecture, no unnessary complexity and overengineering, clean and organized seams, and no dead
code". On 2026-11-30 he ruled that a delete spec runs before the `surface` round and carries the
one sign-in removal, `validateCsrfToken` (`cleanup-audit-rulings`).

Goals:

- Each of the 236 findings is applied, or declined with a reason and filed in the backlog.
- The dead-code baseline falls from 218 entries to 98 when `delete-exports` merges, and to 94
  when `delete-signin` does.
- `createContentRoutes` and `validateCsrfToken` are gone, and their tests run against the
  functions that stay.
- Backlog items #582, #570, #569, #567, #310, and #306 are built.

Non-goals: no public export changes, no finding from another round is applied, no version is
bumped, and no test is deleted outside the research file's list.

The spec fails, even with green checks, if a rename leaves an alias, if a test is loosened or
deleted to let a removal pass, or if a removal takes something a site can reach.

## Approaches

1. One task applies all 236. It is the plainest, and it puts the sign-in removals in one pull
   request with 200 others, all of it waiting on one merge.
2. One task for each folder, about 20. Each would prune the same baseline file, so they would run
   one after another.
3. Four tasks split by what a merge needs, and one for tooling. This is the pick. Sign-in
   findings sit alone under a security reviewer, baseline findings sit where the baseline is
   pruned, and what is left splits into two tasks that touch no Ask-only path.

## When it goes wrong

- A finding that cannot be applied as written is declined with a reason and filed under
  `## Unplaced`, from #599. A task that declines more than 1 finding in 10 adds `## For Geoff`.
- A removal that would leave a test with nothing to assert is declined, unless the finding is one
  of the 29 of class `test-only`.
- A Show task declines a finding that needs a baseline edit or a file outside its `Files:` line.
- `check:dead-code` reports a new finding after a removal. The task removes that code too. The
  baseline gains 0 entries.
- A task that merged meanwhile conflicts with a running one. The running task merges `origin/main`
  into its branch.
- A task reaches its time clause. Its outcome file names what is open, and a relaunch starts from
  `--open`.

## Mechanisms

Task sessions, the fresh reviewer, and the Show and Ask tiers are documented. So are knip's
baseline and its `--prune` flag (decision record 0001), git's ancestor and equal-patch tests,
wrangler's `--force`, and vitest's v8 coverage provider. The outcome file and the four-way split
are assembled from the audit's ledger. The 1-in-10 decline limit is invented. The research file
quotes each source.

## Shared assumptions

1. A finding applied as its ledger line says leaves the gate green. It is the least proven,
   because the audit read code and ran nothing. `delete-exports` tests it first on 133 findings,
   and two tasks wait on its merge.
2. No finding changes a public export. Each task guards `scripts/checks/api-surface.md`.
3. The split holds while tasks change the code, because the script reads only the ledger.
4. The Ask-only list marks every path a Show task must leave alone. `claude-show-merge` checks it.

## Files and commands

`python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py` reads the ledger,
`docs/internal/record/2026-11-29-cleanup-ledger.jsonl`, and prints the split. `--list <task>`
prints a task's findings, and `--show <id>` prints one. `--open`, `--baseline`, and `--old-names`
count what a task still owes, `--declined` counts its declines, and `--retired` lists the test
cases it deleted.

| Search | Hits | What changes |
| --- | --- | --- |
| `createContentRoutes`, whole word | 502 | 36 test files move to `createContentRoutesInternal`; 24 lines under `src/lib` and `packages` and 1 skill line go |
| `validateCsrfToken`, whole word | 12 | 4 lines of `csrf.ts`, 7 of `csrf.test.ts`, 1 of `admin-smoke-test.md` |
| `trigger={false}` and `trigger?: boolean` in `src/lib/**/*.svelte` | 15 and 8 | 11 files under `src/lib/admin` |
| Old names of the 13 renames | 232 lines | exports 34, signin 114, engine 84 |
| Inline repo roots under `scripts/build` and `scripts/theme` | 31 | 27 files move to `repoRoot` |
| A check's name at the head of a problem string | 55 | 30 files under `scripts/checks` |

Each command in the tables has run once in Claude Code, and "Today" is what it printed. A guard row
passes today and must still pass. Ranges read `origin/main`, where a task's worktree starts. The
research file's "The denials log" lists four command forms that were refused and the form that
runs.

## Tasks

Stops: `delete-exports`, Geoff's merge, which `delete-signin` and `delete-engine` wait on; then
`delete-tooling`, which nothing waits on; then `delete-signin`, which nothing waits on.

Geoff starts the chain in his session on Sonnet at medium, and that session only launches and
merges. Each task's session starts on the model and effort its `Launch:` line names. Every gate is
`cairn-build` "The gate", every review brief follows `building-from-specs` "Gates and review" on
Opus at high with `standards:diff-reviewer`, and each goal ends when its items hold and
`gh pr checks` exits 0. A session refused an edit under `.claude/skills/` puts the new text in its
pull request under `## For Geoff`.

The four finding tasks work one way. For each finding, the task reads the `--show` output and makes
the change its `evidence` describes. Where `refuter` reads `narrowed`, `refuter_evidence` wins. The
task then appends one line to `docs/internal/record/2026-11-30-delete-<task>.jsonl`:
`{"id": "<id>", "outcome": "applied"}`, or `"declined"` with a `"reason"`. A rename changes every
use and leaves no alias. A test moves to the name that stays and keeps its assertions. Only a
`test-only` finding may delete a test case or an assertion, and only one that asserts nothing but
the removed symbol or branch. Its line adds `"retired": ["<test file>: <test name>"]`, and the
pull request lists the `--retired <task>` output under `## Tests retired`. These tasks write no
changelog entry, because no public behavior changes.

### Remove the dead exports and prune the baseline

```text
Name: delete-exports
Tier: ask
Files: `src/lib/**`, `packages/cairn-cms-dev/**`, `src/tests/**`, `scripts/checks/dead-code-baseline.json`, `.claude/skills/cairn-writing-engine-code/references/code-idioms.md`, `docs/internal/record/**`, `BACKLOG.md`
Parent: none
Launch: Opus at medium
```

Minutes: 150, time clause 300. Risk class: `runner`.

Apply the 133 findings of `exports`. Record `audit-2-01` as declined with the refuter's reason: its
tests alone tell an abstention from a miss. Retire `createContentRoutes` and the `ContentRoutes`
type, move the 36 test files to `createContentRoutesInternal`, and repoint the comments that name
the wrapper and `code-idioms.md:188`. Leave `src/tests/unit/fixtures/` alone. After the edits,
run `npm run check:dead-code -- --prune` and commit the baseline.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| Every finding has an outcome | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --open exports` | 133 | 0 |
| Its baseline entries are gone | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --baseline exports` | 121 | 0 |
| The baseline shrank by 120 | `jq length scripts/checks/dead-code-baseline.json` | 218 | 98 |
| No old name is left | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --old-names exports` | 34 | 0 |
| The wrapper is gone | `grep -rnw --exclude-dir=fixtures 'createContentRoutes' src packages skills docs/admin docs/editors .claude/skills README.md \| wc -l` | 502 | 0 |
| The dead-code check passes (guard) | `npm run check:dead-code` | exit 0 | exit 0 |
| The public surface is unchanged (guard) | `git diff --stat origin/main...HEAD -- scripts/checks/api-surface.md \| wc -l` | 0 | 0 |
| The surface check passes (guard) | `npm run check:surface` | exit 0 | exit 0 |
| No test is skipped (guard) | `grep -rnE '\.(skip\|todo\|only)\(' src/tests \| wc -l` | 0 | 0 |

### Tidy the check and build scripts

```text
Name: delete-tooling
Tier: ask
Files: `scripts/**`, `eslint.config.js`, `package.json`, `package-lock.json`, `src/tests/unit/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`
Parent: none
Launch: Opus at medium
```

Minutes: 180, time clause 360. Risk class: `runner`.

Build six backlog items, one commit each, and move each to `BACKLOG-ARCHIVE.md`. #310 moves only
if the three migration comments are already fixed.

- #582: add `--force` to the `d1 migrations apply` line of the starter deploy workflow. Write the
  `CHANGELOG.md` entry and a `MIGRATION-NOTES.md` line for a site that copied the old workflow.
- #570: make `repoRoot` walk up to the `package.json` named `@glw907/cairn-cms`, so a file at any
  depth can call it. Correct its header comment, and move the 31 inline computations to it.
- #569: take the leading check name off every returned, pushed, or thrown problem string, and drop
  the three `FAIL` words. Widen the idioms rule `CONSOLE_STRING_ARG` to those strings, with a test
  case that fails first.
- #567: keep one list of linted scripts, in `eslint.config.js`. The `lint` script and
  `check-comments.sh` read it.
- #310: reword the four fixture strings in `check-self-use.test.ts` to helpers that exist.
- #306: add a `test:coverage` script that runs vitest with the v8 provider over `src/lib/**/*.ts`.
  Add `@vitest/coverage-v8` at vitest's version, by `standards:dependency-upgrade`.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| The deploy workflow forces the apply | `grep -c -- '--remote --force' scripts/build/setup-overlay/.github/workflows/deploy.yml` | 0 | 1 |
| No script computes its root inline | `grep -rnE "(resolve\|join\|new URL)\(.*'\.\./\.\." scripts/build scripts/theme --include=*.mjs \| wc -l` | 31 | 0 |
| No problem string opens with a check name | ``grep -hE "[\"'\`](\\\\n)?check[-:][a-z-]+: " scripts/checks/check-*.mjs \| grep -vc console`` | 55 | 0 |
| No problem string says `FAIL` | ``grep -hE "[\"'\`][^\"'\`]*FAIL" scripts/checks/check-*.mjs \| grep -vc console`` | 3 | 0 |
| One file lists the linted scripts | `grep -l 'scripts/checks/gate-tier.mjs' package.json eslint.config.js scripts/checks/check-comments.sh \| wc -l` | 3 | 1 |
| That list holds both strays | `grep -cE 'scripts/checks/(fast-lane\|shared)\.mjs' eslint.config.js` | 1 | 2 |
| The fixtures name no removed helper | `grep -c 'IfNotLast' src/tests/unit/check-self-use.test.ts` | 4 | 0 |
| The coverage command runs | `npm run test:coverage -- --project unit src/tests/unit/csrf.test.ts` | `Missing script` | exit 0, with a coverage summary |
| Lint passes (guard) | `npm run lint` | exit 0 | exit 0 |
| The comment check passes (guard) | `npm run check:comments` | exit 0 | exit 0 |
| The idioms check passes (guard) | `npm run check:idioms` | exit 0 | exit 0 |
| The engine is untouched (guard) | `git diff --stat origin/main...HEAD -- src/lib \| wc -l` | 0 | 0 |

### Simplify the admin components

```text
Name: delete-admin
Tier: show
Files: `src/lib/admin/[!Cc]*`, `src/lib/admin/[Cc][!s]*`, `src/lib/admin-toolkit/**`, `src/tests/**`, `examples/showcase/e2e/*.spec.ts`, `docs/internal/record/**`, `BACKLOG.md`
Parent: none
Launch: Opus at medium
```

Minutes: 120, time clause 240. `standards:svelte-reviewer` and `standards:daisyui-a11y-reviewer`
also read it.

Apply the 34 findings of `admin`. Eight components lose a `trigger` prop and the built-in button
it shows, and the 15 callers that pass `trigger={false}` drop the attribute. `admin-1-13` removes three `data-cairn-*` hooks, so
`CairnMediaLibrary.test.ts` and `examples/showcase/e2e/media-pass-b.spec.ts` find those buttons by
role. The two `src/lib/admin` globs leave out `CsrfField.svelte` and `csrf-context.ts`. No rendered
page may change, so the task regenerates no baseline image.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| Every finding has an outcome | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --open admin` | 34 | 0 |
| No caller turns a trigger off | `grep -rn 'trigger={false}' src/lib --include=*.svelte \| wc -l` | 15 | 0 |
| No component declares the prop | `grep -rlE 'trigger\?: boolean' src/lib --include=*.svelte \| wc -l` | 8 | 0 |
| No baseline image changed (guard) | `git diff --name-only origin/main...HEAD -- examples/showcase/e2e \| grep -c '\.png$'` | 0 | 0 |
| Scripts and workflows are untouched (guard) | `git diff --stat origin/main...HEAD -- scripts .github \| wc -l` | 0 | 0 |
| The dead-code check passes (guard) | `npm run check:dead-code` | exit 0 | exit 0 |
| The surface check passes (guard) | `npm run check:surface` | exit 0 | exit 0 |
| No test is skipped (guard) | `grep -rnE '\.(skip\|todo\|only)\(' src/tests \| wc -l` | 0 | 0 |

### Remove the sign-in leftovers

```text
Name: delete-signin
Tier: ask
Files: `src/lib/auth/**`, `src/lib/github/**`, `src/lib/sveltekit/**`, `src/tests/**`, `migrations/**`, `examples/showcase/migrations/**`, `templates/waymark/**`, `scripts/checks/dead-code-baseline.json`, `.claude/skills/cairn-build/references/admin-smoke-test.md`, `docs/internal/record/**`, `BACKLOG.md`
Parent: delete-exports
Launch: Opus at high
```

Minutes: 150, time clause 300. Risk class: `auth-data`, so
`standards:web-auth-security-reviewer` also reads it and the live admin smoke runs.

Apply the 27 findings of `signin`. Before `validateCsrfToken` goes, move the test at
`csrf.test.ts:239`, "leaves the original body readable by the action", to `csrfTokenVerdict` and
watch it pass against the code as it stands. For each other finding that changes behavior, write
the failing test first. Repoint `csrf.ts:36,163,164` and `admin-smoke-test.md:199`. Drop
`removeOwnerIfNotLast` from the comment in the three `0003_preview.sql` copies and run
`npm run emit:template`. Archive #310 if its fixture half is done. Then run
`npm run check:dead-code -- --prune`.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| Every finding has an outcome | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --open signin` | 27 | 0 |
| Its baseline entries are gone | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --baseline signin` | 4 | 0 |
| No old name is left | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --old-names signin` | 114 | 0 |
| The wrapper is gone | `grep -rnw 'validateCsrfToken' src packages skills docs/admin docs/editors .claude/skills README.md \| wc -l` | 12 | 0 |
| The body-clone test stays | `grep -c 'leaves the original body readable by the action' src/tests/unit/csrf.test.ts` | 1 | 1 |
| The migrations name no removed helper | `grep -rl 'removeOwnerIfNotLast' migrations examples/showcase/migrations templates/waymark/migrations \| wc -l` | 3 | 0 |
| The template matches the showcase (guard) | `npm run check:template` | exit 0 | exit 0 |
| The dead-code check passes (guard) | `npm run check:dead-code` | exit 0 | exit 0 |
| The public surface is unchanged (guard) | `git diff --stat origin/main...HEAD -- scripts/checks/api-surface.md \| wc -l` | 0 | 0 |
| No test is skipped (guard) | `grep -rnE '\.(skip\|todo\|only)\(' src/tests \| wc -l` | 0 | 0 |

### Simplify the engine modules

```text
Name: delete-engine
Tier: show
Files: `src/lib/audit/**`, `src/lib/content/**`, `src/lib/delivery/**`, `src/lib/media/**`, `src/lib/render/**`, `src/lib/reproductions/**`, `src/lib/vite/**`, `src/lib/sveltekit/content-routes-*.ts`, `src/lib/sveltekit/tidy-*.ts`, `src/lib/sveltekit/media-*.ts`, `src/lib/admin/markdown-format.ts`, `src/lib/admin/tidy-validate.ts`, `packages/cairn-cms-dev/**`, `src/tests/**`, `docs/internal/record/**`, `BACKLOG.md`
Parent: delete-exports
Launch: Opus at medium
```

Minutes: 120, time clause 240.

Apply the 42 findings of `engine`. Four are renames: `extractMediaRefs`, `extractIncludes`, and
`extractCairnLinks` take `read` for `extract`, and `deriveGettingStarted` takes `build` for
`derive`. `delete-signin` edits `content-routes-shell.ts` too, so merge `origin/main` before the
last gate run.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| Every finding has an outcome | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --open engine` | 42 | 0 |
| No old name is left | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --old-names engine` | 84 | 0 |
| Scripts and workflows are untouched (guard) | `git diff --stat origin/main...HEAD -- scripts .github \| wc -l` | 0 | 0 |
| The dead-code check passes (guard) | `npm run check:dead-code` | exit 0 | exit 0 |
| The public surface is unchanged (guard) | `git diff --stat origin/main...HEAD -- scripts/checks/api-surface.md \| wc -l` | 0 | 0 |
| No test is skipped (guard) | `grep -rnE '\.(skip\|todo\|only)\(' src/tests \| wc -l` | 0 | 0 |

## Decision record

No choice passes the screen, so this spec proposes no record. The research file gives the reason
for each choice.

## Backlog edits

Approving this spec approves these, landed in one commit that day. #582, #567, and #306 keep, open
for `delete-tooling`. #570, #569, and #310 are reworded to what the code shows today and stay open
for their tasks. #303 moves to `## Won't do`: the two audit wrappers already share their logic and
must keep separate scopes, so a fold saves about 50 lines.

#578 is reworded, and the prune runs in your session at approval. That session runs
`git fetch --prune origin`, shows you the output of
`python3 -I docs/internal/plans/2026-11-30-cleanup-delete-branches.py --proven`, and waits for your
word. It then appends each branch's name and commit to
`~/.local/state/cairn-removed-worktrees/deleted-branches.txt` and runs
`git push origin --delete <name>`, one call for each branch. Today that is 55 remote branches. The
14 remote branches with commits `main` lacks stay, with the 11 local `worktree-agent-*` branches,
`ev1` to `ev4`, `rc-0.98.1-rc.2`, and the stash. The reworded #578 lists them for a later ruling.

## Calls Claude made

- `audit-2-01` is held. Its retire would delete the only tests that tell an abstention from a
  miss. Overrule it at approval and `delete-exports` retires it.
- The measured list is all 29 `test-only` findings, since 15 reshapes delete a case or an
  assertion too.
- `delete-exports` is Ask because it prunes a file under `scripts/checks/` and edits a skill line.
- The engine and admin tasks run as Show on globs that match no Ask-only path.
- `repoRoot` walks up to the package file. A depth argument would be shorter, and a wrong depth
  would fail silently.
- The coverage provider is a devDependency that runs only on request.
- The four finding tasks write no changelog entry.
- The branch prune is a step in your session, since a task session cannot delete a remote branch.
