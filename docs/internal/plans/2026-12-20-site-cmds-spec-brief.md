# Spec-writer brief: round `site-cmds` of the approved route

Geoff settled this brief's scope in a brainstorm on 2026-12-20 and will read the result at his next sitting. Nobody
is at the terminal while you work, so ask nothing. Each question only Geoff can answer goes at the top of the
spec, as described under "Questions for Geoff".

## Goal

Write route round 10, `site-cmds`, as a spec Geoff can approve in one sitting, and its research file. The source is
"Round 10: `site-cmds`" in `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, lines 829 to
874. Its outcome: "A site can list its pages, take one over, see what changed, give it back, and update." It has
two passes:

- `site-cmds-1` (`ordinary`, 404 design minutes): `cairn pages`, `take-over`, `changes`, and `give-back`, for a
  page and for a named part, with the saved copy under `.cairn-stock/`.
- `site-cmds-2` (`ordinary`, 334 minutes): `cairn update`. It checks for a clean tree, installs the new version,
  runs the type and record checks, restores the old install on failure, and prints a plain report. It writes
  shells for added routes, rewrites an untouched shell or generated file whose stock text changed, removes the
  untouched shell of a route the new version dropped, and leaves every edited file alone, naming it.

Re-cut them into tasks under the 90-minute cap, by
`~/.claude/skills/building-from-specs/references/writing-a-spec.md`, which governs every part of the spec. The
route's nine acceptance items are the round's goal; re-measure each.

Geoff asked for this round on 2026-12-20: "I'd like to continue the progress towards the cairn beta release with
an 8-12 hour unattended run once cf-chain is complete." Then: "The chain can be longer if it's organized and
productive." And on what the beta is: "The beta happens when we have a tool ready to take on my first production
site." Quote those three in the spec's Intent. So don't trim the round to fit a night. Order it so every merged
task leaves `main` whole and useful, and so the chain stops for him as rarely as the files allow.

Write exactly two new files in this worktree (`.claude/worktrees/site-cmds-spec`), and touch nothing else:

- `docs/internal/plans/2026-12-20-site-cmds-spec.md`, with `Status: proposed`.
- `docs/internal/plans/2026-12-20-site-cmds-research.md`, holding the evidence, measured at the full SHA of
  `origin/main` when you start.

Do not commit, push, or open a pull request. The session that dispatched you does that after its readers run.

## The round before this one is still building

Round `cf` (`docs/internal/plans/2026-12-17-cf-spec.md`) is building as a chain from the tab `cf-chain`. At
`380a6d4f7`, `cf-switch` has merged and `cf-seed` is open as #443. Still to come: `cf-seed`, `cf-doctor`,
`cf-signin`, `cf-evals`, `cf-docs-admin`, `cf-docs-skills`, `cf-catalog`, `cf-guard`, and `cf-final`. Several
write files this round reads or edits: `cf-doctor` edits `src/lib/cli/doctor/**` and
`src/lib/cli/commands/doctor.ts`; `cf-final` edits `package.json`, `package-lock.json`, and `scripts/checks/**`;
`cf-docs-skills` edits `skills/**`; `cf-seed` and `cf-signin` edit `src/lib/vite/**`.

So design against the state the cf spec promises at its close, and measure against `main` as it stands:

- Read each remaining cf task's `Files:`, rows, and goal, and write down in the research file what it leaves
  behind that this round reads: `siteFiles` and the kind of each file it returns, `shellFor` and `shellPaths`,
  the `./scaffold` exports and their tiers, the generated files, and the `cairn` frame and its commands.
- A "Today" figure that a cf task changes is written as that spec does it: "after `<task>`", re-measured at
  `<base>`, with both figures quoted.
- Give the spec start conditions that the launching session checks against `origin/main`, in the form of the cf
  spec's "Launch" section and its research section 8. Round `cf` has closed when `cf-final` and `cf-guard` have
  both merged: `cf-final` holds for `cf-doctor`, but its row 1 lets `cf-guard` still be open. Each condition
  names its command, and a difference holds the launch for an amendment from Geoff.
- Read the merged cf pull requests' `## Planning misses` and `## Findings outside the task` as they land
  (`gh pr list --repo glw907/cairn-cms --state merged --search "head:worktree-cf-"`), and round `command`'s
  (`--search "head:worktree-command-"`). Trace each `[file-list]` miss into this spec's file lists and `Parent:` lines.
- Give every row that names an export a launch check that imports it from the built package.

## Read first

- `~/.claude/skills/building-from-specs/SKILL.md` and its `references/writing-a-spec.md`,
  `references/chains.md`, and `references/planning-a-system.md`.
- The `cairn-build` skill (gate, risk classes, review checklists by path, close checklist), the
  `cairn-judging-scope` skill, and the `cairn-writing-engine-code` skill.
- The route's "How the route runs", "Rulings", "Standing answers", "Shared assumptions", "Why this order",
  "Leftovers", "Backlog", and rounds 10, 11, 14, and 16. Round `features` reuses the shell writer `cairn update` builds for `cairn add`,
  round `setup`'s `cairn new` keeps `.cairn-stock/index.json` current, and `release-2`'s guide walks these four
  commands, so leave each the seam it needs.
- The route target, `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-target.md`, sections "The update
  model", "What a made site contains", "The seam between the command and the engine", and "The `cairn` command".
- The site update hand-over, `~/.local/state/desk/handover/2026-11-17-site-update-design.md`, and the route's
  planner prompts, `~/Projects/initiatives/theme-garden/plans/2026-11-17-route-site-cmds-{1,2}-planner-prompt.txt`.
  Those prompts were written for the retired conductor process: take their facts, never their process.
- `docs/internal/plans/2026-12-15-command-spec.md` and `docs/internal/plans/2026-12-17-cf-spec.md`: the shape to
  imitate, section for section, including the "Every task" guards, the `Rulings` or questions, the `Stops:` line,
  "Departures", "Records", "Launch", and the closeout.
- `docs/decisions/`, every accepted record. 0008, 0010, 0011, 0013, 0014, and 0015 bear most directly on this
  round.
- `docs/internal/engine-rulings.md` (`grep '^## '` is its index): `stock-published-paths`,
  `scaffold-published-entry`, `scaffold-cloudflare-config`, and the entries on the command.
- The memory notes on a no-debt engine and on rebuilding sites, in
  `~/.claude/projects/-var-home-glw907-Projects-cairn-cms/memory/`.

## Verify before designing

Run `cairn-build`'s setup command at this worktree's root before any probe. Nothing has been installed here.

The route is dated 2026-11-17, so its "Today" lines are stale, and it predates the cf move and round `command`'s
re-cut. Re-measure each acceptance item against `main` and quote both figures. Seen on 2026-12-20 at `380a6d4f7`:

- `src/lib/cli/` holds `bin.ts`, `command.ts`, `frame.ts`, `root-help.ts`, `commands/` (`audit`, `doctor`,
  `guidance`, `help`, `manifest`), `doctor/`, and `report/`. There is no `site/` folder.
- No file under `src/lib`, `scripts`, or `examples/showcase` names `.cairn-stock`.
- `schema/` still holds `cairn-adopt-list.schema.json` and `cairn-sites-list.schema.json`, though route ruling 2
  dropped `cairn adopt` and `cairn sites`. Give each a verdict, and say which task removes them if they go.
- `siteFiles` returns `cloudflare.config.ts` as an owner's file (`src/lib/scaffold/site-files.ts:86`), so `update`
  never rewrites it. Route item 8 names `vite.config.ts` and a workflow file as generated files. Check that both are
  `generated` in `siteFiles` today, and restate the item if either isn't.
- The target says take-over copies views and parts, never server code, and that a named part is passed to a stock
  view as a typed `parts` prop with a stock fallback. Find whether the stock views take `parts` today. If none
  does, named-part take-over pulls `src/lib/stock/**` and `src/lib/themes/**` into a round whose route file
  lists hold neither. Then it is a question for Geoff with a drafted option (see "Questions for Geoff"), and not
  your scope call. Draft the option the `cairn-judging-scope` skill and the target support, and name the other.
- The target rests take-over's safety on a check that every relative import in a view or a part resolves to a
  published path. Find that check, or say which task adds it.
- Items 3, 4, 5, 7, 8, and 9 need a second packed version of the package, and item 3 runs with the network denied.
  Say how a test builds and installs two versions offline (`npm pack` tarballs, a local registry, or another
  way), label the mechanism per `writing-a-spec.md`, and probe it on a temporary copy of the showcase before a task
  rests on it. Work from a worktree set up by `cairn-build`'s setup command, since an unbuilt worktree's showcase
  resolves the main checkout's engine. This is likely the least-proven point, so its task goes first.
- Record 0011 gives every file `siteFiles` returns one of three kinds, and a check holds the showcase equal to
  `siteFiles` apart from `examples/showcase/scaffold-exceptions.json`. Say whether `.cairn-stock/index.json` and
  the pristine copies are `siteFiles` rows, whether the showcase commits an index, and how that check treats the
  folder.
- Say whether a formatter run (the site's Prettier, or a save in an editor) over an untouched shell changes its
  hash, so that `update` would then treat it as edited. Probe it on one shell and decide what is hashed.
- `cairn update` runs an install and the site's type check. Measure how long each takes on a copy of the
  showcase, since that sets the tests' time and the tasks' minutes. Say where the command starts a child process,
  given the `CLI_ONLY` import rule in `eslint.config.js:68`, which keeps `node:child_process` inside `cli/`.
- Take-over rewrites a view's relative imports to the package's published paths. Find the published paths a
  `.svelte` view under `src/lib/themes` and `src/lib/stock` imports today, and probe one rewrite end to end.

## Backlog

Run the `standards:backlog-sweep` scoped sweep for milestone `setup design` and the On touch items your file list
matches. The route's "Backlog" section folds no item into `site-cmds` by number. Check each `setup design` item against the live files
and say plainly which part this round takes and which waits for `features`, `access`, `setup`, or `release`.

## Settled, not to re-ask

- Route rulings 1 to 9. Ruling 1 names the commands: `cairn pages`, `cairn take-over <page>`,
  `cairn changes <page>`, and `cairn give-back <page>`. Ruling 7: this round launches only after round `cf` has
  closed, and no task of it builds beside a cf task.
- The target's update model: the hash index in `.cairn-stock/index.json` as the test of an untouched file, the
  pristine copy under `.cairn-stock/`, `changes` working from that copy with no network, `give-back` refusing an
  edited copy unless `--force`, and `update` rewriting what nobody edited and naming what somebody did.
- The 90-minute cap per task, and the chain mechanics in `chains.md`.
- No version bump and no publish. No task writes `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, or
  `docs/STATUS.md`; each pull request carries `## Changelog` and `## Findings outside the task`, and a closeout
  pull request writes them.
- Usage ceiling: 95 percent of `Current week (all models)`, as round `cf` set it. No Fable is spent by any builder,
  reviewer, or reader.
- No credential, keyring, Cloudflare, or GitHub call enters this round; those are round `access`. A test that
  needs the registry uses the offline mechanism above.

## Flag in the tiers and the `Stops:` line

- `claude-show-merge --ask-only glw907/cairn-cms` lists the Ask-only globs; `scripts/checks/**`, `.github/**`,
  `.claude/**`, and `wrangler.*` are among them. Mark `Tier: show` wherever a task's files stay outside that list,
  and say why each Ask task is Ask. Where a task touches an Ask-only path for one small row, such as a gate-table
  entry, consider moving that row into a task that is Ask for other reasons, so fewer tasks stop the chain.
- Plan for no held file. If a task must edit one, put it last in its branch of the chain and say why.
- `CLAUDE.md` asks that a change to public behavior edit its docs pages in the same pull request, checked by
  `npm run check:docs-gate`, and the route leaves the update-model guide to `release-2`. Say which docs edits ride
  which task, and how a task that leaves one for `release-2` still passes that gate.
- Each new command's `--help` text is written from the target's command table, not recorded from the build's own
  output. Put the texts in the research file, and run them through `register-check` before the spec goes to Geoff.
- The four commands and `update` are new public surface. Give each export its tier tag, and say whether any
  change breaks a published seam. If one does, the task carries the `Consumers must:` line its `## Changelog`
  needs, and the closeout its migration note.

## Questions for Geoff

Put a short "Questions for Geoff" section right after the opening paragraph, most important first. Each question
gives the option the spec is drafted on, so his yes approves the spec as written, and the option passed over.
Include whether he gives an advance "Merge" for the Ask tasks, as he did for rounds `themes`, `made-site`,
`command`, and `cf`; quote his rulings from the command spec's `## Rulings` and the cf spec's Question 3. Draft on
an advance "Merge" for every Ask task that touches no held file and no sign-in path, including a Show task whose
diff passes 400 lines. If named-part take-over needs a `parts` prop the stock views don't take today, ask
whether this round adds it, drafted on the option "Verify before designing" leads you to. Ask nothing the route, a
ruling, or the code answers.

## Models and size

You are Opus at high. Measure task minutes with `task-report` from like tasks in rounds `command` and `cf`, not
from the route's design minutes. Keep the spec within `writing-a-spec.md`'s word limits, checked with
`grep -v '^ *|' spec.md | wc -w`. When you finish, report the two paths, the word count, the task count with tiers,
the `Stops:` line, the "after" figures and the launch checks, and any question you could not resolve.
