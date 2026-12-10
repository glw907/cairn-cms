# Brainstorm brief: round `stock` of the approved route

Paste this as the first message of a `claude-as brainstorm` session.

## Goal

Settle whether round 5, `stock`, builds as written, then write its spec. The source is "Round 5:
`stock`" in `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, lines 578 to 640.
It has three passes. `stock-1` builds the frame, proves it on the home page, and deletes the
generated template. `stock-2` does routing and `conceptEntryLoad`. `stock-3` moves every other
loader, endpoint, and param matcher out of the showcase's chassis. The route plans about 1,031
minutes, and `stock-3` is an `auth-data` task.

## Read first

The route's round 5 section and its "Two runtimes for three rounds" note, `docs/STATUS.md`,
`docs/internal/engine-rulings.md` (`grep '^## '` is its index), the `cairn-judging-scope` skill, and
the memory notes on sites rebuilding rather than migrating and on a no-debt engine.

## Verify before designing

The route is dated 2026-11-17, before the cleanup and rounds `surface`, `layers`, `errors`,
`editor`, and `fixes`. Check each acceptance item against `main`:

- Does `templates/` still hold 216 tracked files, and does `examples/showcase/src/chassis` still
  hold 28?
- Did `editor-2` or any later round change `EditPage.svelte` or the files `stock-2` shares?
- Are `./stock/*` and `./themes/*` still unpublished, and does #546 (the site-record check inside
  the Vite plugin) still stand?
- Which backlog items does the round touch? Search `BACKLOG.md` for `stock`, `chassis`, and
  `template`.

## Questions only Geoff can answer

1. Does the round still run as three passes, or should `stock-1`'s template deletion ship alone
   first, since it is the largest irreversible step?
2. Is the two-runtimes window (stock loaders beside the chassis, until `made-site-1`) acceptable
   for the release, or should `stock` and `made-site-1` share a spec?
3. Does the follow-up for #657 and #674, a small pixel task that may change the shipped sheet,
   ride this round or run on its own? It has a different risk class, so the recommendation is to
   keep it separate.

## Constraints

Design as if the engine were built for the feature, and route nothing around it site-side. Any new
export needs a ruling and a tier tag. The spec follows `building-from-specs`: tasks with parents,
tiers, minutes, and goal blocks. It names which tasks are Show, and `stock-3` is Ask by its class.

## Models and usage

Opus at high writes the spec. Fable writes it only if the brainstorm settles an architecture
decision, and the weekly Fable figure must read under 85 percent. It read 58 percent at the last
chain tick on 2026-12-09.
