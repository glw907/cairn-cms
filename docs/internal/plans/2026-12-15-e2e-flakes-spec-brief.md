# Spec-writer brief: settle the e2e flakes

In a brainstorm on 2026-12-15, Claude recommended this work over a spec for round `site-cmds`, and Geoff let
the recommendation stand. He will read the result at his next sitting. Nobody is at
the terminal while you work, so ask nothing. Each question only Geoff can answer goes at the top of the spec, as
described under "Questions for Geoff".

## Goal

Write a spec Geoff can approve in one sitting, with its research file, that makes the showcase's end-to-end and
CI suites pass on the first attempt. A task that changes nothing a flaky test covers should never need a rerun.

Why now: round `made-site` is building as one serial chain, and its pull request #397 stalled on the night of 2026-12-15. CI was
green, but only after two reruns of `admin-shell-sidebar.spec.ts:165` ("the first breadcrumb crumb keeps room
for its focus ring"). The spec allows one rerun, so the task marked a row unmet and the chain stopped until Geoff
merged it by hand. Fifteen approved tasks still merge with no sitting: `made-site-equal`, `made-site-publish`,
`made-site-writer`, and `made-site-tools`, plus all eleven of round `command`
(`docs/internal/plans/2026-12-15-command-spec.md`). Each one can stall the same way. The made-site spec records
the e2e job as the most frequent failure, 20 reds in a week.

Write exactly two new files in this worktree (`.claude/worktrees/flakes-spec`), and touch nothing else:

- `docs/internal/plans/2026-12-15-e2e-flakes-spec.md`, with `Status: proposed`.
- `docs/internal/plans/2026-12-15-e2e-flakes-research.md`, holding the evidence, measured at the full SHA of
  `origin/main` when you start.

Do not commit, push, or open a pull request. The session that dispatched you does that after its readers run.

## The items

Fold these backlog items, and give each a verdict in the research file:

- **#707**: `admin-shell-sidebar.spec.ts` (the focus ring, retried on most of round `themes`'s pull requests and
  on `made-site-firsts`), the `admin-visual.spec.ts` baselines (`admin-media-detail` `dark-320` and
  `light-2560`, the drawer overlay at 768, `admin-edit-page-light-320`), `public-preview-tokens.spec.ts:218`,
  `media-insert.spec.ts:22`, `media-pass-b.spec.ts` alt propagation, the interactive viewer test's timeout, and
  `test.yml`'s `theme-catalog` job going silent after `archive.test.mjs` until its 40-minute limit.
- **#373**: `media-insert.spec.ts:22` and `media-pass-b.spec.ts:86`.
- **#633**: `media-library.spec.ts`, the alt-and-name commit test and the list-density test at `:86`.
- **#291**: `e2e.yml` regenerates baselines for only two specs. Take it only if a fix needs a baseline outside
  them; otherwise leave it with its verdict.

Then find what the backlog misses. Read the last three weeks of CI on `main` and on pull requests:
`gh run list --repo glw907/cairn-cms --workflow e2e.yml` and `test.yml`, and every pull request body's list of
retried tests (`gh pr list --state merged --limit 60 --json number,body`). CI runs with `retries: 2`, so most
flakes sit inside green runs, where `--log-failed` shows nothing. Read each run's full e2e job log
(`gh run view <id> --log`, and `--attempt <n>` for a re-attempted run) for Playwright's summary of flaky tests,
on `main` as well as on pull requests. Count each test's
first-attempt failures and the runs it was seen in. Rank them by how many tasks they stalled or would stall. A
test that failed once in three weeks still gets a row and may get "keep watching" as its verdict.

## How a fix is judged

Each fix names its cause from evidence: a Playwright trace, a CI log line, a timing measurement, or a repeat run
that fails before the fix and passes after it. A fix that only waits longer has no named cause. Record a cause
the research cannot pin down as unproven, and give that test a task that pins it or says why it can't.

The spec fails, even green, if any task does one of these:

- loosens a test: an assertion removed or weakened, a `skip`, `fixme`, or `fail` mark, `retries` raised, a
  timeout raised with no measured cause, or a screenshot threshold, `maxDiffPixel`, or mask added;
- deletes a test that still covers live code;
- changes a baseline image without a fresh `standards:visual-verifier` read that finds only the named cause's
  difference.

Where the cause is a real product race, the fix goes in the product code and the test stays as it is. #397
guessed that the sidebar test's focus races the editor's mount; that guess is unproven, so test it, don't start
from it. Say in the research which flakes are product bugs, since a user meets
those too.

Probing: the e2e suite runs with `workers: 1` and retries only on CI, and a local run reuses a server already
listening (`examples/showcase/playwright.config.ts`). A local run could attach to a task session's server, or a
task's run to yours, and load alone makes these tests flake. So run no local Playwright, `wrangler dev`, or
`vite dev` while `claude-sessions --all` shows any task under `/var/home/glw907/Projects/cairn-cms` as
`working`. Check right before each run. While one is working, use CI evidence alone and mark a cause it can't
settle as unproven. When none is, a local repeat run (`--repeat-each`) or a CPU-throttled run is allowed, each
under 20 minutes. This worktree is set up by `cairn-build`'s setup command. Never push a branch to get a CI run.

## The made-site chain

Round `made-site` (`docs/internal/plans/2026-12-13-made-site-spec.md`) is building now and will be while you
write. `made-site-hook` is working, and `made-site-migrations` and `made-site-admin` each wait for a sitting.
Route ruling 7 says rounds run one at a time with no second track
(`~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, "Rulings" and "A second track").

- Read every remaining made-site task's `Files:`, and the command spec's, and list in the research file each path
  your tasks share with one of them (likely `examples/showcase/e2e/**`, `examples/showcase/playwright.config.ts`,
  `src/lib/admin/**`, and `.github/workflows/**`).
- Give the spec start conditions the launching session checks against `origin/main` and `claude-sessions --all`,
  in the form of the made-site spec's "Launch" section.
- A chain tick (`chains.md` "A tick", step 5) launches a task once its parent merges and checks nothing else; it
  doesn't look at another spec's chain. Any rule that keeps a flakes task from building beside a route task must
  rest on a mechanism that exists today, named with its file and line. Invent no chain rule. If no such mechanism
  exists, draft question 1 below on the option the existing mechanics already enforce, and say so.
- A "Today" figure that a made-site task may change is written as that spec does it: "after `<task>`",
  re-measured at `<base>`.

## Read first

- `~/.claude/skills/building-from-specs/SKILL.md` and its `references/writing-a-spec.md` (it governs every part
  of the spec), `references/chains.md`, and `references/launching.md`.
- The `cairn-build` skill: the gate, the risk classes, the review checklists by path, and the close checklist.
  Its rule on listing retried tests in a pull request body, and `cairn-writing-engine-code`'s
  `references/durable-gotchas.md` on the rerun rule and CI baselines a local Chromium cannot reproduce.
- `docs/internal/plans/2026-12-13-made-site-spec.md`: the shape to imitate, section for section, including its
  "Every task" guards (the test guard and the pixel guard apply here unchanged), `Rulings`, `Stops:` line,
  "Launch", and closeout.
- `BACKLOG.md` entries #707, #373, #633, and #291, and `.github/workflows/e2e.yml` and `test.yml`.
- `standards:visual-fidelity` before any task that touches a baseline.

## Settled, not to re-ask

- Every task stays under the 90-minute cap, and the chain mechanics are `chains.md`'s.
- No version bump and no publish. No task writes `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, or
  `docs/STATUS.md`; each pull request carries `## Changelog` and `## Findings outside the task`, and a closeout
  pull request writes them.
- Usage ceiling: 95 percent of `Current week (all models)` (Geoff, 2026-12-10). No Fable is spent by any builder,
  reviewer, or reader.
- The rerun rule stays as Geoff ruled it on 2026-12-12: one green rerun clears a retry unrelated to the task.
  This spec makes reruns rare. It doesn't change the rule.

## Tiers and held files

- `claude-show-merge --ask-only glw907/cairn-cms` lists the Ask-only globs; `.github/workflows/**` and
  `scripts/checks/**` are among them. Mark `Tier: show` wherever a task's files stay outside that list, and say
  why each Ask task is Ask. A test-only fix under `examples/showcase/e2e/` is a likely Show.
- Any edit under `.github/**` goes in its pull request as exact text under `## Before merge`.
- A product fix under `src/lib/admin/**` that touches no sign-in path is `ordinary`; check its paths against the
  `auth-data` class.

## Questions for Geoff

Put a short "Questions for Geoff" section right after the opening paragraph, most important first. Each question
gives the option the spec is drafted on, so his yes approves the spec as written, and the option passed over. Ask
nothing the route, a ruling, or the code answers. Two are known:

1. **When it runs.** The preferred option: its chain launches on approval, and its tasks build only while no
   made-site or command task is `working`, so nothing builds beside a route task and ruling 7's single line holds
   in practice. The other option: it waits until round `made-site` closes and protects only round `command`.
   Draft on the preferred one only if an existing mechanism enforces it (see "The made-site chain"); otherwise
   draft on the other, and make the preferred one the option passed over, naming what it would need.
2. **Advance "Merge."** Draft on an advance "Merge" for every Ask task that touches no held file, as he gave for
   rounds `themes` and `made-site`; quote his rulings from the made-site spec's `## Rulings`. The option passed
   over: each Ask task waits for a sitting.

## Models and size

You are Opus at high. Size task minutes with `task-report` from like tasks in rounds `fixes`, `themes`, and
`made-site` as far as it has run. Expect a small spec, a handful of tasks; if the evidence calls for more than
eight, say why in the research. Keep the spec within `writing-a-spec.md`'s word limits, checked with
`grep -v '^ *|' spec.md | wc -w`. When you finish, report the two paths, the word count, the task count with
tiers, the ranked flake table's top five, each cause marked proven or unproven, and any question you could not
resolve.
