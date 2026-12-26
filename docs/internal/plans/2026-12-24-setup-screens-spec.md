# Approve round `setup-screens`: the screens of `cairn new`, on sample data

Initiative: cairn-setup
Status: approved 2026-12-24 (Geoff: "approved.", with both questions as drafted)
Next: docs/internal/plans/2026-12-25-setup-live-spec.md

This round builds the terminal screens of `cairn new` as finished, tested code, and ends with a page of real-terminal
screenshots for you. The screens run on sample data, and `cairn new` stays hidden. Four small fixes ride beside them.
The round is 14 tasks and 800 planned minutes. Thirteen merge without you. One waits for you: the page of
screenshots, whose merge is your approval of the look. Nothing waits on it. Approval covers the tasks and their
tiers, records 0025 to 0027, the calls at the end, and the backlog and roadmap edits.
`2026-12-24-setup-screens-research.md` ("research") holds the evidence, measured at
`8c2e63264400869023b895c4804619c92824928b`.

## Questions for Geoff

Each takes its drafted option unless you say otherwise.

1. **May test files and the sample-data scripts stay out of the 400-line limit?** The merge script refuses a pull
   request over 400 changed lines. Last round three of eight went over in total, and none went over outside its tests
   (research 10). The screen tasks run one after another, so one refusal stops the rest until morning. Drafted: yes.
   Each build task carries `Exempt:` for `src/tests/**` and `scripts/lab/**`. Source files still count, and the
   reviewer still reads every test. Passed over: everything counts, and the night likely ends early.
2. **May the chain start past two slow CI runs?** The launch check refuses today, as it did last round. On `main`,
   the `theme-catalog` job took 32.1 and 32.5 of its 40 minutes in two of its last ten runs, and 23 to 29 in the
   other eight (research 15). Drafted: yes, by the waiver under "Launch". Passed over: a one-line pull request
   first, which you merge, that raises the cap to 50. It clears the check for good and delays the start by one CI
   run.

## What changed since you saw the design

- The kind of site is asked before the theme, by your rulings of 2026-11-14 and 2026-11-17. The order is name, kind,
  theme, options, AI crawlers. Pennant is the one theme for an organization, so that path skips the list and still
  names the theme and asks its colors.
- Node reads the keys itself. No prompt library is added.
- The comparison with other installers binds, by your ruling of 2026-11-11. A fresh grader reads the screens beside
  create-astro, `gh auth login`, and rustup on one checklist. Each row an exemplar wins ends in a fix or a written
  reason.
- Screens are tested at 60, 80, and 120 columns. You were told 60 and 80.
- kitty and Ghostty don't say whether their ground is light or dark. There the screens write all text in the
  terminal's own color, undimmed, and only the marks carry color, in tones that read on both grounds.
  `CAIRN_THEME=light` or `dark` gives the full palette. Falling back to the dark palette would leave the help text at
  1.5 to 1 on a light ground (research 4).
- Two more small items ride with the fixes: one shared list of install flags (#845), and the Windows half of #834.

## Intent

"I'd like to brainstorm the next round of cairn work, with the goal of something that can run 8-10 hours unattended."
Offered the setup screens in the normal terminal flow, a full-screen design first, or a backlog fix round, you chose
"1". Asked whether you'd change the design, you answered "For forward.", which I read as "Go forward". That settles
the design and approves neither this spec nor any merge. Your choice of 1 also answers "We might be able to improve
the design by making it a full-screen app" (#464). Standing: "build straight to the target", and "a polished, clean,
and beautiful codebase".

Goals: the Welcome, question, theme, Review, and Progress screens in `src/lib/cli/term/`; a script that runs them on
sample data; screenshots on light and dark grounds, graded by a reviewer that didn't build them; and the fixes #834,
#813, #815, #840, and #845.

Non-goals: `cairn new` in the command list; the browser approval, domain, finished, and resume screens; the code that
joins the screens to setup's steps; any account, credential, or network call; a full-screen mode; a docs page for the
new flow; a version bump or a publish.

The round fails, even green, if any exit leaves the cursor hidden or the keyboard in raw mode, if a screen promises
what no code does, if a test is loosened, or if `cairn --help` shows `new`.

## Approaches

1. A full-screen app with a stage rail, as the mockups draw it. A finished run would vanish from the scrollback, and
   you chose the other.
2. Line-by-line prompts with no redraw. They can't show a step list with a clock, or a review you edit in place.
3. The pick: inline screens that redraw in place and stay in the scrollback when they finish.

Research 8 has the options for each smaller choice.

## When it goes wrong

- A screen task reaches its time clause, or its pull request passes 400 lines outside the exempt paths: it waits for
  you, and the screens after it wait too. The four fix tasks still run.
- A terminal rewraps its lines differently from kitty after a resize: a stray line may show until the next key. The
  redraw is proven on kitty only, and Ghostty is yours to try when you look.
- The grader finds a fault that one fix round doesn't end: it goes on your page with its reason, unfixed.
- `theme-catalog` reaches its 40-minute cap: that pull request's check goes red, and the task waits for you to
  rerun the job.
- The capture container fails: `term-shots` stops as a draft that says what remains, and the built screens stand.
- Usage reaches 85 percent of the week: running tasks finish, and nothing launches. The round spends about 25 points
  at 32 planned minutes a point, and no Fable.

## Mechanisms and assumptions

Research 3 labels each mechanism. Four assumptions carry more than one task:

1. A redraw after a resize must count the rows the terminal rewrapped (probed on kitty). This is the least proven, so
   `term-draw` goes first and captures it in a real terminal.
2. Node's key events are enough for a text field, if the field measures its text again on every change (probed).
3. One script can run a screen from `dist/` under the capture tool, and its text can be searched (probed).
4. `definitions/kinds.json` ships once `package.json` lists it (probed with a pack listing).

Starting `cf` on Windows is assembled from npm's own layout and stays not proven there.

## Records

From research 8, each `Accepted`: `term-draw` writes `0025-setup-screens-draw-inline-on-streams-they-are-handed.md`
and `0027-setup-reads-its-keys-with-node.md`, and `term-ground` writes
`0026-setup-screens-read-the-ground-and-tier-from-the-environment.md`. `seed-env` corrects record 0023.

## Every task

The tick launches each fenced block byte for byte. The gate and reviewers are `cairn-build`'s. No task changes an
Ask-only path (research 10), so this spec needs no merge terms. These rules bind every task:

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request. `$T` is a new folder under
  `$HOME/.cache/cairn-tmp`, removed at the end. Set `TMPDIR` there only for a run that makes a site copy. `<node>` is
  what `command -v node` prints.
- Set the worktree up with the whole line in `cairn-build`, the showcase install included.
- `S` is `~/.local/state/cairn-setup-screens`. `P` is `docs/internal/plans/2026-12-24-setup-screens-proof.md`. `M` is
  `~/Projects/initiatives/cairn-setup/research/installer-mockups/flow.html`, the rendered mockups. `R` is
  `$S/refs/inline/`, eight images of the progress screen drawn inline: each ground, named by `CAIRN_THEME` and with
  no variable, running and failed.
- A screen task takes its content from its named frame of `M`, its margin, marks, and spacing from `R`, and its
  words from research 7. Research 5 lists what inline drawing changes. A string research 7 lacks is written in the
  same voice and listed in the body.
- Keep added plus deleted lines outside the `Exempt:` paths under 400. If it can't be, finish it whole, never drop a
  test, and say so in the body.
- A test checks behavior, never a whole screen's text. `index.ts` in `term/` exports only what `commands/new.ts` will
  call. No task touches `src/lib/cli/setup/run.ts`.
- No task changes a file under `scripts/checks/**`. None writes `BACKLOG.md` or `docs/STATUS.md`, and only
  `term-close` writes `CHANGELOG.md` or `MIGRATION-NOTES.md`. Each body has a `## Changelog` line for it.
- No task takes outside input, uses a real account, or needs a secret.
- A message a person reads goes through `register-check`.

Rows every table names by these words:

- **Gate**: `cairn-pass` "Gates", on the final commit, prints `gate exit: 0`.
- **Guards**: the three counts of `2026-12-20-site-cmds-research.md` section 13, "The guards", each print 0.
- **Revert proof**: each title so marked fails with its subject reverted, one quoted run for each.
- **Checks**: `npm run check:dead-code && npm run check:layers && npm run check:errors` exits 0.
- **Copies**: `npm run package`, then `TMPDIR=$HOME/.cache/cairn-tmp npm run test:site-copies`, exits 0 on the final
  commit.
- **Shot `<name>`**: after `npm run package`, `kitty-headless-shot -o $T/<name> -s 80x24 -c "distrobox-host-exec
  <node> $PWD/scripts/lab/term-screens.mjs <name>" sleep:2 shot:s key:ctrl+c sleep:1 shot:after` exits 0, and
  `grep -c '<words>' $T/<name>/s.ansi` prints 1 or more for the words the row gives.
- **Review**: the body's `task-score` reads `"verdict":"accept"` with `reviewedSha` equal to `git rev-parse HEAD`.
- **Body**: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0.
- **CI**: `gh pr checks <n>` exits 0.

## Tasks

Stops: `term-look`, your merge. Nothing waits on it.

`term-draw`, `site-choices`, `seed-env`, and `site-fixes` launch at the first tick. The screens follow `term-draw`
one after another, since each adds to `term/index.ts`. The longest path is 575 planned minutes, about 9.3 hours at
last round's pace (research 10). If the night runs long, `term-shots`' fix round drops first and its findings come
to you unfixed, then `update-wording`.

### Draw inline, read keys, and restore the terminal

Name: term-draw
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`, `knip.jsonc`, `docs/decisions/0025-*.md`, `docs/decisions/0027-*.md`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: none
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. By research 9: one function opens the terminal from
`{input, output, env}` and returns a handle, or a no-terminal result. One module owns every write. The lab runner
`scripts/lab/term-screens.mjs` starts here with a sample named `draw`. Reference: frame "9c. Too small" of `M`.

```text
Load `cairn-pass`. Build task term-draw of docs/internal/plans/2026-12-24-setup-screens-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Records | `ls docs/decisions/0025-*.md docs/decisions/0027-*.md \| wc -l`, each written before the code | 0 | 2 |
| 2 | Width | in `src/tests/unit/cli-term-draw.test.ts`, titles 'a CJK letter and an emoji with a variation selector each measure two cells', 'a long line wraps onto its own column and is never cut', 'no line passes the width at 60, 80, and 120 columns' | no file | 1 each, and all pass |
| 3 | Redraw | titles 'a redraw after the window narrows moves up by the rewrapped row count' (Revert proof), 'a resize writes no clear-screen sequence', 'a second draw erases what the first left' | no file | 1 each, and all pass |
| 4 | Exits | titles 'finishing, stopping, and a thrown error each show the cursor and leave raw mode' (Revert proof), 'Ctrl+C resolves as stopped with code 130 and never calls process.exit' | no file | 1 each, and both pass |
| 5 | Keys | titles 'a paste arrives as one text event', 'the arrows, Home, End, Backspace, Delete, Tab, Enter, and Escape arrive by name' | no file | 1 each, and both pass |
| 6 | Floors | titles 'below 60 columns or 24 rows the screen is one sentence that names both', 'a stream that is no terminal, or TERM=dumb, gives the no-terminal result and writes nothing' | no file | 1 each, and both pass |
| 7 | A real resize | after `npm run package`, `kitty-headless-shot -o $T/rz -s 80x24 -c "distrobox-host-exec <node> $PWD/scripts/lab/term-screens.mjs draw" sleep:1 shot:a resize:60x24 sleep:1 shot:b resize:50x24 sleep:1 shot:c key:ctrl+c`; `grep -c 'Sample data. Nothing is created.' $T/rz/b.ansi`; `grep -c 'Make the window larger' $T/rz/c.ansi` | no script; a probe redraws clean (research 3) | exit 0; 1; 1 |
| 8 | Entry | `grep -c 'src/lib/cli/term/index.ts!' knip.jsonc`; `node scripts/lab/term-screens.mjs --list` | 0; `Cannot find module` | 1; prints `draw` |
| 9 | Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Read the ground, the colors, and the marks

Name: term-ground
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`, `docs/decisions/0026-*.md`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: term-draw
Launch: Opus at medium

Minutes: 50, time clause 100. Risk class `ordinary`. The handle gains the look, by research 4 and record 0026 in
research 8: the ground, the color depth, the marks, and a paint function. It carries over the roles and marks
research 8 names and no more. Reference: `R`.

```text
Load `cairn-pass`. Build task term-ground of docs/internal/plans/2026-12-24-setup-screens-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Record | `ls docs/decisions/0026-*.md \| wc -l`, written before the code | 0 | 1 |
| 2 | Ground | in `src/tests/unit/cli-term-ground.test.ts`, titles 'CAIRN_THEME names the ground ahead of COLORFGBG', 'COLORFGBG ending in 7 or 15 is a light ground', 'no variable leaves the ground unknown, and only the marks carry color' (Revert proof), 'an unknown ground writes no dim sequence' | no file | 1 each, and all pass |
| 3 | Tier | titles 'one ink writes no color or weight sequence', 'NO_COLOR set and not empty is one ink', 'CAIRN_PLAIN counts only as exactly 1', 'a locale that is not UTF-8 draws ASCII marks' | no file | 1 each, and all pass |
| 4 | Contrast | title 'every color holds 3 to 1 on the ground it is drawn on', with the light palette on `#E4E7EC`, the dark on `#2e3440`, and the mid-tones on both | no file; one mid-tone reads 2.97 (research 4) | 1, and it passes |
| 5 | Body text | title "body text carries no color code on any ground" | no file | 1, and it passes |
| 6 | Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 100 minutes.
```

### Build the Welcome screen

Name: term-welcome
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: term-ground
Launch: Opus at medium

Minutes: 50, time clause 100. Risk class `ordinary`. The first screen: the four stages and what to have ready. The
lab runner gains `welcome` and its sample data, with the first line research 7 gives. Reference: frame "1. Welcome"
of `M`.

```text
Load `cairn-pass`. Build task term-welcome of docs/internal/plans/2026-12-24-setup-screens-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Welcome | in `src/tests/unit/cli-term-welcome.test.ts`, titles 'lists the four stages and the three things to have ready', 'Enter moves on and Ctrl+C stops with code 130' (Revert proof), 'fits 24 rows at 60, 80, and 120 columns', 'ASCII marks and one ink draw the same rows' | no file | 1 each, and all pass |
| 2 | Runner | after `npm run package`, `node scripts/lab/term-screens.mjs --list`; `npm pack --dry-run --json 2>/dev/null \| grep -c 'scripts/lab'` | no `welcome`; 0 | lists `welcome`; 0 |
| 3 | Shot `welcome` | words 'Set up a new cairn site'; then `grep -c 'Sample data. Nothing is created.' $T/welcome/s.ansi` | no script | 1 or more; 1 |
| 4 | Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 100 minutes.
```

### Build the Progress screen

Name: term-progress
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: term-welcome
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. A step list with a clock, by research 9. The state is plain
data moved by pure functions, with names from `schema/cairn-setup-event.schema.json`. Step labels and the stop line
are data from the caller. The screen invents no duration. Reference: frames "7. Build" and "7b. Build: a step fails"
of `M`, and `R`.

```text
Load `cairn-pass`. Build task term-progress of docs/internal/plans/2026-12-24-setup-screens-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | State | in `src/tests/unit/cli-term-progress.test.ts`, titles "each event kind of the schema moves a step as its name says", 'an update changes none of its arguments', 'an event for a step the list lacks changes nothing' | no file | 1 each, and all pass |
| 2 | Motion | titles 'the clock shows the minutes and seconds since the start', 'the spinner moves one frame each 120 ms', 'plain mode draws no spinner frame and no moving clock' (Revert proof) | no file | 1 each, and all pass |
| 3 | Failure | titles 'a failed step shows what happened, what setup did, what is left in place, and what to do', 'a failure with nothing left and no detail leaves those lines out', 'a running list never passes the rows of the window, and the last screen prints every line' | no file | 1 each, and all pass |
| 4 | Stop | titles 'Ctrl+C during a run shows Setup stopped and resolves with code 130' (Revert proof), 'a failure and a stop each show the cursor and leave raw mode' | no file | 1 each, and both pass |
| 5 | Shot `progress` | words 'Setting up'; then `grep -c 'Setup stopped' $T/progress/after.ansi` | no screen | 1 or more; 1 |
| 6 | Shot `progress-failed` | words 'What to do' | no screen | 1 or more |
| 7 | Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Ask the site's name, its kind, and the AI crawlers

Name: term-questions
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: term-progress
Hold: site-choices
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. A text field and a choice list, and the flow that asks the name,
the kind, and the AI crawlers. The kinds come from `site-choices`' reader, which the lab runner calls from `dist/`.
There is no Back key: Review changes an answer. Reference: frame "2. Site: first question" of `M`.

```text
Load `cairn-pass`. Build task term-questions of docs/internal/plans/2026-12-24-setup-screens-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Text field | in `src/tests/unit/cli-term-questions.test.ts`, titles 'the cursor column equals the painted width for ASCII, CJK, an accented letter, and an emoji with a variation selector' (Revert proof), 'Backspace removes an emoji that arrived as two key events', 'a paste lands whole with its line breaks dropped', 'an empty name shows Enter a site name. and stays' | no file; the probe's emoji arrives as two events (research 3) | 1 each, and all pass |
| 2 | List | titles 'Up on the first row and Down on the last stay put', 'the default is marked first, and Enter takes the marked row' | no file | 1 each, and both pass |
| 3 | Flow | titles 'asks the name, then the kind, and the AI crawlers last', 'offers each kind it is handed with its label and description', 'takes the kinds the real reader returns', 'each question fits 24 rows at 60, 80, and 120 columns' | no file | 1 each, and all pass |
| 4 | Shot `questions` | words 'Site name' | no screen | 1 or more |
| 5 | Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Ask the theme, beside a sample in its colors

Name: term-theme
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: term-questions
Launch: Opus at medium

Minutes: 70, time clause 140. Risk class `ordinary`. The theme and its options join the flow after the kind. The
sample paints its own ground, in the theme's light colors unless the terminal's ground is dark. Reference: frames
"3. Site: theme", "4b. Site: theme options", and "9. Narrow terminal: theme at 60 columns" of `M`, without the box.

```text
Load `cairn-pass`. Build task term-theme of docs/internal/plans/2026-12-24-setup-screens-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Themes | in `src/tests/unit/cli-term-theme.test.ts`, titles 'offers only the themes of the kind chosen', 'a kind with one theme skips the list, names the theme, and still asks its options' (Revert proof), 'asks every option of each shipped theme, default first' | no file | 1 each, and all pass |
| 2 | Sample | titles "the sample uses the marked theme's colors", 'changing a color option changes the sample', 'with fewer than 256 colors the sample is left out and the screen says so', 'the sample sits under the list at 60 columns and beside it at 80 and 120' | no file | 1 each, and all pass |
| 3 | Words | titles 'names https://cairn.pub/themes', 'says the sample shows colors only, and for Survey that map detail does not appear' | no file | 1 each, and both pass |
| 4 | Order | title 'asks the name, the kind, the theme, its options, and the AI crawlers' | no file | 1, and it passes |
| 5 | Shot `theme` | words 'cairn.pub/themes' | no screen | 1 or more |
| 6 | Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 140 minutes.
```

### Build the Review screen

Name: term-review
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: term-theme
Launch: Opus at medium

Minutes: 65, time clause 130. Risk class `ordinary`. Every setting on one screen, by research 9. The site rows are
the real answers and change in place. The account rows are data the caller hands in, shown read-only, and the lab
runner's are samples on `example.com`. The screen saves nothing. Reference: frames "6. Review", "6b. Review: editing
a row", and "9b. Narrow terminal: review at 60 columns" of `M`.

```text
Load `cairn-pass`. Build task term-review of docs/internal/plans/2026-12-24-setup-screens-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Rows | in `src/tests/unit/cli-term-review.test.ts`, titles 'shows every site answer and every account row it is handed', 'Enter on a site row changes it in place' (Revert proof), 'changing the kind asks the theme and its options again', 'an account row cannot be changed' | no file | 1 each, and all pass |
| 2 | Fit (#402) | title 'fits 24 rows at 60, 80, and 120 columns with the longest sample names' (Revert proof) | no file; 25 rows at one row each (research 9) | 1, and it passes |
| 3 | End | titles 'Create the site resolves with the answers', 'the flow from Welcome to Review shows the cursor and leaves raw mode at its end' | no file | 1 each, and both pass |
| 4 | Shot `review` | words 'Review the settings' | no screen | 1 or more |
| 5 | Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 130 minutes.
```

### Capture every screen, grade it, and fix what the grader finds

Name: term-shots
Tier: show
Files: `scripts/lab/**`, `src/lib/cli/term/**`, `src/tests/**`, `docs/internal/plans/2026-12-24-setup-screens-proof.md`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: term-review
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. `scripts/lab/term-shots.mjs` captures the matrix of research 9
through `kitty-headless-shot`. Then load `standards:tui-visual-verify`. Fresh graders on Opus, never the builder,
read the images: one group against `M`, `R`, and the five rows of research 9, and one beside the exemplars in
`$S/refs` on the checklist of research 5. Capture an exemplar again by research 5 if its folder is missing. One fix
round follows, then a second capture and grade.

```text
Load `cairn-pass`. Build task term-shots of docs/internal/plans/2026-12-24-setup-screens-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Matrix | after `npm run package`, `node scripts/lab/term-shots.mjs --list \| wc -l`; `node scripts/lab/term-shots.mjs $S/shots`; `ls $S/shots/*.png \| wc -l` | no script | 70 or more; exit 0; the same count |
| 2 | Grounds | the list names each screen at 80 columns on a dark and a light ground, each with `CAIRN_THEME` and with no variable; at 60 and 120 columns; `theme` and `progress` under `NO_COLOR=1`, an ASCII locale, and `CAIRN_PLAIN=1`; and the too-small state | - | quoted |
| 3 | Findings | `$S/findings.txt` holds each grader's lines as `STRUCTURAL \| <capture> \| <what>`, `COSMETIC \| …`, or `EXEMPLAR \| <checklist row> \| <what>`, from the second grade | no file | present |
| 4 | Each one ends | `P` lists every `STRUCTURAL` and `EXEMPLAR` line of either grade with the commit that fixed it or a written reason, and the three reasons research 5 gives | no file | present |
| 5 | Tests hold | `npx vitest run src/tests/unit/cli-term-*.test.ts` | no files | exit 0 |
| 6 | Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Show Geoff the screens

Name: term-look
Tier: ask
Files: `docs/internal/plans/2026-12-24-setup-screens-proof.md`
Parent: term-shots
Launch: Sonnet at medium

Minutes: 30, time clause 60. Risk class `ordinary`; Ask, since merging it is your approval of the look. It captures
the matrix again from `main` and builds one local page. It publishes nothing. The session you talk to opens the page
with `dev-browser`. "Send back" with what is wrong starts a fix. Once you merge, the next round's first task records
each screen's exact text in a test.

```text
Load `cairn-pass`. Build task term-look of docs/internal/plans/2026-12-24-setup-screens-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Captures | after `npm run package`, `node scripts/lab/term-shots.mjs $S/shots`; `ls $S/shots/*.png \| wc -l` | no script | exit 0; 70 or more |
| 2 | The page | `$S/look/index.html` shows every image of `$S/shots` under its screen's name, light beside dark, with the images of `R` beside the progress screen; `grep -o '<img' $S/look/index.html \| wc -l` | no file | the count of row 1 plus 8 |
| 3 | Findings | the page and `P` list each open line of `$S/findings.txt` with its reason | - | present |
| 4 | Nothing public | the page is a local file with no remote script, font, or image; `grep -cE 'src="https?:' $S/look/index.html` | - | 0 |
| 5 | Report | `P` gives the page's path, says that merging approves the look, and says what a sent-back look starts; `git diff --name-only <base>...HEAD` | - | present; `P` alone |
| 6 | Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 60 minutes.
```

### Close the round's records

Name: term-close
Tier: show
Files: `CHANGELOG.md`, `MIGRATION-NOTES.md`, `docs/**`, `skills/**`
Parent: term-shots
Hold: seed-env, site-fixes, update-wording
Launch: Sonnet at medium

Minutes: 30, time clause 60. Risk class `ordinary`. `cairn-build` "Close checklist" for the whole round, from each
merged body's `## Changelog`. Nothing says that `cairn new` exists.

```text
Load `cairn-pass`. Build task term-close of docs/internal/plans/2026-12-24-setup-screens-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Changelog | `CHANGELOG.md` under `## Unreleased` has one entry for each merged `## Changelog` line of this spec's tasks that isn't `none` | none | each quoted beside its line |
| 2 | Records | `npm run check:consumers-must`; `npm run check:surface` | `OK`; `OK` | exit 0 each |
| 3 | Pages | `git grep -nE 'take-over\|npm ci\|media-seed' -- docs/admin docs/editors skills`, each hit still true or fixed | - | quoted |
| 4 | Hidden | after `npm run package`, `node dist/cli/bin.js --help \| grep -ciE 'setup\|^ +new '` | 0 | 0 |
| 5 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 60 minutes.
```

### Read the kinds, the themes, and their colors

Name: site-choices
Tier: show
Files: `src/lib/cli/setup/choices.ts`, `src/lib/cli/setup/index.ts`, `package.json`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 55, time clause 110. Risk class `ordinary`. One reader, by research 6: the kinds that have a starter set,
each kind's themes and their options, and nine colors for each theme, mode, and color option. The kind labels ship
by one new line in `package.json` `files`.

```text
Load `cairn-pass`. Build task site-choices of docs/internal/plans/2026-12-24-setup-screens-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Kinds and themes | in `src/tests/unit/cli-setup-choices.test.ts`, titles 'offers the kinds that have a starter set, each with its label and description', "lists each kind's themes with name, description, and options, default first" | no file | 1 each, and both pass |
| 2 | Colors | titles 'resolves nine colors for every theme, mode, and color option' (Revert proof), 'Waymark light, Survey dark, and Pennant navy resolve to their known colors', 'an option that changes no color returns the same colors' | no file; 20 of 20 resolve in the probe (research 6) | 1 each, and all pass |
| 3 | Ships | `npm pack --dry-run --json 2>/dev/null \| grep -c '"definitions/kinds.json"'`; `npm run check:package` | 0; green on `main` | 1; exit 0 |
| 4 | Installed | in `src/tests/unit/setup-copies.test.ts`, title 'an installed package lists its kinds and themes' (Copies) | 0 | 1, and it passes |
| 5 | Copies, Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 110 minutes.
```

### Keep tokens from the seed tool's child process

Name: seed-env
Tier: show
Files: `packages/cairn-cms-dev/src/media-seed/**`, `src/tests/**`, `docs/decisions/0023-*.md`
Exempt: `src/tests/**`, `packages/cairn-cms-dev/src/**/*.test.ts`
Parent: none
Launch: Opus at medium

Minutes: 40, time clause 80. Risk class `ordinary`. `standards:web-auth-security-reviewer` also reads it. #834, by
research 9: `cairn-media-seed` starts `cf` without the 13 names `child.ts` withholds, and on Windows through
`npx-cli.js` under Node. The dev package can't import `child.ts`, so it holds the names itself and a test compares
the two.

```text
Load `cairn-pass`. Build task seed-env of docs/internal/plans/2026-12-24-setup-screens-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Environment | in `packages/cairn-cms-dev/src/media-seed/put-object.test.ts`, titles 'starts cf without the Cloudflare and GitHub token names', 'starts npx through node on Windows and by name elsewhere' (Revert proof each); `npx vitest run packages/cairn-cms-dev/src/media-seed/put-object.test.ts` | 0 each; 1 test passes | 1 each; exit 0 |
| 2 | One list | in `src/tests/unit/media-seed-env.test.ts`, title 'the seed tool and cairn withhold the same names' (Revert proof) | no file | 1, and it passes |
| 3 | Record | `grep -c 'itself, with the whole environment' docs/decisions/0023-*.md` | 1 | 0, and the record says the seed tool drops the same names |
| 4 | Windows | the body says "not proven on Windows" | - | present |
| 5 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 80 minutes.
```

### Refuse a wrong index path, and undo a half-done take-over

Name: site-fixes
Tier: show
Files: `src/lib/cli/site/**`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 70, time clause 140. Risk class `ordinary`. #813 and #815, by research 9. An index whose `copy` or
`pristine` path isn't its page's own is refused as unreadable, under the condition that exists. A take-over that
fails after its first write removes what it wrote, so a second run works. No schema changes.

```text
Load `cairn-pass`. Build task site-fixes of docs/internal/plans/2026-12-24-setup-screens-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Index (#813) | in `src/tests/unit/cli-pages.test.ts`, title "refuses an index whose copy or pristine path is not its page's own, with site.index-unreadable" (Revert proof); `grep -c 'toHaveLength(53)' src/tests/unit/conditions.test.ts` | 0; 1 | 1, and it passes; 1 |
| 2 | Take-over (#815) | in `src/tests/unit/cli-take-over.test.ts`, titles 'a take-over that fails after its first write removes what it wrote', 'a take-over run again after that failure succeeds' (Revert proof each) | 0 each | 1 each, and both pass |
| 3 | Words | `git grep -n 'take-over' -- docs/admin skills src/lib/diagnostics`, each hit still true or fixed | - | quoted |
| 4 | Copies, Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 140 minutes.
```

### Name the right restore command, and keep one list of install flags

Name: update-wording
Tier: show
Files: `src/lib/cli/site/update.ts`, `src/lib/cli/site/child.ts`, `src/lib/cli/setup/install.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Hold: site-fixes
Launch: Sonnet at medium

Minutes: 30, time clause 60. Risk class `ordinary`. #840: the message after a failed restore says
`npm ci --ignore-scripts`. #845: `child.ts` exports the one list of install flags, and `update.ts` and `install.ts`
read it.

```text
Load `cairn-pass`. Build task update-wording of docs/internal/plans/2026-12-24-setup-screens-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Message (#840) | in `src/tests/unit/cli-update.test.ts`, title 'a failed restore says to run npm ci --ignore-scripts' (Revert proof); `grep -c 'npm ci --ignore-scripts' src/lib/cli/site/update.ts` | 0; 0 | 1, and it passes; 1 or more |
| 2 | One list (#845) | `grep -c "'--ignore-scripts'" src/lib/cli/setup/install.ts src/lib/cli/site/update.ts src/lib/cli/site/child.ts` | 1, 1, 0 | 0, 0, 1 |
| 3 | Same installs | `npx vitest run src/tests/unit/cli-update.test.ts src/tests/unit/cli-setup.test.ts` | passes | exit 0 |
| 4 | Copies, Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 60 minutes.
```

## Launch

The chain starts after the weekly usage reset on 2026-12-25 at 11pm Anchorage time. Usage read 69 percent today.
Before the start:

1. You run `claude auth login`, since your Claude sign-in ends between December 28 and 31.
2. The reference images are in place, copied on 2026-12-24:
   `ls ~/.local/state/cairn-setup-screens/refs/inline/*.png | wc -l` prints 8.
3. Research 12's conditions hold again, each with its command there.

This spec waives glw907/cairn-cms at launch check 3.

Start prompt:

```text
Start the chain for docs/internal/plans/2026-12-24-setup-screens-spec.md by building-from-specs "Chains": run the launch checks and the usage read, under 85 percent of the weekly usage, then arm `/loop 15m Run one chain tick for docs/internal/plans/2026-12-24-setup-screens-spec.md, by building-from-specs "Chains".`
```

If you start before the reset, the prompt says 95 in place of 85.

## Backlog and the closeout

This round closes no milestone. It takes most of route pass `access-3` early and finishes #464, #834, #813, #815,
#840, and #845. From the milestone `setup design` it cites and leaves open #400, #402, #405, #461, #462, #463, #468,
and #469. Research 11 says what each one still needs and gives the verdict for every other item.

The closeout lands those verdicts and files five items: the docs page and `cairn --help` text for the round that
unhides the command; the page at `https://cairn.pub/themes`, which returns 404 today, with a link from each theme; the
exact-text tests after your look; a mode for screen readers; and the slow `theme-catalog` job. It also rewrites the
next action in `docs/STATUS.md` and adds a paragraph to `ROADMAP.md`, so that this round stands before `access` and
`setup`. Research 11 has the text. A full backlog sweep is due (`check-backlog --due`), in a separate session.

## Calls Claude made

- There is no Back key. You change an earlier answer on the Review screen.
- AI crawlers defaults to "Block AI training", as the admin page's example does.
- The theme sample shows colors only, and says so. It shows the theme's light colors unless your terminal is dark.
- The theme screen names `https://cairn.pub/themes` and no page for each theme, since no theme has one yet.
- Setup needs 60 columns and 24 rows. A smaller window shows one sentence asking for a larger one.
- `CAIRN_PLAIN=1` means no color, plain ASCII marks, and nothing that moves. The screens still redraw.
- A terminal that can't move the cursor, or a piped run, gets no screens. The round that ships the command falls
  back to flags there.
- The Review screen's account rows are samples in this round, so no screen yet says an answer can't change later.
  The Accounts screens carry that notice.
- Tests hold behavior now. Each screen's exact text is recorded only after you approve the look.
- One file of kind labels joins the published package.
