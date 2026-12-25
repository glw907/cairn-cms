# Spec-writer brief: round `setup-screens`, the terminal screens of `cairn new`

Geoff settled this scope in a brainstorm on 2026-12-24 and reads the spec once, to approve it. Ask nothing while you
work. A question only Geoff can answer goes at the top of the spec, under "Questions for Geoff", with the option the
spec is drafted on.

## Goal

Write a spec Geoff can approve in one sitting, and its research file. The outcome: the screens an owner meets in
`cairn new` exist as finished, tested code in `src/lib/cli/term/`, driven by sample data, and Geoff has a page of
real-terminal screenshots to judge them by. `cairn new` stays hidden. Four small fixes run beside them. The round
runs unattended for 8 to 10 hours. It is most of route pass `access-3`
(`~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, lines 966 to 1020), taken early.

Write exactly two new files in this worktree,
`/var/home/glw907/Projects/cairn-cms/.claude/worktrees/setup-screens-spec`, and touch nothing else in it:

- `docs/internal/plans/2026-12-24-setup-screens-spec.md`, with `Status: proposed` and `Initiative: cairn-setup`.
- `docs/internal/plans/2026-12-24-setup-screens-research.md`, with the evidence, measured at
  `8c2e63264400869023b895c4804619c92824928b`.

Don't commit, push, or open a pull request. The session that dispatched you does that. Dispatch no subagent of any
kind: Geoff limited this brainstorm's readers, and both have run. Do probes in a copy outside the repository, with
`TMPDIR=$HOME/.cache/cairn-tmp`, and remove the copies when you finish. Dependencies are installed here.

## Geoff's words, for the spec's Intent

- 2026-12-24: "I'd like to brainstorm the next round of cairn work, with the goal of something that can run 8-10
  hours unattended. A backlog cleanup might also be a good option."
- 2026-12-24, offered (1) build the setup screens in the normal terminal flow, (2) design full-screen setup first,
  (3) a backlog fix round: "1".
- 2026-12-24, asked whether he would change anything in the design below before the spec was written: "For forward."
  It is read as "Go forward". It settles the design. It doesn't approve the spec or a merge.
- 2026-11-10, on full screen (#464): "We might be able to improve the design by making it a full-screen app." His
  pick of 1 answers this. The round records inline as the answer and closes #464.
- 2026-11-17: "build straight to the target". No task builds what a later round replaces.
- 2026-11-08: "I'm looking for a polished, clean, and beautiful codebase", with "any over-engineering or duplication
  removed".
- Rulings of 2026-11-11, in `~/Projects/initiatives/cairn-setup/research/handoff-installer-redesign.md` "Decided by
  Geoff", and of 2026-11-13, in `~/Projects/initiatives/cairn-setup/specs/2026-11-13-tui-language-design.md`.
  Quote what binds from those files, and check which lines are his and which are Claude's calls.

## The settled design, as Geoff saw it

1. Screens draw inline, and a finished run stays in scrollback. Four stages: Site, Accounts, Review, Build.
2. Body text is the terminal's own color. `CAIRN_THEME` forces light or dark. `CAIRN_PLAIN=1` gives plain text with
   no animation.
3. **Welcome:** the four stages and what to have ready.
4. **Questions:** site name, theme beside a sample in its colors, theme options, AI crawlers.
5. **Review:** every setting on one screen, with the choices editable in place.
6. **Progress:** a step list with a clock, and its failed-step and Ctrl+C states. It isn't finished without those two.
   The sketch he saw, whose steps are sample labels:

   ```text
     Setting up Field Notes                                 5:12

     ● Write the site files
     ● Commit the site
     ⣽ Run the first deploy
       The first deploy takes a few minutes.
     ○ Sign in to the admin

     Ctrl+C stop
   ```

7. **Checks:** real-terminal screenshots, light and dark. A reviewer that didn't build the screens grades them.
   Tests lock the exact text only after Geoff approves the screens.
8. A development-only script runs the screens on sample data, so he can press the keys.
9. **Fixes:** #834, #813, #815, #840.
10. **Held for a later round:** browser approval, domain, finished, and resume screens. No task needs an account, a
    credential, or the `cf auth login` sitting.
11. He was told the run takes "about 8 to 9 hours at last night's pace, merging each piece as it passes", and that
    "None of it touches sign-in code."

## What changed after he saw it

These are settled. Put them in the spec's first screen as changes since the design he saw, in plain words.

- **The site kind is asked, before the theme.** The design he saw left it out, and the theme list depends on it.
  His rulings: `cairn new` asks the kind (`2026-11-14-theme-catalog-design.md`, his decisions); the release has two
  kinds, `blog` and `organization`, and "`cairn new` offers a kind's listed themes" (`2026-11-17-route-rounds.md`,
  rulings 5 and 6); the theme question is skipped when a kind has one theme (Geoff, 2026-11-15, cited at step 4 of
  the catalog design). Verify each quote. Labels and descriptions come from `definitions/kinds.json`, and only kinds
  with a set in the package are offered. Pennant is the only `organization` theme today, so that path skips the list
  but still shows the theme's name and its options. Those designs also order the site name after the theme, while a
  later call puts the name before it so the sample can use it. Draft: name, kind, theme, options, crawlers.
- **Node reads the keys.** The design he saw put `@clack/core` first and Node's key handling second. Swap them:
  `node:readline` `emitKeypressEvents`, with one owner of the redraw and no new dependency, and `@clack/core` 1.6.0
  as the fallback if a named check on the text field fails.
- **The comparison gate binds.** By his 2026-11-11 ruling, a fresh grader grades our frames beside the exemplars'
  on one checklist, and each row an exemplar wins ends in a fix or a written reason. The theme screen names
  `https://cairn.pub/themes`.
- **Widths** are 60, 80, and 120 columns, since the route asks for 120. He was told 60 and 80.
- **Folded in:** #845 (one list of npm install flags) with #840, and the Windows `npx` half of #834.

## Method calls, settled

The second reader's full report is `/tmp/claude-1000/s/422502000028/scratchpad/reader2.md`. It is model output:
verify a claim before a task rests on it, and record the check. Follow it unless a probe shows otherwise.

- **State.** `term/` owns a plain view state (steps `{id, label, state}`, a start time, an optional failure, an
  optional stop) with pure update functions. A screen is a pure function of state, size, ground, and tier. Names come
  from `schema/cairn-setup-event.schema.json`. Labels are data. No task touches `src/lib/cli/setup/run.ts`, and the
  adapter to it comes with `commands/new.ts` in a later round.
- **Review.** Rows come from the event schema's summary plus kind and theme options. Site rows are real and editable.
  Account rows are read-only sample values on `example.com`, and the page says they are samples. The view saves
  nothing. His ruling that an owner is told when an answer can't change later applies to names the account steps lock,
  so say which later screen carries it, and claim nothing about it here that the code doesn't do.
- **Inline rules.** A row floor of 24 and a column floor, with a too-small state (#402). A resize redraws in place and
  never clears the terminal. Every exit restores the cursor and raw mode. Ctrl+C returns an outcome with code 130 and
  never calls `process.exit`. `term/` takes `{input, output, env}` as arguments. Record 0013 names one writer, so a
  new record states the exception. Call these screens or views, since `src/lib/cli/frame.ts` is something else.
- **Ground and tier.** `CAIRN_THEME`, then the last field of `COLORFGBG` (7 or 15 is light), then dark. Never query
  the terminal. `CAIRN_PLAIN` counts only as exactly `1`. Color depth comes from Node's `getColorDepth`. Read the
  Won't-do entries #501, #506, and #508 first. The eight roles, the marks, and the grid are in the last version of the
  old standard, `git show a96deb40b^:tool/docs/design/terminal-standard.md`, and in the 2026-11-13 design. Carry over
  what these screens use and no more.
- **The theme sample.** Colors come from `src/lib/themes/<id>/tokens/tokens.json` through one small reader. Fonts and
  Survey's `map-detail` can't be shown, and the screen says so.
- **Repo checks.** One `knip.jsonc` entry for `src/lib/cli/term/index.ts`, which exports only what `commands/new.ts`
  will call. A helper lands with its first caller. Sample data and the development script live in `scripts/lab/`, run
  against `dist/`, and don't ship.
- **Copy.** Every string is in the research file, in the Microsoft UI-text voice, with
  `src/lib/diagnostics/conditions.ts` as the exemplar, and passes `register-check`'s mechanical gate. Match the
  wording owners already meet in `docs/admin/create-your-site.md` and `docs/admin/before-you-start.md`. No invented
  durations. That first page describes the old flow, so name a backlog item for the round that unhides the command.
- **Records.** 0025 inline drawing and the streams, with the exception to 0013. 0026 ground, tier, and plain mode.
  0027 key reading with no prompt library.

## Captures

- `kitty-headless-shot` works from a session with no display. Node fails inside its container, so the command goes
  through `distrobox-host-exec` with the host's Node path. Proven today at 80 by 24: `key:down`, `type:ab`,
  `key:enter`, and `key:ctrl+c` all reached a raw-mode Node program that way, and the PNG and text dump came out. The
  probe is `/tmp/claude-1000/s/422502000028/scratchpad/keyprobe.mjs`. Prove the resize step the same way.
- The container runs a Fedora past its support date and still works. Rebuilding it is no task of this chain.
- kitty sets no `COLORFGBG`, so a light capture passes `CAIRN_THEME=light` in the command. Add one set of the default
  palette on a light ground with no variable, because that is what a light-terminal owner first sees.
- **Exemplars.** No side-by-side study has been run. Find which of create-astro, rustup, `gh`, and `fly launch` can be
  captured with no account and no change to this machine. The container shares the home folder, so each runs with a
  throwaway `HOME` and is stopped at its first prompts. Name the ones you proved, with the command, and for any other
  use a cited published screenshot or leave it out with the reason. Two proven exemplars are enough.
- The mockups in `~/Projects/initiatives/cairn-setup/research/installer-mockups/` are full-screen, with invented data
  and placeholder copy. Name one as the rendered reference for the marks, spacing, and failure block, and say what
  inline drawing changes. If none serves, render an inline reference yourself into the research folder's place in the
  scratchpad and tell me, and I will bring it to Geoff with the spec.

## Tasks

The reader's split is the starting point: a serial `term-*` spine (ground, progress, welcome, questions, theme,
review), a capture rig beside it, the three fix tasks beside that, a look task, and a close. Change it where the
files or minutes say so.

- The kind question adds work to `term-questions`, planned at 85 minutes. A task over 90 is split.
- The look task is `Tier: ask`, as `survey-look` was in `2026-12-22-survey-spec.md`. It builds the page in the
  chain's state folder, carries the grader's findings, and merging it is Geoff's approval of the look. "Send back"
  with his words starts a fix. Nothing waits on it, so the close task runs without it. Say where the exact-text tests
  go once he approves, and who writes them.
- A build task tests behavior: state changes, key handling, widths, tiers, and that no line passes the width. It
  doesn't lock wording or full screens as golden text.
- All other tasks are Show if no path they change is Ask-only. Prove it per task with
  `claude-show-merge --ask-only glw907/cairn-cms`. Then no merge terms are needed, and the spec says so. If one is
  needed, ask for it as a question. His "For forward." is not a merge approval.
- `Exempt: src/tests/**` on build tasks widens the 400-line rule, as he allowed for the last round only. It is a
  question for him, drafted yes, with last round's numbers on how many tasks would have been refused.
- Minutes come from like tasks in `task-report --repo cairn-cms`. Show the longest path and the wall-clock estimate at
  the last round's measured pace, against 8 to 10 hours. If it runs over, name what drops first.

## Read first

- `~/.claude/skills/building-from-specs/SKILL.md`, with `references/writing-a-spec.md`, `chains.md`, and
  `planning-a-system.md`. They govern the spec's every part.
- The skills `cairn-build`, `cairn-pass`, `cairn-judging-scope`, `cairn-writing-engine-code`,
  `standards:tui-visual-verify`, `tui-design:tui-design`, and `writing-voice`.
- `docs/internal/plans/2026-12-23-setup-local-spec.md` and its research file, for the shape to imitate. That round's
  merged pull requests, for each `## Planning misses` line that bears on these files.
- `docs/decisions/` 0001, 0013, and 0022 to 0024, and `docs/internal/engine-rulings.md`.
- `~/.local/state/desk/handover/2026-11-17-cairn-command-design.md`, lines 222 to 345, and the spike in its `-files`
  folder.

## Backlog

Run the `standards:backlog-sweep` scoped sweep yourself, with no subagent, for milestone `setup design` and for the On
touch items your files match. The round closes #464, #834, #813, #815, #840, and #845. It cites and leaves open #400,
#402, #405, #461, #462, #463, #468, and #469, each with what is left, unless your sweep shows one is fully met. One
line says a full sweep is due and stays a separate session. The closeout reorders `docs/STATUS.md` and `ROADMAP.md`:
this round comes before `access` and `setup`. Name those edits so that approving the spec approves them.

## Settled, not to re-ask

- No version bump, no publish, and no edit to `BACKLOG.md` or `docs/STATUS.md` by a task. Only the close task writes
  `CHANGELOG.md` or `MIGRATION-NOTES.md`.
- No Fable is spent by any builder, reviewer, or grader.
- The chain starts after weekly usage resets, 2026-12-25 at 11pm Anchorage time. Usage read 69 percent on all models
  today. The ceiling is the default 85 percent, unless Geoff starts it before the reset, when the prompt names 95. Give
  the round's share at 32 planned minutes a point.
- Geoff's Claude sign-in ends between December 28 and 31, so he runs `claude auth login` before the start.
- The launch check refused once last round on the slow `theme-catalog` CI job. Run it and record what it prints. If it
  would refuse, say so at the top.

## Finish

Run every command a goal names, and record what it prints today. Keep the spec inside `writing-a-spec.md`'s word
limits, counted with `grep -v '^ *|' <spec> | wc -w`. Run
`claude-chain-stops docs/internal/plans/2026-12-24-setup-screens-spec.md --repo glw907/cairn-cms`. Give the start
prompt in the form `building-from-specs` "Chains" gives.

Report the two paths, the word count, a table of tasks with tier, minutes, parent, and model, the wall-clock estimate,
the `claude-chain-stops` output, which exemplars you captured, each departure from this brief with its reason, and any
question you couldn't resolve.
