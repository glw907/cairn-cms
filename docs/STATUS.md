# cairn-cms status

Present tense only; history lives in git and PR bodies, orientation in `CLAUDE.md`.

## Current state

Published stable: **`0.98.0`** on npm `latest` (`@glw907/cairn-cms`, `@glw907/cairn-cms-dev`).
The `cairn` command lives in the engine package, and `cairn help` lists what it runs. `cairn new` isn't built, and the
old Go tool and `create-cairn-site` launcher are deleted from `main`.
`next` serves **`0.99.0-rc.4`**; nothing new is published. Geoff ruled on 2026-11-07 that `0.99.0` takes no stable
from it: the setup rebuild (`cairn new`) forms the next release, and nothing ships until then.

- The chains of rounds `site-cmds` (`docs/internal/plans/2026-12-20-site-cmds-spec.md`) and `survey`
  (`docs/internal/plans/2026-12-22-survey-spec.md`) are done, with every task merged by 2026-12-23.
- The chain of `docs/internal/plans/2026-12-23-setup-local-spec.md` is done: all 10 tasks merged by 2026-12-24.

## Immediate next action

Round `setup-local` is approved (Geoff, 2026-12-23) and builds the parts of `cairn new` that need no account. Its chain
runs in a tab of its own, which merges the seven covered tasks; Geoff merges `child-lint`, `site-workflows`, and
`blog-set`. If no chain tab is open, `claude-as chain` in this checkout starts one with:

```text
Start the chain for docs/internal/plans/2026-12-23-setup-local-spec.md by building-from-specs "Chains": run the launch checks and the usage read, under 95 percent of the weekly usage, then arm `/loop 15m Run one chain tick for docs/internal/plans/2026-12-23-setup-local-spec.md, by building-from-specs "Chains".`
```

Events, search, and the contact form move behind the beta (Geoff, 2026-12-23), so round `features` (#573) waits. The
sign-in and account rounds, `access` and `setup`, come next, after a sitting that measures `cf auth login`. The records plan stays paused.

Fix before the release, both in this round: `cairn give-back` on a route that a new version dropped (#809), and
`cairn update` on Windows (#810). Also open: the media dialogs' Purge fix, which may change the sheet (#657), the exemplar's
delete-refusal sample, which needs a pixel task (#674), the client-chunk import (#548), and Pennant's banner-split
hardening (#539).

Dev snapshots (engine 0.99.0-dev.2) stay on `gate`. The docs cycle opens one pull request for Geoff's session.

1. Geoff's 907.life live setup waited for Survey (his ruling, 2026-11-14), which has landed.
   Next is an installer step with no plan yet. It writes the release's `owner` row, runs on the candidate that
   installs Survey with the wide All-repositories grant accepted (#473), and starts with `npm_config_tag=gate npm create cairn-site`.
2. At the start of that sitting, in order: Claude rehearses the tokenless path as Geoff's account (his step is the
   passkey), refreshes the walk-through at `~/.local/state/cairn-rehearsal/907-walkthrough/`, and deletes the App and
   test site; deletes the old leftovers after a dry run (two Cloudflare user tokens, seven test Apps); on Geoff's "starting", shows the two-DNS-deletion dry run (`dns-prep.md`) and deletes them.

What a session needs to know:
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
