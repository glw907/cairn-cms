# cairn-cms status

Present tense only; history lives in git and PR bodies, orientation in `CLAUDE.md`.

## Current state

Published stable: **`0.98.0`** on npm `latest` (`@glw907/cairn-cms`, `@glw907/cairn-cms-dev`).
The `cairn` command lives in the engine package, and `cairn help` lists what it runs. The parts of `cairn new` that
need no account are built, and the account steps aren't.
`next` serves **`0.99.0-rc.4`**; nothing new is published. Geoff ruled on 2026-11-07 that `0.99.0` takes no stable
from it: the setup rebuild (`cairn new`) forms the next release, and nothing ships until then.

- The chain of `docs/internal/plans/2026-12-24-setup-screens-spec.md` is done: all 13 tasks merged by 2026-12-26.

## Immediate next action

Round `setup-screens` is approved (Geoff, 2026-12-24) and builds the screens of `cairn new` on sample data. Its chain
runs in a tab of its own and merges 13 tasks; Geoff merges `term-look`, which approves the look. If no chain tab is
open, `claude-as chain` in this checkout starts one with the line below, which says 85 in place of 95 after the weekly
usage reset, 2026-12-25 at 11pm Anchorage time:
```text
Start the chain for docs/internal/plans/2026-12-24-setup-screens-spec.md by building-from-specs "Chains": run the launch checks and the usage read, under 95 percent of the weekly usage, then arm `/loop 15m Run one chain tick for docs/internal/plans/2026-12-24-setup-screens-spec.md, by building-from-specs "Chains".`
```

Round `setup-live` is approved (Geoff, 2026-12-25) and makes `cairn new` create a real site. The `setup-screens`
closeout starts it (Geoff, 2026-12-26), or the line below does if no tab opened. Geoff merges `live-look`, `live-run`, and `live-paths`:
```text
Start the chain for docs/internal/plans/2026-12-25-setup-live-spec.md by building-from-specs "Chains": run the launch checks and the usage read, under 85 percent of the weekly usage, then arm `/loop 15m Run one chain tick for docs/internal/plans/2026-12-25-setup-live-spec.md, by building-from-specs "Chains".`
```

Events, search, and the contact form (#573) wait behind the beta (Geoff, 2026-12-23). The records plan is paused.

Open: `scripts/gate/grade.mjs`, to fix before the next proving run (#833), the media dialogs' Purge fix, which may change the sheet (#657), the exemplar's
delete-refusal sample, which needs a pixel task (#674), the client-chunk import (#548), and Pennant's banner-split
hardening (#539).

1. Geoff's 907.life live setup waited for Survey (his ruling, 2026-11-14), which has landed.
   Next is an installer step with no plan yet. It writes the release's `owner` row, runs on the candidate that
   installs Survey with the wide All-repositories grant accepted (#473), and starts with `npm_config_tag=gate npm create cairn-site`.
2. At the start of that sitting, in order: Claude rehearses the tokenless path as Geoff's account (his step is the
   passkey), refreshes the walk-through at `~/.local/state/cairn-rehearsal/907-walkthrough/`, and deletes the App and
   test site; deletes the old leftovers after a dry run (two Cloudflare user tokens, seven test Apps); on Geoff's "starting", shows the two-DNS-deletion dry run (`dns-prep.md`) and deletes them.

What a session needs to know:
- Dev snapshots (engine 0.99.0-dev.2) stay on `gate`. The docs cycle opens one pull request for Geoff's session.
- A change to a held path goes in the pull request as exact text under `## Before merge`: `.github/**`,
  `scripts/release/**`, `.claude/settings*`, the sweep's name matcher, and `cleanroom`'s secret, environment, user,
  and stop code.
- No release is cut until the gates in `~/Projects/initiatives/cairn-setup/research/handoff-tooling.md` exist.
- Nothing reads the catalog index, https://catalog.cairn.pub/index.json, yet. It lists Waymark, Pennant, and Survey.
- The old `events` round built only `feed`; site basics retires its held steps 2 and 3 for a feature layer.

## Open decisions and watches

- `BACKLOG.md` lists open items, each with a `Placement` line; `## Won't do` holds Geoff's rulings. A full sweep
  is due (`check-backlog --due`), in a session of its own.
- Docs: the human gate design is approved and unbuilt; the boundary-test verdicts are at the `pre-agent-first` tag.
- Routines: sveltejs/kit#17368 merged, so its routine (`trig_01KPzLTU7rzLMQUp2y6bjZtm`) is due for deletion at
  claude.ai/code/routines (an agent cannot); held majors (`trig_01UCoKqxRXVwAfMdnF913E4v`); remote functions
  (`trig_0193pPNoyxsTGeUhF1xx7woa`).
- Node 26 is Active LTS, and Geoff holds the Node 24 floor through the cleanup (#333). `devalue` 6 is held (#334).
  TypeScript 7 waits on `tsgo.yml`. The release runs `check:dev-package` and `npm pkg fix` (four `./` `bin` entries).
