# Spec-writer brief: round `made-site` of the approved route

Geoff settled this brief's scope in a brainstorm on 2026-12-13 and will read the result at his next sitting. Nobody
is at the terminal while you work, so ask nothing. Each question only Geoff can answer goes at the top of the
spec, as described under "Questions for Geoff".

## Goal

Write route round 8, `made-site`, as a spec Geoff can approve in one sitting, and its research file. The source is
"Round 8: `made-site`" in `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, lines 733 to 792.
It has three passes: `made-site-1` (`auth-data`, 265 design minutes) moves the request hook and the admin mount
into `stock` and turns the showcase's `hooks.server.ts` and admin route files into shells; `made-site-2`
(`auth-data`, 380 minutes) gives `src/lib/scaffold` `siteFiles` and `wranglerConfig`, holds the showcase equal to
`siteFiles` by a two-way test, and moves the showcase onto the package's `migrations/`; `made-site-3` (`runner`,
185 minutes) deletes the rest of the template's build. Re-cut them into tasks under the 90-minute cap, by
`~/.claude/skills/building-from-specs/references/writing-a-spec.md`, which governs every part of the spec.

Write exactly two new files in this worktree (`.claude/worktrees/made-site-spec`), and touch nothing else:

- `docs/internal/plans/2026-12-13-made-site-spec.md`, with `Status: proposed`.
- `docs/internal/plans/2026-12-13-made-site-research.md`, holding the evidence, measured at the full SHA of
  `origin/main` when you start.

Do not commit, push, or open a pull request. The session that dispatched you does that after its readers run.

## The round before this one is still building

Round `themes` (`docs/internal/plans/2026-12-12-themes-spec.md`) is running as a chain while you write. Five of its
seventeen tasks have merged (#374 to #378), `themes-record` is building on #379, and eleven have not built. Nearly
every unbuilt one writes `src/lib/scaffold/**`, the showcase's routes, or `scripts/build/**`, the files this round
works in.

The themes spec hands this round four things by name in its Non-goals: the request hook, `siteFiles`, a published
`scaffold` entry, and `sets/**`. Its "Departures" add two: the sign-up page stays a showcase route, and `shellFor`
stays internal until this round publishes `scaffold`. Read both sections for anything else inherited. `src/lib/scaffold` does not exist on `main` today; `themes-shell` creates it with `shellFor`
and `scripts/build/write-shells.mjs`, which `made-site-2` deletes.

So design against the state the themes spec promises at its close, and measure against `main` as it stands:

- Read each unbuilt themes task's `Files:`, rows, and goal, and write down in the research file what it leaves
  behind that this round reads: `shellFor`'s signature and table, `write-shells.mjs`, the record's `theme` key,
  record 0010's shells under `src/theme/`, the packaged themes under `src/lib/themes`, and what `themes-tools`
  deletes from `scripts/build/` and `scripts/theme/`.
- A "Today" figure that a themes task changes is written as the themes spec does it: "after `<task>`", re-measured
  at `<base>`, with both figures quoted.
- Give the spec start conditions that the launching session checks against `origin/main`, the form the guide's
  `write-unlanded-work` eval case uses. Round `themes` has closed when its closeout pull request has merged, not
  only its last task, since the closeout records the first `catalog.yml` run and moves lines under `.claude/**`.
  The conditions re-measure every "after" figure and every file list, and a difference holds the launch for an
  amendment from Geoff rather than letting a task find it. Name the commands.
- Read the merged themes pull requests' `## Planning misses` and `## Findings outside the task`
  (`gh pr view <n> --json body` for #374 to #379 and any later merged one), and round `stock`'s (#359 to #371).
  Trace each `[file-list]` miss, a task whose parent didn't give it a file it needed, into this spec's file lists
  and `Parent:` lines.

## Read first

- `~/.claude/skills/building-from-specs/SKILL.md` and its `references/writing-a-spec.md`,
  `references/chains.md`, and `references/planning-a-system.md`.
- The `cairn-build` skill (gate, risk classes, review checklists by path, close checklist), the
  `cairn-judging-scope` skill, and the `cairn-writing-engine-code` skill.
- The route's "How the route runs", "Rulings", "Standing answers", "Shared assumptions", the "Two runtimes" note
  under round 5, and rounds 7 to 9 (round 9, `command`, is the first reader of `scaffold`). The route target,
  `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-target.md`, for what `scaffold` and `stock` hold at
  the end.
- `docs/internal/plans/2026-12-12-themes-spec.md`: the shape to imitate, section for section, including its
  "Every task" guards, its `Rulings`, its `Stops:` line, its "Departures", "Records", and closeout section.
- `docs/decisions/` (records 0007 to 0010; 0010 lands with `themes-shell`, so read it from its pull request if it
  is not on `main`). Record 0009 passed over a packaged request hook that writes the color mode because the hook
  did not live in the package yet. Once `made-site-1` moves it, say whether that option reopens, and decide.
- `docs/internal/engine-rulings.md` (`grep '^## '` is its index): the entries on stock, published paths, routing,
  and the dev gate.
- The memory notes on sites rebuilding rather than migrating and on a no-debt engine, in
  `~/.claude/projects/-var-home-glw907-Projects-cairn-cms/memory/`.

## Verify before designing

The route is dated 2026-11-17, so its "Today" lines are stale. Re-measure each acceptance item against `main` and
quote both figures. Seen on 2026-12-13 at `f21ce1780`:

- `examples/showcase/src/chassis/` holds `cairn.server.ts` and `dev-gate.ts`.
- `src/lib/scaffold` does not exist.
- Check where the request hook, the admin mount, the dev gate, and `@glw907/cairn-cms-dev` live today, what the
  showcase's `hooks.server.ts` and `routes/admin/**` contain, and what `bake-template.mjs`, `emit-template.mjs`,
  the starter overlays, the exclude markers, and `check:chassis-boundary` still do after rounds `stock` and
  `themes`. Round `stock` deleted `templates/waymark`; confirm what reads the bake scripts now.
- Count the showcase's `migrations/` files against the package's `migrations/`, and check `npm pack --dry-run`
  for the folder.

## Backlog

Run the `standards:backlog-sweep` scoped sweep for milestone `theme rounds` and the On touch items your file list
matches. The route folds #388, #481 in part, #484, and #551 into this round; check each against the live files and
give each a verdict. The themes spec keeps #388, #481, and #484 for later rounds, so say plainly which part of
each this round takes and which waits for `basics`. Also name #560 (the gate harness drives the deleted launcher)
and #410 if your file list touches them.

## Settled, not to re-ask

- Route rulings 1 to 9, the route's order over the backlog's milestone order, and ruling 7: this round launches
  only after round `themes` has closed, and no task of it builds beside a themes task.
- `wrangler.jsonc` is the owner's file after its first write, and the record gains no Worker name, database id,
  or bucket name (the route's "Whose file `wrangler.jsonc` is").
- The 90-minute cap per task, and the chain mechanics in `chains.md`.
- No version bump and no publish. No task writes `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, or
  `docs/STATUS.md`; each pull request carries `## Changelog` and `## Findings outside the task`, and a closeout
  pull request writes them.
- Usage ceiling: 95 percent of `Current week (all models)` (Geoff, 2026-12-10). No Fable is spent by any builder,
  reviewer, or reader.
- No pixel task for #657 or #674 rides this round.

## Flag in the tiers and the `Stops:` line

- `made-site-1` and `made-site-2` are `auth-data` by the path map: the request hook, the admin mount, the dev gate,
  the sign-in routes, and the auth database's migrations. Every re-cut task that touches a sign-in or data path
  stays Ask, is built on Opus, and gets `standards:web-auth-security-reviewer`. The route's step 5 (the live admin
  smoke against the showcase with the hook as a shell) is that task's proof.
- Moving the showcase onto the package's `migrations/` changes which files a local and a deployed auth database
  apply. Say what happens to a database that already applied the showcase's copies, and prove it with the route's
  `wrangler d1 migrations apply --local` row. Nothing in this round applies a migration to a remote database.
- Any edit under `.github/**` goes in its pull request as exact text under `## Before merge`.
- Mark `Tier: show` wherever the files allow it, using `claude-show-merge --ask-only glw907/cairn-cms`.

## Questions for Geoff

Put a short "Questions for Geoff" section right after the opening paragraph, most important first. Each question
gives the option the spec is drafted on, so his yes approves the spec as written, and the option passed over.
Include whether he gives an advance "Merge" for named Ask tasks, as he did for round `themes`; quote his two
rulings from that spec's `## Rulings`. Draft on an advance "Merge" for the Ask tasks that touch no sign-in or
data path and no held file, and make a merge of the `auth-data` and held-path tasks without his sitting the
option passed over. Ask nothing the route, a ruling, or the code answers.

## Models and size

You are Opus at high. Measure task minutes with `task-report` from like tasks in rounds `stock`, `fixes`, and
`themes`, not from the route's design minutes. Keep the spec within `writing-a-spec.md`'s word limits, checked
with `grep -v '^ *|' spec.md | wc -w`. When you finish, report the two paths, the word count, the task count with
tiers, the "after" figures and the launch check, and any question you could not resolve.
