# Brief for the spec writer: round `setup-agent`

The brainstorm of 2026-12-28 settled the design below with Geoff. Write the spec from it. This is a method spec with
no new architecture question, so Opus at high writes it.

## Where things stand

- Repo: `glw907/cairn-cms`. The round follows `setup-live`
  (`docs/internal/plans/2026-12-25-setup-live-spec.md`), which is still running: 12 of 29 tasks had merged on
  2026-12-28. This round starts after that chain's closeout. What `setup-live` hasn't merged yet can be read only in
  its spec and `2026-12-25-setup-live-research.md`. Mark each such fact as an assumption, and give the launch checks a
  command that tests it.
- After this round comes one more, the release round. `setup-live-spec-brief.md` "Out of scope" lists what earlier
  specs left for this one.

## Geoff's words and rulings, 2026-12-28

- The aim: "I'd like to organize the next round of cairn work, progressing towards the beta release."
- "Should we ever build them?", of `cairn health` and `cairn logs`. Told no, with the reasons, and asked whether to
  plan the beta with both dropped for good: "Yes."
- On the order, rounds rather than one large round or 907.life first: "1". Agents prove setup before he runs it.
- On the package name, after npm's rule on similar names and the CairnCMS product came up: "1", which keeps
  `@glw907/cairn-cms`. There is no rename, no placeholder package, and no rename round. The work that round would
  have held opens this one.
- Accepted with "That looks good.": when a beta passes its gate, npm `latest` moves with `next`. The release round
  builds that. Here it is only recorded.
- On the dollar limit: "What is the $100 about? We're using tokens, not API credit?" The $100 stop goes. His limit of
  fifteen agent runs (2026-11-10) stays, and so does each run's cutoff of up to $20 at API prices.
- To the whole design: "No, go ahead and write the spec." That settles the design. It approves neither the spec nor
  a merge.
- Standing, 2026-11: "you should test and polish the agent-driven mode first, and I'll follow with the human testing".

## The design

1. **Leftovers first.**
   - Remove `cairn health` and `cairn logs`: the three schemas (`cairn-health`, `cairn-health-summary`,
     `cairn-logs`), `docs/admin/tripwire.md`, and every mention. Docs point to
     `npx cf observability tail --worker <worker>`, `cairn doctor`, and `/healthz`. Known places:
     `docs/admin/is-it-working.md`, `troubleshooting.md`, `README.md`, `credentials.md`,
     `skills/cairn-extending-a-site/references/debug.md`, `src/lib/diagnostics/conditions.ts`,
     `src/tests/unit/gate-tier.test.ts`, `check-leaks.test.ts`, `docs/internal/engine-rulings.md`, BACKLOG #168, and
     ruling 2 of `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`. Search for the rest. The dev
     backend's "tripwire" (`handle.ts`, `guard-tripwire-worker-env.test.ts`) is another thing and stays. Record that
     neither command will be built. If 907.life later misses the HTTPS, email-domain, or deploy-time checks, they go
     in `cairn doctor`.
   - #854: a delete or a rename refuses when `main` moved between its read and its commit, and tells the editor to
     reload. `src/lib/sveltekit/content-routes-entry-destructive.ts` (about :252 and :509) sends no `expectedHead`.
     Follow the other writes to `main`: read the head before the content, then pass it. This catches a change during
     one request, and the spec says so. Catching a change since the page loaded is another feature and out of scope.
     #854 also asks for a check of stale branch reads at `src/lib/github/repo.ts:60`.
   - #833: `scripts/gate/grade.mjs` recognizes `npm ci`.
2. **`cairn new` runs without prompts.** Flags carry the answers. `--dry-run --json` contacts nothing. `--plan`
   writes a plan file, the agent shows it to the owner, and `--apply <file>` runs it with no prompt and the same
   steps. Progress is JSON lines that match `schema/cairn-setup-event.schema.json`. A plan's stream never ends in an
   event that reads as a finished run (#469). A stopped run resumes. The owner still signs in to Cloudflare, unless
   `CAIRN_CF_SETUP_TOKEN` is set, and approves three GitHub pages in a browser. Each wait is an event carrying the
   sentence the agent shows. Exit codes stay as record 0013 has them. Prior design: Rounds 13 and 14 of route-rounds
   and "The agent lane" of `~/Projects/initiatives/cairn-setup/specs/2026-11-08-cairn-new-design.md`. Later rulings
   win over both.
3. **`npm create cairn-site`.** Round 14 describes it: under 60 lines, zero dependencies, and it asks npm for the
   engine at its own version, never `latest`. `publish.yml` publishes the engine, the dev package, and this one at
   one version. The name is Geoff's on npm, at `0.99.0-rc.4` on `latest` and `2.0.0-dev.9` on `gate`. Check how a
   `0.99.0-dev.<n>` snapshot sits beside a higher version on `gate`. The packages `cairn` and `create-cairn` on npm
   belong to others, so check whether `npx cairn new` in an empty folder reaches ours, and correct the docs if not.
4. **Docs, before any proving run.** `README.md`, `docs/admin/**`, and `plugins/cairn/**` match the real commands. A
   later edit there voids a pass (`RERUN_PATHS` in `scripts/gate/record.mjs`), so every pending edit to those paths
   lands first: #897, #858, #863, #805, #706, the health and logs removal, and the "being rebuilt" banners.
   `docs/admin/set-up-with-an-agent.md` still describes the deleted Go tool, and `cairn help agents` prints it. The
   docs say setup is tested on Linux only.
5. **Links.** Setup prints only links that resolve. `https://cairn.pub/themes`, `/start`, `/deploys`, and
   `/docs/admin/is-it-working` answered 404 on 2026-12-28. Building pages on cairn.pub is out of scope.
6. **Proof.** On a dev snapshot, never a release candidate, agents set up real sites on the test accounts from the
   public docs alone, with and without the plugin. A scripted browser plays the owner. Each gap is fixed or filed.
   The harness first loses the deleted launcher (#560) and gains #356, #355, #453, and #349 as they apply. A fix to
   the docs repeats the runs it voids. The clean room's folder `/var/tmp/cleanroom` is gone, so its ledger is empty
   and the count starts at zero. The room has to be set up again, with a passing probe. The $100 stop is in
   `scripts/gate/run-gate.sh` and `.claude/skills/cairn-proving-setup/SKILL.md`. Runs sign in with Geoff's Claude
   subscription, so say what they take from the weekly usage, or that it's unmeasured.

Out of scope, for the release round: error messages, the other docs, the screen-reader check, moving `latest`, any
version bump, and 907.life.

Done means that agents, one with the plugin and one without, each get a live site and a signed-in owner from the docs
alone, and that cleanup leaves nothing on the test accounts.

## What only Geoff does

- One npm sitting: point `create-cairn-site`'s trusted publisher at `glw907/cairn-cms`, `publish.yml`, environment
  `npm-publish`, with publishing and dist-tag changes both allowed. A new setting lapses unless a publish goes through
  it within two days, so the snapshot follows close behind. It probably still names a deleted workflow, which is
  inferred and unchecked.
- Approve the merges that change `.github/**`. Cairn's `docs/STATUS.md` holds those paths as exact text under
  `## Before merge`.
- Anything else you find he must do. Batch it, and say so at the top of the spec.

## Records to write or amend

- `beta-terms` in `docs/internal/engine-rulings.md`: the scoped name stays, `latest` moves with `next`, and #856
  closes.
- Neither `cairn health` nor `cairn logs` will be built.
- The plan-and-apply contract, if it passes the screen in `planning-a-system.md`. Records run to 0039.

## Limits that hold for every task

- "Never use the `glw907` account for tests, never touch the Cloudflare Workers and Pages GitHub App installation on
  `glw907-test`, and never defeat a bot or Turnstile challenge."
- No secret in a file, a log, a plan file, or an event.
- Edits under `scripts/gate/**` and `scripts/checks/**` are named in the task that makes them, since they change the
  checks that judge it.
