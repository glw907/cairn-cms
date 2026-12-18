# Approve the e2e flakes round: four tasks that make CI pass on its first attempt

Status: approved 2026-12-16 (Geoff: "recommendations accepted")

Amended 2026-12-17 (Geoff: "1"): round `command` started first, so this round launches beside it and before round
`cf` (`2026-12-17-cf-spec.md`, Question 1), whose chain launches after `flakes-sidebar` merges.

Amended 2026-12-18 (Geoff: "2"): `flakes-admin` ended unmet because round `command` kept a task working and
barred its probe, so the chunk-delay probe now runs beside other tasks.

Amended 2026-12-18 (Geoff: "both approved"): `flakes-admin` merged as is, since its 37 edit-page failures under the
chunk-delay probe were a probe artifact, an unchanged 5-second wait the delay outran. "Merging" now holds the
advance word's terms, with that artifact added for the tasks still to merge.

This spec fixes the e2e and CI flakes that stall a task's merge, in four tasks under the 90-minute cap: 310
planned minutes, two Show and two Ask. It runs after round `made-site`'s closeout, beside round `command`, and before round `cf`.
Most flakes share one cause, a test acting on an admin page before hydration. Two causes are unproven, and
their tasks pin them first. `2026-12-15-e2e-flakes-research.md` holds the evidence, measured at `3e97e536f`.

## Rulings

Both questions take the drafted option.

1. **When it runs.** Drafted: after `made-site`'s closeout and before `command`, so `command`'s eleven tasks
   build on fixed CI. This spec's Launch rows and STATUS's order hold that when a chain starts (research
   section 8); `made-site`'s last four tasks keep the flakes. Passed over: start on approval, building only
   while no route task is `working`. A tick reads only a task's own parent (`chains.md` line 29), so that needs
   a new tick step through `claude-infra`. A yes starts `command` one sitting later.
2. **Advance "Merge."** Drafted: it covers both Ask tasks, `flakes-catalog` and `flakes-sidebar`, once ready
   by `chains.md` "A tick" step 3 with no `## For Geoff`. Neither touches a held file. A diff reaching an
   `auth-data` path or `csrf-context.ts` carries `## For Geoff`, which keeps it off (`made-site` ruling 1). You said "Yes on the advanced merge"
   (2026-12-12) and "Yes, extend the advange merge." (2026-12-13) for round `themes`, and "1. Yes." for
   `made-site`. Passed over: each Ask task waits for a sitting.

## Merging

Your advance word points here. While it holds, a tick merges a pull request of `flakes-media`,
`flakes-catalog`, or `flakes-sidebar` that passes every term, by `chains.md` "An advance word". `flakes-media`
is Show, so it goes to `claude-show-merge` first and merges by these terms on its exit 1.

1. The pull request is ready by `chains.md` "A tick" step 3, and its body has no `## For Geoff` beyond the
   tests that term 3 covers. Step 3's `"unmet":0` yields only for a row that term 3 covers.
2. Its diff touches no held file, no `auth-data` path, and not `csrf-context.ts`. A diff that reaches one
   carries `## For Geoff`, which fails term 1 (`made-site` ruling 1).
3. The probe artifact. A row left unmet only because tests fail under the chunk-delay probe merges as held when
   the body shows all three of these for each such test:
   - the wait that fails is on a line the diff leaves unchanged;
   - the same wait is that test's first failure at `<base>`, under the same probe, so the failure predates
     the diff;
   - a quoted run at `HEAD` of an uncommitted probe copy, with only that wait raised and to no more than 60
     seconds, passes, as #419's did.

   Term 3 never covers row 1 ("Fails before"), and never a test that row 1 names: such a test that still
   fails at `HEAD` is a new question and stays a stop. `flakes-sidebar`'s stop when its focus-ring cause stays unpinned (its row 1, and
   "Calls Claude made") stays a stop too.

A task session whose pull request meets term 3 lists each such test under `## Decisions` with its three pieces
of evidence, writes no `## For Geoff` for it, and scores the row held, not unmet, in its `task-score`.

Type this line in the `e2e-flakes-chain` tab. By "An advance word", only a word typed in the chain session's
own tab counts, and a restart of that session loses it, so type it again after one.

```text
Merge by "Merging" in docs/internal/plans/2026-12-15-e2e-flakes-spec.md.
```

## Intent

The brief's words: CI should pass "on the first attempt", and "a task that changes nothing a flaky test covers
should never need a rerun." Goals: research section 2's task rows, folding #707, #373, #633, and #640.
Non-goals: the viewer test and the chip pair (section 6); new baselines (#291); the inert window before
hydration, logged as a finding; a release. The round fails, even green, if a task loosens a test by the
brief's list, deletes a test covering live code, moves a baseline, or waits longer without a named cause.

## Approaches

1. Raise `retries` or the timeouts: barred above.
2. A fixture that waits for a hydration marker after every `goto`: a product marker or a custom `test` import
   in all 59 spec files, for flakes in 12.
3. The pick, and the plainest: the suite's own helpers at each first action after a `goto`, which `78be93fcf`
   proved on `media-pass-c`, with the two unproven causes pinned first.

## When it goes wrong

- `flakes-admin` edits `admin-visual.spec.ts`, so any visual retry in its CI fails its pixel guard, as intended.
- `flakes-sidebar` names no cause: its row 1 is unmet, and the chain stops for you.
- Usage reaches 95 percent of `Current week (all models)`: running tasks finish, and nothing launches. The round
  spends about 10 points (research section 10); no Fable.

## Mechanisms and assumptions

1. A 600 ms delay on `/_app/immutable/**` fails a first action before hydration (`durable-gotchas.md`, 15 of
   15). Least proven for `nav-menus` and `custom-screen`.
2. `awaitClickHandler` (`editor-helpers.ts:14`) reads Svelte's delegated-handler symbol (assembled; 23 calls).
3. `node --test` reports files in order, and a run-level `timeout` names a hung file where `--test-timeout`
   does not (both probed, research section 5).

## Records

No choice passes `planning-a-system.md`'s screen.

## Every task

The tick launches each fenced block byte for byte. The gate and reviewers are `cairn-build`'s. No task takes
outside input.

- `<base>` is the full SHA of `HEAD` before the first edit; line numbers are re-measured there.
- **The test guard and the pixel guard** are `made-site`'s (its spec, "Every task"), unchanged.
- **The probe rule**: a probe of research section 9 runs on `E2E_PORT=4420`, under 20 minutes, never in the
  final commit, and its servers stop with `claude-kill <pid>`. The focus-ring probe and the hang probe, whose
  failures depend on machine load, also run only while `claude-sessions --all` shows no other task in this repo
  `working`. The chunk-delay probe forces its own delay, so it runs beside other tasks.
- **The kept rule**: `git diff <base>...HEAD -- examples/showcase/e2e scripts/catalog | grep -cE '^-\s*(await )?(expect|assert)'`
  prints 0.
- **The wait guard**: `git diff <base>...HEAD -- examples/showcase/e2e | grep -cE '^\+.*(waitForTimeout|networkidle|setTimeout|\.slow\(|retries|timeout:|toPass)'`
  prints 0.
- The rerun rule stays as you ruled on 2026-12-12.

The Files, Review, Body, CI, and Guards rows are `made-site`'s. "Retries" reads the `retries` notice on each
e2e run of the final commit (research sections 1 and 2).

## Tasks

Stops: none, with your advance "Merge". `flakes-admin` and `flakes-media` (Show), then `flakes-catalog` and
`flakes-sidebar` (Ask), each waiting on the one before. Without it, each Ask task waits for a sitting.

### Wait for hydration in the admin specs

Name: flakes-admin
Tier: show
Files: `examples/showcase/e2e/admin-visual.spec.ts`, `examples/showcase/e2e/admin-shell-sidebar.spec.ts`, `examples/showcase/e2e/public-preview-tokens.spec.ts`, `examples/showcase/e2e/nav-menus.spec.ts`, `examples/showcase/e2e/custom-screen.spec.ts`, `examples/showcase/e2e/editor-helpers.ts`
Parent: none
Launch: Sonnet at medium

Minutes: 75, time clause 150. Risk class `ordinary`. Research section 3, rows 2, 3, 7, 11 to 13, and 15. A
first click goes through `clickWhenHydrated`; a focus or key press, through `awaitClickHandler` on its control.
A control with no delegated click handler, such as the signups "Add" submit, waits on another the page
hydrates, such as "Open menu". Any other test failing under the probe gets the same fix. No line holding `toHaveScreenshot`, `mask`, or `maxDiffPixels` changes.

```text
Load `cairn-pass`. Build task flakes-admin of docs/internal/plans/2026-12-15-e2e-flakes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Fails before | the chunk-delay probe (research section 9) on each of the five spec files at `<base>` | unrun (research section 11) | each log's `probe: delayed` count above 0; each test of research rows 2, 3, 7, 11, 12, 13, 15 fails at an assertion after the action; one that passes is named in the body and left unchanged |
| 2 | Holds | the same probe at `HEAD` | - | every test in the five files passes, `admin-shell-sidebar.spec.ts:165` aside |
| 3 | Retries | each e2e run's notice on the final commit | 97 of 613 runs retried a test of research rows 2 to 15 | names no test this task's row 1 names |
| 4 | Guards, kept rule, wait guard, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Wait for hydration in the media specs

Name: flakes-media
Tier: show
Files: `examples/showcase/e2e/media-library.spec.ts`, `examples/showcase/e2e/media-pass-b.spec.ts`, `examples/showcase/e2e/media-insert.spec.ts`, `examples/showcase/e2e/editor-helpers.ts`
Parent: flakes-admin
Launch: Sonnet at medium

Minutes: 70, time clause 140. Risk class `ordinary`. Research rows 6, 8, and 10, with #373 and #633. As
`media-library.spec.ts:138` does, a first click goes through `clickWhenHydrated`: `media-library.spec.ts`'s
`:90`, `:117`, `:165`, `:247`, and `:290`, `media-pass-b.spec.ts`'s `openAsset` tile, and
`media-insert.spec.ts`'s Insert image. A click on a tile's text waits on the tile's `option`, which carries
the `onclick`.

```text
Load `cairn-pass`. Build task flakes-media of docs/internal/plans/2026-12-15-e2e-flakes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Fails before | the chunk-delay probe on each of the three spec files at `<base>`, one run per server | unrun (research section 11) | each log's `probe: delayed` count above 0; each test of research rows 6, 8 (the dialog failure), and 10 fails at an assertion after the click |
| 2 | Holds | the same probe at `HEAD` | - | every test in the three files passes |
| 3 | Retries | each e2e run's notice on the final commit | 111 of 613 runs retried a test of research rows 6, 8, and 10 | names no test this task's row 1 names |
| 4 | Guards, kept rule, wait guard, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 140 minutes.
```

### Name the hung catalog test, and end the silent hang

Name: flakes-catalog
Tier: ask
Files: `scripts/catalog/card.test.mjs`, `scripts/catalog/card.mjs`, `scripts/checks/registry.mjs`
Parent: flakes-media
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `runner`, for the Ask-only `registry.mjs`. Research section 5, row 4.
A fix lands only for a call a report names; with none, the two bounds are the whole fix, and the body says so.
Each test in `card.test.mjs` takes a 60-second `timeout`, and `registry.mjs:369` runs under `timeout 600`,
which also ends a hang at an import or on a blocked main thread.

```text
Load `cairn-pass`. Build task flakes-catalog of docs/internal/plans/2026-12-15-e2e-flakes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Pinned | the hang probe (research section 9) at `<base>`: CI's shape for 20 minutes, then `card.test.mjs` 300 times | unrun | a report names the hung call, and the same runs at `HEAD` hang 0 times; or the body says why none hung |
| 2 | Test bound | with `buildCard` changed to return a promise that never settles, `node --test scripts/catalog/card.test.mjs` (revert proof, one quoted run) | a scratch copy ran until `timeout 100` killed it (research section 5) | exits 1 in about 180 seconds, each of its three tests reading "test timed out after 60000ms" |
| 3 | Run bound | with a never-settling top-level `await` added to `card.test.mjs`, `npm run test:catalog` (revert proof, one quoted run) | runs to the job's 40 minutes | exits nonzero within 620 seconds, printing "Interrupted while running" and `card.test.mjs` |
| 4 | Suite | `npm run test:catalog`; `grep -c 'assert\.' scripts/catalog/card.test.mjs` | exit 0; 11 | exit 0; 11 or more |
| 5 | Guards (with the check guard), kept rule, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Pin the desktop focus-ring flake, then fix it where it lives

Name: flakes-sidebar
Tier: ask
Files: `examples/showcase/e2e/admin-shell-sidebar.spec.ts`, `examples/showcase/e2e/admin-visual.spec.ts`, `examples/showcase/e2e/editor-helpers.ts`, `src/lib/admin/**`, `src/tests/**`
Parent: flakes-catalog
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`, or `auth-data` if the diff reaches it. Ask: the fix's
file is unknown, and `src/lib/admin/**` reaches the Ask-only `csrf-context.ts`. Research section 4, rows 1 and
14. When the engine replaces the crumb or moves focus, the fix goes in `src/lib/admin` and the desktop test
stays. The captures follow the same cause; a wait in `EIGHT_SCREENS` goes in the edit-page entry's `open`.

```text
Load `cairn-pass`. Build task flakes-sidebar of docs/internal/plans/2026-12-15-e2e-flakes-spec.md under its "Every task" rules. Rows 2 to 5 run only on a pinned cause. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Pinned | the focus-ring probe (research section 9, no chunk delay): 20 runs, 20 under `taskset -c 0-1`, and the CI leg, at most four draft pushes | unrun (research section 11) | 1 or more failures, and the body names the cause from their records |
| 2 | Onset | the same local legs on a build of `12cd8713f`, before #325 | CI: 0 of 267 attempts before 2026-12-07T20:20Z, 133 of 346 after | 0 failures, or the body names the commit a bisect finds |
| 3 | Engine fix | for an engine cause: a test under `src/tests` titled for it (revert proof); `diff <(git show <base>:examples/showcase/e2e/admin-shell-sidebar.spec.ts \| sed -n '/first breadcrumb crumb keeps room/,/^});/p') <(sed -n '/first breadcrumb crumb keeps room/,/^});/p' examples/showcase/e2e/admin-shell-sidebar.spec.ts) \| wc -l` | 0; 0 | 1; 0 |
| 4 | Spec fix | for a cause in the test: the cause under `## Decisions`, with row 1's local legs failing at `<base>` | - | hold |
| 5 | Holds | row 1's three legs at `HEAD`, the CI leg on pushes after the fix | - | 0 failures |
| 6 | Captures | the chunk-delay probe on research row 14's captures, each preceded by the count check of research section 9, at `<base>`, then `HEAD` | unrun | a count of 0 before a capture at `<base>`; 1 before each at `HEAD` |
| 7 | Retries | each e2e run's notice on the final commit | 133 of 346 runs since 2026-12-07 name the desktop test | names no test of rows 1 or 6 |
| 8 | Guards, kept rule, wait guard, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

## Launch

The chain starts when your session, from a main checkout level with `origin/main`, finds each of research
section 12's six rows at its "At launch" value:

- Row 1: `made-site`'s closeout has merged. Today: 0.
- Row 2: no `made-site` task working, and no `cf` task started. Round `command` may be building. Today: 0
  and 0, with `command-manifest` working.
- Row 3: `launching.md` check 3, the repo waived by name for a `theme-catalog` cancel only. Today: 49606998350.
- Rows 4 to 6: the files, the titles, and the retry read, re-measured after `made-site-writer`.

Any other difference holds the launch for an amendment. The session reads usage, then arms the loop at a
95 percent ceiling:

```text
/loop 15m Run one chain tick for docs/internal/plans/2026-12-15-e2e-flakes-spec.md, by building-from-specs "Chains".
```

`flakes-admin` launches at the first tick.

## Backlog edits and the closeout

After the last merge your session opens one closeout pull request. It writes:

1. Each pull request's `## Changelog` under `## Unreleased`.
2. Each `## Findings outside the task` to `BACKLOG.md`, and the inert window before hydration.
3. `durable-gotchas.md`'s "An e2e key press waits for hydration", widened to clicks, focus, and screenshots.
4. Research section 7's verdicts: archive #707, #633, and #640; reword #373 and #291.
5. The round's measure: each task's test that recurs in a `retries` notice on `main` after the first merge.

A full backlog sweep is due (`check-backlog --due` prints 13 lines), in a separate session.

## Calls Claude made

- One serial chain, since local load alone fails these tests; the hydration fixes go first.
- The edit page captures join `flakes-sidebar`, since they share its onset.
- A probe counts its delayed requests and needs a failure at `<base>`, so a dead probe never reads as a pass.
- "Holds" covers every test in a probed file but `admin-shell-sidebar.spec.ts:165`.
- A control with no delegated click handler waits on another control the same page hydrates.
- The wait guard bars an added sleep, retry, or raised timeout in the e2e specs.
- The focus-ring probe runs undelayed, since a delay focuses the crumb long before hydration.
- The CI leg is at most four draft pushes, with no workflow dispatch and no rerun.
- An unpinned focus-ring cause leaves row 1 unmet, so the chain stops for you.
- `flakes-catalog` bounds the run with `timeout 600`, since `--test-timeout` caught neither hang when probed.
- The test timeout and the run bound set limits where none existed, so neither raises one.
- The retry rows are smoke checks; the probe rows carry the proof.
