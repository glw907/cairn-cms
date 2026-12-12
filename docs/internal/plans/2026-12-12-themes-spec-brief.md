# Spec-writer brief: round `themes` of the approved route

Geoff settled this brief's scope in a brainstorm on 2026-12-11 and will read the result at his morning sitting
on 2026-12-12. Nobody is at the terminal while you work, so ask nothing. Each question only Geoff can answer goes
at the top of the spec, as described under "Questions for Geoff".

## Goal

Write route round 7, `themes`, as a spec Geoff can approve in one sitting, and its research file. The source is
"Round 7: `themes`" in `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, lines 684 to 731.
It has two passes: `themes-1` (`auth-data`, 484 design minutes) moves Waymark and Pennant into `src/lib/themes`,
writes `shellFor`, and adds the record's `theme` key; `themes-2` (`runner`, held files, 274 minutes) points the
theme tools and the catalog at the new folders. Re-cut both into tasks under the 90-minute cap, by
`~/.claude/skills/building-from-specs/references/writing-a-spec.md`, which governs every part of the spec.

Write exactly two new files in this worktree (`.claude/worktrees/themes-spec`), and touch nothing else:

- `docs/internal/plans/2026-12-12-themes-spec.md`, with `Status: proposed`.
- `docs/internal/plans/2026-12-12-themes-research.md`, holding the evidence, measured at the full SHA of
  `origin/main` when you start.

Do not commit, push, or open a pull request. The session that dispatched you does that after its readers run.

## Read first

- `~/.claude/skills/building-from-specs/SKILL.md` and its `references/writing-a-spec.md`,
  `references/chains.md`, and `references/planning-a-system.md`.
- The `cairn-build` skill (gate, risk classes, review checklists by path, close checklist) and the
  `cairn-judging-scope` skill.
- The route's "How the route runs", "Rulings", "Standing answers", "Shared assumptions", the "Two runtimes"
  note, and rounds 7 and 8.
- `docs/internal/plans/2026-12-09-stock-spec.md`: the shape to imitate, section for section, including its
  "Every task" guards, its `Stops:` line, its "Departures", and its closeout section.
- `docs/decisions/` (records 0007 and 0008 above all), the `stock-published-paths` and `routing-custom`
  entries in `docs/internal/engine-rulings.md` (`grep '^## '` is its index), and `BACKLOG.md`'s milestone list.
- The memory notes on sites rebuilding rather than migrating and on a no-debt engine, in
  `~/.claude/projects/-var-home-glw907-Projects-cairn-cms/memory/`.

## Verify before designing

The route is dated 2026-11-17, before rounds `surface`, `layers`, `errors`, `editor`, `fixes`, and `stock`, so
its "Today" lines are stale. Re-measure each acceptance item against `main` and quote both figures. Seen on
2026-12-11 at `55c8ea0a6`:

- `src/lib/themes/waymark` exists (round `stock`'s `stock-theme`, #370, drew the home page from Waymark's
  packaged view and published `./themes/*`). Find what it holds and what `themes-1` still has to move.
- The top-level `themes/` still holds `pennant` and `waymark`.
- `src/lib/scaffold` does not exist.
- Whether `scripts/theme/lay-in.mjs` and `theme-names.mjs` still exist was not checked. Check it.

Then read round `stock`'s own record of what went wrong. Run `gh pr view <n> --json body` for #359 to #371 and
collect each `## Planning misses` and `## Findings outside the task`. The stock closeout named one miss:
`[file-list]` `stock-entry` needed `stock-frame`'s `stock/site.ts` but its `Parent:` line named only
`stock-routing`. Trace each miss of that kind into this spec's file lists and parents.

## Backlog

A separate session writes round `stock`'s closeout tonight and edits `BACKLOG.md` in parallel. Treat the stock
spec's "Backlog edits and the closeout" verdicts as already applied, and read item text from `main` as it
stands. Run the `standards:backlog-sweep` scoped sweep for milestone `theme rounds` and the On touch items your
file list matches. Name these in the verdicts: the route's fold #535 and drops #410, #488, and #415 (the stock
closeout rewords #535 and keeps #410, so check both against the live files); #486, which comes "before a second
theme"; and #539, Pennant's banner-split hardening.

## Settled, not to re-ask

- Route rulings 4 to 6 (no aliases for removed names; three themes and two kinds of site; a theme serves the
  kinds it was drawn for), ruling 7 (one round at a time), and the route's order over the backlog's milestone
  order.
- The 90-minute cap per task, and the chain mechanics in `chains.md`.
- No version bump and no publish. No task writes `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, or
  `docs/STATUS.md`; each pull request carries `## Changelog` and `## Findings outside the task`, and a closeout
  pull request writes them, as round `stock` did.
- Usage ceiling: 95 percent of `Current week (all models)` (Geoff, 2026-12-10). No Fable is spent by any
  builder, reviewer, or reader.
- No pixel task for #657 or #674 rides this round.

## Flag in the tiers and the `Stops:` line

- `themes-1` is `auth-data` by the path map, because the preview and sign-up page files become shells. Check
  which re-cut tasks still touch a sign-in or data path and keep those Ask, built on Opus.
- `themes-2` edits held workflow files (`.github/workflows/{catalog,catalog-check,design}.yml`), which go in its
  pull request as exact text under `## Before merge`.
- `themes-2`'s merge turns the live catalog into a gallery, since `catalog.yml` publishes on a push to `main`.
  The archives already in the bucket stay, unlisted; deleting them is irreversible and is not in this round.
- Mark `Tier: show` wherever the files allow it, using `claude-show-merge --ask-only glw907/cairn-cms`.

## Questions for Geoff

Put a short "Questions for Geoff" section right after the opening paragraph, most important first. Each
question gives the option the spec is drafted on, so his yes approves the spec as written, and the option
passed over. Include whether he gives an advance "Merge" for named Ask tasks, as he did on 2026-12-10, since
without one the first night is one wave. Ask nothing the route, a ruling, or the code answers.

## Models and size

You are Opus at high. Measure task minutes with `task-report` from like tasks in rounds `stock` and `fixes`,
not from the route's design minutes. The stock spec took about two hours of attended work; keep the spec
within `writing-a-spec.md`'s word limits, checked with `grep -v '^ *|' spec.md | wc -w`. When you finish,
report the two paths, the word count, the task count with tiers, and any question you could not resolve.
