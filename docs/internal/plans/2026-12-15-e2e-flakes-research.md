# Research for the e2e flakes spec

Evidence for `2026-12-15-e2e-flakes-spec.md`, measured at `origin/main`
`3e97e536f61e2e162171ac71b19a147e268c6ed1` on 2026-12-16. Section numbers are what the spec cites.

## 1. Method and data

- Runs: `gh run list --repo glw907/cairn-cms --workflow e2e.yml --limit 2000 --created '>=2026-11-24'`, and the same
  for `test.yml`. 631 `e2e.yml` runs (646 attempts) and 614 `test.yml` runs (622 attempts), 2026-11-24T21:34Z to
  2026-12-16T07:42Z. Of the `e2e.yml` attempts, 173 ran on `main`, 455 on pull requests, and 17 were baseline
  regeneration dispatches, which this research leaves out.
- Per attempt: `gh api repos/glw907/cairn-cms/actions/runs/<id>/attempts/<n>/jobs`, then
  `gh api repos/glw907/cairn-cms/check-runs/<job>/annotations`. `e2e.yml`'s "Report retried tests" step
  (`scripts/ci/retries-notice.mjs`) writes one `retries` notice per attempt from Playwright's JSON report, so a
  retry inside a green run is countable. 613 e2e attempts carry the notice. 316 read `none`, and 4 read
  `unknown` (no report, the job failed before the suite).
- Full job logs, `gh api --allow-escape-sequences repos/glw907/cairn-cms/actions/jobs/<job>/logs`, for every e2e
  attempt whose notice was not `none` or whose job failed (317 logs), and every failed `test.yml` job (97 logs).
  The dot reporter's summary gives each attempt's `N failed` and `N flaky` lists and each test's first error.
  "Retried" below means the test failed its first attempt. "Red" means it failed all three, so the job failed.
- Artifacts: the `test-results` artifacts (seven-day retention) of runs 49746135300 (attempts 1 to 3),
  49707526882, 49338633348, 49092014156, 49168483346, 49053957672, and 49090835718, which hold each failed
  attempt's `error-context.md` and, for a pixel failure, the actual, expected, and diff images.
- No local Playwright, `wrangler dev`, or `vite dev` ran: `made-site-hook` was `working` in
  `claude-sessions --all` at every check (section 11).

## 2. The ranked flake table

Ranked by stalls caused or threatened: a red job forces a rerun, two reds unmet #397's CI row and stopped the
chain, and a retried visual test fails the pixel guard of any task whose diff touches what that suite draws.
"Runs" counts e2e attempts with a retries notice (613). "Branches" counts distinct branches where the test was
retried.

| # | Test or job | Retried runs | Red runs | `main` | Branches | Stall | First error | Cause | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `admin-shell-sidebar.spec.ts:165` desktop focus ring | 133 (38% of runs since 2026-12-07) | 9, all flake-only (2 on `main`) | 29 | 57 | Every red needs a rerun. #397 needed two and stopped the chain. | `toBeFocused` "Received: inactive" (119), or `>= NaN` after focus held (14) | Unproven (section 4) | `flakes-sidebar` |
| 2 | `admin-visual.spec.ts`, admin-media-detail screens (`dark-2560`, `dark-320`, `light-2560`, `light-320`) and the two detail panels | 43 | 0 flake-only | 15 | 21 | Fails the pixel guard of any task touching `src/lib/admin` (`made-site-admin`, `command-audit`). #374 was unmet on a drawer retry. | `getByRole('region', { name: /details$/ })` not found after the tile click | Proven: action before hydration (section 3) | `flakes-admin` |
| 3 | `admin-visual.spec.ts`, drawer overlay at 320, 390, 768 (light and dark) | 21 | 0 | 5 | 14 | As row 2 | `getByRole('dialog', { name: 'Site content' })` not found after "Open menu" | Proven (section 3) | `flakes-admin` |
| 4 | `test.yml` `theme-catalog`, `npm run test:catalog` silent until the 40-minute limit | 4 cancels (2 on `main`) | 4 | 2 | 2 | Each is a red job. `main`'s 40-minute cancel fails `launching.md` check 3 for any chain start while it sits in the last ten runs; it does today. | No output after `archive.test.mjs`'s last test | Hung file proven (`card.test.mjs`); the hung call unproven (section 5) | `flakes-catalog` |
| 5 | `test.yml` `theme-tests`, `viewer-interactive.test.mjs` "the control page lists the routes..." | 3 | 3 (1 on `main`, 2026-12-06) | 1 | 3 | A red job, one rerun each | `read ECONNRESET` at 270 s (twice); `transport invoke timed out after 60000ms` (`vite:invoke` `fetchModule`) at 296 s | Unproven: the viewer's Vite dev server under CI load | Keep watching (section 6) |
| 6 | `media-library.spec.ts`: triage filters `:109`, edit alt and name `:156`, list density `:86`, in-use refusal `:238`, direct upload `:282` | 29, 28, 20, 13, 10 | 0 | 6, 8, 6, 6, 1 | 23, 21, 14, 8, 10 | Retry time only. Last seen: list density and in-use refusal 2026-12-13, the rest 2026-12-16. | The post-click target (filtered tile count, detail region, `table`, upload dialog) never appears | Proven (section 3) | `flakes-media` |
| 7 | `public-preview-tokens.spec.ts:218` frame body ground | 21 | 0 | 7 | 15 | Retry time only | `#cairn-pane-preview` not visible in 2000 ms after the Preview tab click | Proven (section 3) | `flakes-admin` |
| 8 | `media-insert.spec.ts:22` insert UI | 9 retried; 2 red | 2 (2026-11-29 `main`, 2026-12-08 `editor-focus`) | 2 | 10 | The 2 reds needed reruns | 9: `dialog 'Insert image'` not visible after the toolbar click. 2: `.cm-cairn-media-chip` not visible in 15 s | 9 proven (section 3); the chip pair unproven | `flakes-media`; the chip pair keeps watching |
| 9 | `media-pass-c.spec.ts:94` orphan round trip | 11 | 0 | 5 | 6 | None since 2026-12-08 | `cairn-orphan-dialog` not visible | Proven and fixed: `78be93fcf` (2026-12-07) moved its click to `clickWhenHydrated` | Done |
| 10 | `media-pass-b.spec.ts` alt propagation `:86` and replace round trip `:130` | 5, 3 | 0 | 0, 3 | 4, 1 | Retry time only | `region 'First light details'` not found after the tile click (`openAsset`) | Proven (section 3) | `flakes-media` |
| 11 | `admin-shell-sidebar.spec.ts:82` mobile drawer | 6 | 0 | 2 | 5 | Retry time only | `dialog 'Site content'` not found after "Open menu" | Proven (section 3) | `flakes-admin` |
| 12 | `admin-visual.spec.ts` "publish filter shows its cue at 320" | 6 | 0 flake-only | 0 | 7 | As row 2 | `toBeFocused` on the last radio after `focus()` and End | Proven class: a key press before hydration (`durable-gotchas.md`, "An e2e key press waits for hydration") | `flakes-admin` |
| 13 | `nav-menus.spec.ts:26` moving between menus | 6 | 0 | 0 | 5 | Retry time only | `Test timeout of 30000ms exceeded` in `addItemAndSave` | Same class, unproven: the probe decides | `flakes-admin` |
| 14 | `admin-visual.spec.ts` edit page captures (`admin-edit-page-light-320`, and "admin edit page" at 768, at 1440, and dark) | 4 | 0 flake-only | 1 | 4 | As row 2 | `admin-edit-page-light-320`: 140,866 pixels (49%) | Proven for light-320: the actual image shows the server-rendered textarea, so `.cm-content` was absent and the mask covered nothing (section 3). The other three (32 to 56% of pixels) are the same signature, unproven. All four came after row 1's onset (0 of 267 attempts before, 4 of 346 after), so they may share its cause | `flakes-sidebar` (section 4) |
| 15 | `custom-screen.spec.ts:71` signups outcome | 2 | 0 | 1 | 2 | Retry time only | `toBeFocused` on `input[name="name"]` after "Add" | Same class, unproven: the test's own comment says a native POST never moves focus, which is what a pre-hydration click sends | `flakes-admin` |
| 16 | `test.yml` `test`, `check-audit-pack` npm 404 for `@lucide/svelte@1.92.0` | 1 | 1 (`main`, passed on rerun) | 1 | 1 | One rerun | `npm error 404` from the registry | External | Keep watching |
| 17 | Bounded installs: dpkg lock (12 jobs to 2026-12-08), runner image repositories (4 jobs on 2026-12-10) | 16 | 16 | 6 | 9 | Reds | `Could not get lock /var/lib/dpkg/lock-frontend`; `fonts-unifont` not found; a Microsoft repository 403 | The dpkg lock is fixed by #349 (none since). The 2026-12-10 four were the runner image's, gone the next day | Done; keep watching |
| 18 | Component project: `EditPage` "renders no second header band", `ComponentForm` touched-empty error | 1 each | 0 | 0 | 1 | None | - | Unproven | Keep watching |

Every row 2, 3, 6, 7, 10, 11, and 12 failure in the logs carries the hydration signature of section 3. Of
the 42 red e2e attempts in the window, 9 are flake-only, all row 1. The other 33 are branches whose change
failed a test on all three attempts and was fixed by a later commit (new baselines, Pennant pages, the
`site-visual` home copies).

The retry rows of the spec are a smoke check, not the proof. At `<base>` a single CI run shows none of a
task's retries most of the time: 516 of 613 runs (84%) retried no `flakes-admin` test, 502 (82%) no
`flakes-media` test, and 213 of the 346 runs since 2026-12-07 (62%) not the desktop focus ring. The probe rows
carry the proof.

The round's measure: of `main`'s last 20 e2e runs (2026-12-13T20:19Z to 2026-12-16T06:21Z), 9 carry a retry,
and every test they name is a row of this table that a task takes.

## 3. Cause: an action before hydration

The admin renders on the server, so a button, tab, or tile is visible and actionable before hydration attaches
its handler. Playwright clicks at first actionability. A click in that window lands on a dead element, and the
next assertion waits 5 seconds for a dialog, region, or pane that never opens. Evidence:

- Each failure's first error, in every log read, is the post-action target never appearing (section 2 column
  "First error"). No row-2 failure in the artifacts is a pixel difference: all four `admin-media-detail`
  error contexts read `getByRole('region', { name: /details$/ })` "element(s) not found", and the drawer's
  reads `getByRole('dialog', { name: 'Site content' })` "element(s) not found".
- The control inside one file: `media-library.spec.ts:138` clicks its tile through `clickWhenHydrated` and never
  retried in 613 runs. The five tests in the same file that click bare after `goto` (`:90`, `:117`, `:165`,
  `:247`, `:290`) all retried. In `admin-visual.spec.ts`, the tests that click through `clickWhenHydrated`
  (`:423`, `:437`, `:825`, `:942`, `:964`, `:970`, `:976`) failed only on the branches that were drawing
  their baselines, and retried once: `admin-dialog-upload`, on `editor-shots-media`, the branch that added it.
- The fix already worked once: `78be93fcf` moved `media-pass-c.spec.ts`'s first click to `clickWhenHydrated`
  after "Fifteen local repeats left the dialog closed six times; through clickWhenHydrated none did". The test
  retried 11 times before it and none after.
- The screenshot form: `admin-edit-page-light-320`'s failed attempt (run 49090835718) captured a plain textarea
  where CodeMirror mounts. Its test waits only for the server-rendered `h1`, so the capture ran before hydration
  and the `.cm-content` mask matched nothing.
- The method is recorded: `durable-gotchas.md`, "An e2e key press waits for hydration, not for server-rendered
  markup", measured 15 of 15 failures under a 600 ms chunk delay.

A user meets the same window: a click in the first moments after a load does nothing. That is the ordinary
server-rendering gap, not a race in cairn's code, so these are test bugs. The window is logged as a finding,
not fixed here.

## 4. Cause: the desktop focus-ring test, unproven

- Onset. 0 of 267 e2e attempts before 2026-12-07T20:20Z retried it; 133 of 346 after did (38%). The first
  retry is run 47912076853 on `worktree-editor-markup-body` (`ab384dcd3`, PR #325, "Move the notices, the
  details panel, and the insert controls into child components"), then `main` after #325 merged
  (`a5667ebdc`). Six clean attempts ran on #323's code (`e9caa0760..12cd8713f`), so at a 38% rate the chance
  they were clean by luck is about 6%. The candidate range is `e9caa0760..ab384dcd3`, most likely #325.
- No environment change at the onset: the job logs of runs 47732797904, 47908439623 (clean), 47912076853, and
  47946118843 (retried) show the same image (`ubuntu-26.04`, `20261129.15.1`), Chrome for Testing
  159.0.8154.6, and Node v24.22.3.
- What the failures show. 119 first errors read `toBeFocused` "Received: inactive" for the whole 5 seconds, with
  the locator resolving 14 times to the same markup, `<a class="min-w-0" href="/admin/posts">`. So focus moved
  and stayed away, or the node was replaced by one that was never focused. In 14 more, focus held, then
  `getComputedStyle` read an empty outline (`>= NaN`). `Locator.evaluate` resolves the element, then evaluates
  in a second call, and an empty computed style is what a detached element returns. That points to the crumb
  node being replaced after load.
- Svelte 5.59.2's `hydrate()` (`svelte/src/internal/client/render.js`) clears the target and mounts afresh on a
  mismatch, and its `hydration_mismatch` warning prints only in a dev build. A production build would replace
  every admin node silently. A keyed re-render of the shell's breadcrumb would replace it too. Neither is shown.
- #397 guessed that focus races the editor's mount. Not tested here, and nothing in #325's new components calls
  `focus()` on mount (`git show a5667ebdc:src/lib/admin/Edit{Notices,InsertControls,Details}.svelte`).
- The failed attempt's `error-context.md` (run 49746135300) snapshots only the locator's own element, one link,
  so it shows nothing about where focus went.
- Which other tests share the onset, by first-attempt failures before and after 2026-12-07T20:20Z: the edit
  page captures of row 14, 0 of 267 and 4 of 346 (`admin-edit-page-light-320` caught the editor not yet
  mounted). Not `public-preview-tokens.spec.ts:218` (10 and 11), `media-insert.spec.ts:22` (4 and 7), or
  `media-library.spec.ts:156` (12 and 16), whose rates are flat across it. So row 14 goes with row 1, where
  its fix follows the pinned cause, and the other edit-page tests stay with section 3.

If the crumb is replaced, it is a product bug: a keyboard user who tabs early loses focus, and the replaced
subtree loses any input typed into it. If focus is moved by engine code on mount, that is a product bug too.
`flakes-sidebar` decides which, from node identity, with the probe of section 9.

## 5. Cause: the `theme-catalog` hang

- Runs 49606998350 (`main`, 2026-12-15), 49161262991 (`themes-record`), 47995185649 (`main`, 2026-12-08), and
  46982255953 (`surface-exports`) each print `archive.test.mjs`'s last test, "an archive over 8 MiB is refused
  with the limit", then nothing until `##[error]The operation was canceled.` 22 to 29 minutes later. Run
  47948772207 was cancelled by a newer push after 3 minutes and is not a hang. A green run prints `card.test.mjs`
  ("Waymark's card is a 720 by 480 WebP within the limit") next, within 0.1 s.
- `node --test` reports files in the order given, so a hung file holds back every later file's output. Probed:
  four files where the second sleeps 4 s printed the third and fourth at 4.09 s, though they finished at
  0.1 s (Node v26.15.0). The other reading, that `archive.test.mjs` passed and its process never exited, is
  ruled out under `--test-force-exit`: on Node v24.21.0, a file that passes and leaves a `setInterval` open
  let the next file print at 0.20 s (without the flag, the run hung to the 10-second kill). So
  `card.test.mjs` is the file that hung, in its first test or at its `sharp` import.
- The hang keeps the event loop busy. A `card.test.mjs` copy whose `buildCard` never settles (scratch, Node
  v24.21.0) ran until `timeout 100` killed it, with no test result printed. With `{ timeout: 60_000 }` on each
  of its three tests, it exited 1 after 180 s, each test reading "test timed out after 60000ms". A per-test
  timeout catches a hung call inside a test; a hang at `import sharp` it would not catch, and the hang probe
  (section 9) tells the two apart.
- `test:catalog` runs `node --test --test-force-exit 'scripts/catalog/**/*.test.mjs'` (`registry.mjs:369`),
  which sets no test timeout, so a hung test runs to the job's 40 minutes.
- What catches a hang a per-test timeout misses. Probed on Node v24.21.0 with two scratch files ahead of a
  fast one: `--test-timeout=5000` caught neither a hang at a top-level `await` (an import that never settles)
  nor a test blocking its main thread; both ran to the 60-second outer kill, reported as cancelled. A
  run-level `timeout 8` before the same command ended both at 8 s, and Node printed "Interrupted while
  running:" with the hung file's name. Green `test:catalog` steps take 192 s (job 153207088854), so a
  600-second run bound is about three times that. The sh-run registry line (`run.mjs:232`, `sh -c`) takes
  `timeout 600` as written.
- The launch check: `launching.md` check 3 read on 2026-12-16 lists run 49606998350's `theme-catalog` at 40
  minutes, the job's whole `timeout-minutes`. Green `theme-catalog` jobs in the same ten took 18 to 24.
- One search ("sharp hangs node --test"; lovell/sharp issues) found no report of this hang.

## 6. Keep-watching rows

- `viewer-interactive.test.mjs` (row 5): its test already waits through a dev server that "can refuse or stall"
  (`:30`), with a 180-second read loop and an 800-second test timeout. Its three reds in 537 jobs fail inside
  Vite's module transport. #707's local timeout (#375) was a loaded workstation. A fix needs the viewer's
  server, outside this spec's evidence, so it waits for a fourth red.
- `media-insert.spec.ts:22`'s chip pair (row 8): two reds three weeks apart, one on a branch that changed the
  editor's focus. #373's guess (the upload decode or the placeholder resolve) fits only these two, so it stays
  open as their record.

## 7. Backlog verdicts

| Item | Verdict |
| --- | --- |
| #707 | Folded. Sidebar desktop to `flakes-sidebar`; `admin-media-detail` `dark-320` and `light-2560`, the drawer at 768, and `public-preview-tokens.spec.ts:218` to `flakes-admin`; `admin-edit-page-light-320` to `flakes-sidebar`, since it shares the onset; `media-insert.spec.ts:22` and `media-pass-b` alt propagation to `flakes-media`; `theme-catalog` to `flakes-catalog`; the viewer test keeps watching (section 6). Archive at the closeout. |
| #373 | Folded into `flakes-media`. Stale: 9 of 11 `media-insert` failures are the popover never opening, not the decode or resolve it guessed. Reword to the chip pair and keep. |
| #633 | Folded into `flakes-media` (rows 6). Archive at the closeout. |
| #640 | Found by the on-touch read of `admin-visual.spec.ts`: the drawer overlay at 390. Folded into `flakes-admin`. Archive at the closeout. |
| #291 | Keep. No fix changes a baseline. Stale: `e2e.yml:153` regenerates three specs (`admin-visual`, `site-visual`, `pennant-visual`), and `:164` stages their three directories. Reword. |

`check-backlog --due` prints 13 lines, so a full sweep is due. The on-touch items under `src/lib/admin/` stay unless `flakes-sidebar` touches their file.

## 8. Shared paths and the chain

Paths this spec's tasks share with a task still to run, from each spec's `Files:` lines:

| This spec | Shares with |
| --- | --- |
| `src/lib/admin/**` (`flakes-sidebar`) | `made-site-admin`, `command-audit` |
| `src/tests/**` (`flakes-sidebar`) | every remaining `made-site` and `command` task |
| `examples/showcase/e2e/*.spec.ts`, `editor-helpers.ts` (`flakes-sidebar`, `flakes-admin`, `flakes-media`) | `made-site-writer` (`examples/showcase/e2e/**`) |
| `scripts/checks/registry.mjs` (`flakes-catalog`) | `made-site-hook`, `made-site-admin`, `made-site-publish`, `made-site-writer`, `made-site-delete`, `command-audit`, `command-guidance`, `command-ids` (`scripts/checks/**`) |
| `scripts/catalog/card*.mjs` (`flakes-catalog`) | `made-site-writer`, `made-site-tools`, `made-site-delete`, `command-facts` (`scripts/catalog/**`) |
| `examples/showcase/e2e/admin-visual.spec.ts` (`flakes-admin`, `flakes-sidebar`) | `made-site-writer` |

No task here touches `.github/**`, `playwright.config.ts`, or a held file. `flakes-catalog` touches `scripts/checks/registry.mjs`, which is Ask-only.

What keeps a task here from building beside a route task:

- Nothing at a tick. `chains.md` "A tick" step 5 (line 29) launches a task once its parent merges and reads its
  parent, the launch checks, and usage. It reads no other spec's sessions. `launching.md` "Before a launch"
  check 4 (line 31) caps working sessions at four, and allows a second chain's task.
- At a chain start: the session Geoff talks to runs the spec's Launch rows against `origin/main` and
  `claude-sessions --all`, and Geoff is asked before every chain starts (`SKILL.md` "Chains"; "After Geoff
  approves a spec", step 3, line 122). The STATUS hand-over it writes on approval (step 2, line 120) names the
  next chain to start. `command`'s start waits on `made-site`'s closeout by its own Launch rows and STATUS.
- So the order `made-site`, this chain, `command` rests on this spec's Launch rows and STATUS's launch order,
  each checked when a chain starts. The drafted option of question 1 uses only those. The option passed over
  would need a tick step, under `claude-infra`, that holds a launch while another spec's task is `working`.

`cairn-run-gate`'s machine-wide lock serializes gate runs, not task sessions or Playwright runs, so it is no such
mechanism.

## 9. The probes

**The chunk-delay probe** (`flakes-sidebar`, `flakes-admin`, `flakes-media`). From the worktree's
`examples/showcase`, with no listener on the probe's ports and `.wrangler/state*` removed:

1. Copy the spec file under test to `e2e/zz-probe-<name>.spec.ts` (never committed), and add at its top:

   ```ts
   let delayed = 0;
   test.beforeEach(async ({ page }) => {
     await page.route('**/_app/immutable/**', async (route) => {
       delayed += 1;
       await new Promise((done) => setTimeout(done, 600));
       await route.continue();
     });
   });
   test.afterAll(() => console.log(`probe: delayed ${delayed} /_app/immutable requests`));
   ```

   The control: the log's `probe: delayed` count is above 0, and at least one named test fails at `<base>`.
   A run where nothing fails at `<base>` is a dead probe, not a pass.

2. Run `E2E_PORT=4420 npm run test:e2e -- e2e/zz-probe-<name>.spec.ts --retries=0 --reporter=line`, with
   `--grep '<title>'` for one test and `--trace retain-on-failure`. `npm run test:e2e` runs `pretest:e2e`,
   which repackages the engine. A copy of a visual spec adds `--ignore-snapshots` (Playwright 1.65.1's
   `--help` lists it), since Playwright looks for baselines under the copy's own name; a row 2 or 3 failure
   comes before the screenshot, so the probe still sees it.
3. Delete the copy. The run must take under 20 minutes; the three web servers take about 4 to start.

A test that writes state (`media-library`, `media-pass-b`, `media-insert`) runs once per server. "Holds" covers
every test in each probed file, not only the named ones, except `admin-shell-sidebar.spec.ts:165`; any other
test that fails under the probe gets the same fix. Read at `3e97e536f`, that takes in
`admin-shell-sidebar.spec.ts:59` (the 390 by 700 drawer) and `:117` (the 768 desk route), whose "Open menu"
clicks are bare. A control with no delegated click handler, such as the signups "Add" submit under
`use:enhance` (`custom-screen.spec.ts:71`), cannot be polled; its test waits through `awaitClickHandler` on
another control the same page hydrates, such as the shell's "Open menu", before it acts.

For the edit page captures (row 14), the copy checks `expect(await page.locator('.cm-content').count()).toBe(1)`
just before each screenshot: a count that does not retry, so it reads the page as the capture sees it.

**The focus-ring probe** (`flakes-sidebar`). It runs with no chunk delay. A 600 ms delay lets the test focus
the crumb long before hydration starts, so it cannot reproduce CI's failure, where hydration lands during the
test. The copy runs `--repeat-each=20`, then 20 more under `taskset -c 0-1`. After `firstCrumb.focus()` it sets
a property on the focused node and records, at the `toBeFocused` failure or at the ring measure: whether the
node `nav[aria-label="Breadcrumb"] a` finds now carries the property; whether the focused node is still
connected; `document.activeElement`'s tag, text, and closest `[data-cairn-admin]` ancestor; and any console
line from the page, among them Svelte's "Failed to hydrate".

**The CI leg** (`flakes-sidebar`). #397's test passed 5 of 5 locally, so a local probe may never fail. The
task's draft pushes therefore carry the instrumented focus-ring test, with
`test.use({ trace: 'retain-on-failure' })` in its file, until one CI attempt fails, at most four pushes within
the clause. The final commit drops them. The `test-results` artifact (`e2e.yml:178`) holds the failed
attempt's records and trace. No `gh workflow run` (refused twice, section 11) and no `gh run rerun`. At 38%
a first attempt, four pushes miss with odds of about 15%.

**The hang probe** (`flakes-catalog`). CI's shape, from the worktree root under `taskset -c 0-3` (CI's four
cores), repeated for 20 minutes, the brief's limit for one probe run: `NODE_OPTIONS="--report-on-signal --report-signal=SIGUSR2 --report-directory=<scratch>" timeout -s USR2 -k 10 600 node --test --test-force-exit 'scripts/catalog/**/*.test.mjs'`
(the command at `scripts/checks/registry.mjs:369`, default process isolation). `timeout` signals the whole
process group, and `NODE_OPTIONS` reaches each file's child. Green CI runs take 192 s, so 20 minutes is about
six runs, too few for a hang seen in 4 of about 540 jobs; the same line on `scripts/catalog/card.test.mjs`
alone then runs 300 times. Probed on Node v24.21.0 with scratch files:

- One pass of `card.test.mjs` alone at `3e97e536f` passed 3 of 3 in 211 ms.
- A child hung at a top-level `await` with its loop idle wrote its own report (13 libuv handles), naming its
  file in `commandLine`. A child in a busy loop wrote none; only the parent's report appeared. So a report
  from the hung child points at pending work, and its absence points at a blocked main thread.
- The never-settling `card.test.mjs` copy under `--test-isolation=none` wrote a report with an empty
  JavaScript stack and 13 libuv handles.

## 10. Like tasks and minutes

`task-report --since 2026-12-08 --repo cairn-cms` (59 scored tasks): planned median 80, actual median 65,
p90 actual 150, CI wait a session sat through median 32. Test-only and probe tasks, planned and actual
minutes: `fixes-ci` 60 and 45, `fixes-insert` 85 and 34, `fixes-library` 70 and 40, `themes-shots` 85 and 55,
`stock-probe` 75 and 44. A product fix with a focus cause: `fixes-zen` 80 and 60. Each task here adds its
probe runs (two to four, under 20 minutes each) and one e2e CI wait (about 20 minutes).

| Task | Minutes | Basis |
| --- | --- | --- |
| `flakes-sidebar` | 90 | `fixes-zen` plus two probe runs and the CI leg; the build of `12cd8713f` runs only when the records name no cause |
| `flakes-catalog` | 75 | `fixes-ci` plus 20 minutes of CI-shaped runs and the 300-run loop on one file (about 2 minutes) |
| `flakes-admin` | 75 | `themes-shots` plus two probe runs |
| `flakes-media` | 70 | `fixes-library` plus two probe runs |

310 minutes. At round `stock`'s 32 minutes a point, about 10 points of `Current week (all models)`.

## 11. Today checks

- `claude-sessions --all` at 08:53Z, 09:14Z, 09:28Z, 09:42Z, and after the readers' fold: `made-site-hook` `working` (clause
  180) in `.claude/worktrees/made-site-hook`. Every Playwright probe of section 9 is unrun, and each row that
  needs one reads "unrun" in the spec.
- Run today, with no server: the `--test-timeout` and run-level `timeout` probes (section 5), the CI-shaped
  report probe (section 9), and both guard regexes of the spec's "Every task" on a ten-line sample (the kept
  rule counted 3 of its 3 removed `expect` and `assert` lines and skipped `--- a/file`; the wait guard counted
  4 of 4 added waits and skipped `clickWhenHydrated` and `test.use`). Both print 0 on
  `git diff 3e97e536f...HEAD`. `editor-helpers.ts` already holds `timeout:` six times, so a task leaves those
  lines unmoved. Also: the reporter-order probe and the open-handle probe (section 5), the
  never-settling `card.test.mjs` copy with and without per-test timeouts (section 5), and one pass of the hang
  probe (section 9).
- `launching.md` check 3 for `test.yml` on `main` (2026-12-16): run 49606998350 `theme-catalog` `cancelled` at
  40 minutes; the other nine `theme-catalog` jobs 18 to 24 minutes. `e2e.yml`: no job over 18 minutes.
- Title greps at `3e97e536f`: each test title the spec names is in exactly one file, the one section 2 gives.
- Helper use at `3e97e536f`: `grep -c "clickWhenHydrated\|awaitClickHandler\|fillTitleWhenHydrated\|openCreateDialog"`
  prints 0 in `admin-shell-sidebar`, `nav-menus`, `custom-screen`, `media-pass-b`, and `media-insert`; 23 in
  `admin-visual`; 3 in `public-preview-tokens`; 2 in `media-library`.
- The denials log (219 entries, read for these commands): `gh workflow run e2e.yml` was refused twice
  (2026-11-02, "Auto-Mode Bypass"), and a bare `kill` is refused, so no task dispatches a workflow or kills by
  `kill`; `claude-kill <pid>` stops a process. No `npx playwright test`, `npm run test:e2e`, `node --test`,
  `taskset`, or `timeout` line was refused.

## 12. Launch re-measure

Run against `origin/main` after `git fetch`, from the main checkout level with it. "Today" is 2026-12-16 at
`3e97e536f`.

| # | Command | Today | At launch |
| --- | --- | --- | --- |
| 1 | `gh pr list --repo glw907/cairn-cms --state merged --head worktree-made-site-closeout --json number --jq length` | 0 | 1 (read the closeout's real head if it differs) |
| 2 | `claude-sessions --all`, rows whose `name` starts `made-site-` with `state` `working`; rows whose `name` starts `cf-` (amended 2026-12-17: round `command` may build beside this one) | 0; 0, on 2026-12-17 | 0; 0 |
| 3 | `launching.md` check 3 for `e2e.yml` and `test.yml` on `main` | `test.yml` `theme-catalog` 40 of 40 minutes (run 49606998350) | passes; the spec waives the repo by name, and the session still holds the launch on any failure but a `theme-catalog` cancel |
| 4 | `git ls-files examples/showcase/e2e/{admin-shell-sidebar,admin-visual,public-preview-tokens,nav-menus,custom-screen,media-library,media-pass-b,media-insert}.spec.ts examples/showcase/e2e/editor-helpers.ts scripts/catalog/card.test.mjs scripts/catalog/card.mjs scripts/checks/registry.mjs \| wc -l` | 12 | 12, after `made-site-writer` and `made-site-delete` |
| 5 | each title of section 2's task rows, `grep -lF '<title>' examples/showcase/e2e/*.spec.ts` | one file each, as section 2 | the same |
| 6 | the retries notices of `main`'s last 20 e2e runs (section 1's method) | 9 carry a retry, each naming a test a task takes | each retried test is a task's, or is added to a task by an amendment |
