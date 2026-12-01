# Approve the CI split: two jobs for the theme checks

Status: approved (Geoff, 2026-12-01)

The `test` job reached its 45-minute cap on 12 of its last 31 attempts, each time in a theme step.
One task moves the three theme steps into two parallel jobs. Evidence is in
`2026-12-01-ci-split-research.md`.

## Intent

#601: "Bring the CI test job back under its 45-minute cap", by a split or a speed-up "rather than
raising the cap blindly". It closes no milestone.

Goals: each `test.yml` job finishes 10 minutes under its cap on the slowest runner measured, a
release still waits on every theme check, and the full gate still pins every CI step. Two pushes
may draw no slow runner, so headroom rests on the projection. Non-goal: faster theme scripts.

It fails if a release cuts while a theme check is red or missing, or a job still reaches its cap.

## Approaches

1. Raise the cap to 60, the plainest. The slowest runner projects 52 minutes, past the release
   poll's 45-minute deadline.
2. One `theme` job beside `test`, projecting 43 minutes.
3. Two jobs, `theme-tests` and `theme-catalog`, projecting 21 and 25 minutes; `test` drops to 11.
4. Faster scripts: unmeasured, so backlogged.

The pick is 3: #601 rules out a blind raise, and only 3 meets the headroom goal.

## When it goes wrong

- A job reaches its cap. GitHub cancels it, and the release poll exits 1. The caps are 25 for
  `test`, 35 for `theme-tests`, and 40 for `theme-catalog`: the slowest projection plus 12 minutes
  for a stalled install and its retry, rounded up to 5.
- A new job never starts. The poll waits its 2,700 seconds and fails.
- The new jobs skip the showcase's `svelte-kit sync`, as `catalog.yml`'s `publish` job does
  (green on run 46713401522). If a step fails on a missing generated file, such as
  `node_modules/$app/tsconfig`, the task adds the sync there and records the call.

## Mechanisms

Documented: jobs "run in parallel by default" (GitHub, workflow syntax). By probe: a check run
takes its job's id (`cd574ca04` has `design, e2e, test`). The release poll is `publish.yml:84-100`.

## Shared assumptions

None.

## Files and commands

Three searches gave the `Files:` line (research file): code naming the workflow or job, 18 hits; a
wait on a check run by name, 10; prose naming the job, 10.

The denials log refuses `gh workflow run` and `gh run cancel`, so a second run needs a second push.

## Tasks

Stops: `ci-split`, Geoff's merge, which nothing waits on.

The gate is `cairn-build` "The gate", and the CI watch is `cairn-pass` "CI watch". The review
follows `building-from-specs` "Gates and review", with `standards:diff-reviewer` on Opus at high.
The task takes no outside input.

### Split the theme checks out of the test job

Name: ci-split  
Tier: ask  
Files: `.github/workflows/test.yml`, `.github/workflows/publish.yml`, `src/tests/unit/workflow-yaml.test.ts`, `src/tests/unit/gate-tier.test.ts`, `scripts/checks/gate-tier.mjs`, `.claude/skills/cairn-writing-engine-code/references/durable-gotchas.md`, `.claude/skills/cairn-build/references/gate-tiers.md`, `skills/cairn-styling-public-pages/references/checking-a-theme.md`, `templates/waymark/.claude/skills/cairn-styling-public-pages/references/checking-a-theme.md`, `BACKLOG.md`, `BACKLOG-ARCHIVE.md`  
Parent: none  
Launch: Opus at medium  

Minutes: 150, time clause 300. Risk class: `runner`. The 30-day median task took 146, and this one
waits on two CI runs.

In `test.yml`, add `theme-tests`, which runs `npm run test:theme`, and `theme-catalog`, which runs
`npm run check:theme -- --catalog` then `npm run test:catalog`. Neither takes a `name:` key, so
its check run carries its job id. Each copies only these from `test`:
the checkout with `fetch-depth: 0` (a theme test skips in a shallow clone), `setup-node`, the three
bounded installs, `npm run package`, and the closing `install-diagnostics` step. Set the caps, and
rewrite the comments at `test.yml:11-12` and `:127-130`.

In `publish.yml`, both `NAMES=` lines gain `theme-tests theme-catalog` after `test`, and the
comments at `:10-11` and `:23` name all three. Update the tests that pin them, give the stub tests
both names, and add one in which a failed `theme-catalog` stops the cut. Rewrite the block at
`workflow-yaml.test.ts:562-585` so it asserts each theme step in its new job, after that job's
showcase install, with no `if:`. Make `ciStepsOf` read every job, so the full tier still pins the
theme steps. Reword the prose hits, and run `npm run emit:template`.

Push at least twice, to meet two runners. Under `## Before merge`, quote the final diff of both
workflows, as `docs/STATUS.md:35` asks, and say it is already on the branch with nothing to run.
Close #601 at the top of `BACKLOG-ARCHIVE.md`. Reword #552 to its first two traps, and file #610
under `## Unplaced`: measure a faster `test:theme` and `check:theme`. Write no changelog entry.

The goal ends when its items hold and `gh pr checks` exits 0. A `<run>` row holds for each of the
branch's last two finished `test.yml` runs, listed by
`gh run list --workflow test.yml --branch <branch> --limit 2`, and its Today value comes from
`main`. In a cell, `\|` stands for `|`.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| Three jobs, each with its cap | `yq '.jobs \| to_entries \| map(.key + "=" + (.value."timeout-minutes" \| tostring)) \| join(" ")' .github/workflows/test.yml` | `test=45` | `test=25 theme-tests=35 theme-catalog=40` |
| `test` runs no theme step | `yq '[.jobs.test.steps[].run // ""] \| map(select(test("test:theme\|check:theme\|test:catalog"))) \| length' .github/workflows/test.yml` | 3 | 0 |
| Each theme step still runs once (guard) | `grep -cE 'run: npm run (test:theme\|check:theme -- --catalog\|test:catalog)$' .github/workflows/test.yml` | 3 | 3 |
| Every job clones the history | `yq '[.jobs[].steps[0].with."fetch-depth"] \| join(" ")' .github/workflows/test.yml` | `0` | `0 0 0` |
| The version-rise step stays in `test` (guard) | `yq '[.jobs.test.steps[].run // ""] \| map(select(test("version-rise"))) \| length' .github/workflows/test.yml` | 1 | 1 |
| A release waits on both new jobs | `grep -c 'NAMES="test theme-tests theme-catalog' .github/workflows/publish.yml` | 0 | 2 |
| A failed `theme-catalog` stops the cut | `grep -c "'theme-catalog' concluded 'failure'" src/tests/unit/workflow-yaml.test.ts` | 0 | 1 |
| The full-tier pin reads every job | `grep -c "expect(ciStepsOf(workflow)).toContain('npm run only-in-later-job')" src/tests/unit/gate-tier.test.ts` | 0 | 1 |
| The tests that pin the workflows pass (guard) | `npx vitest run --project unit src/tests/unit/workflow-yaml.test.ts src/tests/unit/gate-tier.test.ts src/tests/unit/close-ci-coverage.test.ts` | exit 0 | exit 0 |
| The skill names the job that runs the check | ``grep -c 'the `test` job runs' skills/cairn-styling-public-pages/references/checking-a-theme.md templates/waymark/.claude/skills/cairn-styling-public-pages/references/checking-a-theme.md`` | 1 and 1 | 0 and 0 |
| The emitted copy is current (guard) | `npm run check:template` | exit 0 | exit 0 |
| Each job passes with 10 minutes to spare | `gh run view <run> --json jobs --jq '.jobs[] \| "\(.name) \(.conclusion) \(((.completedAt \| fromdate) - (.startedAt \| fromdate)) / 60 \| floor)"'` | `test success 34` | three lines, each `success`, with `test` at most 15, `theme-tests` at most 25, and `theme-catalog` at most 30 |
| #601 is closed | `grep -c '\*\*#601\*\*' BACKLOG.md BACKLOG-ARCHIVE.md` | 0 and 0 | 0 and 1 |

## Decision record

No choice passes the screen: one workflow diff undoes each.

## Backlog edits

#601 folds. #565, #597, and #371 keep their placements. #552 is reworded to its first two traps,
since `durable-gotchas.md:632` covers the third. #610 is filed under `## Unplaced`.

## Calls Claude made

- The version-rise step stays in `test`, which already holds its history and its pins.
- The task launches after pull request 276 merges, so #601 is on `main` when it starts.
- The workflow edit lands on the branch and is quoted under `## Before merge`, because only the
  pull request's run proves the split. PR #269 edited `test.yml` the same way, and Geoff confirmed
  this reading of `docs/STATUS.md:35` (2026-12-01).
