# Spec-writer brief: round `survey`, cairn's third house theme

Geoff settled this scope in a brainstorm on 2026-12-22 and has gone for the night. Ask nothing. The round's chain
starts tonight from the spec you write, so a question only he can answer takes a drafted option and is listed for the
sitting. Nothing in this brief may widen what he approved.

## Goal

Write two new files in this worktree (`.claude/worktrees/survey-spec`) and touch nothing else:

- `docs/internal/plans/2026-12-22-survey-spec.md`, with `Status: proposed`
- `docs/internal/plans/2026-12-22-survey-research.md`, the evidence, measured at the full SHA of `origin/main` when you start

Don't commit, push, open a pull request, start a session, or dispatch an agent. The dispatching session does those after
its readers run. `~/.claude/skills/building-from-specs/references/writing-a-spec.md` governs every part of the spec,
its word limits included (600 words plus 300 a task, outside the tables). Imitate the shape of
`2026-12-17-cf-spec.md` and `2026-12-20-site-cmds-spec.md`.

## Geoff's words, for the Intent and the approval (all 2026-12-22 unless dated)

- "I'd like to continue the process towards the beta release of cairn. Is there any work we can do while the site-cmds-chain is running?"
- He picked Survey from three rounds ("1"), then home page A ("1").
- Shown the design below and asked for changes: "No, you can write it up and start the chain. The goal is an uninterupted overnight run."
- 2026-12-20: "The beta happens when we have a tool ready to take on my first production site." That site is 907.life, on Survey.

He was told: "One stop for you: merging a theme publishes its demo automatically. I'd build Survey on a branch and show
you its pages beside the mockups. Nothing goes public until you approve." That sentence binds the whole design.

## The design he approved

- `src/lib/themes/survey/`, matching the approved screens at 320, 390, 768, 1440, and 2560, light and dark, with home page A.
- Two options: map detail (`survey-sheet` default, `trace`) and ink (`water-blue` default, `revision-purple`).
- A public demo at `demo-survey.cairn.pub`.
- A weekly check that warns when Survey's source colors change after the theme was built.
- The #412 fix in the tokens build.
- Home headline: the site's description becomes the large headline, with no second line under it. The home data holds only
  the site's name and description (`src/lib/stock/home.ts`, `HomeArchiveData`).
- Waymark's hard-coded "Notes, stacked one stone at a time." is a backlog bug, filed in the closeout and not fixed here.
- Not in this round: Survey as a `cairn new` choice (round `setup`), and Survey's search, contact, and events views (the
  rounds that build those features). Route acceptance item 5 moves to `setup`.
- About ten tasks.

The look comes from `~/Projects/initiatives/theme-garden/specs/2026-11-09-theme-garden-3-survey-design.md` and
`~/Projects/initiatives/theme-garden/reference/g3/`. Its rulings and token calls stand. These facts in it are stale:
`themes/survey/`, `components/`, the `test.yml` step, and `templates/catalog.json` are gone; the color modes are named
`light` and `dark` (record 0009), not `survey` and `survey-dark`; and a theme now draws its own views. The route's
acceptance is lines 1084 to 1115 of `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`; re-measure each item.

## How it runs overnight

A child launches only after its parent merges, and only Show tasks merge with nobody there. Files under
`src/lib/themes/survey/` change `scripts/checks/api-surface.md`, which is Ask-only, and a merge that touches that folder
publishes the demo. A pull request that touches it deploys to public proving addresses (`catalog.yml`), which would
break what Geoff was told. So:

1. **Ordinary Show tasks on `main`** for work that touches no Ask-only path and no theme folder. #412 is one. Its done items
   include that `git diff --name-only <base>...HEAD -- src/lib/themes` prints nothing: pin the fix to how `tokens.css`
   writes a token that an option also sets, since changing the option selector would rewrite Pennant's five option sheets
   and republish Pennant's live demo.
2. **Scratch tasks.** The theme grows on `survey-scratch-<k>` branches, one per task, since a session pushes only a branch it
   created. Each starts from the previous one, merged with `origin/main`. **No scratch branch ever has a pull request, not
   even a draft**: that is what keeps the proving deploy from running. Its proof comes from the repo's local gate and from
   `e2e.yml`, which has a `workflow_dispatch` trigger and runs on `--ref`. `test.yml` and `design.yml` have none, so say
   which local commands cover what they run. Each task's own pull request merges one proof file, `Tier: show`, and touches
   nothing else.
3. **The proof commit comes before the review.** `claude-show-merge` needs `reviewedSha` to equal the proof pull request's
   own head. So the proof file, naming the scratch SHA, is committed first, and one reviewer then reads that head together
   with the scratch range. Read `~/.local/bin/claude-show-merge` whole before you write these rows, and check every one
   of its checks against a proof pull request.
4. **`survey-look`, Ask, ends the night.** It gathers renders of every approved screen beside its mockup, at each width and mode
   and for both options, into one page Geoff opens in a browser, and lists each open grader finding. Merging its proof
   file is his approval of the look. It publishes nothing. Settle where the page lives and how it is made, with the
   images out of the repo.
5. **`survey-land`, Ask, after it.** It lands the last scratch branch whole with the drift workflow, the `e2e.yml` regenerate
   list, the `api-surface.md` and other `scripts/checks/**` rows, and the demo's account steps under `## Before merge`.
   `docs/internal/theme-catalog.md` "Add a new theme's demo Worker and token scope" says an interactive maintainer
   session does those steps, never an agent or CI. Its pull request is the first to run the proving deploy, after his
   approval. Name both stops in `Stops:` and nothing else.

Write no `## Merge terms`. Geoff's words name no Ask merge. No task waits on `site-ci`, which waits for Geoff. Hold only
for what a file overlap needs, and check whether that includes `update-files` (#461, building now). Usage stops at the
default 85 percent.

What has stopped Show merges, from the script's record: over 400 changed lines, a path outside the `Files:` globs
(`BACKLOG.md` five times), `unmet` above 0, and a `## For Geoff` heading. Write rows a night can meet honestly. A
grading row records each verdict and lists each open finding for `survey-look`, with a cap on grader rounds. It
never claims a pass it didn't get, and an open STRUCTURAL finding shows in the look page. Don't hide a failure to keep the
chain moving: a broken build, a red check, or a missing view leaves its row unmet and stops the chain.

## What the readers found, to verify and settle

- **Trace is the least-proven point, so its probe goes first among the scratch tasks.** Option sheets are built from tokens
  only (`scripts/theme/build-tokens.mjs:411`), so hiding the triangles and turning dashed rules solid must work through tokens.
  No theme has two options yet. Probe it on a throwaway copy before you write the task.
- **References.** The mockups are composite pages. `home.html` also holds the declined B, `inks.html` is no screen, only 1440
  renders exist, and columns are capped. Name each reference by file, selector, width, and mode. 768 and 2560 have no
  reference and follow the same rules.
- **Current-page underline.** No data says which menu item owns posts (`waymark/SiteHeader.svelte:67`). Build the nearest form.
- **Shapes with no mockup.** A site with a `home` page, the tag filter, an empty description, and the `cards` directive. Draft each
  in Survey's language and list it as a call.
- **Directives.** The alert's run-in title, the callout's icon, and the video's caption row differ from stock markup. Check that
  `directives/renderers.ts` reaches each.
- **Outside the folder.** Trace every `git grep -il pennant origin/main` hit to a task or a dismissal, among them the `THEMES`
  set (`src/lib/scaffold/shell.ts`), a fourth Playwright server, `scaffold-exceptions.json`, the scaffold and CLI tests, and
  `theme-directory.md`.
- **Fonts.** The limit is 400 KB (`scripts/theme/check-rules.mjs`). Re-measure the pairing and read each package's license.
- **Baselines.** Only the `update_snapshots` dispatch writes them, from the branch's own `e2e.yml`, and it commits to the
  dispatched branch. Put them after grading. Check the e2e job's time against its limit with a fourth server.
- **Minutes.** Round `themes` planned 60 to 90 minutes a task and its moves took 104 to 227. Plan no task past 75, and
  read the measured minutes in #374 to #391.

## Read first

`building-from-specs` with `writing-a-spec.md`, `planning-a-system.md`, `chains.md`, and `launching.md`. The skills
`cairn-build`, `cairn-judging-scope`, `cairn-following-public-design`, `standards:visual-fidelity`, and `survey`. Every
accepted record in `docs/decisions/`. `docs/internal/theme-catalog.md`. The two packaged themes, `scripts/theme/`,
`scripts/catalog/`, and the theme schemas. `BACKLOG.md`'s "theme rounds" milestone, for the scoped sweep.

Run `cairn-build`'s setup command at this worktree's root before any probe. Run every check that can run today and quote
what it prints. Probe on temporary copies, remove them, and leave this worktree clean apart from your two files.

## Return

The two paths; the task table (name, tier, minutes, parent, hold); the total minutes and how much of it one night covers;
each call you made that Geoff could disagree with; and anything in this brief that the code contradicts.
