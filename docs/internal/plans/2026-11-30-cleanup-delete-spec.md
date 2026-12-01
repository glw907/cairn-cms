# Approve the cleanup's second part: the audit's deletions and the tooling backlog

Status: approved

The audit of 2026-11-29 recorded 434 findings in its ledger and marked 236 for deletion. This
spec applies those in four tasks, and a fifth task builds six tooling items from the backlog.
`delete-admin` and `delete-engine` merge without you once every check passes. `delete-exports`,
`delete-tooling`, and `delete-signin` wait for your merge. Approving this page approves the five
tasks, the backlog edits, and a prune of the 55 remote branches whose work is on `main`.
`2026-11-30-cleanup-delete-research.md` holds the evidence.

## Intent

Geoff, 2026-11-29: "make sure the the cairn engine is cleaned up with idiomatic sveltekit
architecture, no unnessary complexity and overengineering, clean and organized seams, and no dead
code". On 2026-11-30 he ruled that a delete spec runs before the `surface` round and carries the
one sign-in removal, `validateCsrfToken` (`cleanup-audit-rulings`).

Goals:

- Each of the 236 findings is applied, or declined with a reason in its task's outcome file.
- The dead-code baseline falls from 218 entries to 96 when `delete-exports` merges, and to 92
  when `delete-signin` does. A further decline that names an entry leaves it listed.
- `createContentRoutes` and `validateCsrfToken` are gone, and their tests run against the
  functions that stay.
- Backlog items #582, #570, #569, #567, #310, and #306 are built.

Non-goals: no public export changes, no finding from another round is applied, no version is
bumped, and no test is deleted outside the research file's list. The 89 baseline entries the audit
ruled a keep stay there (#599).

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

- A finding that cannot be applied as written is declined, with its reason in the outcome file
  (#600). A task that declines more than 1 finding in 10 adds `## For Geoff`.
- A finding is declined when its change alters a rendered page, a feed, or a log record, or
  leaves an export that only a test imports. So is a removal that leaves a test with nothing to
  assert, unless the finding is one of the 29 of class `test-only`.
- A Show task declines a finding that needs a baseline edit or a file outside its `Files:` line.
- `check:dead-code` reports a new finding after a removal. The task removes that code too, and
  the baseline gains 0 entries.
- A running task that conflicts with a merged one merges `origin/main` into its branch.
- `claude-show-merge` refuses a Show pull request that carries `## For Geoff`, or one whose files
  `main` changed after its session ended. That pull request waits for your merge.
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
prints a task's findings, and `--show <id>` prints one. `--open` lists the findings a task still
owes, and `--baseline` and `--old-names` count what else it owes. `--declined` lists its declines,
`--retired` its deleted test cases, and `--gained` the baseline entries `origin/main` lacks.

| Search | Hits | What changes |
| --- | --- | --- |
| `createContentRoutes`, whole word | 504 | 36 test files move to `createContentRoutesInternal`; 24 lines under `src/lib` and `packages`, 1 skill line, and 1 line each of `vitest.config.ts` and `ROADMAP.md` go |
| `validateCsrfToken`, whole word | 12 | 4 lines of `csrf.ts`, 7 of `csrf.test.ts`, 1 of `admin-smoke-test.md` |
| `trigger={false}` and `trigger?: boolean` in `src/lib/**/*.svelte` | 15 and 8 | 11 files under `src/lib/admin` |
| Old names of the 13 renames | 232 lines | exports 34, signin 114, engine 84 |
| Inline repo roots under `scripts`, outside `repo-root.mjs` | 38 | 34 files move to `repoRoot` |
| A check's name at the head of a returned string | 55 | 30 files under `scripts/checks` |

Each command in the tables has run once in Claude Code's shell, where `grep` is ugrep, and "Today"
is what it printed. A guard row passes today and must still pass. Ranges read `origin/main`, where
a task's worktree starts. The research file's "The denials log" lists four command forms that were
refused and the form that runs.

## Tasks

Stops: `delete-exports`, Geoff's merge, which `delete-signin` and `delete-engine` wait on; then
`delete-tooling`, which nothing waits on; then `delete-signin`, which nothing waits on.

Geoff starts the chain in his session on Sonnet at medium, and that session only launches and
merges. Every gate is
`cairn-build` "The gate", every review brief follows `building-from-specs` "Gates and review" on
Opus at high with `standards:diff-reviewer`, and each goal ends when its items hold and
`gh pr checks` exits 0. The tasks read only this repository. `delete-tooling` also
installs one package, trusted as the vitest project's at vitest's version. A task with no risk
class stated is `ordinary`.

Each of the four finding tasks reads a finding's `--show` output and makes the change its
`evidence` describes. Where `refuter` reads `narrowed`, `refuter_evidence` wins. The
task then appends one line to `docs/internal/record/2026-11-30-delete-<task>.jsonl`:
`{"id": "<id>", "outcome": "applied"}`, or `"declined"` with a `"reason"`. A rename changes every
use and leaves no alias. A test moves to the name that stays and keeps its assertions. Only a
`test-only` finding may delete a test case or an assertion, and only one that asserts nothing but
the removed symbol or branch. Its line adds `"retired": ["<test file>: <test name>"]`, and the
pull request lists the `--retired <task>` output under `## Tests retired`. The reviewer checks each
`applied` line against the diff and each rename for an alias. These tasks write no changelog entry,
because no public behavior changes.

### Remove the dead exports and prune the baseline

Name: delete-exports  
Tier: ask  
Files: `src/lib/**`, `packages/cairn-cms-dev/**`, `src/tests/**`, `scripts/checks/dead-code-baseline.json`, `.claude/skills/cairn-writing-engine-code/references/code-idioms.md`, `vitest.config.ts`, `ROADMAP.md`, `docs/internal/record/**`  
Parent: none  
Launch: Opus at medium  

Minutes: 150, time clause 300. Risk class: `runner`.

Apply the 133 findings of `exports`. Record `audit-2-01` as declined with the refuter's reason: its
tests alone tell an abstention from a miss. Retire `createContentRoutes` and the `ContentRoutes`
type, move the 36 test files to `createContentRoutesInternal`, and repoint the comments that name
the wrapper, `code-idioms.md:188` and `vitest.config.ts:179` among them. Drop the name from
`ROADMAP.md:47`. Leave `src/tests/unit/fixtures/` alone. After the edits, run
`npm run check:dead-code -- --prune` and commit the baseline.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| Every finding has an outcome | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --open exports \| wc -l` | 133 | 0 |
| Its baseline entries are gone | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --baseline exports` | 121 | 0 |
| The baseline gained no entry (guard) | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --gained \| wc -l` | 0 | 0 |
| No old name is left | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --old-names exports` | 34 | 0 |
| The wrapper is gone | `grep -rnw --exclude-dir=fixtures 'createContentRoutes' src packages skills docs/admin docs/editors .claude/skills README.md vitest.config.ts ROADMAP.md \| wc -l` | 504 | 0 |
| The dead-code check passes (guard) | `npm run check:dead-code` | exit 0 | exit 0 |
| The public surface is unchanged (guard) | `git diff --stat origin/main...HEAD -- scripts/checks/api-surface.md \| wc -l` | 0 | 0 |
| The surface check passes (guard) | `npm run check:surface` | exit 0 | exit 0 |
| No test is skipped (guard) | `grep -rnE '\.(skip\|todo\|only)\(' src/tests \| wc -l` | 0 | 0 |

### Tidy the check and build scripts

Name: delete-tooling  
Tier: ask  
Files: `scripts/**`, `eslint.config.js`, `package.json`, `package-lock.json`, `src/tests/unit/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, `BACKLOG-ARCHIVE.md`  
Parent: none  
Launch: Opus at medium  

Minutes: 180, time clause 360. Risk class: `runner`.

Build six backlog items, one commit each. Move five to `BACKLOG-ARCHIVE.md` and leave #310, which
`delete-signin` archives.

- #582: add `--force` to the `d1 migrations apply` line of the starter deploy workflow. Write the
  `CHANGELOG.md` entry and a `MIGRATION-NOTES.md` line for a site that copied the old workflow.
- #570: make `repoRoot` walk up to the `package.json` named `@glw907/cairn-cms`, so a file at any
  depth can call it. Correct its header comment, and move the 38 inline computations to it.
- #569: take the leading check name off every string the search below finds. Drop the three
  `FAIL` words. Widen the idioms rule
  `CONSOLE_STRING_ARG` to those strings, with a test case that fails first.
- #567: keep one list of linted scripts, in `eslint.config.js`. The `lint` script and
  `check-comments.sh` read it.
- #310: reword the four fixture strings in `check-self-use.test.ts` to helpers that exist.
- #306: add a `test:coverage` script that runs vitest with the v8 provider over `src/lib/**/*.ts`.
  Add `@vitest/coverage-v8` at vitest's version, by `standards:dependency-upgrade`.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| The deploy workflow forces the apply | `grep -c -- '--remote --force' scripts/build/setup-overlay/.github/workflows/deploy.yml` | 0 | 1 |
| No script computes its root inline | `grep -rnE "(resolve\|join\|new URL)\(.*'\.\./\.\." scripts --include=*.mjs \| grep -vc 'scripts/repo-root.mjs'` | 38 | 0 |
| No returned string opens with a check name | ``grep -hE "[\"'\`](\\\\n)?check[-:][a-z-]+: " scripts/checks/check-*.mjs \| grep -vc console`` | 55 | 0 |
| No check says `FAIL` outside a `console` call | `grep -h 'FAIL' scripts/checks/check-*.mjs \| grep -vc console` | 3 | 0 |
| One file lists the linted scripts | `grep -l 'scripts/checks/gate-tier.mjs' package.json eslint.config.js scripts/checks/check-comments.sh \| wc -l` | 3 | 1 |
| That list holds both strays | `grep -cE 'scripts/checks/(fast-lane\|shared)\.mjs' eslint.config.js` | 1 | 2 |
| The fixtures name no removed helper | `grep -c 'IfNotLast' src/tests/unit/check-self-use.test.ts` | 4 | 0 |
| The coverage command runs | `npm run test:coverage -- --project unit src/tests/unit/csrf.test.ts` | `Missing script` | exit 0, with a coverage summary |
| Lint passes (guard) | `npm run lint` | exit 0 | exit 0 |
| The comment check passes (guard) | `npm run check:comments` | exit 0 | exit 0 |
| The idioms check passes (guard) | `npm run check:idioms` | exit 0 | exit 0 |
| The engine is untouched (guard) | `git diff --stat origin/main...HEAD -- src/lib \| wc -l` | 0 | 0 |

### Simplify the admin components

Name: delete-admin  
Tier: show  
Files: `src/lib/admin/[!Cc]*`, `src/lib/admin/[Cc][!s]*`, `src/lib/admin-toolkit/**`, `src/tests/**`, `examples/showcase/e2e/*.spec.ts`, `docs/internal/record/**`  
Parent: none  
Launch: Opus at medium  

Minutes: 120, time clause 240. `standards:svelte-reviewer` and `standards:daisyui-a11y-reviewer`
also read it.

Apply the 34 findings of `admin`. Eight components lose a `trigger` prop and its built-in
button, and the 15 callers that pass `trigger={false}` drop the attribute. A test that clicked
the built-in button calls the component's exported `open()` and keeps every other assertion.
`admin-1-13` removes three `data-cairn-*` hooks. `CairnMediaLibrary.test.ts` and
`examples/showcase/e2e/media-pass-b.spec.ts` then find the two buttons by role and name, and the
broken tile by its "Image missing" text. The two `src/lib/admin` globs leave out `CsrfField.svelte`
and `csrf-context.ts`. No rendered page may change, so the task regenerates no baseline image.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| Every finding has an outcome | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --open admin \| wc -l` | 34 | 0 |
| No caller turns a trigger off | `grep -rn 'trigger={false}' src/lib --include=*.svelte \| wc -l` | 15 | 0 |
| No test passes the prop | `grep -rn 'trigger: false' src/tests \| wc -l` | 1 | 0 |
| No component declares the prop | `grep -rlE 'trigger\?: boolean' src/lib --include=*.svelte \| wc -l` | 8 | 0 |
| No baseline image changed (guard) | `git diff --name-only origin/main...HEAD -- examples/showcase/e2e \| grep -c '\.png$'` | 0 | 0 |
| Scripts and workflows are untouched (guard) | `git diff --stat origin/main...HEAD -- scripts .github \| wc -l` | 0 | 0 |
| The dead-code check passes (guard) | `npm run check:dead-code` | exit 0 | exit 0 |
| The surface check passes (guard) | `npm run check:surface` | exit 0 | exit 0 |
| No test is skipped (guard) | `grep -rnE '\.(skip\|todo\|only)\(' src/tests \| wc -l` | 0 | 0 |

### Remove the sign-in leftovers

Name: delete-signin  
Tier: ask  
Files: `src/lib/auth/**`, `src/lib/github/**`, `src/lib/sveltekit/**`, `src/tests/**`, `migrations/**`, `examples/showcase/migrations/**`, `templates/waymark/**`, `scripts/checks/dead-code-baseline.json`, `.claude/skills/cairn-build/references/admin-smoke-test.md`, `docs/internal/record/**`, `BACKLOG.md`, `BACKLOG-ARCHIVE.md`  
Parent: delete-exports  
Launch: Opus at high  

Minutes: 150, time clause 300. Risk class: `auth-data`, so
`standards:web-auth-security-reviewer` also reads it and the live admin smoke runs.

Apply the 27 findings of `signin`. Before `validateCsrfToken` goes, move the test at
`csrf.test.ts:239`, "leaves the original body readable by the action", to `csrfTokenVerdict` and
watch it pass against the code as it stands. For each other finding that changes behavior, write
the failing test first. Rewrite the comments at `csrf.ts:36` and `csrf.ts:163-164`, which name the
wrapper, and give `csrfTokenVerdict`'s docstring the reason for the body clone. Repoint
`admin-smoke-test.md:199`. Drop `removeOwnerIfNotLast` from the comment in the three
`0003_preview.sql` copies and run `npm run emit:template`. Archive #310. Then run `npm run check:dead-code -- --prune`.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| Every finding has an outcome | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --open signin \| wc -l` | 27 | 0 |
| Its baseline entries are gone | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --baseline signin` | 4 | 0 |
| The baseline gained no entry (guard) | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --gained \| wc -l` | 0 | 0 |
| No old name is left | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --old-names signin` | 114 | 0 |
| The wrapper is gone | `grep -rnw 'validateCsrfToken' src packages skills docs/admin docs/editors .claude/skills README.md \| wc -l` | 12 | 0 |
| The body-clone test stays | `grep -c 'leaves the original body readable by the action' src/tests/unit/csrf.test.ts` | 1 | 1 |
| The migrations name no removed helper | `grep -rl 'removeOwnerIfNotLast' migrations examples/showcase/migrations templates/waymark/migrations \| wc -l` | 3 | 0 |
| The template matches the showcase (guard) | `npm run check:template` | exit 0 | exit 0 |
| The dead-code check passes (guard) | `npm run check:dead-code` | exit 0 | exit 0 |
| The public surface is unchanged (guard) | `git diff --stat origin/main...HEAD -- scripts/checks/api-surface.md \| wc -l` | 0 | 0 |
| No test is skipped (guard) | `grep -rnE '\.(skip\|todo\|only)\(' src/tests \| wc -l` | 0 | 0 |

### Simplify the engine modules

Name: delete-engine  
Tier: show  
Files: `src/lib/audit/**`, `src/lib/content/**`, `src/lib/delivery/**`, `src/lib/media/**`, `src/lib/render/**`, `src/lib/reproductions/**`, `src/lib/vite/**`, `src/lib/sveltekit/content-routes-*.ts`, `src/lib/sveltekit/tidy-*.ts`, `src/lib/sveltekit/media-*.ts`, `src/lib/admin/markdown-format.ts`, `src/lib/admin/tidy-validate.ts`, `packages/cairn-cms-dev/**`, `src/tests/**`, `docs/internal/record/**`  
Parent: delete-exports  
Launch: Opus at medium  

Minutes: 120, time clause 240.

Apply the 42 findings of `engine`, and record three as declined. `delivery-1-07` would change a
feed's bytes, turning `'` into `&#39;`. `vite-1-15` and `content-2-06` each move a function into a
file where only its test would import it. Four findings are renames: `extractMediaRefs`,
`extractIncludes`, and `extractCairnLinks` take `read` for `extract`, and `deriveGettingStarted`
takes `build` for `derive`. `delete-signin` edits files under `src/lib/sveltekit/` too, so merge
`origin/main` before the last gate run.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| Every finding has an outcome | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --open engine \| wc -l` | 42 | 0 |
| No old name is left | `python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --old-names engine` | 84 | 0 |
| Scripts and workflows are untouched (guard) | `git diff --stat origin/main...HEAD -- scripts .github \| wc -l` | 0 | 0 |
| The dead-code check passes (guard) | `npm run check:dead-code` | exit 0 | exit 0 |
| The public surface is unchanged (guard) | `git diff --stat origin/main...HEAD -- scripts/checks/api-surface.md \| wc -l` | 0 | 0 |
| No test is skipped (guard) | `grep -rnE '\.(skip\|todo\|only)\(' src/tests \| wc -l` | 0 | 0 |

## Decision record

No choice passes the screen, so this spec proposes no record.

## Backlog edits

Approving this spec approves these edits. #582, #567, and #306 keep, open
for `delete-tooling`. #570, #569, and #310 are reworded to what the code shows today and stay open
for their tasks. #303 moves to `## Won't do`: the two audit wrappers already share their logic and
must keep separate scopes, so a fold saves about 50 lines.

Two items are filed under `## Unplaced`. #599 moves the 89 kept baseline entries to `knip.jsonc`
rules. #600 asks you to rule on the findings these tasks decline.

#578 is reworded, and the prune runs in your session at approval. That session runs
`git fetch --prune origin`, shows you the output of
`python3 -I docs/internal/plans/2026-11-30-cleanup-delete-branches.py --proven`, and waits for your
word. It then appends each branch's name and commit to
`~/.local/state/cairn-removed-worktrees/deleted-branches.txt` and runs
`git push origin --delete <name>`, one call for each branch. The 14 remote branches with commits
`main` lacks stay, as does this spec's branch until it merges. So do the 11 local
`worktree-agent-*` branches, `ev1` to `ev4`, `rc-0.98.1-rc.2`, and the stash. The reworded #578
lists them for a later ruling.

## Calls Claude made

- `audit-2-01`, `delivery-1-07`, `vite-1-15`, and `content-2-06` are held for the reasons their
  tasks give, and #600 carries them. Overrule one at approval and its task applies it.
- The 89 kept entries stay in the baseline, though decision record 0001 moves each to a
  `knip.jsonc` rule. The audit gave that move to no round, and #599 holds it.
- #582 is built as decided, though its title asks whether to pass `--force`.
- The measured list is all 29 `test-only` findings, since 15 reshapes delete a case or an
  assertion too.
- `delete-exports` is Ask because it prunes a file under `scripts/checks/` and edits a skill line.
- `repoRoot` walks up to the package file, because a wrong depth argument would fail silently.

## Planning misses

Each is a point where the spec's own text or its checks were wrong or silent, found while the chain ran.

- `[baseline]` The spec set the baseline target at 98 entries. It was 96: two keep-ruled entries left on
  `--prune` once findings in `delete-exports` removed their cause. The spec counted entries
  and never traced which findings own them.
- `[file-list]` Two pairs of tasks shared a path. `delete-signin` and `delete-engine` both own
  `packages/cairn-cms-dev/**` and `tidy-validate.ts`, and `delete-tooling` and `delete-exports` both edit
  `scripts/**`. The spec's `Files:` lines were written one task at a time and never intersected.
- `[file-list]` `delete-signin`'s `Files:` line omitted the fake D1, `src/lib/index.ts`, and
  `src/lib/auth-crypto/index.ts`, which its findings' evidence names. The tasks edited them anyway.
- `[sequence]` `delete-tooling` held the stop order's first slot because #310's archive line credits it. The
  spec said to merge it first and never made it the first task a tick launches.
- `[ci-budget]` The spec didn't check CI's headroom. The `test` job runs at 39 to 45 minutes against a
  45-minute cap, so the last PR could not show a passing check (#601).
- `[commit-shape]` The spec asked for one commit per finding. `delete-tooling` took 15 commits and four fix
  rounds because later findings changed earlier ones.
- `[spec-form]` The spec was approved at `Status: proposed`, and its task metadata sat inside code fences. The
  tick stops on the first and `claude-show-merge` reads past the second, so both blocked the chain at launch.
