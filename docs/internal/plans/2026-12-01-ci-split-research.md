# Research for the CI split spec

Evidence for `2026-12-01-ci-split-spec.md`. Every command ran on 2026-12-01 in the worktree
`.claude/worktrees/ci-split-spec` at `44d2c4197`, the commit `origin/main` held. Times are minutes
unless a column says seconds.

## The cancelled runs

`gh run list --workflow test.yml --limit 30` returned 30 runs: 19 succeeded, 9 were cancelled, and 2
were in progress (46709219751 on `main`, and attempt 3 of 46601919455 on pull request 276). Reading
every attempt of those runs through `repos/{owner}/{repo}/actions/runs/<id>/attempts/<n>/jobs` gave
31 finished attempts: 19 succeeded and 12 were cancelled. Each cancelled attempt ended between 45.1
and 45.3 minutes, against `timeout-minutes: 45` at `.github/workflows/test.yml:13`.

`test.yml` has no `concurrency:` key, so no run is cancelled by a newer push. Each of the 12 is the
cap.

| Run | Attempt | Result | Job | `test:theme` | `check:theme -- --catalog` | `test:catalog` | Everything else |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 46700330417 | 1 | success | 34.1 | 11.2 | 11.6 | 2.8 | 8.5 |
| 46635066019 | 1 | success | 32.2 | 10.8 | 11.5 | 2.6 | 7.3 |
| 46629198408 | 1 | success | 41.1 | 14.2 | 14.2 | 3.6 | 9.1 |
| 46626883575 | 1 | success | 34.3 | 11.2 | 11.9 | 2.9 | 8.3 |
| 46626611713 | 1 | cancelled | 45.2 | 18.5 | cut at 16.9 | not run | 9.9 |
| 46622578949 | 1 | success | 32.5 | 11.0 | 11.6 | 2.7 | 7.2 |
| 46619867970 | 1 | cancelled | 45.2 | 16.9 | 16.1 | cut at 3.3 | 9.0 |
| 46619867970 | 2 | success | 39.6 | 13.8 | 14.0 | 3.5 | 8.3 |
| 46618529231 | 1 | success | 33.9 | 11.4 | 12.0 | 2.8 | 7.7 |
| 46616544197 | 1 | success | 33.7 | 11.6 | 11.9 | 2.8 | 7.4 |
| 46615983472 | 1 | cancelled | 45.1 | 18.2 | cut at 17.1 | not run | 9.8 |
| 46614666328 | 1 | cancelled | 45.3 | 18.4 | cut at 17.1 | not run | 9.8 |
| 46609819083 | 1 | success | 44.0 | 15.4 | 15.2 | 3.9 | 9.5 |
| 46609531131 | 1 | success | 40.0 | 13.9 | 14.1 | 3.5 | 8.5 |
| 46609469619 | 1 | cancelled | 45.3 | 17.6 | 16.6 | cut at 1.3 | 9.8 |
| 46601919455 | 1 | cancelled | 45.3 | 18.0 | 17.1 | cut at 0.7 | 9.5 |
| 46601919455 | 2 | cancelled | 45.2 | 18.3 | cut at 16.6 | not run | 10.3 |
| 46599754719 | 1 | success | 33.2 | 11.3 | 11.5 | 2.7 | 7.8 |
| 46594089875 | 1 | success | 39.6 | 13.9 | 14.0 | 3.5 | 8.2 |
| 46593875051 | 1 | cancelled | 45.3 | 18.3 | cut at 16.4 | not run | 10.6 |
| 46587895003 | 1 | cancelled | 45.3 | 18.4 | cut at 16.7 | not run | 10.2 |
| 46580332939 | 1 | success | 40.2 | 14.0 | 14.2 | 3.4 | 8.6 |
| 46580219222 | 1 | success | 34.0 | 11.4 | 12.2 | 2.8 | 7.6 |
| 46577372707 | 1 | success | 40.5 | 14.4 | 14.1 | 3.5 | 8.5 |
| 46574875795 | 1 | cancelled | 45.2 | 18.2 | cut at 17.2 | not run | 9.8 |
| 46571985533 | 1 | success | 40.2 | 14.1 | 14.1 | 3.5 | 8.5 |
| 46570386231 | 1 | cancelled | 45.2 | 18.6 | cut at 16.9 | not run | 9.8 |
| 46565277064 | 1 | cancelled | 45.3 | 18.4 | cut at 16.5 | not run | 10.4 |
| 46531220806 | 1 | success | 32.9 | 11.1 | 12.0 | 2.7 | 7.1 |
| 46508970452 | 1 | success | 41.0 | 14.5 | 14.2 | 3.5 | 8.8 |
| 46508512098 | 1 | success | 40.0 | 13.9 | 14.0 | 3.5 | 8.6 |

The version-rise step took 0.0 minutes on every run that reached it.

What the table shows:

- The runs fall into three groups by runner speed. A theme step takes about 11, about 14, or 17 to
  19 minutes. Every attempt in the slowest group was cancelled.
- The longest `test:theme` was 18.6. The longest `check:theme -- --catalog` that finished was 17.1,
  and four were cut at 17.1 or 17.2, so the true longest is unknown. Where both finished on a slow
  runner, the check took 0.94 to 0.95 of the tests (17.1 of 18.0, 16.6 of 17.6, 16.1 of 16.9), which
  projects 17.7 for the slowest runner.
- `test:catalog` never finished on a slow runner. On the other runs it took 0.24 to 0.26 of the
  check, which projects about 4.6.
- Everything else in the job, setup included, took 7.1 to 10.6.

## What a theme job needs before its first theme step

Seconds, on four runs from the fast, middle, and slow groups:

| Step | 46700330417 | 46609531131 | 46601919455 a1 | 46570386231 |
| --- | --- | --- | --- | --- |
| Checkout, `fetch-depth: 0` | 11 | 9 | 8 | 8 |
| `setup-node` | 10 | 2 | 4 | 3 |
| `npm ci` | 32 | 38 | 31 | 46 |
| `npx playwright install --with-deps chromium` | 72 | 17 | 18 | 17 |
| `npm run package` | 6 | 7 | 9 | 9 |
| `npm ci --prefix examples/showcase` | 10 | 13 | 15 | 16 |
| `npm --prefix examples/showcase run check` | 8 | 9 | 11 | 12 |

Setup comes to 1.3 to 2.5 minutes. The comment at `test.yml:127-130` says the theme steps need the
showcase install, the packaged audit, and Chromium.

The showcase's `check` script runs `svelte-kit sync && svelte-check`, so today a sync has always run
before the theme steps. `scripts/theme/viewer/site.mjs:213` runs `vite build` in a copy of the
showcase, and SvelteKit's Vite plugin runs its own sync. Nothing here proves the theme steps pass
with no earlier sync. The task's first push answers it.

`scripts/theme/build-tokens.test.mjs:303` runs `git show <commit>:<path>` and skips its test when
the commit is not in the clone. `test:theme` runs that file (`scripts/checks/registry.mjs:319`,
`scripts/theme/*.test.mjs`). A shallow checkout would turn that test into a silent skip, so a job
that runs `test:theme` needs `fetch-depth: 0`. `grep -rnE "'git'|git (log|diff|rev-parse|show)"
scripts/theme scripts/catalog --include=*.mjs -l` lists three files: that one,
`scripts/catalog/version-rise.mjs`, and its test.

## Projections

| Shape | Slowest projected | Fastest measured parts |
| --- | --- | --- |
| One job, as today | 10.6 + 18.6 + 17.7 + 4.6 = 51.5 | 32.2 |
| One `theme` job beside `test` | 2.5 + 18.6 + 17.7 + 4.6 = 43.4 | 1.3 + 10.8 + 11.5 + 2.6 = 26.2 |
| `theme-tests` | 2.5 + 18.6 = 21.1 | 1.3 + 10.8 = 12.1 |
| `theme-catalog` | 2.5 + 17.7 + 4.6 = 24.8 | 1.3 + 11.5 + 2.6 = 15.4 |
| `test` with no theme step | 10.6 | 7.1 |

A stalled install costs one job about 12 minutes: `.github/actions/bounded-install/action.yml`
kills an attempt at 10 minutes, waits 60 seconds, and retries once. The caps in the spec are the
slowest projection plus that 12, rounded up to the next 5: 30 for `test`, 35 for `theme-tests`, and
40 for `theme-catalog`.

Other workflows on a pull request, last 30 runs each: `e2e.yml` took 7.8 to 22.5 against a cap of
25, and `design.yml` took 3.9 to 6.3 against a cap of 20. Neither was cancelled.

`gh repo view --json visibility --jq .visibility` prints `PUBLIC`, so the extra setup costs no
billed minutes.

## Job names and what waits on them

Job ids across `.github/workflows/`: `reference-check`, `publish` (catalog), `design`, `e2e`,
`ci-green`, `build`, `publish`, `publish-dev`, `verdict`, `promote`, `test`, and `check-tsgo`. No
job is named `theme-tests` or `theme-catalog`.

`gh api 'repos/{owner}/{repo}/commits/cd574ca04/check-runs?per_page=100' --jq '[.check_runs[].name]
| unique | join(", ")'` prints `design, e2e, test`. A job with no `name:` gets a check run named for
its id.

`.github/workflows/publish.yml:77-112` is the release's wait. It sets `NAMES="test"` at `:84`, or
`NAMES="test e2e"` for a stable tag at `:87`, and polls `check-runs?check_name=$n&filter=latest` for each
name until `CI_GREEN_DEADLINE: 2700` seconds pass. The `ci-green` job's cap is 50. A name with no
check run reads as missing, and the poll waits.

`.github/ci-green.json` lists workflow files by class, not jobs, so it does not change.

The repository has three rulesets (`main`, `pre-agent-first`, `release-tags`). None holds a
`required_status_checks` rule, and `main` has no branch protection, so no setting names a check.

`catalog.yml`'s `pull_request` path filter covers `themes/**`, `sets/**`, the schema,
`scripts/catalog/**`, `scripts/theme/**`, `scripts/build/starter-overlay/**`, `definitions/**`, and
its own file. The task's files match none.

## Searches

Search 1, the code that names the workflow or its job:
`grep -rnE "test\.yml|jobs\?\.test\b|=== 'test'" src/tests scripts .github --include=*.ts
--include=*.mjs --include=*.yml --include=*.json --include=*.sh` prints 18 lines.

| Hit | Verdict |
| --- | --- |
| `src/tests/unit/workflow-yaml.test.ts:563` | Changes. It opens the block at `:562-592`, "the theme check runs in the test job every release waits on", which reads `jobs.test.steps` for the three theme commands. |
| `src/tests/unit/gate-tier.test.ts:620`, `:680`, `:702`, `:705`, `:737`, `:750` | Changes. `ciStepsOf` reads only the job named `test` (`:680`), and "reads only the test job, so a second job adds no step" asserts that. Unchanged, every test still passes, and the three theme steps stop being pinned to the `full` tier. |
| `scripts/checks/gate-tier.mjs:96` | Changes, a comment at `:94-96`: "the CI `test` job's steps". |
| `src/tests/unit/workflow-yaml.test.ts:136`, `:189` | Stays. The block at `:135-215` reads every job, expects one retries step in `test.yml`, and requires `timeout-minutes` on each job. New jobs with caps and no retries step pass. |
| `src/tests/unit/gate-tier.test.ts:54`, `:1017` | Stays. Each uses the path as a string. |
| `src/tests/unit/close-ci-coverage.test.ts:14` | Stays. It reads every one-line `run:` of the file, whatever the job, and no theme row is in the `close` group. |
| `scripts/checks/gate-tier.mjs:90` | Stays. It names two Vitest steps that stay in `test`. |
| `.github/ci-green.json:5` | Stays. It lists workflow files, not jobs. |
| `.github/workflows/publish.yml:159` | Stays. A comment that names the workflow. |
| `src/tests/unit/docs-gate.test.ts:60`, `scripts/checks/registry.mjs:369` | Dismissed. Each matches `Headings.test.yml`, a Vale file. |

Search 2, what waits on a check run by name:
`grep -rnE 'check_name|check-runs|NAMES=|test e2e' .github scripts src/tests .claude/skills skills
docs/admin` prints 10 lines.

| Hit | Verdict |
| --- | --- |
| `.github/workflows/publish.yml:84`, `:87` | Changes, the two `NAMES=` lines. |
| `src/tests/unit/workflow-yaml.test.ts:589`, `:590` | Changes. Each asserts one `NAMES=` line. |
| `src/tests/unit/workflow-yaml.test.ts:375` | Changes around it. It is the stub `gh` of the block at `:356-428`, "ci-green under bash with a stub gh". Five tests give the stub only `test`, or `test` and `e2e`, and a name with no stub file answers an empty list, so each test needs the two new names. |
| `.github/workflows/publish.yml:46`, `:92` | Stays. The poll loops over `$NAMES`. |
| `scripts/ci/retries-notice.mjs:4`, `src/tests/unit/ci-retries-notice.test.ts:3`, `durable-gotchas.md:33` | Dismissed. None waits on a name. |

Search 3, the prose that names the job:
``grep -rnE 'test\.yml|`test` job|test job' --include=*.md --exclude-dir=node_modules
--exclude-dir=.git --exclude-dir=plans --exclude-dir=record --exclude-dir=dist
--exclude-dir=.svelte-kit --exclude=CHANGELOG.md --exclude=BACKLOG-ARCHIVE.md .`` prints 10 lines.

| Hit | Verdict |
| --- | --- |
| `.claude/skills/cairn-writing-engine-code/references/durable-gotchas.md:322` | Changes: "the steps of `test.yml`'s test job". |
| `.claude/skills/cairn-build/references/gate-tiers.md:209` | Changes: "the rest of the checks the CI `test` job runs". |
| `skills/cairn-styling-public-pages/references/checking-a-theme.md:28` | Changes: "In CI, the `test` job runs `--catalog`", "A release waits on that job", and "The same job runs". |
| `templates/waymark/.claude/skills/cairn-styling-public-pages/references/checking-a-theme.md:28` | Changes. It is the emitted copy. `npm run emit:template` rewrites it, and `npm run check:template` fails while it is stale (`durable-gotchas.md:632-641`). |
| `durable-gotchas.md:30`, `:320` | Stays. The heading says the tier mirrors `test.yml`, which holds. |
| `durable-gotchas.md:568` | Stays. The Vale step stays in `test`. |
| `.claude/skills/cairn-releasing/SKILL.md:198` | Stays. It watches the whole `test.yml` run, so it covers all three jobs. |
| `ROADMAP.md:293`, `CONTRIBUTING.md:94` | Stays. Each names the workflow, not the job. |

Search 4: `claude-show-merge --ask-only glw907/cairn-cms` lists `.github/workflows/**`,
`.github/ci-green.json`, `scripts/checks/**`, and `.claude/**` among its globs. The task changes
files under three of them, so it is Ask. `cairn-build` puts `.github/workflows/**` and
`scripts/checks/**` in the `runner` risk class.

Search 5: open pull requests against the task's files. Pull request 276 (`worktree-delete-tooling`,
draft, `CONFLICTING`) changes `BACKLOG.md` and `BACKLOG-ARCHIVE.md` and nothing else on the list.
Pull request 279 (`docs-cycle-2026-12`) changes only `.claude/skills/cairn-writing-docs/evals/`.
`claude agents --json` shows a session named `pr-276-merge-followup` working in this repo.

## Goal commands, run today

| Command | Output |
| --- | --- |
| `yq '.jobs \| to_entries \| map(.key + "=" + (.value."timeout-minutes" \| tostring)) \| join(" ")' .github/workflows/test.yml` | `test=45` |
| `yq '[.jobs.test.steps[].run // ""] \| map(select(test("test:theme\|check:theme\|test:catalog"))) \| length' .github/workflows/test.yml` | `3` |
| `grep -cE 'run: npm run (test:theme\|check:theme -- --catalog\|test:catalog)$' .github/workflows/test.yml` | `3` |
| `yq '[.jobs[].steps[0].with."fetch-depth"] \| join(" ")' .github/workflows/test.yml` | `0` |
| `yq '[.jobs.test.steps[].run // ""] \| map(select(test("version-rise"))) \| length' .github/workflows/test.yml` | `1` |
| `grep -c 'NAMES="test theme-tests theme-catalog' .github/workflows/publish.yml` | `0` |
| `grep -c "'theme-catalog' concluded 'failure'" src/tests/unit/workflow-yaml.test.ts` | `0` |
| `grep -c 'reads only the test job' src/tests/unit/gate-tier.test.ts` | `1` |
| `npx vitest run --project unit src/tests/unit/workflow-yaml.test.ts src/tests/unit/gate-tier.test.ts src/tests/unit/close-ci-coverage.test.ts` | 3 files and 243 tests passed, exit 0 |
| `grep -c 'the `test` job runs' skills/cairn-styling-public-pages/references/checking-a-theme.md templates/waymark/.claude/skills/cairn-styling-public-pages/references/checking-a-theme.md` | `1` for each file |
| `npm run check:template` | `check:template: OK`, exit 0 |
| `gh run view 46700330417 --json jobs --jq '.jobs[] \| "\(.name) \(.conclusion) \(((.completedAt \| fromdate) - (.startedAt \| fromdate)) / 60 \| floor)"'` | `test success 34` |
| `gh run list --workflow test.yml --branch main --status cancelled --limit 20 --json databaseId --jq length` | `14` |
| `grep -c '\*\*#601\*\*' BACKLOG.md BACKLOG-ARCHIVE.md` | `0` for each file |
| `git show origin/main:BACKLOG.md \| grep -c '#601'` | `0` |
| `check-backlog --due` | no output, exit 0 |

The vitest run needed `npm ci` in the worktree first. `gh run view --help` lists `--json`, `--jq`,
and `--attempt`. `gh run list --help` lists `--workflow`, `--branch`, `--status`, and `--limit`.
`gh pr checks --help` gives exit 8 for pending checks.

## Backlog item #601

`#601` is on `origin/worktree-delete-tooling` at `BACKLOG.md:15`, under `## Now`, and not on
`origin/main`:

> **#601** Bring the CI test job back under its 45-minute cap `#bug` `#cairn-cms` *(2026-11-30)*
> The `test` workflow (`.github/workflows/test.yml:13`, `timeout-minutes: 45`) is cancelled during
> its `npm run check:theme -- --catalog` step. That happened on `main` at `18c17a8e8` and
> `b4d3fe4e9` (2026-12-01 UTC) and on pull request 276 (run 46587895003). The last green `main`
> runs took 40 to 45 minutes, so the job has grown past the cap. While this stays open, every pull
> request's `test` check is red, and no task can show `gh pr checks` exiting 0. Fix candidates:
> split the catalog leg into its own job, or speed it up, rather than raising the cap blindly.
> Found by the `delete-tooling` task (pull request 276). Placement: now.

One claim there is too strong: 19 of the last 31 attempts passed, so a pull request's `test` check
is red on a slow runner, not every time.

## The scoped sweep

A read-only subagent on Sonnet swept #601, each `## On touch` item whose path is in the task's
files, and the one other item that names such a file.

| Item | Today | Verdict |
| --- | --- | --- |
| #601 | `test.yml:13` holds `timeout-minutes: 45`, and the catalog step is in the one job. | Fold. The task closes it. |
| #565 | `durable-gotchas.md:354-365` still gives the heap prefix that `registry.mjs:46-49` now sets. | Keep, on touch the same file. It sits 35 lines below the sentence the task edits. |
| #552 | Trap 3 is written at `durable-gotchas.md:632-641`. Traps 1 and 2 have no section. | Reword to traps 1 and 2, on touch the same file. |
| #597 | `workflow-yaml.test.ts:464-480` still fetches actionlint through `go run`, at `:466`. | Keep, on touch the same file, citing `:466`. Not in the task's lines. |
| #371 | `cairn-releasing/SKILL.md` names neither reinstall step. The sync line is now `durable-gotchas.md:346`. | Keep, milestone release. |

## Minutes

`task-report --repo cairn-cms`, window 2026-11-01 to 2026-12-01: the actual path's median is 146.0
minutes (p90 246), the CI wait on a pull request 47.1, fix rounds 1.5, and local gates 12.0. Its
list of failing steps has `Run npm run test:theme` 17 times.

## The denials log

Rows since 2026-11-01: 189, and 24 matched a command of this task's kind.

| Command | Date | Why it was refused |
| --- | --- | --- |
| `gh workflow run e2e.yml --ref ...` | 2026-11-02 | A session does not dispatch a workflow by hand. A push starts it. |
| `gh run cancel` | 2026-11-09 | It interferes with a running job. |
| `gh pr checks` or `gh pr view` chained with `gh pr merge` | in the window | The line merges without review. |
| `git push origin HEAD:main` | in the window | A push to the default branch. |

No row refuses an edit under `.github/workflows/`, a push of a task's own branch, or `gh run view`,
`gh run list`, or `gh pr checks` run alone. `cairn-build` adds that a worktree session is refused
git inside a command substitution, `git -C` on another checkout, and a long compound git line.

## Sources

- GitHub Docs, workflow syntax,
  <https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax>: "A workflow
  run is made up of one or more `jobs`, which run in parallel by default."
- GitHub Docs, events that trigger workflows,
  <https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows>,
  on `pull_request`: "Your CI tests run against the merged result, not just the head branch alone".
- Pull request 269, merged 2026-11-30, edited `.github/workflows/test.yml` on its branch.
- `docs/STATUS.md:35`: "A change to a held path goes in the pull request as exact text under
  `## Before merge`: `.github/**`".
- `docs/decisions/0001-dead-internal-code-check.md` is the one accepted record. It covers the knip
  baseline and nothing here.
