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
(`docs/internal/plans/2026-12-09-stock-spec.md`, approved 2026-12-09) builds route round 5, re-cut for the 90-minute
cap: 13 tasks, 3 Show and 10 Ask, under an 85 percent usage ceiling. Seven run the first night in three lanes, and
the rest follow Geoff's merges, in the order the spec's `Stops:` line gives. #359 to #368 are merged. Left:
`stock-theme`, `stock-move-content`, `stock-move-endpoints`. The chain runs overnight in a background Sonnet session,
`stock-chain-2`, ticking `/loop 15m Run one chain tick for docs/internal/plans/2026-12-09-stock-spec.md, by building-from-specs "Chains".`
Geoff's rulings for it (2026-12-10): the usage ceiling is 95 percent; his advance "Merge" covers `stock-theme` and
`stock-move-content`, each once it is ready by `chains.md` "A tick" step 3 with no `## For Geoff` or `## Before merge`,
merged by "Merging" steps 2 to 5 in chain order. `stock-move-endpoints` (auth-data) builds overnight and waits for him.
Its closeout pull request writes the changelog and the backlog edits the spec lists, and names one planning miss:
`[file-list]` `stock-entry` needed `stock-frame`'s `stock/site.ts` but its `Parent:` line named only `stock-routing`. The round follows the route's
order, though `BACKLOG.md` lists milestone `setup design` first, and the records plan stays paused. Round `features`, which builds events first, waits for its spec (#573), and theme-garden G3 for #574. Dev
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
