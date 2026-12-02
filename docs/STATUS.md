# cairn-cms status

Present tense only; history lives in git and PR bodies, orientation in `CLAUDE.md`.

## Current state

Published stable: **`0.98.0`** on npm `latest` (`@glw907/cairn-cms`, `@glw907/cairn-cms-dev`).
The Go `cairn` tool and the `create-cairn-site` launcher are deleted from `main` (`tool-delete`, #260); the `cairn` command is being rebuilt inside the engine package.
`next` serves **`0.99.0-rc.4`**; nothing new is published. Geoff ruled on 2026-11-07 that `0.99.0` takes no stable
from it: the setup rebuild (`cairn new`) forms the next release, and nothing ships until then.

## Immediate next action

The next work is the cleanup (Geoff, 2026-11-29): find dead code and over-engineering in the engine before decision
records lock its choices. Its first spec, `docs/internal/plans/2026-11-29-cleanup-audit-spec.md`, is built and
merged: dependencies are current (adapter 9 and SDK 1.x taken), `check:dead-code` gates dead internal code, and the
audit's ledger and summary are in `docs/internal/record/`. Geoff accepted all seven proposed rulings on 2026-11-30
(`cleanup-audit-rulings` in the rulings ledger). The full backlog sweep is done, and `BACKLOG.md` groups open items by
when work happens, with closed ones in `BACKLOG-ARCHIVE.md`. The delete spec's five tasks (`docs/internal/plans/2026-11-30-cleanup-delete-spec.md`) are merged (#274 to #278), and the CI split (#281) runs the theme checks in two jobs beside `test`. The delete milestone is closed: Geoff ruled on the declined findings (#600) and the leftover branches (#578) on 2026-12-01. The round `surface` spec
(`docs/internal/plans/2026-12-01-surface-spec.md`, five Ask tasks, four stacked) is approved (Geoff, 2026-12-02), and a chain builds it overnight: Geoff's session arms `/loop 15m Run one chain tick for
docs/internal/plans/2026-12-01-surface-spec.md, by building-from-specs "Chains" and the spec's "The stack".` The
run ends with five pull requests for one sitting. After its last merge, Geoff's session archives #326, #249, and
#572. Then come the rounds `layers`, `errors`, and `editor` with the audit's changes.
The records plan follows the cleanup; `docs/internal/plans/2026-11-29-cleanup-brief.md` holds what its brainstorm
settled. Round `features`, which builds events first, waits for its spec (#573), and theme-garden G3 for #574. Dev snapshots (engine 0.99.0-dev.2)
stay on `gate`. The docs cycle next fires 2026-12-01 at 00:47 AKST and opens one pull request for Geoff's session.

Pennant 1.0.0 and Waymark 1.2.0 are published, and https://demo-pennant.cairn.pub/ serves the Pennant demo. Backlog
#539 holds the banner-split hardening for 1.0.1.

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
