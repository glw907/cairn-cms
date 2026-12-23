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
`docs/internal/plans/2026-12-04-errors-spec.md`, record 0003) are merged. Round `editor`
(`docs/internal/plans/2026-12-05-editor-spec.md`) is merged: all 25 tasks, through `editor-icons` (#338), with records
0004, 0005, and 0006 accepted. Round `fixes` (`docs/internal/plans/2026-12-08-fixes-spec.md`) is merged: all 17 tasks
(#340 to #356), its changelog and backlog edits in the closeout pull request. The milestone `surface` is closed. Two
items stay open from it: `fixes-pixels`' Purge fix needs a follow-up that may change the sheet (#657), and the
exemplar's delete-refusal sample needs a pixel task (#674); both stay out of round `stock`. Round `stock`
(`docs/internal/plans/2026-12-09-stock-spec.md`) is merged: all 13 tasks (#359 to #371). Its closeout, #372,
writes the changelog, the migration notes, and the backlog edits; #548 stays open, since it was never built. Round
`themes`, route round 7 (`docs/internal/plans/2026-12-12-themes-spec.md`), is merged: all 17 tasks (#374 to #391).
Waymark and Pennant are folders under `src/lib/themes`, the top-level `themes/` folder and the lay-in are gone, and the catalog is a
gallery of demos; its first `main` run, https://github.com/glw907/cairn-cms/actions/runs/49452742005, concluded success. Its closeout
pull request writes the changelog, the migration notes, and the backlog edits. Round `made-site` is closed (#409).
Round `command` is building as a chain from the tab `command-chain`, amended by the cf spec. The e2e flakes spec
(`docs/internal/plans/2026-12-15-e2e-flakes-spec.md`, #399) is approved and amended to launch beside `command`, with
this start prompt: `Start the chain for docs/internal/plans/2026-12-15-e2e-flakes-spec.md by building-from-specs
"Chains": run the launch checks and the usage read, then arm /loop 15m Run one chain tick for
docs/internal/plans/2026-12-15-e2e-flakes-spec.md, by building-from-specs "Chains".` Round `cf`
(`docs/internal/plans/2026-12-17-cf-spec.md`, #413), which moves cairn to Cloudflare's `cf` CLI, is approved. It
launches after `flakes-sidebar` merges and its launch rows hold, with this start prompt: `Start the chain for
docs/internal/plans/2026-12-17-cf-spec.md by building-from-specs "Chains": run the launch checks and the usage read,
then arm /loop 15m Run one chain tick for docs/internal/plans/2026-12-17-cf-spec.md, by building-from-specs
"Chains".` The spec's research section 14 rewords and the theme ports' direct change are landed, and the session
named in the cf spec's Launch section starts the chain when `flakes-sidebar` merges. Round `site-cmds`
(`docs/internal/plans/2026-12-20-site-cmds-spec.md`, #444), the page commands and `cairn update`, is building as a chain from the tab `site-cmds-chain`, under a 95 percent
usage ceiling. `site-fixtures`, `site-shells`, `site-index` (#455), `take-over` (#456), `take-over-part` (#457), and `give-back`
(#458) are merged; `changes`, `update-install`, `update-files`, and `site-ci` follow in order, and `site-ci` is the one stop
at the end. Resume with: `Start the chain for docs/internal/plans/2026-12-20-site-cmds-spec.md by
building-from-specs "Chains", with a usage ceiling of 95 percent`, ticking at minutes 13, 28, 43, and 58 as
`~/.local/state/claude-chains/shared-capacity.md` says. That file also holds the slots shared with the dubplate
chains. `cf-final` and `cf-guard` of round `cf` are merged. `BACKLOG.md` lists milestone `setup design` first, and the records plan stays paused. Round `features`, which builds events first, waits for its spec (#573). Dev
snapshots (engine 0.99.0-dev.2) stay on `gate`. The docs cycle opens one pull request for Geoff's session.

Round `survey` (`docs/internal/plans/2026-12-22-survey-spec.md`), Survey as the third house theme, is building as a chain from the tab
`survey-chain`. It builds on `survey-scratch-<k>` branches, which must never get a pull request, since one would deploy Survey to a public address.
It stops at `survey-look`, where Geoff judges the pages, then at `survey-land`, whose `## Before merge` needs an interactive session with the
`ws-admin` credential. Resume with: `Start the chain for docs/internal/plans/2026-12-22-survey-spec.md by building-from-specs "Chains": run the launch checks and the usage read, under 85 percent of the weekly usage, then arm /loop 15m Run one chain tick for docs/internal/plans/2026-12-22-survey-spec.md, by building-from-specs "Chains".`

https://demo-pennant.cairn.pub/ serves the Pennant demo; #539 holds Pennant 1.0.2's banner-split hardening.

1. Geoff's 907.life live setup waits for Survey (his ruling, 2026-11-14): round `survey`,
   then an installer step with no plan yet. It writes the release's `owner` row, runs on the candidate that
   installs Survey with the wide All-repositories grant accepted (#473), and starts with `npm_config_tag=gate npm create cairn-site`.
2. At the start of that sitting, in order: Claude rehearses the tokenless path as Geoff's account (his step is the
   passkey), refreshes the walk-through at `~/.local/state/cairn-rehearsal/907-walkthrough/`, and deletes the App and
   test site; deletes the old leftovers after a dry run (two Cloudflare user tokens, seven test Apps); on Geoff's "starting", shows the two-DNS-deletion dry run (`dns-prep.md`) and deletes them.

What a session needs to know:
- A change to a held path goes in the pull request as exact text under `## Before merge`: `.github/**`,
  `scripts/release/**`, `.claude/settings*`, the sweep's name matcher, and `cleanroom`'s secret, environment, user,
  and stop code.
- No release is cut until the gates in `~/Projects/initiatives/cairn-setup/research/handoff-tooling.md` exist.
- theme-catalog-1 is merged (#246). The catalog index, https://catalog.cairn.pub/index.json, lists Waymark and Pennant as
  gallery entries, each with a live demo. Nothing reads the catalog yet.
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
