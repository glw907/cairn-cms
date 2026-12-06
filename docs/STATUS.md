# cairn-cms status

Present tense only; history lives in git and PR bodies, orientation in `CLAUDE.md`.

## Current state

Published stable: **`0.98.0`** on npm `latest` (`@glw907/cairn-cms`, `@glw907/cairn-cms-dev`).
The Go `cairn` tool and the `create-cairn-site` launcher are deleted from `main` (`tool-delete`, #260); the `cairn` command is being rebuilt inside the engine package.
`next` serves **`0.99.0-rc.4`**; nothing new is published. Geoff ruled on 2026-11-07 that `0.99.0` takes no stable
from it: the setup rebuild (`cairn new`) forms the next release, and nothing ships until then.

## Immediate next action

The cleanup (Geoff, 2026-11-29) finds dead code and over-engineering before decision records lock the engine's
choices. Its audit (`docs/internal/record/`, rulings accepted 2026-11-30), the delete round, the CI split, and round
`surface` (#283 to #287), round `layers` with the six "Now" defects (#288 to #296), and round `errors` (#297 to #308,
`docs/internal/plans/2026-12-04-errors-spec.md`, record 0003) are merged. Merging #291 released Waymark 1.2.1 and
Pennant 1.0.1 to the catalog. Round `editor` is approved (`docs/internal/plans/2026-12-05-editor-spec.md`, Geoff,
2026-12-05): 25 tasks, three Ask (`editor-calls`, `editor-head`, `editor-icons`). Background session `editor-chain`
(`f9b04d7a`, Sonnet) started 2026-12-05 and runs the ticks; Geoff's session merges the Ask pull requests at a sitting,
after reading the chain's sitting note. If the chain session died, a `claude-as chain` session restarts it with
`/loop 15m Run one chain tick for docs/internal/plans/2026-12-05-editor-spec.md, by building-from-specs "Chains".`
Before the next release, the `release` milestone now holds #638 and #639 (the sign-in token can reach a log or a
refusal page), #643 (the dev package accepts any engine version), and #651 (the checklist page's new section).
The records plan follows the cleanup, its spec written on Fable (spec models: `BACKLOG.md` "Milestones"); `docs/internal/plans/2026-11-29-cleanup-brief.md` holds what its brainstorm
settled. Round `features`, which builds events first, waits for its spec (#573), and theme-garden G3 for #574. Dev
snapshots (engine 0.99.0-dev.2) stay on `gate`. The docs cycle opens one pull request for Geoff's session.

https://demo-pennant.cairn.pub/ serves the Pennant demo; #539 holds Pennant 1.0.2's banner-split hardening.

1. Geoff's 907.life live setup waits for Survey (his ruling, 2026-11-14): theme-garden G3 in the theme round he
   starts, then an installer step with no plan yet. It writes the release's `owner` row, runs on the candidate that
   installs Survey with the wide All-repositories grant accepted (#473), and starts with `npm_config_tag=gate npm create cairn-site`.
2. At the start of that sitting, in order: Claude rehearses the tokenless path as Geoff's account (his step is the
   passkey), refreshes the walk-through at `~/.local/state/cairn-rehearsal/907-walkthrough/`, and deletes the App and
   test site; deletes the old leftovers after a dry run (two Cloudflare user tokens, seven test Apps); on Geoff's "starting", shows the two-DNS-deletion dry run (`dns-prep.md`) and deletes them.

What a session needs to know:
- A change to a held path goes in the pull request as exact text under `## Before merge`: `.github/**`,
  `scripts/release/**`, `.claude/settings*`, the sweep's name matcher, and `cleanroom`'s secret, environment, user,
  and stop code.
- No release is cut until the gates in `~/Projects/initiatives/cairn-setup/research/handoff-tooling.md` exist.
- theme-garden G3's design is approved; its plan (`initiatives/theme-garden/plans/2026-11-09-theme-garden-3-plan.md`)
  has never launched and re-checks against `main` first. Geoff's theme round takes it up.
- theme-catalog-1 is merged (#246). The `catalog` run published Waymark 1.1.0: index
  https://catalog.cairn.pub/index.json. Nothing reads the catalog yet, and BACKLOG #486 comes before a second theme.
- Round `events`: its first step, `feed`, is merged (#250, `buildICalendarResponse` in `/delivery`; no engine
  release). Steps 2 and 3 are held by the design's `Held:` line. Round two's design, site basics, retires them and
  builds events as a feature layer.

## Open decisions and watches

- `BACKLOG.md` lists open items, each with a `Placement` line; `## Won't do` holds Geoff's rulings. A full sweep
  ran on 2026-11-30 (#571).
- Docs: the human gate design is approved and unbuilt; the boundary-test verdicts are at the `pre-agent-first` tag.
- Routines: sveltejs/kit#17368 merged, so its routine (`trig_01KPzLTU7rzLMQUp2y6bjZtm`) is due for deletion at
  claude.ai/code/routines (an agent cannot); held majors (`trig_01UCoKqxRXVwAfMdnF913E4v`); remote functions
  (`trig_0193pPNoyxsTGeUhF1xx7woa`).
- Node 26 is Active LTS, and Geoff holds the Node 24 floor through the cleanup (#333). `devalue` 6 is held (#334).
  TypeScript 7 waits on `tsgo.yml`. The release runs `check:dev-package` and `npm pkg fix` (four `./` `bin` entries).
