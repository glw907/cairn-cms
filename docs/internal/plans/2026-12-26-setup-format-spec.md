# Approve round `setup-format`: the setup screens drawn like a well-formatted Markdown page

Initiative: cairn-setup
Status: done 2026-12-28, approved 2026-12-26 (Geoff: "approved", with the three questions as drafted)
Next: docs/internal/plans/2026-12-25-setup-live-spec.md

This round redraws the screens of `cairn new` that exist today (Welcome, the site questions, Review, and Progress
with its endings) in the look you picked on 2026-12-26: "1 looks perfect." It adds Esc to go back a question. It
has setup ask the terminal for its background color, so that the colors show in kitty and Ghostty with no
variable set. The screens still run on sample data, and `cairn new` stays hidden.

The round is 13 tasks and 850 planned minutes. Twelve merge without you. One waits for you. `format-look` is a
page of real captures beside the mocks, and merging it is your approval of the look. Approval of this spec
covers the tasks and their tiers, records 0028 to 0030, the calls at the end, the edits to the approved
`setup-live` spec, and the backlog verdicts. `docs/internal/plans/2026-12-26-setup-format-research.md`
("research") holds the evidence, measured at `f1e305f65cf1da77f275b8a43e9c4f8075882507`.

Today the `Next:` line of the `setup-screens` spec starts `setup-live`, by your word of 2026-12-26. This round
now stands between the two and carries that word on. When you approve, the session you approve in points that
line at this spec, closes pull request 498 (the old look) unmerged, closes out the `setup-screens` chain, and
starts this one. No task does those. When `format-look` merges, this chain's closeout starts `setup-live` without
asking you again.

## Questions for Geoff

Each takes its drafted option unless you say otherwise.

1. **May a Show task edit the approved `setup-live` spec?** Its screens were described before this look existed:
   titles with the site's name, the old key line, and record numbers this round takes. Drafted: yes. `format-live`
   makes the 27 edits research 12 lists and no others, the `Status:` line stays, and approving this spec approves
   them. Passed over: the edits come to you as a separate pull request, and `setup-live` waits for it.
2. **Is the tint behind a code span strong enough?** On kitty's dark ground the mock's tint measures 1.09 to 1,
   so it barely shows there (research 2). Drafted: keep the mock's colors, and bold carries the code. Passed over:
   a stronger tint, which is a different look from the one you approved.
3. **May the chain start past two CI results?** On `main`, one of the last ten `theme-catalog` runs took 36 of
   its 40 minutes, and the scheduled `tsgo` workflow last ended in a failure, so the launch check refuses
   (research 15). Neither touches what this round changes. Drafted: yes, by the waiver under "Launch". Passed
   over: fix both first.

## What changed since you saw the design

- In the mocks a value starts at the 20th column, which is a label 17 wide. The design's note says 18. The mocks
  win.
- tmux with a client attached answered with the color in 2 ms (research 2). The design had only tmux with no
  client, which gave none.
- A ground where neither set of colors passes is a third case, `mid`: bold and underline, no color. A ground
  nothing named stays `unknown`, with today's in-between marks.
- The query runs at 256 colors and up. The design's words, "under 24-bit or 256", read either way.
- Node doesn't join Esc and an arrow into one key, so the Esc rule also names two ESC bytes (research 2).
- `setup-live` named records 0028 to 0036. This round takes 0028 to 0030, so those become 0031 to 0039.
- An ending shows the site's name as its first row. The running Progress screen doesn't show the name.
- Three cited pages say less than the design took from them (research 3). No rule rests on one alone.

## Intent

Your words: "This screen should like like well-formatted markdown." "All the screens, but not with exposed
markdown code. We can use bold, italic, colors, etc." "So markdown provides the basic structure, spaciging, logic,
etc. (since people are increasingly used to looking at that), and then we extend the decoration based on the best
of what other terminal tools do." "And you can go beyound just decoration if good UI/UX protocal suggests it."

Goals:

- Each screen built so far follows the rule of research 1 and matches its mock in all eight looks.
- Esc goes back one question and keeps the answers.
- The approved colors show on a terminal that names its ground in no variable.
- `setup-live` builds on these pieces from its first task.

Non-goals: a new screen, since sign-in, accounts, domains, and the live ending are `setup-live`'s; a word beyond
research 5; making `cairn new` visible; and the five extras research 1 leaves out.

The round fails if a terminal's reply shows on screen or lands in a field, if a key typed during the wait is
lost, if going back loses an answer, if a screen passes 24 rows at 60 columns, if plain mode or no color loses
the structure, or if a test's title disappears.

## Approaches

1. Restyle only, and keep reading the ground from variables. This is the plainest. kitty and Ghostty set no such
   variable, so headings and labels would stay uncolored on the terminals you use.
2. Ask the terminal and wait a fixed time. Every start pays the wait.
3. Ask, with a second request behind it whose reply ends the wait. It measured 3 ms or less.

The pick: 3, with Welcome and the site questions as one sequence, so that Esc has somewhere to go. Keeping Review
as the only way back was the plainest there, and you approved Back. The screens change in nine small tasks, one
after another, since one large task would pass the 400-line limit of a Show merge. Research 8 has the options
for each record.

## When it goes wrong

- kitty gives the probe no color: `format-draw` lists the row unmet, and the chain waits for you with no query
  code written.
- tmux gives no color: the wait still ends, and the order falls to `COLORFGBG`, then today's look.
- A terminal answers nothing: setup waits 1 second, once, before Welcome.
- A reply comes late or in two pieces: the filter drops it or joins it. Tests on a fake stream hold this, since
  no real terminal does it on demand.
- A build task passes 400 source lines: it becomes an ask, and every later task waits for your merge.
- A grader still finds a structural difference after the fix round: the proof file and the look page list it,
  and you decide at `format-look`.
- A phrase `format-live` must replace is gone: that edit is listed unmet, and the rest land.
- A task reaches its time clause: it leaves a draft that says what remains.
- Usage reaches 85 percent of the week: running tasks finish, and nothing launches. The round spends about 27
  percent of a week, at 32 planned minutes a point, and no Fable.

## Mechanisms and assumptions

Research 3 labels each mechanism. The pairing of the two requests is measured, with no maker's page behind it.
Four assumptions carry more than one task:

1. A terminal answers the color request ahead of the second reply, and a filter keeps both from the keys (probed
   in kitty and in tmux with a client; a split or late reply isn't probed on a real terminal). This is the least
   proven, so `format-draw` goes first and runs the probe before anything is built on it.
2. With one option, Node's decoder gives a lone Esc after 100 ms (probed).
3. kitty's text capture can be searched for a color and for words of one style (probed).
4. Each phrase to replace in `setup-live` occurs once (probed).

## Records

From research 8, each `Accepted` and written word for word by `format-draw` in its first commit:
`0028-setup-asks-the-terminal-for-its-background-color.md`, which supersedes part of 0026;
`0029-the-screens-of-a-stage-are-one-sequence-with-a-way-back.md`, which adds to 0025; and
`0030-a-lone-escape-waits-100-ms.md`, which amends 0027. The colors, the page frame, the links, and the capture
matrix were screened out.

## Every task

The tick launches each fenced block byte for byte. The gate and reviewers are `cairn-build`'s. No task changes an
Ask-only path (research 15), so this spec needs no merge terms. These rules bind every task:

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request. `$T` is a new folder
  under `$HOME/.cache/cairn-tmp`, removed at the end. `<node>` is what `command -v node` prints, and `<tmux>`
  what `command -v tmux` prints.
- Set the worktree up with the whole line in `cairn-build`, the showcase install included.
- `S` is `$HOME/.local/state/cairn-setup-format`. `M` is `$HOME/.local/state/cairn-setup-screens/mocks`, which is
  read and never written. `P` is `docs/internal/plans/2026-12-26-setup-format-proof.md`.
- Research 1, 5, and 6 bind every screen: the rule, the words, and what each mock shows. Research 6 says where a
  mock is wrong, and research 7 where each piece goes.
- Keep added plus deleted lines outside the `Exempt:` paths under 400. If it can't be, finish it whole, never
  drop a test, and say so in the body.
- A test checks behavior, never a whole screen's text. No test title changes but the two research 9 lets go. A
  test's body changes only where the screen changed and its claim still holds.
- Each new export is used by a screen in the same task, since `check:dead-code` fails one that isn't.
- Tests and the lab runner keep the ground query off unless a row asks for it.
- No task changes a file under `scripts/checks/**`. None writes `BACKLOG.md` or `docs/STATUS.md`, and only
  `format-close` writes `CHANGELOG.md` or `MIGRATION-NOTES.md`. Each body has a `## Changelog` line for it.
  Nothing says that `cairn new` exists.
- No task takes outside input, uses a real account, or needs a secret.
- A sentence a person reads that research 5 doesn't give goes through `register-check`.

Rows every table names by these words:

- **Gate**: `cairn-pass` "Gates", on the final commit, prints `gate exit: 0`.
- **Guards**: the first and third counts of `2026-12-20-site-cmds-research.md` section 13, "The guards", each
  print 0, and the titles guard of research 9 prints nothing but the two titles it lets go.
- **Titles**: a row that names titles holds when `grep -cF` of each title in its file prints 1 and
  `npx vitest run <file>` exits 0. A row that gives a count means research 9's list for that task and file.
- **Revert proof**: each title so marked fails with its subject reverted, one quoted run for each.
- **Tests hold**: `npx vitest run src/tests/unit/cli-term-*.test.ts` exits 0. Today 87 tests pass.
- **Checks**: `npm run check:dead-code && npm run check:layers && npm run check:errors` exits 0.
- **Shot `<sample>`**: after `npm run package`, `kitty-headless-shot -o $T/<dir> -s 80x24 -c
  "distrobox-host-exec <node> $PWD/scripts/lab/term-screens.mjs <sample>" sleep:2 shot:s key:ctrl+c sleep:1
  shot:after` exits 0, and `grep -c '<words>' $T/<dir>/s.ansi` prints what the row says. `<dir>` is a new
  folder for each Shot, and a sample's flags go with it in the command. A row may give another size for `-s`,
  a variable, written as `env NAME=value` after `distrobox-host-exec`, or `after.ansi` in place of `s.ansi`.
- **Mock**: the builder reads the Shot's `s.png` and the named file under `M` as two images. The body lists each
  difference in what the task built, with its fix or the reason research 6 or 11 gives.
- **Pages**: `npm run check:docs-gate` exits 0, and a task that changes a page under `docs/admin` quotes a fresh
  `docs-fact-checker` verdict on it.
- **Review**: the body's `task-score` reads `"verdict":"accept"` with `reviewedSha` equal to `git rev-parse HEAD`.
- **Body**: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0.
- **CI**: `gh pr checks <n>` exits 0.

## Tasks

Stops: `format-look`, your merge. No task waits on it. The closeout does, and the closeout starts `setup-live`.

The first nine tasks change one folder, so they run one at a time, in the order below. Then `format-shots` and
`format-live` run side by side, then `format-close`, then `format-look`. The longest path is every task but
`format-live`, at 805 minutes.

### The records, the probe, and the drawing pieces

Name: format-draw
Tier: show
Files: `docs/decisions/**`, `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: none
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. The first commit holds the three records and nothing else.
Then the probe of research 2 is committed and run in kitty and in tmux. If kitty's row fails, list it unmet with
the line the probe wrote, and build the rest. Then come the pieces of research 7: links that measure as their
shown text, styles closed and reopened at each line end, a tinted span kept whole, a margin mark on every wrapped
line, and the Esc rule of record 0030. No screen changes.

```text
Load `cairn-pass`. Build task format-draw of docs/internal/plans/2026-12-26-setup-format-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Records first | `ls docs/decisions \| grep -cE '^00(28\|29\|30)-'`; `git diff --name-only <base> $(git rev-list --reverse <base>..HEAD \| sed -n 1p)`; each file read against research 8 | 0; -; no files | 3; the three record files alone; word for word, `Accepted` |
| 2 | Probe, kitty | `scripts/lab/term-probe.mjs` holds research 2's text; research 2's first command; `grep -c '^probe: da1 ended [0-9]* ms color rgb:' $T/probe-kitty.txt` | no script | exit 0; 1, with the line quoted in the body |
| 3 | Probe, tmux with a client | research 2's second command; `grep -c '^probe: da1 ended' $T/probe-tmux.txt` | no script | exit 0; 1, with the line quoted in the body |
| 4 | Drawing | Titles: in `src/tests/unit/cli-term-draw.test.ts`, the first six of the nine (Revert proof for 'a link measures its shown text and never its address' and 'a tinted span that fits a line is never split') | 0 each | 1 each, and all pass |
| 5 | Esc | Titles: in the same file, the last three of the nine (Revert proof for 'Escape with another key in the same read arrives as Escape alone'); `grep -c escapeCodeTimeout src/lib/cli/term/keys.ts` | 0 each; 0 | 1 each, and all pass; 1 |
| 6 | Nothing visible | `git diff <base>...HEAD --stat -- src/lib/cli/term/welcome.ts src/lib/cli/term/questions.ts src/lib/cli/term/review.ts src/lib/cli/term/progress.ts \| wc -l`; Shot `welcome`, words 'Set up a new cairn site' | 0; 1 | 0; 1 or more |
| 7 | Tests hold, Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Setup asks the terminal for its ground

Name: format-query
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`, `docs/admin/credentials.md`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: format-draw
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class `ordinary`. Record 0028 and research 7 are the brief. `openTerminal`
becomes a promise, so its three callers await it (research 4). A ground that passes neither set of colors is
`mid`, and until `format-palette` it draws as today's one ink. The lab runner takes `--query` and `--ground
<name>`. The section "Set how cairn prints in a terminal" of `docs/admin/credentials.md` is rewritten as research
13 says, through `cairn-writing-docs`.

```text
Load `cairn-pass`. Build task format-query of docs/internal/plans/2026-12-26-setup-format-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | The query | Titles: in the new `src/tests/unit/cli-term-query.test.ts`, the nine (Revert proof for 'keys typed during the wait arrive in order after it, and an Escape before the reply stays a key' and 'a reply that arrives after the wait never reaches a question') | no file | 1 each, and all pass |
| 2 | A real terminal | Shot `questions --query`, words '157:132:236'; the same capture, words 'rgb:' | 0; 0 | 1 or more; 0 |
| 3 | Off unless asked | Shot `questions`, words '140:108:214' | 1 | 1 or more |
| 4 | The page | `grep -c -F -- '--theme' docs/admin/credentials.md`; `grep -c -F -- '--color' docs/admin/credentials.md`; the section gives the order `CAIRN_THEME`, the terminal's answer, `COLORFGBG`, then a look that holds on either ground | 2; 1; the old order | 0; 0; quoted in the body |
| 5 | Tests hold, Pages, Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### The approved colors and styles

Name: format-palette
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: format-query
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary`. `look.ts` takes the colors of research 1 and the styles the
rule names: heading, strong, help, link, code, and key. A link is clickable wherever color is on, and its address
is plain text elsewhere. On a `mid` ground nothing is colored. Each style lands with a screen that uses it.

```text
Load `cairn-pass`. Build task format-palette of docs/internal/plans/2026-12-26-setup-format-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Colors | Titles: in `src/tests/unit/cli-term-ground.test.ts`, the five (Revert proof for 'every text color holds 4.5 to 1 and every mark 3 to 1 on the grounds its set is chosen for') | 0 each | 1 each, and all pass |
| 2 | Dark | Shot `questions` with `CAIRN_THEME=dark`, words '38:2:185:165:251' | 0 | 1 or more |
| 3 | Light | Shot `questions` with `CAIRN_THEME=light`, words '38:2:106:60:201' | 0 | 1 or more |
| 4 | Middle | Shot `questions --ground mid`, words '38:2:' | 1 | 0 |
| 5 | Tests hold, Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### The page every screen shares

Name: format-frame
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: format-palette
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. `rows.ts` gains the title row, the stage line, the key line,
a heading, and the callout's margin mark, and every screen takes its title, stage line, and keys from there
(research 7). The titles are research 5's. Values start at one column on every screen. What sits between the
stage line and the keys stays for the next five tasks.

```text
Load `cairn-pass`. Build task format-frame of docs/internal/plans/2026-12-26-setup-format-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | The frame | Titles: in the new `src/tests/unit/cli-term-frame.test.ts`, the seven (Revert proof for 'the stage line has four segments, and the current one fills by the share done' and 'every table value starts at the same column') | no file | 1 each, and all pass |
| 2 | One helper | `grep -c 'LABEL_WIDTH = 17' src/lib/cli/term/rows.ts`; `grep -c NAME_WIDTH src/lib/cli/term/welcome.ts`; `grep -c drawHead src/lib/cli/term/progress.ts` | 0; 2; 3 | 1; 0; 0 |
| 3 | Titles | Shot `welcome`, words 'SET UP A NEW SITE'; Shot `questions`, 'DESCRIBE THE SITE'; Shot `review`, 'REVIEW THE SETTINGS'; Shot `progress`, 'SETTING UP YOUR SITE'; Shot `progress-done`, 'YOUR SITE IS SET UP'; Shot `progress-failed`, "SETUP DIDN'T FINISH"; Shot `progress`, in `after.ansi`, 'SETUP STOPPED' | 0 each | 1 or more each |
| 4 | Mock | for the title row, stage line, and key line: `welcome` beside `dark/welcome.png`, `review` beside `dark/review.png`, `progress-failed` beside `dark/failed.png`, and `welcome` with `CAIRN_PLAIN=1` beside `plain/welcome.png` | not read | listed, none open |
| 5 | Tests hold, Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Welcome and the too-small screen

Name: format-welcome
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: format-frame
Launch: Sonnet at medium

Minutes: 45, time clause 90. Risk class `ordinary`. Build what commit `5e0e2da97` meant, and never merge it:
"Setup has four stages:" and "Have these ready:", a blank row under each, numbered stages, and bulleted needs
(research 7). The stage texts stay word for word. The too-small screen becomes a callout with the amber mark on
both lines.

```text
Load `cairn-pass`. Build task format-welcome of docs/internal/plans/2026-12-26-setup-format-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Welcome | Titles: in `src/tests/unit/cli-term-welcome.test.ts`, the three; in `src/tests/unit/cli-term-draw.test.ts`, 'a window under 60 by 24 shows the callout with its mark on both lines' | 0 each | 1 each, and all pass |
| 2 | Lists | Shot `welcome`, words 'stages:'; the same capture, 'Have these ready:'; `grep -c bullet src/lib/cli/term/look.ts` | 0; 0; 0 | 1 or more each |
| 3 | Too small | Shot `welcome` at `-s 50x24`, words '▌' | 0 | 2 or more |
| 4 | Mock | `welcome` beside `dark/welcome.png`; `welcome` at `-s 50x24` beside `dark/small.png`; `welcome` with `CAIRN_PLAIN=1` beside `plain/welcome.png` | not read | listed, none open |
| 5 | Tests hold, Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 90 minutes.
```

### Esc goes back

Name: format-back
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: format-welcome
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. Record 0029 and research 7 are the brief. `runSequence`
draws the steps of a stage as one view and keeps the answers. `showSite` runs Welcome and the site questions on
it and replaces `showWelcome` and `showQuestions` in the seven files research 4 lists. `runSequence` is exported
for `setup-live`. The lab's sample names stay, and each opens where it does today.

```text
Load `cairn-pass`. Build task format-back of docs/internal/plans/2026-12-26-setup-format-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Back | Titles: in the new `src/tests/unit/cli-term-sequence.test.ts`, the nine (Revert proof for 'Escape on a question goes to the one before and keeps every answer' and 'a different kind drops the theme and its options, and the same kind keeps them') | no file | 1 each, and all pass |
| 2 | One sequence | `grep -cE 'showWelcome\|showQuestions' src/lib/cli/term/index.ts`; `grep -c showSite src/lib/cli/term/index.ts`; `grep -c runSequence src/lib/cli/term/index.ts`; `git grep -l 'showWelcome\|showQuestions' -- src scripts \| wc -l` | 2; 0; 0; 7 | 0; 1 or more; 1 or more; 0 |
| 3 | The old rule | `grep -c 'There is no way' src/lib/cli/term/questions.ts` | 1 | 0 |
| 4 | Key line | Shot `questions`, words 'Esc'; Shot `welcome`, words 'Esc' | 0; 0 | 1 or more; 0 |
| 5 | Tests hold, Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### The site questions

Name: format-questions
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: format-back
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class `ordinary`. Each question takes research 6's layout: answered rows, the
question's name as a heading, help in muted italic, the field or the list, a refused answer in a red callout,
and one "Next:" line where the dots were. A long list scrolls. A screen too tall gives up rows in research 6's
order. The themes address is a link.

```text
Load `cairn-pass`. Build task format-questions of docs/internal/plans/2026-12-26-setup-format-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Questions | Titles: in `src/tests/unit/cli-term-questions.test.ts`, the five (Revert proof for 'a refused answer shows in a callout with the failing mark in the margin' and 'a list longer than its room scrolls, keeps five choices and the marked one in view, and counts the rest above and below'); in `src/tests/unit/cli-term-theme.test.ts`, 'the themes address is one clickable link' | 0 each | 1 each, and all pass |
| 2 | One Next line | `grep -c 'marks.sep' src/lib/cli/term/questions.ts`; Shot `questions`, words 'Next: ' | 1; 0 | 0; 1 or more |
| 3 | Theme | Shot `theme`, words 'cairn.pub/themes' | 1 | 1 or more |
| 4 | Mock | `questions` beside `dark/name.png`, the refusal apart; `theme` beside `dark/theme.png`; `theme` with `CAIRN_PLAIN=1` beside `plain/theme.png` | not read | listed, none open |
| 5 | Tests hold, Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Review

Name: format-review
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: format-questions
Launch: Opus at medium

Minutes: 65, time clause 130. Risk class `ordinary`. Review takes research 6's layout. "Create the site" is bold,
with "Nothing is created before this." muted beside it. Ten account rows fit. With a question open, far rows
fold into the counts, the theme sample goes last, and the key line reads `Enter keep   Esc cancel`. Esc does
nothing else here.

```text
Load `cairn-pass`. Build task format-review of docs/internal/plans/2026-12-26-setup-format-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Review | Titles: in `src/tests/unit/cli-term-review.test.ts`, the five (Revert proof for 'ten account rows fit 24 rows at 80 and at 60 columns' and 'the key line names Esc only while a question is open') | 0 each | 1 each, and all pass |
| 2 | Words | `grep -c 'Nothing is created before this.' src/lib/cli/term/review.ts`; `grep -c 'Up to nine rows' src/lib/cli/term/review.ts`; Shot `review`, words 'Nothing is created before this.' | 0; 1; 0 | 1; 0; 1 or more |
| 3 | Mock | `review` beside `dark/review.png`; `review` at `-s 60x24` beside `narrow/review.png`; `review` with `NO_COLOR=1` beside `no-color/review.png` | not read | listed, none open |
| 4 | Tests hold, Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 130 minutes.
```

### Progress and its endings

Name: format-progress
Tier: show
Files: `src/lib/cli/term/**`, `scripts/lab/**`, `src/tests/**`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: format-review
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. Progress takes research 6's layout: the time in the title
row, the fourth segment filling by steps done, an amber callout under a step that waits, and a step list that
folds around the running step. A failure shows its rows beside a red margin, then "What to Do" with the command
as a code span. Each ending opens with the "Site name" row. `marks.fix` goes.

```text
Load `cairn-pass`. Build task format-progress of docs/internal/plans/2026-12-26-setup-format-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Progress | Titles: in `src/tests/unit/cli-term-progress.test.ts`, the seven (Revert proof for 'steps out of room fold into counts above and below the running step' and 'a failure shows What happened and Left in place beside a failing margin, then What to Do with the command as code') | 0 each | 1 each, and all pass |
| 2 | A failure | `grep -c 'marks.fix' src/lib/cli/term/progress.ts`; Shot `progress-failed`, words 'What to Do'; the same capture, '→'; the same capture, '▌' | 1; 0; 1; 0 | 0; 1 or more; 0; 1 or more |
| 3 | A wait | Shot `progress-waiting`, words '▌' | 0 | 1 or more |
| 4 | Mock | `progress-waiting` beside `dark/building.png`; `progress-failed` beside `dark/failed.png`; `progress`, its `after.png`, beside `dark/stopped.png`; `progress-failed` with `CAIRN_PLAIN=1` beside `plain/failed.png` | not read | listed, none open |
| 5 | Tests hold, Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Capture every screen and grade it against its mock

Name: format-shots
Tier: show
Files: `scripts/lab/**`, `src/lib/cli/term/**`, `src/tests/**`, `docs/internal/plans/2026-12-26-setup-format-proof.md`
Exempt: `src/tests/**`, `scripts/lab/**`
Parent: format-progress
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. `scripts/lab/term-shots.mjs` captures the 89 of research 11
through `kitty-headless-shot`, each named `<state>-<look>`. Then load `standards:tui-visual-verify`. Fresh graders
on Opus, never the builder, read each capture beside its mock by research 11's rules. One fix round follows, then
a second capture and grade.

```text
Load `cairn-pass`. Build task format-shots of docs/internal/plans/2026-12-26-setup-format-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Matrix | after `npm run package`, `node scripts/lab/term-shots.mjs --list \| wc -l`; `node scripts/lab/term-shots.mjs $S/shots`; `ls $S/shots/*.png \| wc -l` | 127; -; - | 89; exit 0; 89 |
| 2 | Each has its mock | `node scripts/lab/term-shots.mjs --list \| while read n; do ls $M/${n#*-}/${n%%-*}.png; done 2>&1 \| grep -c 'No such'` | 127 | 0 |
| 3 | The query picks the colors | `grep -c '38:2:185:165:251' $S/shots/question-dark.ansi`; `grep -c '38:2:106:60:201' $S/shots/question-light.ansi` | no files | 1 or more each |
| 4 | Findings | `$S/findings.txt` holds each grader's lines as `STRUCTURAL \| <capture> \| <what>` or `COSMETIC \| <capture> \| <what>`, from the second grade | no file | present |
| 5 | Each one ends | `P` lists every `STRUCTURAL` line of either grade with the commit that fixed it or a written reason, and every open `COSMETIC` line | no file | present |
| 6 | Tests hold, Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Bring the `setup-live` spec up to date

Name: format-live
Tier: show
Files: `docs/internal/plans/2026-12-25-setup-live-spec.md`, `docs/internal/plans/2026-12-25-setup-live-research.md`
Parent: format-progress
Launch: Sonnet at medium

Minutes: 45, time clause 90. Risk class `ordinary`. Make the 27 edits of research 12, in its order, and no
others. `L` and `R` are the two files, as research 12 names them. Run edit 24 before edits 9 and 10. An edit
whose phrase doesn't print 1 is left alone and listed unmet.

```text
Load `cairn-pass`. Build task format-live of docs/internal/plans/2026-12-26-setup-format-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Phrases | for each of the 23 rows of research 12's table, `grep -cF` of its "find" and of its replacement, in its file | 1 and 0 | 0 and 1 |
| 2 | Record numbers | `grep -c '0028 to 0036' <L>`; `grep -c '0031 to 0039' <L>`; `grep -cE '\b00(28\|29\|30)\b' <R>` | 2; 0; 6 | 0; 2; 2 |
| 3 | Insertions | `grep -c 'cli-term-choose.test.ts' <L>`; `grep -c runSequence <L>`; `grep -c runSequence <R>`; `grep -c '^### The page' <R>`; `grep -c worktree-format-close <R>` | 1; 0; 0; 0; 0 | 2; 1; 1; 1; 1 |
| 4 | Still approved and buildable | `grep -c '^Status: approved 2026-12-25' <L>`; `claude-chain-stops <L> --repo glw907/cairn-cms`; `grep -v '^ *\|' <L> \| wc -w`; research 12's goal-size command | 1; research 12's three lines; 7993; 2662 | 1; the same three lines; 9300 or less; 8000 or less |
| 5 | Nothing else | `git diff --name-only <base>...HEAD` | - | the two files alone |
| 6 | Gate, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 90 minutes.
```

### Close the round

Name: format-close
Tier: show
Files: `CHANGELOG.md`, `MIGRATION-NOTES.md`
Parent: format-shots
Hold: format-live
Launch: Sonnet at medium

Minutes: 30, time clause 60. Risk class `ordinary`. `cairn-build` "Close checklist" for the whole round, from each
merged body's `## Changelog`. It runs here, before the look page, so that merging `format-look` means only that
the look is approved.

```text
Load `cairn-pass`. Build task format-close of docs/internal/plans/2026-12-26-setup-format-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Changelog | `CHANGELOG.md` under `## Unreleased` has one entry for each merged `## Changelog` line of this spec's tasks that isn't `none` | none | each quoted beside its line |
| 2 | Records | `npm run check:consumers-must`; `npm run check:surface` | exit 0; exit 0 | exit 0 each |
| 3 | Hidden | after `npm run package`, `node dist/cli/bin.js --help \| grep -ciE 'setup\|^ +new '` | 0 | 0 |
| 4 | Pages, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 60 minutes.
```

### The page you approve

Name: format-look
Tier: ask
Files: `docs/internal/plans/2026-12-26-setup-format-proof.md`
Parent: format-close
Launch: Sonnet at medium

Minutes: 30, time clause 60. Risk class `ordinary`; Ask, since merging it is your approval of the look. It
captures the 89 again from `main` and builds one local page with each capture beside its mock. It publishes
nothing. The session you talk to opens the page with `dev-browser`. "Send back" with what is wrong starts a fix.

```text
Load `cairn-pass`. Build task format-look of docs/internal/plans/2026-12-26-setup-format-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Captures | after `npm run package`, `node scripts/lab/term-shots.mjs $S/shots`; `ls $S/shots/*.png \| wc -l` | - | exit 0; 89 |
| 2 | The page | `$S/look/index.html` shows each capture beside its mock, grouped by look, `dark` first; `grep -o '<img' $S/look/index.html \| wc -l` | no page | 178 |
| 3 | Findings | the page and `P` list each open line of `$S/findings.txt` with its reason | no page | present |
| 4 | Nothing public | `grep -cE 'src="https?:' $S/look/index.html` | no page | 0 |
| 5 | Report | `P` gives the page's path, says that merging approves the look, and says what a sent-back look starts; `git diff --name-only <base>...HEAD` | - | `P` alone |
| 6 | Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 60 minutes.
```

## Launch

The weekly usage wasn't read for this spec. The launch checks read it. Before the start:

1. Pull request 498 is closed: `gh pr view 498 --repo glw907/cairn-cms --json state --jq .state` prints `CLOSED`.
   Today it prints `OPEN`.
2. The `setup-screens` chain is closed out, and its spec's `Next:` line names this file: `grep -c '^Next:
   docs/internal/plans/2026-12-26-setup-format-spec.md' docs/internal/plans/2026-12-24-setup-screens-spec.md`
   prints 1. Today it prints 0. Closing it out needs `term-look` dropped from that spec first (research 14).
3. No record holds a number this round takes: `ls docs/decisions | grep -cE '^00(28|29|30)-'` prints 0.
4. The mocks are in place: `ls ~/.local/state/cairn-setup-screens/mocks/dark/*.png | wc -l` prints 26.

This spec waives glw907/cairn-cms at launch check 3.

Start prompt:

```text
Start the chain for docs/internal/plans/2026-12-26-setup-format-spec.md by building-from-specs "Chains": run the launch checks and the usage read, under 85 percent of the weekly usage, then arm `/loop 15m Run one chain tick for docs/internal/plans/2026-12-26-setup-format-spec.md, by building-from-specs "Chains".`
```

## Backlog and the closeout

This round closes no milestone. Research 14 lists the 41 open setup items read against the code, and the verdict
for each is keep: the round changes how the screens look and adds Back, and each item is about what setup does.
The closeout files each finding the graders leave open and three admin pages that still describe the deleted
wizard, which `setup-live` rewrites (research 13). It carries three items on from the `setup-screens` handover,
and it sets the next action in `docs/STATUS.md` to `setup-live`. A full backlog sweep is due (`check-backlog
--due`), in a separate session.

## Calls Claude made

- The words of research 5: the eleven titles in capitals, the site's name as a row under the title, YOUR SITE IS
  SET UP until `setup-live`, the three headings in Title Case, the key lines, and the "Next:" line.
- Every detail of Back beyond "Esc goes back a question and keeps your answers": where it stops, what a changed
  answer drops, that typed text is dropped, and that Esc never leaves a stage.
- Esc with another key counts as Esc alone, and a lone Esc waits 100 ms. Alt with a letter then acts as Esc.
- The wait for the terminal's answer ends after 1 second at most.
- A ground where neither set passes gets one ink with bold and underline, as the `mid` mocks show.
- With an edit open on Review, the theme sample is the last thing to go.
- Left out: a key that copies the sign-in code, a key that reopens a link, number keys for choices, a progress
  bar in the terminal's tab, and first-letter jumps in a list.
- The label column is 17 wide, by the mocks.
- The probe runs in the first task, ahead of the task that builds the query, so that a failed probe stops the
  chain before any query code exists.
- The guard on test titles lists the titles that are gone, where the old one counted changed lines. Two titles
  may be replaced, since their claims end with record 0028.
- The close checklist runs before the Ask task, which isn't where the process puts it.
- The look `mid` is captured with `--ground mid`, since the capture tool has no gray window.
- A tmux probe that ends with no color still holds its row, since the fallback covers it.
