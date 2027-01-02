# cairn-cms status

Present tense only; history lives in git and PR bodies, orientation in `CLAUDE.md`.

## Current state

Published stable: **`0.98.0`** on npm `latest` (`@glw907/cairn-cms`, `@glw907/cairn-cms-dev`).
The `cairn` command lives in the engine package, and `cairn help` lists what it runs.
`next` serves **`0.99.0-rc.4`**; nothing new is published. Geoff ruled on 2026-11-07 that `0.99.0` takes no stable
from it: the setup rebuild (`cairn new`) forms the next release, and nothing ships until then.

- Rounds `setup-format`, `setup-live`, `setup-agent`, and `beta-fixes` are done, so `cairn new` creates a real site and
  an agent can set one up for its owner. Nothing from them is published.

## Immediate next action

The chain of round `site-features` (search, a contact form, and tag pages; Geoff, 2026-12-30) is running. To restart it:
```text
Start the chain for docs/internal/plans/2026-12-30-site-features-spec.md by building-from-specs "Chains": run the launch checks and the usage read, under 85 percent of the weekly usage, then arm `/loop 15m Run one chain tick for docs/internal/plans/2026-12-30-site-features-spec.md, by building-from-specs "Chains".`
```

Round `beta-cleanup` (three bugs, the beta release tools, and a dependency survey) is approved (Geoff, 2027-01-02). It
runs beside `site-features` and gives way to it. To start or restart its chain:
```text
Start the chain for docs/internal/plans/2027-01-02-beta-cleanup-spec.md by building-from-specs "Chains": run the launch checks and the usage read, under 85 percent of the weekly usage, then arm `/loop 15m Run one chain tick for docs/internal/plans/2027-01-02-beta-cleanup-spec.md, by building-from-specs "Chains".`
```

The release round, which cuts the beta, follows both. Its spec is written after `features-close`, and its first task
updates the dependencies. Events wait behind the beta (#573). The records plan is paused.
The clean-room token `ws-cairn-cleanroom` holds account-wide Turnstile write for `site-features` (added 2027-01-02).
When `features-close` merges, ask Geoff whether to remove it.
Open: the media dialogs' Purge fix, which may change the sheet (#657), the exemplar's delete-refusal sample, which needs
a pixel task (#674), the client-chunk import (#548), and Pennant's banner-split hardening (#539).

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
