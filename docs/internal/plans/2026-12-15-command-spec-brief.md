# Spec-writer brief: round `command` of the approved route

Geoff settled this brief's scope in a brainstorm on 2026-12-15 and will read the result at his next sitting. Nobody
is at the terminal while you work, so ask nothing. Each question only Geoff can answer goes at the top of the
spec, as described under "Questions for Geoff".

## Goal

Write route round 9, `command`, as a spec Geoff can approve in one sitting, and its research file. The source is
"Round 9: `command`" in `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, lines 794 to 828.
Its outcome: "The package has one bin, `cairn`, with its frame and its first real command." It has two passes:

- `command-1` (`ordinary`, 326 design minutes): `src/lib/cli` holds `bin.ts`, `commands/`, and `report/`;
  arguments parse with `parseArgs`; `audit`, `guidance`, and `manifest` become subcommands, and their three bins
  and hand-written parsers go; `cairn help agents` prints the agent contract; one ESLint rule keeps `cli/`,
  `node:http`, `node:child_process`, and the keyring out of every other folder.
- `command-2` (`runner`, 352 minutes): `cairn doctor` runs its local checks on the site's real config, evaluated
  through Vite; `site-facts.json` and its writer and readers go; the check ids the docs cite derive from the
  check modules.

Re-cut them into tasks under the 90-minute cap, by
`~/.claude/skills/building-from-specs/references/writing-a-spec.md`, which governs every part of the spec. The
route's five acceptance items are the round's goal; re-measure each.

Write exactly two new files in this worktree (`.claude/worktrees/command-spec`), and touch nothing else:

- `docs/internal/plans/2026-12-15-command-spec.md`, with `Status: proposed`.
- `docs/internal/plans/2026-12-15-command-research.md`, holding the evidence, measured at the full SHA of
  `origin/main` when you start.

Do not commit, push, or open a pull request. The session that dispatched you does that after its readers run.

## The round before this one is still building

Round `made-site` (`docs/internal/plans/2026-12-13-made-site-spec.md`) is approved, and its launch amendment is
open as PR #393. Its chain launches once Geoff merges that, so it will be building while you write, and none of
its eleven tasks has merged when you start. Several write files this round reads:
`src/lib/scaffold/**` (`siteFiles`, `wranglerConfig`, and the published `./scaffold` entry), `package.json`,
`scripts/checks/**`, `scripts/build/**`, and the showcase's `wrangler.jsonc` and `migrations/`. The route's
"The command comes after the site it makes" says why this round follows it: `doctor` reads `scaffold`.

So design against the state the `made-site` spec promises at its close, and measure against `main` as it stands:

- Read each `made-site` task's `Files:`, rows, and goal, and write down in the research file what it leaves
  behind that this round reads: the `./scaffold` exports and their tiers, `wranglerConfig`'s inputs, the
  package's `migrations/` and `sets/` in `files`, `scaffold-exceptions.json`, `write-site.mjs`, and what
  `made-site-delete` removes from `scripts/` and the showcase.
- A "Today" figure that a `made-site` task changes is written as that spec does it: "after `<task>`", re-measured
  at `<base>`, with both figures quoted.
- Give the spec start conditions that the launching session checks against `origin/main`, in the form of the
  `made-site` spec's "Launch" section and its research section 14. Round `made-site` has closed when its closeout
  pull request has merged, not only its last task. Each condition names its command, and a difference holds the
  launch for an amendment from Geoff.
- Read the merged `made-site` pull requests' `## Planning misses` and `## Findings outside the task` as they land
  (`gh pr list --repo glw907/cairn-cms --state merged --search "head:worktree-made-site-"`), and round `themes`'s
  (#374 to #391). Trace each `[file-list]` miss into this spec's file lists and `Parent:` lines.
- `made-site`'s launch read found its spec named a route table that `main` does not export (PR #393). Give every
  row that names an export a launch check that imports it from the built package.

## Read first

- `~/.claude/skills/building-from-specs/SKILL.md` and its `references/writing-a-spec.md`,
  `references/chains.md`, and `references/planning-a-system.md`.
- The `cairn-build` skill (gate, risk classes, review checklists by path, close checklist), the
  `cairn-judging-scope` skill, and the `cairn-writing-engine-code` skill.
- The route's "How the route runs", "Rulings", "Standing answers", "Shared assumptions", "Why this order", and
  rounds 8 to 10 and 13 (`site-cmds` and `access` build on `command`, so leave them the seams they need). The route
  target, `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-target.md`, sections "The seam between the
  command and the engine", "The `cairn` command", "Layers in dependency order", and "Checks and their runner".
- The command's design hand-over, `~/.local/state/desk/handover/2026-11-17-cairn-command-design.md`, and the
  route's two planner prompts, `~/Projects/initiatives/theme-garden/plans/2026-11-17-route-command-{1,2}-planner-prompt.txt`.
  Those prompts were written for the retired conductor process: take their facts, never their process.
- `docs/internal/plans/2026-12-13-made-site-spec.md`: the shape to imitate, section for section, including its
  "Every task" guards, its `Rulings`, its `Stops:` line, its "Departures", "Records", "Launch", and closeout
  section.
- `docs/decisions/` (every accepted record; 0011 and 0012 land with `made-site`, so read them from their pull
  requests if they are not on `main`), and record 0003 on errors, which a command's failures follow.
- `docs/internal/engine-rulings.md` (`grep '^## '` is its index): the entries on the command, published paths,
  `doctor`, the audit, and guidance.
- The memory notes on a no-debt engine and on rebuilding sites, in
  `~/.claude/projects/-var-home-glw907-Projects-cairn-cms/memory/`.

## Verify before designing

The route is dated 2026-11-17, so its "Today" lines are stale. Re-measure each acceptance item against `main` and
quote both figures. Seen on 2026-12-15 at `889575e64`:

- `package.json` `bin` lists `cairn-manifest cairn-audit cairn-guidance`; the route expects `cairn`.
- `src/lib/cli` does not exist.
- `grep -c "no-restricted-imports" eslint.config.js` prints 0.
- The route's item 3 command, `grep -rl "site-facts" src/lib scripts examples skills docs .claude`, printed 87,
  most of them copies under `.claude/worktrees/`. `git grep -l "site-facts" origin/main -- src/lib scripts
  examples skills docs .claude` printed 24, and 17 with `':!docs/internal' ':!docs/decisions'` added. The route
  counted 8 under the first three folders and 7 under `skills`, `docs`, and `.claude`. Restate item 3 as a
  `git grep` with its excludes named, list every hit, and say which task changes or dismisses it.
- `schema/cairn-doctor.schema.json` exists, and `fix` is optional on every check (#550).
- Find what each of the three bins does today, where its parser lives, and who runs it: `package.json` scripts,
  CI workflows, the showcase, the packaged skills, and the docs. Check `npm pack --dry-run` for the bin targets.
- Say what "evaluated through Vite" means for `doctor`, which mechanism loads the site's config, and label it per
  `writing-a-spec.md`. Probe it on the showcase before a task rests on it, from a worktree set up by `cairn-build`'s
  setup command, since an unbuilt worktree's showcase resolves the main checkout's engine.
- The route target says the agent contract is `docs/admin/set-up-with-an-agent.md`, shipped in the package. Check
  that `files` ships it, and say what `cairn help agents` prints from it.

## Backlog

Run the `standards:backlog-sweep` scoped sweep for milestone `setup design` and the On touch items your file list
matches. The route folds #550, #407, and #302 (the `doctor` half) into this round. #407 now sits under `## Won't
do` in `BACKLOG.md`, so say what that means for `cairn help agents`. Check #302, #549, #553, and #560 against the
live files and give each a verdict, saying plainly which part this round takes and which waits for `site-cmds`,
`access`, `setup`, or `release`.

## Settled, not to re-ask

- Route rulings 1 to 9, the route's order over the backlog's milestone order, and ruling 7: this round launches
  only after round `made-site` has closed, and no task of it builds beside a `made-site` task.
- The 90-minute cap per task, and the chain mechanics in `chains.md`.
- No version bump and no publish. No task writes `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, or
  `docs/STATUS.md`; each pull request carries `## Changelog` and `## Findings outside the task`, and a closeout
  pull request writes them.
- Usage ceiling: 95 percent of `Current week (all models)` (Geoff, 2026-12-10). No Fable is spent by any builder,
  reviewer, or reader.
- No credential, keyring, Cloudflare, or GitHub call enters this round; those are round `access`. The ESLint rule
  only reserves the places they will live.
- The Go tool is rewritten in TypeScript, not ported: the route target's "Reuse or rewrite, part by part" gives
  it "Rewrite as about 11,500 lines of TypeScript", and the three bins' parsers "Rewrite on `parseArgs`". The
  hand-over's size table is the estimate. `doctor` takes no credentials (the target's command table), and the
  keyring and provider clients arrive in round `access`.

## Flag in the tiers and the `Stops:` line

- `claude-show-merge --ask-only glw907/cairn-cms` lists the Ask-only globs; `scripts/checks/**`, `.github/**`, and
  `.claude/**` are among them. Mark `Tier: show` wherever a task's files stay outside that list, and say why each
  Ask task is Ask.
- Removing three bins and their parsers is a breaking change to the package's published commands. Each task that
  removes one carries the `Consumers must:` line its `## Changelog` needs, and the closeout's migration note.
- Any edit under `.github/**` goes in its pull request as exact text under `## Before merge`.
- `CLAUDE.md` asks that a change to public behavior edit its docs pages in the same pull request, checked by
  `npm run check:docs-gate`, and the route leaves the command's docs to `release-1`. Say which docs edits ride
  which task, and how a task that leaves one for `release-1` still passes that gate.
- The `--help` test (acceptance item 5) must hold help texts written from the target's command table, not
  recorded from the build's own output. Put the texts in the research file, and run them through
  `register-check` before the spec goes to Geoff.

## Questions for Geoff

Put a short "Questions for Geoff" section right after the opening paragraph, most important first. Each question
gives the option the spec is drafted on, so his yes approves the spec as written, and the option passed over.
Include whether he gives an advance "Merge" for named Ask tasks, as he did for rounds `themes` and `made-site`;
quote his rulings from the `made-site` spec's `## Rulings`. Draft on an advance "Merge" for every Ask task that
touches no held file, and make a merge of a held-file task without his sitting the option passed over. Ask
nothing the route, a ruling, or the code answers.

## Models and size

You are Opus at high. Measure task minutes with `task-report` from like tasks in rounds `stock`, `themes`, and
`made-site` as far as it has run, not from the route's design minutes. Keep the spec within `writing-a-spec.md`'s
word limits, checked with `grep -v '^ *|' spec.md | wc -w`. When you finish, report the two paths, the word count,
the task count with tiers, the "after" figures and the launch check, and any question you could not resolve.
