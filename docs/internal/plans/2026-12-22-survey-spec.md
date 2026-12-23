# Approve round `survey`: Survey becomes cairn's third house theme

Initiative: theme-garden
Status: done 2026-12-23, approved 2026-12-22 (Geoff, on the design as shown to him and before this text was written: "No, you can write it up and start the chain. The goal is an uninterupted overnight run.")

This round builds Survey, the look 907.life waits for, in ten tasks: 675 planned minutes, eight Show and two Ask. Eight tasks run
overnight on branches that never get a pull request, so no page reaches a public address. The branches themselves sit in this public repository,
where anyone can read the source. The chain stops with one page that puts each screen beside its mockup. You approve the look there, then approve the landing, and the landing publishes `demo-survey.cairn.pub`. Approval
covers the tasks and their tiers, record 0021, the calls listed at the end, and the backlog verdicts.
`2026-12-22-survey-research.md` ("research") holds the evidence, measured at `142334062ddac916ceab8e3caa03d83754b0dd02`.

## Intent

"I'd like to continue the process towards the beta release of cairn." "The goal is an uninterupted overnight run." "The beta happens when we
have a tool ready to take on my first production site." That site is 907.life, on Survey. You were told: "Nothing goes public until you
approve."

Goals: `src/lib/themes/survey/` matches the approved screens at 320, 390, 768, 1440, and 2560, light and dark, with home page A; the options
`map-detail` and `ink`; the public demo; a weekly check on Survey's source colors; and the #412 fix.

Non-goals: Survey in `cairn new` (round `setup`); its search, contact, and events views; Waymark's hard-coded headline, which the closeout files; a
version bump or a publish of the package.

The round fails, even green, if any Survey page reaches a public address before you approve the look, if a grade is reported that no grader
gave, if a test is loosened, or if a Waymark or Pennant page changes.

## Approaches

1. One branch and one pull request, the plainest. Its first push would deploy Survey to the proving address, and it is one task of
   ten hours.
2. The theme on `main` in pieces. Each merge that touches a theme folder publishes, and each changes an Ask-only file.
3. The pick: a chain of scratch branches with no pull request. Each task merges one proof file. It needs the stated promise that nothing goes
   public, and round `cf` ran its switch this way.

## When it goes wrong

- A broken build, a red gate, or a missing view leaves its row unmet, and the chain stops there for you.
- An open grader finding doesn't stop it. The finding goes on the look page, a STRUCTURAL one first.
- A task reaches its time clause: its draft says what is left, and its children wait.
- The plain `e2e.yml` dispatch is refused: `survey-baselines` leaves that row unmet. No allow rule names the command. It ran from Geoff's
  session on 2026-12-22 and is unprobed from a task session (research 5.7).
- Usage reaches 85 percent of `Current week (all models)`: running tasks finish, and nothing launches. The round spends about 21 points and no
  Fable, from 57 percent tonight.

## Mechanisms and assumptions

Research section 5 labels each. Four that more than one task rests on:

1. Trace works through tokens alone (assembled, probed). It was the least-proven point: 53 of 72 states were right on today's build, and
   72 of 72 with the fix. So the fix goes first, and the first scratch task proves both options.
2. A theme can rearrange a directive's stock markup (assembled, probed).
3. A pull request that holds one proof file passes all twelve checks of `claude-show-merge` (read from the script, research section 7).
4. The mockups' own content renders under a theme with one script (assembled, probed).

## Record

`survey-option-rule` writes `0021-a-theme-option-sets-tokens-and-never-markup.md`, `Accepted`, from research section 12.

## Every task

The tick launches each fenced block byte for byte. The gate and reviewers are `cairn-build`'s, except as said here. These rules bind every task:

- `<base>` is the full SHA of `HEAD` before the first edit. `<n>` is the pull request. `<k>` is the scratch number in the task's section.
  `P` is `docs/internal/plans/2026-12-22-survey-proof.md`, and `S` is `~/.local/state/cairn-survey`.
- **The scratch rule**: research section 10's seven steps. The work lives on `survey-scratch-<k>`, which never has a pull request, not even a
  draft. The task's own branch holds `P` alone, and the task ends on it. A task adds at most 120 lines to `P`.
- Run everything with `TMPDIR=$HOME/.cache/cairn-tmp`, and nothing beside a run that reads `dist` (research section 8).
- Match the mockup's CSS (research 4.3), and draw 4.4's shapes as drafted. A device the markup can't reach takes the nearest form and a line
  in `P`. Load `standards:visual-fidelity`, `cairn-following-public-design`, and `survey`.
- A contrast failure is tuned within its hue, and `P` holds both values.
- No task writes `BACKLOG.md` or `docs/STATUS.md`. Findings go under `## Findings outside the task`, gaps in Survey itself included.
- A task takes no outside input.

Rows every table names by these words:

- **Gate**: `cairn-run-gate 'npm run lane:fast -- --range <range> && check-backlog'` on the scratch branch's last commit, where `<range>` starts at
  `origin/survey-scratch-<k-1>`, or `<base>` for the first and for a task with no scratch branch, and ends at `HEAD`. It prints `gate exit: 0`.
- **Frames `<args>`**: `node $S/frames.mjs --root $PWD --out $S/frames <args>`, after `npm run package`, ends `frames: 0 bad`. So no page overflows and each
  answers its status.
- **Beside `<crops>`**: `P` holds one table row for each named crop of research 4.1, opening `| <crop> |`, that says what still differs from the frame, or
  `matches`. The builder writes it after looking at both images. It is no grade.
- **Saved**: `grep -cE '^Scratch <k>: [0-9a-f]{40}$' $P` prints 1, and that SHA equals `git ls-remote origin refs/heads/survey-scratch-<k> | cut -f1`.
  `gh pr list --repo glw907/cairn-cms --head survey-scratch-<k> --state all --json number --jq length` prints 0, and
  `git diff --name-only origin/main...HEAD` prints `P` alone.
- **Guards**: research section 10's four counts each print 0.
- **Revert proof**: each title so marked fails with its subject reverted, one quoted run for each.
- **Review**: a fresh `standards:diff-reviewer` read the pull request's head, with the scratch commits for a scratch task, after the proof commit.
  The body's `task-score` reads `"verdict":"accept"` with `reviewedSha` equal to `git rev-parse HEAD`.
- **Body**: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0.
- **CI**: `gh pr checks <n>` exits 0.

## Tasks

Stops: `survey-look`, your approval of the look, which `survey-land` waits on; then `survey-land`, your merge, which nothing waits on.

One serial chain, in the order below. No task shares a file with `update-files` or `site-ci` (research 2.2), so none holds for them.

### Let an option's sheet win over an unlayered token

Name: survey-option-rule
Tier: show
Files: `scripts/theme/**`, `docs/decisions/0021-*.md`
Exempt: `scripts/theme/fixtures/**`
Parent: none
Launch: Sonnet at medium

Minutes: 45, time clause 90. Risk class `ordinary`. #412, by research section 6: only how `tokens.css` writes a token that an option also sets.
The option sheets keep their selectors, since changing one would rewrite Pennant's five and republish its demo. `declaredByMode` reads the two new
rules. Its pull request touches `scripts/theme/**`, so `catalog.yml` redeploys Waymark and Pennant to the proving address, as any such change does. The
merge publishes nothing, since no theme folder changes.

```text
Load `cairn-pass`. Build task survey-option-rule of docs/internal/plans/2026-12-22-survey-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #412 | in `scripts/theme/build-tokens.test.mjs`, title 'an option sheet wins over an unlayered token in every mode pin, system scheme, and cookie' (Revert proof): `node --test scripts/theme/build-tokens.test.mjs` | no such title; 17 pass | the title passes; no failure |
| 2 | Required tokens | title 'a required token only one option value sets still reads as declared under the others' in `scripts/theme/contract.test.mjs` or `check.test.mjs` (Revert proof) | 0 | 1, and it passes |
| 3 | Themes unchanged | `git diff --name-only <base>...HEAD -- src/lib/themes \| wc -l`; `for t in waymark pennant; do node scripts/theme/build-tokens.mjs src/lib/themes/$t --check; echo $?; done` | 0; `0` and `0` | 0; `0` and `0` |
| 4 | Record | `ls docs/decisions/0021-*.md \| wc -l`; `grep -cx Accepted docs/decisions/0021-*.md` | 0; no file | 1; 1 |
| 5 | Gate, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 90 minutes.
```

### Survey's folder, its two options, and its chrome

Name: survey-chrome
Tier: show
Files: `docs/internal/plans/2026-12-22-survey-proof.md`
Parent: survey-option-rule
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. Scratch 1. First take the tools and crops out by research sections 8 and 4.1. The folder starts as a copy of Waymark's, so
every view exists from the first commit, and `THEMES` in `src/lib/scaffold/shell.ts` gains `survey`. Then the tokens, both options (5.1, 5.2), the fonts (5.4), the
manifest (kind `blog`, `derivedFrom` `79efb983cc81ac800b3c501b00c04df72bd69461`), and the header, collar, and layout. The option labels are "Survey sheet: map details
throughout", "Trace: contour lines in the header only", "Water blue", and "Revision purple". The check rows are 5.6's.

```text
Load `cairn-pass`. Build task survey-chrome of docs/internal/plans/2026-12-22-survey-spec.md under its "Every task" rules, with <k> 1. Rows 1 to 6 hold at the scratch commit, and the rest on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Checks | `npm run check:theme -- src/lib/themes/survey --rules manifest-schema,contract-version,tokens-schema,resolver-options,paths-required,paths-unlisted,tokens-stale,tokens-required,directive-styled,audit,fonts,external-host; echo $?` | `1`, ENOENT on the folder | `0`, with eight `audit` notes that each end `0 unmeasured` |
| 2 | Options | `node -p "JSON.stringify(require('./src/lib/themes/survey/cairn-theme.json').options.map(o=>[o.key,o.default,o.values.map(v=>v.value)]))"` | no file | `[["map-detail","survey-sheet",["survey-sheet","trace"]],["ink","water-blue",["water-blue","revision-purple"]]]` |
| 3 | Trace and ink | in `scripts/theme/build-tokens.test.mjs`, titles 'survey shows both options in every color mode and cookie state' and "survey's inks are the approved water blue and revision purple" (Revert proof) | 0 and 0 | 1 each, and both pass |
| 4 | Fonts | `ls src/lib/themes/survey/fonts/*.woff2 \| wc -l`; `cat src/lib/themes/survey/fonts/*.woff2 \| wc -c` | no folder | 17; 378468 |
| 5 | Chrome | title 'survey keeps a 32-letter site name inside a 320 pixel header' in `src/tests/component/theme-chrome-parts.test.ts`; Frames `--pages home --widths 320,390,768,1440,2560 --modes light,dark --detail survey-sheet,trace`; `ls $S/refs \| wc -l` | 0; no script; no folder | 1, and it passes; 20 `ok` lines; 11 |
| 6 | Gate, Guards | the named rows | - | hold |
| 7 | Beside `home-light-1440`, `home-light-390`, `error404-dark-390`, for the chrome alone | the named row | no file | 3 |
| 8 | Saved, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### The home and archive pages

Name: survey-home
Tier: show
Files: `docs/internal/plans/2026-12-22-survey-proof.md`
Parent: survey-chrome
Launch: Opus at medium

Minutes: 70, time clause 140. Risk class `ordinary`. Scratch 2. `Home`, `Archive`, `EntryRow`, and a `date.ts` that prints the mockups' long date. The headline is the site's
description, alone. The tag filter and the empty description follow research 4.4. A date sits in a `time` element, and an archive of one page draws no
pager.

```text
Load `cairn-pass`. Build task survey-home of docs/internal/plans/2026-12-22-survey-spec.md under its "Every task" rules, with <k> 2. Rows 1 to 4 hold at the scratch commit, and the rest on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Headline | in `src/tests/component/theme-page-parts.test.ts`, titles "survey's home opens on the site's description and repeats it nowhere" and "survey's home opens on the site's name when it has no description" (Revert proof) | 0 | 1 each, and both pass |
| 2 | Lists | titles "survey's archive of one page draws no pager" and "survey's entry row dates in a time element" in the same file; title 'prints the long date in UTC' in `src/tests/unit/themes/survey-date.test.ts` | 0 | 1 each, and all pass |
| 3 | Frames `--pages home,archive2 --widths 320,390,768,1440,2560 --modes light,dark --detail survey-sheet,trace`; Frames `--set tagged --pages home --widths 320,1440 --modes light,dark` | the named rows | no script | 40 `ok` lines; 4 |
| 4 | Gate, Guards | the named rows | - | hold |
| 5 | Beside `home-light-1440`, `home-light-390`, `archive2-light-1440`, `trace-light-1440` | the named row | no file | 4 rows in this task's section |
| 6 | Saved, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 140 minutes.
```

### The post page and the 404

Name: survey-post
Tier: show
Files: `docs/internal/plans/2026-12-22-survey-proof.md`
Parent: survey-home
Launch: Opus at medium

Minutes: 70, time clause 140. Risk class `ordinary`. Scratch 3. `ArticleView`, the prose rules, the code colors, the news list on a site with a `home` page, and
`Error`.

```text
Load `cairn-pass`. Build task survey-post of docs/internal/plans/2026-12-22-survey-spec.md under its "Every task" rules, with <k> 3. Rows 1 to 3 hold at the scratch commit, and the rest on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Views | title "survey's article draws the news list in the archive's rows on a home page" in `src/tests/component/theme-page-parts.test.ts`; title "survey's error page shows the status and a way home" in `theme-chrome-parts.test.ts` (Revert proof) | 0 | 1 each, and both pass |
| 2 | Frames `--pages post,error404 --widths 320,390,768,1440,2560 --modes light,dark --detail survey-sheet,trace`; Frames `--set home-page --pages home --widths 320,1440 --modes light,dark` | the named rows | no script | 40 `ok` lines; 4 |
| 3 | Gate, Guards | the named rows | - | hold |
| 4 | Beside `post-light-1440`, `post-dark-1440`, `post-light-390`, `error404-dark-390`, `error404-light-1440` | the named row | no file | 5 rows in this task's section |
| 5 | Saved, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 140 minutes.
```

### The directives

Name: survey-directives
Tier: show
Files: `docs/internal/plans/2026-12-22-survey-proof.md`
Parent: survey-post
Launch: Opus at medium

Minutes: 70, time clause 140. Risk class `ordinary`. Scratch 4, by research 5.3: two renderers over the stock `build`, CSS for the rest, `cards` as 4.4 drafts it, and an
`icons.ts` whose glyphs read when filled.

```text
Load `cairn-pass`. Build task survey-directives of docs/internal/plans/2026-12-22-survey-spec.md under its "Every task" rules, with <k> 4. Rows 1 to 4 hold at the scratch commit, and the rest on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Renderers | in `src/tests/unit/themes/survey-renderers.test.ts`, titles "opens a callout on its tone's glyph, or on the icon its author named", 'names the platform in the caption row of a video', and 'still refuses a video from another host' (Revert proof on the first two) | no file | 1 each, and all pass |
| 2 | Icons | title "survey's icons keep every name Waymark's have" in the same file | no file | 1, and it passes |
| 3 | Frames `--pages directives --widths 320,390,768,1440,2560 --modes light,dark --detail survey-sheet,trace`; `npm run theme:view -- --headless --theme survey --pages /directives --widths 320,1440 --modes light,dark --out $S/conformance > $S/conformance.json`, then the shots whose `status` isn't 200 or whose `consoleErrors` isn't empty | the named row; as written | no script; no theme | 20 `ok` lines; 0 of 4 |
| 4 | Gate, Guards | the named rows | - | hold |
| 5 | Beside `directives-light-1440`, `directives-dark-1440` | the named row | no file | 2 rows in this task's section |
| 6 | Saved, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 140 minutes.
```

### Survey in the test suites, and the drift check

Name: survey-suite
Tier: show
Files: `docs/internal/plans/2026-12-22-survey-proof.md`
Parent: survey-directives
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. Scratch 5, by research 2.1's rows for this task: a fourth Playwright server on `E2E_PORT + 6`,
`survey-visual.spec.ts` in Pennant's shape, the gate map, the regenerate list in `e2e.yml`, each theme list in the tests, `theme-directory.md`, and the drift workflow of section 9.
It commits no image.

```text
Load `cairn-pass`. Build task survey-suite of docs/internal/plans/2026-12-22-survey-spec.md under its "Every task" rules, with <k> 5. Rows 1 to 6 hold at the scratch commit, and the rest on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Server | in `examples/showcase`: `E2E_PORT=4500 npx playwright test e2e/survey-visual.spec.ts --update-snapshots --reporter=line`; then its local images deleted, and `git status --short \| wc -l` | no spec | 40 passed; 0 |
| 2 | Regenerate list | `grep -c survey-visual .github/workflows/e2e.yml` | 0 | 2 or more, the regenerate step's spec and the commit step's folder among them |
| 3 | Drift | `npx vitest run --project unit src/tests/unit/workflow-yaml.test.ts`; the step's `run`, taken out with `yq` and run under `bash -e` with `RUNNER_TEMP` set, on the manifest and on a copy whose commit is `5ab477f248de0a9b8ba66ad9acaedaee60c539f2` | passes; no workflow | passes; exit `0`; exit `1` with the diff |
| 4 | Lists | `grep -lE "'survey'\|themes/survey/" src/tests/unit/{scaffold-shell,scaffold-site-files,write-site,cli-take-over,gate-tier,check-leaks}.test.ts src/tests/component/theme-{page,chrome}-parts.test.ts \| wc -l`; `grep -c Survey skills/cairn-styling-public-pages/references/theme-directory.md` | 0; 0 | 8; 1 or more |
| 5 | Take-over stays clean (#798) | in `examples/showcase`: `npx prettier --config .prettierrc --check '../../src/lib/themes/survey/*.svelte'` | no file; the same check fails on Pennant | passes |
| 6 | The rest of CI, and Gate, Guards | `npm run test:node-projects`; `npm run test:component -- --no-file-parallelism`; `npm run check:docs-gate`; `npm run check:rulings-format`; the named rows | green on `main` | exit 0 each; hold |
| 7 | Saved, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Grade Survey against the mockups

Name: survey-grade
Tier: show
Files: `docs/internal/plans/2026-12-22-survey-proof.md`
Parent: survey-suite
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. Scratch 6. A fresh `standards:visual-verifier` grades each round and gets research 4.2 word for word, the crops, and the frames as
separate images. First it proves its bar on Waymark's home. At most two rounds: the second reads the fixes, and nothing is fixed after it. `standards:svelte-reviewer` and
`standards:daisyui-a11y-reviewer` read the whole theme before round 2. The rows ask for an honest record, not a pass.

```text
Load `cairn-pass`. Build task survey-grade of docs/internal/plans/2026-12-22-survey-spec.md under its "Every task" rules, with <k> 6. Rows 1 to 6 hold at the scratch commit, and the rest on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | The bar catches a fault | `node $S/frames.mjs --root $PWD --theme waymark --out $S/bar`, graded against `home-light-1440`; `grep -cE '^Bar: STRUCTURAL [1-9]' $P` | no file | 1 |
| 2 | Rounds | `grep -E '^Round [12]: (PASS\|FAIL-WITH-LIST), STRUCTURAL [0-9]+, COSMETIC [0-9]+, scratch [0-9a-f]{40}$' $P`, each verdict and count the grader's own words, quoted in the pull request | no file | one line or two; the last names the graded commit, and `git diff --name-only <that commit> survey-scratch-6 -- src/lib/themes \| wc -l` prints 0 |
| 3 | Coverage | each round's report names all eleven crops, and 320, 768, and 2560 by the rules of research 4.2 | - | quoted |
| 4 | Open findings | `$S/findings.txt`, one line for each finding open after the last round, `STRUCTURAL \| <page> \| <what>` first, then `COSMETIC`; `grep -c '^STRUCTURAL' $S/findings.txt` and `grep -c '^COSMETIC' $S/findings.txt` | no file | the last round's two counts |
| 5 | Other readers | `grep -cE '^(Svelte\|A11y): (accept\|fix), open [0-9]+$' $P` | no file | 2; each open finding is a line of `findings.txt` too, opening `SVELTE` or `A11Y` |
| 6 | Gate, Guards | the named rows | - | hold |
| 7 | Saved, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Freeze the baselines, and run e2e

Name: survey-baselines
Tier: show
Files: `docs/internal/plans/2026-12-22-survey-proof.md`
Parent: survey-grade
Launch: Sonnet at medium

Minutes: 75, time clause 150. Risk class `ordinary`. Scratch 7. The catalog's three screenshots, by `checking-a-theme.md` "The viewer". Then the regenerate dispatch, whose bot commits
the images to this branch. Pull that commit. An image outside Survey's that the run rewrote goes back to `origin/main`'s copy in a commit of its own, named in `P`. Then
dispatch `e2e.yml` plain. A finding that needs a view changed goes to `findings.txt`, never into this task.

```text
Load `cairn-pass`. Build task survey-baselines of docs/internal/plans/2026-12-22-survey-spec.md under its "Every task" rules, with <k> 7. Rows 1 to 5 hold at the scratch commit, and the rest on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Screenshots | `magick identify -format '%f %wx%h\n' src/lib/themes/survey/screenshots/*.png`; `node -p "require('./src/lib/themes/survey/cairn-theme.json').screenshots.length"` | no folder | `home-dark.png 1440x960`, `home-light.png 1440x960`, and `home-mobile.png` 390 wide; 3 |
| 2 | Whole check | `npm run check:theme -- src/lib/themes/survey; echo $?` | `1`, ENOENT on the folder | `0`, `render` included |
| 3 | Design gates | `npm run test:reskin`; `npm run test:theme-fixture` | green on `main` | exit 0 each |
| 4 | Baselines | `gh workflow run e2e.yml --ref survey-scratch-7 -f update_snapshots=true`, its run's conclusion; `ls examples/showcase/e2e/survey-visual.spec.ts-snapshots \| wc -l`; Guards | no branch; no folder | `success`; 40; hold, so no other image moved |
| 5 | e2e | `gh workflow run e2e.yml --ref survey-scratch-7`, then `gh run view <id> --json headSha,conclusion`, and the run's retries notice | no branch | the `Scratch 7` SHA and `success`; quoted |
| 6 | Gate, Saved, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Show Geoff the look

Name: survey-look
Tier: ask
Files: `docs/internal/plans/2026-12-22-survey-proof.md`
Parent: survey-baselines
Launch: Sonnet at medium

Minutes: 45, time clause 90. Risk class `ordinary`. It renders `survey-scratch-7` and builds `$S/look/index.html` on this machine, from `$S/look/refs`, `$S/look/frames`, and
`$S/look/findings.txt`. Merging its pull request is your approval of the look. It publishes nothing. The session you talk to opens the page with `dev-browser`. "Send back" with what is
wrong starts a session that fixes it on `survey-scratch-8`, freezes new baselines, and rebuilds the page.

```text
Load `cairn-pass`. Build task survey-look of docs/internal/plans/2026-12-22-survey-spec.md under its "Every task" rules. Check out `origin/survey-scratch-7` in your worktree to render, change nothing on it, and end on your own branch. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Every screen | Frames into `$S/look/frames`: `--pages home,post,archive2,error404,directives --widths 320,390,768,1440,2560 --modes light,dark --detail survey-sheet,trace --ink water-blue,revision-purple`; then `--set home-page --pages home` and `--set tagged --pages home`, each `--widths 320,390,768,1440,2560 --modes light,dark`; `ls $S/look/frames \| wc -l` | no script | three `frames: 0 bad` lines; 220 |
| 2 | The page | `node $S/look.mjs --root $PWD --dir $S/look; echo $?` | no script | `220 frames, 11 of 11 mockup crops paired`, `0 broken`, `0 stray`; `0` |
| 3 | Findings | `diff $S/findings.txt $S/look/findings.txt; echo $?`; the page's open count | no file | `0`; that file's line count |
| 4 | Nothing public | `curl -s -o /dev/null -w '%{http_code}' https://demo-survey.cairn.pub/`; `gh pr list --repo glw907/cairn-cms --state all --json headRefName --jq '[.[]\|select(.headRefName\|startswith("survey-scratch"))]\|length'`; `curl -s https://catalog-proving.cairn.pub/index.json \| jq -c '[.themes[].id]'` | `000`; 0; `["pennant","waymark"]` | the same three |
| 5 | Report | the body's first paragraph gives the page's path and what merging means; it lists each open STRUCTURAL finding, and each line of the spec's "Calls Claude made" that shows on a page; `P` gains `Look: <page path>, scratch <SHA>` | - | quoted; 1 line |
| 6 | Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 90 minutes.
```

### Land Survey

Name: survey-land
Tier: ask
Files: `src/lib/themes/survey/**`, `src/lib/scaffold/shell.ts`, `src/tests/**`, `scripts/theme/**`, `scripts/checks/**`, `examples/showcase/**`, `.github/**`, `skills/cairn-styling-public-pages/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`
Parent: survey-look
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `runner`, for `.github/**` and `scripts/checks/**`. By research section 17. `<k>` is the number on `P`'s last `Scratch` line. It lands that branch whole and adds
the changelog entry and the migration note. Its pull request is the first to deploy Survey to the proving address, after your approval. `## Before merge` holds the
`.github` diff and the demo's four account steps, which an interactive maintainer session does and no task ever does.

```text
Load `cairn-pass`. Build task survey-land of docs/internal/plans/2026-12-22-survey-spec.md under its "Every task" rules. Touch no Cloudflare account. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Whole | `git diff --name-only origin/survey-scratch-<k> HEAD -- src/lib/themes examples/showcase/e2e .github/workflows/e2e.yml .github/workflows/survey-drift.yml \| wc -l` | no branch | 0, or each path `main` changed since, named |
| 2 | Notes | `grep -c Survey CHANGELOG.md`; `grep -c Survey MIGRATION-NOTES.md`; `npm run check:consumers-must` | 0; 0; green on `main` | 1 or more each; exit 0 |
| 3 | Proving | the `catalog` check; `curl -s https://catalog-proving.cairn.pub/index.json \| jq -c '[.themes[].id]'` after it | `["pennant","waymark"]` | passes; `["pennant","survey","waymark"]` |
| 4 | Before merge | the body's `## Before merge` holds a `diff` fence equal to `git diff <base>...HEAD -- .github`, the four steps of `docs/internal/theme-catalog.md` "Add a new theme's demo Worker and token scope" for `survey`, and their check, `curl -s -o /dev/null -w '%{http_code}' https://demo-survey.cairn.pub/` | `000` | present; the check must print `200` before the merge |
| 5 | Gate, Review, CI | the named rows, the review by `standards:diff-reviewer` on the whole branch | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

## Launch

The main checkout must hold this file, approved and committed, before the first tick, because `claude-show-merge` reads the spec there. The tick
follows `~/.local/state/claude-chains/shared-capacity.md`, which holds this chain's slot and tick minutes, and reads it before each launch and
merge. Arm the loop at those minutes. Start prompt, by `building-from-specs` "Chains":

```text
Start the chain for docs/internal/plans/2026-12-22-survey-spec.md by building-from-specs "Chains": run the launch checks and the usage read, under 85 percent of the weekly usage, then arm `/loop 15m Run one chain tick for docs/internal/plans/2026-12-22-survey-spec.md, by building-from-specs "Chains".`
```

## Closeout

After the last merge your session writes research section 13's backlog verdicts and STATUS, and deletes the scratch branches. A full backlog sweep is due
(`check-backlog --due` prints items) and runs apart.

## Calls Claude made

Each shows on the look page unless marked. Geoff has not seen this list, so `survey-look` puts it in front of him.

- Not on the page: the round has two stops, the look and then the landing. He was told of one before the spec was written, and of both after.
- `Posts` is underlined on the home page and on archive pages, and not on a post, since no data names the menu item that owns posts.
- Dates read "October 4, 2026", as the mockups do, where the other themes read "4 Oct 2026".
- The header doesn't stick to the top on scroll, where Waymark's does.
- A site with no description opens on its name, and a description over 80 characters is set smaller.
- A site with a `home` page, the tag filter, and `cards` follow research 4.4's drafts.
- The dropped font files leave Vietnamese and extended Cyrillic to a fallback face. 378 KB of a 400 KB limit is used.
- A video's caption says "Plays from YouTube", as the mockup does, though the link opens YouTube.
- Not on the page: two grader rounds at most; each gate runs once a task, on its last commit; the tools and images live outside the repository.
