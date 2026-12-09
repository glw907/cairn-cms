# BACKLOG

> Project issue tracker, grouped by when work happens. `/log-issue` files an item and
> `standards:backlog-sweep` checks it against the code. Closed items are in `BACKLOG-ARCHIVE.md`.
>
> Every open item ends with one `Placement:` line that matches its section: `now`, `milestone
> <name>`, `on touch <path>`, `trigger <event>`, or `unplaced`. File a new item under `## Unplaced`
> unless its placement is plain, and number it past the highest id here and in the archive. Close
> an item by moving it to the top of `BACKLOG-ARCHIVE.md`.

## Now

Live defects, worked before the next milestone.

- [ ] **#632** Make the bounded install's retry survive a hung browser install `#bug` `#cairn-cms` `#tooling` *(2026-12-03)*
  `.github/actions/bounded-install` retries after killing a stalled attempt, but the retry of `npx playwright install --with-deps chromium` then fails with "Could not get lock /var/lib/dpkg/lock-frontend", held by the first attempt's `apt-get`. The kill likely leaves that process running. It reddened `test` twice on 2026-12-03 (pull request 288's first run, and `main` at `fca4ef4e3`) before any test ran. Fix: end the leftover `apt-get` or wait for the lock before the retry.
  Placement: now.

## Milestones

In the order they run. A milestone's spec sweeps its items at design.

1. `surface`: route round `surface`, then `layers`, `errors`, and `editor`, with the audit's
   changes.
2. `setup design`: the rebuilt `cairn` command, route rounds `command`, `site-cmds`, and
   `setup`.
3. `theme rounds`: route rounds `stock`, `themes`, `made-site`, `features`, `basics`, `access`,
   and `survey`. The 907.life installer step may get its own spec.
4. `release`: route round `release` and the stable cut it makes.


### surface

- [ ] **#293** Load the settings head at page load so a kept working copy can't overwrite a newer save `#improvement` `#cairn-cms` *(2026-11-02)* *(swept 2026-11-13)*
  A refused settings save now keeps the editor's working copy, so a second Save reads the current head and replaces another editor's change. The conflict sentence says so (`Someone else changed these settings. Saving again replaces their change.`), but the screen offers the overwrite one click after naming the conflict. Carry the head the editor opened with in the form and refuse a save against a newer one. A stale tab could already do this, so the pass added no new class of overwrite. Found by the `p2-p4` pass.
  Placement: milestone surface.
- [ ] **#292** Check that a scoped class never shares a DaisyUI component's name `#improvement` `#cairn-cms` *(2026-11-02)* *(swept 2026-11-13)*
  `HelpHome`'s `.steps` and `.step` shared DaisyUI's Steps names, which set `grid-auto-flow: column` and `content: counter(step)` on `li.step::after`. The first-steps panel was broken at every width from the day it shipped; the classes are `start-steps` and `start-step` now. No gate saw it, and none would see the next one, since no rule under `src/lib/audit/rules/static/` compares a scoped `<style>` class against DaisyUI's component roots. `HelpHome.svelte` still scopes `.card` (`:411`) and `.kbd` (`:749`), which render correctly today. Add that comparison as an audit rule or check. Found by the `p2-p4` render probe.
  Placement: milestone surface.
- [ ] **#545** A single-menu `navLayout` relabel changes the sidebar entry but not the screen's `<h1>` `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-11-30)*
  `NavTree.svelte:138` titles the page with `data.menu.label` from `editor.nav`, while the sidebar entry shows the `navLayout` relabel from `checkEngineRef` in `admin-nav.ts`, so a site that relabels its one menu sees two names for it. Two menus take no relabel, so only a one-menu site is affected. Found by the menus pass (PR #257).
  Placement: milestone surface.
- [ ] **#544** Rename the `navMenu` test names and the `navMenuLabel` fixture option to the `navMenus` wording `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-11-30)*
  `src/tests/unit/cairn-admin-actions.test.ts:598` and `:917`, `cairn-admin-load.test.ts:234`, `nav-routes-load.test.ts:142`, `nav-layout-resolve.test.ts:157`, `content-routes-layout.test.ts:148` and `:256` still say "navMenu", and `src/tests/component/CairnAdminShell.test.ts:63-112` names a fixture option `navMenuLabel` beside the `navMenus` override. Found by the whole-branch review of foundation-2 (PR #257). Reads wrong, breaks nothing.
  Placement: milestone surface.
- [ ] **#542** Build `NavTree.svelte`'s copy from the menu's label, so the Action links screen stops saying "Save navigation" `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-11-30)*
  `src/lib/admin/NavTree.svelte` keeps "Navigation saved.", the `Navigation items` list label, and "Save navigation" for every menu, so the `actions` screen reads as if it edited the main navigation. Menu-neutral copy changes the `refused-forms.spec.ts` selectors and the admin baselines, so the menus pass (foundation-2) left it. Fix: derive the strings from `data.menu.label`, update the selectors, regenerate the baselines.
  Placement: milestone surface.

### setup design

- [ ] **#560** The gate harness still drives the deleted `create-cairn-site` launcher for `naive` and `scripted` `#improvement` `#cairn-cms` *(2026-11-17)* *(swept 2026-11-30)*
  `scripts/gate/run-gate.sh:270` requires `create-cairn-site@gate`, and `grade.mjs:427,581` read and run the published launcher, which nothing in this repo builds now. `scripts/gate/README.md:40-41` says both runs wait for the rebuilt command, and :16 lists `--cairn-bin`, but nothing enforces the wait. A `naive` or `scripted` row recorded now would pass for a tool that no longer matches the repo. Make `run-gate.sh` refuse those two legs with one line until the rebuilt command exists, and say in the README what `--cairn-bin` hands the driver (`run-gate.sh:339-346`, `scripted.mjs:33`). Found by the closing reads of PR #260.
  Placement: milestone setup design.
- [ ] **#549** The `doctor` output the docs quote must come from a recorded transcript, and a check must hold the two together `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-11-17)*
  The docs quote a `doctor` report from a recorded transcript, and a check holds the quoted blocks and the recording together. The rebuilt command needs both again: a fresh recording that includes the `config.site-record` check, and a check that fails when the quoted blocks and the recording differ. Found in round `foundation` pass 3 (plan Decisions 16).
  Placement: milestone setup design.
- [ ] **#550** Require a `fix` on every failing check in `cairn doctor --json` `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-11-30)*
  The Go doctor's `wireFix` returned no `fix` for a check with its own remediation, so an agent reading the JSON got no remedy. That code is deleted, but `schema/cairn-doctor.schema.json:33` still makes `fix` optional on every check. The rebuilt `cairn doctor --json` validates against this file (`route-rounds.md:814`). Add an `if`/`then` that requires `fix` when `state` is `fail`, beside the existing `reason` rule at :23-24, so the rebuild cannot ship a bare failure. Found by the diff reviewer in round `foundation` pass 3.
  Placement: milestone setup design.
- [ ] **#551** Write a site's address into `wrangler.jsonc` by serializing the value, never by a pattern match `#improvement` `#cairn-cms` *(2026-11-16)* *(swept 2026-11-17)*
  Setup puts the site's address into JSONC by serializing the value, so its safety does not depend on a pattern elsewhere that rejects quotes and backslashes. Found by the `web-auth-security-reviewer` in round `foundation` pass 3.
  Placement: milestone setup design.
- [ ] **#553** The Cloudflare sign-in's redirect address is fixed at port 49152, so tests need a way to avoid sharing it `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-11-17)*
  The sign-in's redirect address is fixed at port 49152, so two worktrees whose gates run its loopback tests at once fail with `port-in-use`. The rebuilt command's tests need a way to avoid sharing the port, such as binding port 0 where the provider allows it, or a gate that serializes them. Met repeatedly in round `foundation` pass 3.
  Placement: milestone setup design.
- [ ] **#461** The done screen after a no-token run says nothing about what to revoke `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-10)* *(swept 2026-11-17)*
  The token-mode done screen says "Setup stored your Cloudflare API token as an Actions secret ... revoke it in Cloudflare". The no-token screen (rehearsal 2611110552, `t20-done`) says nothing about the deploy key setup minted (a Cloudflare user token named `cairn-deploy-<run id>`, stored in the repository's Actions secrets) or about the authorization "cairn" in Connected Applications, so an owner is not told what to revoke afterwards.
  Absorbs #354.
  Placement: milestone setup design.
- [ ] **#462** The domain chooser paints with nothing selected and gives no response to Enter until the first arrow key `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-10)* *(swept 2026-11-17)*
  Rehearsal shots `t08-domain-chooser` and `t09-domain-selected`: the chooser lists the account's domains with no row selected and no "Enter next" hint, and an owner who presses Enter first sees nothing happen. The empty start is deliberate (an Enter must not accept a domain unread, PR #231), and the line "↑↓ choose" does say what to do, so this is a question for the design, not a one-line default.
  Placement: milestone setup design.
- [ ] **#463** The App name doubles when the site name starts with "Cairn" `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-10)* *(swept 2026-11-17)*
  Setup names the GitHub App `cairn-<site name>`, so a site named "Cairn gate 2611110552" gets the App `cairn-cairn-gate-2611110552`. Cosmetic: the App name is a label the owner can change on the Create page.
  Placement: milestone setup design.
- [ ] **#464** Consider a full-screen installer for the setup TUI `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-10)* *(swept 2026-11-17)*
  Geoff, after the 2026-11-10 rehearsal, verbatim: "We might be able to improve the design by making it a full-screen app." And: "A full screen would allow use a step-by-step status with instructions and education for the user in each step." The rehearsal's TUI screens, redacted, are `t01-shell` to `t20-done` in `~/.local/state/cairn-rehearsal/2611110552/tui-redacted/` (private, outside every repository). No design is proposed here. The print-and-exit half of the original item is covered by round `tui-language`.
  Placement: milestone setup design.
- [ ] **#453** A scripted run's grade has no HTTPS-wait time `#improvement` `#cairn-cms` `#harness` `#initiative:cairn-setup` *(2026-11-10)* *(swept 2026-11-17)*
  A scripted leg writes no setup events, so `grade` reports "the HTTPS wait is missing: no finished domains step in setup events". The interval from the `watch` screen to the `done` screen in `scripted.jsonl` covers setup's whole "Setting up" step, the first deploy and the HTTPS wait together, so reporting it as the wait would mislabel it, and the deploy phases are read separately from GitHub, so subtracting them would be a guess.
  Placement: milestone setup design.
- [ ] **#437** The provider clients take a base address a test harness can point at a fake `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-10)* *(swept 2026-11-17)*
  Setup's provider clients (Cloudflare, GitHub, and the npm registry) take a base address, so a test harness can point them at a fake world and a scripted setup run costs nothing and can run on every PR. It is a regression net, never a substitute for live runs: pass 3's blockers (the sandbox, the working folder, GitHub's install button, apex DNS records) were real-world, and no fake would have caught them. Raised by Geoff in pass 3 of the setup-tooling run.
  Placement: milestone setup design.
- [ ] **#405** The rebuilt `cairn new` tells the owner when a finished run left a credential behind or a step undone `#bug` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-11-30)*
  The deleted Go runner (a96deb40b) recorded two things no screen showed: a keyring entry it couldn't delete (`KeysKept`) and a failed `npm install` (`Done.InstallFailed`). Its status listing named entries only for unfinished runs, so the owner never learned of either. `docs/admin/credentials.md:31` still promises that setup deletes all four keyring entries, and `:49` lists entries only under an unfinished run. The rebuilt command's finished-run output, its status listing, and its agent-lane summary each name any credential left in place, with its removal step, and any step that failed after the site went live. Absorbs #401.
  Placement: milestone setup design.
- [ ] **#355** Set a retention rule for gate run directories `#improvement` `#cairn-cms` *(2026-11-07)* *(swept 2026-11-13)*
  `run-gate.sh` keeps every run directory under `~/.local/state/cairn-gate/runs/` indefinitely (`scripts/gate/run-gate.sh:300,379`). A run's cleanroom directory `/var/tmp/cleanroom/<id>/run` keeps its `urls.log`, transcripts, and captures too. Prune both past an age or a count, keeping any directory a gate row still names. Found by the release-gate-a close reviews (#195).
  Placement: milestone setup design.
- [ ] **#356** Pass `--headed` to the stand-in's browser `#bug` `#cairn-cms` *(2026-11-07)* *(swept 2026-11-13)*
  The sweep honors `--headed` (`scripts/gate/gate.mjs:239`). The stand-in reads the flag too (`scripts/gate/stand-in.mjs:361`), but neither launcher passes it: `run-gate.sh naive` (`scripts/gate/run-gate.sh:289`) and the scripted leg's spawn (`scripts/gate/scripted.mjs:379`). The browser that drives a run's GitHub and sign-in pages is therefore always headless, and `cairn-releasing`'s "rerun once headed" for a stuck GitHub page cannot work. Have `naive` and `scripted` accept `--headed` and pass it to the stand-in. Found by the release-gate-a close reviews (#195).
  Placement: milestone setup design.
- [ ] **#349** Run a scripted leg on the current `gate` snapshot when a pass changes the gate harness `#improvement` `#cairn-cms` *(2026-11-03)* *(swept 2026-11-13)*
  The first three live gate runs on `0.99.0-rc.3` each met a new harness surprise (a stale npx cache, then a GitHub button label), and each cost a fix and a rerun while the release waited. Dev snapshots on `gate` now give a throwaway candidate (`cairn-releasing` SKILL.md:168-174). Nothing yet runs the gate when `scripts/gate/**` changes, because it is not a rerun path (`scripts/gate/record.mjs:31-44`), so a harness break still surfaces at the release's own scripted leg. Add the standing trigger: a pass that changes `scripts/gate/**` runs `run-gate.sh scripted` on the current snapshot before it merges.
  Placement: milestone setup design.
- [ ] **#304** Run the rebuilt `cairn doctor` in a site's `check.yml` `#improvement` `#cairn-cms` *(2026-11-02)* *(swept 2026-11-30)*
  Add a `doctor` step to the scaffold's two `check.yml` files (`scripts/build/setup-overlay/.github/workflows/check.yml:21-28` and `templates/waymark/.github/workflows/check.yml:19-25`), beside `npm run check:cairn` and `npx cairn-guidance check`. The step first planned here ran the Go module at a `tool/v2` tag that will never publish. The rebuilt command ships in the engine package, so the step is `npx cairn doctor .` from the site's installed engine, with no separate pin.
  Placement: milestone setup design.
- [ ] **#302** Add a `precheck` that runs `wrangler types --check` once the rebuilt `cairn new` regenerates types after writing `wrangler.jsonc` `#improvement` `#cairn-cms` *(2026-11-02)* *(swept 2026-11-30)*
  `templates/waymark/worker-configuration.d.ts:2-8` is generated from the template's `wrangler.jsonc`. It carries the config's hash and pins `PUBLIC_ORIGIN` as the literal type `"http://localhost:4173"`. A setup that rewrites the Worker name, database, bucket, or `PUBLIC_ORIGIN` (`templates/waymark/wrangler.jsonc:4,36,42,48`) leaves those types stale unless it then runs `cf-typegen` (`templates/waymark/package.json:27`). The Go setup that did the rewrite is deleted (a96deb40b). Have the rebuilt command regenerate the types after its rewrite, beside #551's serialized write. Then add `wrangler types --check` to the template's `precheck` (`package.json:21`).
  Placement: milestone setup design.
- [ ] **#274** Recapture the `doctor` report transcript when the command is rebuilt `#improvement` `#cairn-cms` *(2026-11-02)* *(swept 2026-11-17)*
  Duplicate of #549, which holds the requirement. The recorded report predates the `config.migrations` check, so the published report shows no such line. Found by T6.
  Placement: milestone setup design.
- [ ] **#400** Setup's failure sentences come from one table `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-11-17)*
  Setup fills each failure's what happened, what it did, what to do, and the prerequisite link from the table entry for its reason, never from strings at the call site, so the two can't drift. The before-you-start page also needs the two headings the anchors name (`#what-you-need-on-your-computer`, `#what-you-need-on-cloudflare`). Found by P3.
  Placement: milestone setup design.
- [ ] **#402** Fit a suffixed closed summary in 24 rows `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-11-17)*
  The closed summary needs 26 rows at 80 columns when the names carry a suffix (the theme row's reason, Decide 7, adds a line), so an 80x24 window shows the too-small screen for it; open edits already fit 24. Found by P3. The countdown half is #468.
  Placement: milestone setup design.
- [ ] **#468** Wire the approval chain's countdown to a runner event `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-13)* *(swept 2026-11-17)*
  `CountdownMsg` is not wired: no runner event gives the view the approval chain's timing, so the browser screen's last-five-minutes countdown never runs. A resume past the approvals also shows the four pending approvals until the runner's first request. Split from #402; found by P3.
  Placement: milestone setup design.
- [ ] **#408** Remove a GitHub App's secrets from a retired wizard record `#bug` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-09)* *(swept 2026-11-30)*
  The retired JavaScript wizard kept the App's private key, client secret, webhook secret, and Cloudflare token in plaintext in `~/.config/cairn/sites/*.json`. The Go `cairn new` that read those records is deleted (a96deb40b), so nothing finds or scrubs them, and `MIGRATION-NOTES.md:144-146` still asks the operator to delete a record by hand. Geoff's ruling stands (2026-11-09, Approval Queue item 20261109T022112-3127080): `cairn` finds old wizard records and removes their secrets, and a migration note alone is not enough. The rebuilt command carries it, and `docs/admin/credentials.md:54` names where the records live. Found by P6's security review.
  Placement: milestone setup design.
- [ ] **#469** The rebuilt `cairn new --plan` stream must not end with an event an agent can read as a finished run `#bug` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-13)* *(swept 2026-11-30)*
  The deleted Go `--plan` (a96deb40b) ended with a `summary` event identical to `--apply`'s. The docs disagree with that: `docs/admin/set-up-with-an-agent.md:80` says the plan "stops where the summary would appear", `:147` says `summary` means "The run finished", and `:120` says to leave the address alone "until the `summary` event arrives". Naive run 2611140542 read the plan's event as apply's, looked the address up early, and poisoned the resolver (#470). `schema/cairn-setup-event.schema.json:13` still gives a plan no kind of its own. The rebuilt plan stream either ends with no `summary`, as `:80` says, or ends with its own kind or a `plan: true` field disclosed in the schema.
  Placement: milestone setup design.
- [ ] **#470** The rebuilt setup's HTTPS wait must not trust a system resolver an early lookup has poisoned `#bug` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-13)* *(swept 2026-11-30)*
  The deleted Go `domains` wait (a96deb40b) polled the site through the system resolver for 15 minutes after the zone's nameserver held each address. A lookup before the record exists caches "no such host" for the zone's 1800-second negative TTL. Run 2611140542 waited 11.4 minutes for a site that a `curl --resolve` reached within the first few. `docs/admin/set-up-with-an-agent.md:120` warns the owner, but the wait itself must not depend on that cache. The rebuilt command dials the address the authoritative nameserver returned, with the site's host as the TLS server name, so the wait proves the certificate and the Worker. It keeps the owner-facing note that their own browser may lag.
  Placement: milestone setup design.
- [ ] **#473** Keep the rebuilt `cairn` command's GitHub App install off all repositories `#improvement` `#cairn-cms` `#security` `#initiative:cairn-setup` *(2026-11-14)* *(swept 2026-11-30)*
  The deleted Go tool's no-token approval 3 installed the App on all repositories, with administration, contents, secrets, and workflows write, so that the install's user token could create the repository. It then deleted that wide install within seconds. Commit a96deb40b deleted that code, but `docs/admin/credentials.md:29` and `docs/admin/setup-reference.md:64` (`approve-install-all`) still describe the step. Geoff accepted the wide grant once (Approval Queue item `20261114-094927-c83bd1`) on condition that a narrower order was sought. The rebuild's setup design weighs two candidates: create the repository with a user token from an authorize-only step before any install, or install on a placeholder repository the owner selects. It counts the browser approvals each one adds.
  Placement: milestone setup design.
- [ ] **#422** Verify a supplied Cloudflare token before the rebuilt `cairn` command creates anything `#improvement` `#cairn-cms` `#security` `#initiative:cairn-setup` *(2026-11-09)* *(swept 2026-11-30)*
  The deleted Go tool accepted `CAIRN_CF_SETUP_TOKEN` with no check, so an expired token, one with too few permissions, or one limited to the owner's IP address (which works locally and fails in Actions) failed partway through, after resources existed. `scope-verdict-setup-token` keeps the variable for the rebuild. Once the account is known, the rebuilt command calls Cloudflare's token verify endpoint and refuses an inactive token before it creates anything, and its docs warn about IP filtering.
  Placement: milestone setup design.
- [ ] **#424** Reopen `scope-verdict-setup-token` at the rebuild: the deploy secret is the whole setup token `#improvement` `#cairn-cms` `#security` `#initiative:cairn-setup` *(2026-11-09)* *(swept 2026-11-30)*
  Under `scope-verdict-setup-token` (`docs/internal/engine-rulings.md`), setup stores the supplied `CAIRN_CF_SETUP_TOKEN` as the site's `CLOUDFLARE_API_TOKEN` Actions secret. The deploy job then holds DNS, Workers Routes, and Email Sending edit, plus Account Settings read, beyond the Workers, D1, and R2 a deploy needs (setup-tooling-2 security read, High). The ruling reopens on a request for a narrower token. That request is this item: a second, deploy-only variable stored as the secret, with the setup token kept local and revoked after setup. Take it to Geoff with #423 when the rebuilt command's credential design is written.
  Placement: milestone setup design.
- [ ] **#423** Install the deploy workflow's dependencies from a lockfile with scripts off `#improvement` `#cairn-cms` `#security` `#initiative:cairn-setup` *(2026-11-09)* *(swept 2026-11-13)*
  `scripts/build/setup-overlay/.github/workflows/deploy.yml:23` runs `npm install` with lifecycle scripts on and no lockfile (the template commits none). The token reaches only the two `npx wrangler` steps (`:29-34`), but as the workflow's own comment says (`:26-28`), an install script can replace the wrangler those steps call, so a compromised dependency can still read the deploy secret. In token mode that secret is the owner's setup token, which is wider than the minted key (#424). Proposed: commit a lockfile in the scaffold and run `npm ci --ignore-scripts` in `deploy.yml` and `check.yml`. Found by the setup-tooling-2 security read.
  Placement: milestone setup design.
- [ ] **#389** Name the new command's setup and credential files in the `auth-data` map of `cairn-build` `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-11-17)*
  Name the rebuilt `cairn` command's setup and credential files in `cairn-build`'s `auth-data` path map: the App key and secret storage, the over-grant sweep, the deploy-key mint, the push token, the Worker secret, and the provider write calls. A fix to any of them gets a failing test first and a per-task security read. Source: P1 whole-branch diff review.
  Placement: milestone setup design.
- [ ] **#393** A stopped keyring probe leaves no stray entry `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-11-17)*
  The opening check probes the keyring by writing an entry and deleting it. A probe killed between its write and its delete leaves an orphan entry, so the rebuilt command makes the probe leave no stray entry or names the entry in its record. Source: P1 whole-branch security review, L-11.
  Placement: milestone setup design.
- [ ] **#397** Keep the rebuilt `cairn` command's token-bearing git calls independent of the site folder's git config `#improvement` `#cairn-cms` `#security` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-11-30)*
  The deleted Go tool (`pushCommit`, `childenv.Git`, gone in a96deb40b) pushed from an existing folder and so trusted its `.git/config`: `remote.<name>.pushurl`, `http.sslCAInfo` and `http.sslCAPath`, every URL-scoped `http.<url>.*` key, `url.*.insteadOf`, and `http.curloptResolve`. Its npm child also inherited `GIT_*` variables. If the rebuilt command pushes with a token through git, it pushes to an explicit URL with exact-URL-scoped config pairs, from a repository it created itself, and it scrubs `GIT_*` from every child's environment. A commit through the GitHub API avoids the class entirely.
  Placement: milestone setup design.

### theme rounds

- [ ] **#574** Write the round `survey` spec (theme-garden G3) `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-22)* *(swept 2026-11-30)*
  The approved route makes G3 its round 15, `survey` (`~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md:1084-1116`). That round puts Survey at `src/lib/themes/survey` and makes it a `cairn new` choice. The G3 design (`specs/2026-11-09-theme-garden-3-survey-design.md`) and its never-launched plan (`plans/2026-11-09-theme-garden-3-plan.md`) are sources, not the spec. Write the spec under `building-from-specs` against `main` and the route, and repoint `docs/STATUS.md:21,40`.
  Placement: milestone theme rounds.
- [ ] **#573** Write the round `features` spec, which builds events as the first feature `#improvement` `#cairn-cms` `#initiative:theme-garden` `#milestone:events` *(2026-11-22)* *(swept 2026-11-30)*
  Round `site-events` and the round-two design are replaced (`specs/2026-11-15-round-two-design.md:3`). Events now lives in the route's round 11, `features` (`~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md:876-921`), which covers `features-1` (the feature form and `cairn add`) and `features-2` (Waymark and Pennant views). The merged `feed` step (#250, `buildICalendarResponse`) stays. Write the spec under `building-from-specs` from that round, and repoint `docs/STATUS.md:21,44-46`.
  Placement: milestone theme rounds.
- [ ] **#546** Move the `cairn-site.json` build check into the engine's `cairnManifest()` plugin `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-11-30)*
  The check lives in the site today (`examples/showcase/src/site/record-check.ts` and a plugin in `vite.config.ts`, copied into `templates/waymark`), with `ajv` as a site devDependency, because `cairnManifest()` sits under `src/lib/vite/`, outside the record pass's file row. Left alone, every site carries a copy of the check and of the `ajv` dependency, and a site that drops the plugin builds with no check. Fix: take the check into `cairnManifest()` so a site's `vite.config.ts` stays plain, keeping Ajv out of the Worker bundle. Found in round `foundation` pass 3 (plan Decisions 4).
  Placement: milestone theme rounds.
- [ ] **#547** Give the site record's `deploy.publicOrigin` and `deploy.emailFrom` patterns in the schema `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-11-30)*
  `schema/cairn-site-1.schema.json:73-80` describes `publicOrigin` as "an https origin with no path" and `emailFrom` as an address, but declares only `type: string`. A hand edit can therefore put any string into canonical, feed, and sitemap URLs (magic links read the runtime `PUBLIC_ORIGIN`, not the record). The build check compiles this schema with Ajv (`examples/showcase/src/site/record-check.ts:21-22`), so a schema pattern is enforced with no second copy. Add `"pattern": "^https://[^/?#]+$"` and an address pattern, and add a failing case to `record-check.test.ts`. Found by the `web-auth-security-reviewer` in round `foundation` pass 3.
  Placement: milestone theme rounds.
- [ ] **#548** Import named keys from `cairn-site.json` so unused record fields stay out of client chunks `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-11-30)*
  `examples/showcase/src/site/cairn.config.ts` (and the template copy) default-imports the whole record, so every client chunk that imports the config inlines `scaffold.engine` and `themeOptions` along with the public `deploy` values. Nothing secret is in the record, but a field added later reaches the browser unasked. Fix: use Vite's named JSON imports (`import { deploy, aiPosture } from '../../cairn-site.json'`) and state in the schema description that the record is public. Found by the `web-auth-security-reviewer` in round `foundation` pass 3.
  Placement: milestone theme rounds.
- [ ] **#484** Two starter posts write `/admin` as inline code, which reads as a path an owner can't click `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-14)* *(swept 2026-11-15)*
  `scripts/build/starter-overlay/src/content/posts/2026-11-07-write-your-first-post.md:9` and `2026-11-03-invite-an-editor.md:14` say "your site's `/admin`". A new site and every catalog demo show these as code, and a demo has no admin at that address. Reword as plain prose (for example "your site's admin, at /admin") in the editor voice. Found in theme-catalog-1.
  Placement: milestone theme rounds.
- [ ] **#481** No blog set exists `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-14)* *(swept 2026-11-15)*
  Waymark's `kinds` is `["blog"]` and `sets/blog/` doesn't exist, so the publish job builds Waymark's demo over `scripts/build/starter-overlay`. Found in theme-catalog-1 ("Calls settled here").
  Placement: milestone theme rounds.
- [ ] **#480** Prove a theme's declared engine minimum, not only that it admits the current engine `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-14)* *(swept 2026-11-15)*
  The theme check's `engine-range` rule (`scripts/theme/check-rules.mjs`, `'engine-range'`) only proves the range admits the engine version in `package.json`. A theme that declares `>=1.2.0` while needing 1.3 passes, and an installer on engine 1.2 then picks a release that breaks. Proving the minimum needs an engine release that reads the catalog, and none exists. Found in theme-catalog-1 ("Calls settled here").
  Placement: milestone theme rounds.
- [ ] **#412** An option sheet that changes an unlayered token's light value loses to `tokens.css` with no color-mode cookie `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-11-09)* *(swept 2026-11-15)*
  `scripts/theme/build-tokens.mjs` writes an option's light rule on `:where(:root)` and the unlayered token on `:root`, so `tokens.css` wins when no cookie pins a mode. Waymark and the options fixture do not hit it, but a theme option that changes a CTA, shadow, or card-border value would. Found by G1's whole-branch review (PR #207, "Known and not done").
  Placement: milestone theme rounds.
- [ ] **#416** Retire the showcase's `/styleguide` route once the viewer's directives page carries its checks `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-09)* *(swept 2026-11-15)*
  The viewer's conformance pages show every directive under any theme, so `/styleguide` is a second home for the same job. It still holds the baselines in `site-visual.spec.ts`, the equivalence spec's focus pages, the only axe run over every directive (`e2e/styleguide.spec.ts`, run by `design.yml`), and a primary-menu entry in `site.config.yaml`. Retire it in this order: port the axe run to the viewer's directives page, move the 10 baselines, then delete the route. Found in theme-garden pass G2 (plan "Calls settled here").
  Placement: milestone theme rounds.
- [ ] **#410** Ship the tokens build to a scaffolded site, or keep `tokens.json` out of the scaffold `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-09)* *(swept 2026-11-14)*
  The lay-in copies a theme's `tokens/tokens.json` and `resolver.json` into a scaffolded site's `src/theme/tokens/`, but `scripts/theme/build-tokens.mjs` ships only in this repository, so a site developer retunes `src/theme/tokens/tokens.css` by hand and `tokens.json` drifts from it. Found in theme-garden pass G1 (register-check on `retheme-by-tokens.md`). Decide whether the build ships in the template or the scaffold leaves `tokens.json` out.
  Placement: milestone theme rounds.

### release

- [ ] **#643** Narrow the dev package's peer range on the engine `#bug` `#cairn-cms` *(2026-12-05)*
  `packages/cairn-cms-dev/package.json:29` accepts any engine (`"*"`), and its handle now reads the
  dev-flag name from the engine. An engine without `CAIRN_DEV_BACKEND_FLAG` could leave the name
  undefined and turn the deployed-host refusal off. Nobody has run it. Security review (Low) on #300.
  Placement: milestone release.
- [ ] **#651** Point `is-it-working.md` readers at the section for build and admin errors `#improvement` `#cairn-cms` *(2026-12-05)*
  Three gaps from #297: no entry for a failed GitHub request under "Install the GitHub App" (commit
  76bd58eff carries proposed text), no line at the top that routes a build or admin error to the new
  section, and "Each section covers one check" no longer fits. The docs go public at release.
  Placement: milestone release.
- [ ] **#639** Keep the sign-in token out of the HTTPS refusal page `#bug` `#cairn-cms` *(2026-12-04)*
  The page echoes the full request URL, query included (`src/lib/sveltekit/condition-response.ts:55`),
  so a plain-http hit on `/admin/auth/confirm?token=...` puts the token in the page. Predates #302.
  Security review of #302 (Info). Geoff wants it ahead of the next release.
  Placement: milestone release.
- [ ] **#638** Stop an encoded mail body from leaking the sign-in token into the send-failure log `#bug` `#cairn-cms` *(2026-12-04)*
  `scrubSendError` (`src/lib/sveltekit/auth-routes.ts:217`) matches the token's exact text, so a
  transport that echoes a quoted-printable or base64 body can leak a split or encoded token. Logging
  only the error's name and code, as `describeLimiterFailure` does, would close it. Security review L1
  (Low) on #302. Geoff wants it ahead of the next release.
  Placement: milestone release.
- [ ] **#596** The Unreleased migration notes still describe the deleted Go `cairn` tool `#bug` `#cairn-cms` *(2026-11-30)*
  `MIGRATION-NOTES.md` under `## Unreleased` keeps about eight paragraphs on the Go command that `a96deb40b` deleted: pipe output and `CAIRN_PLAIN` (:125-128), the `cairn new` opening check (:132), the template shipped for `cairn new` (:136), `npm create cairn-site` installing the prebuilt binary (:143-148), the `CAIRN_CF_SETUP_TOKEN` option (:204-205), the new terminal layout (:217-220), and the `cairn doctor` steps for a site record (:223-230). `CHANGELOG.md:5` already says the tool is removed, so the notes contradict the changelog that ships beside them. Replace the Go paragraphs with one note on the removal, keep the site-record steps with the doctor step cut, and load `cairn-writing-docs`. Found by the 2026-11-30 backlog sweep.
  Placement: milestone release.
- [ ] **#576** Fix five stale wording lines left by the reshape `#improvement` `#cairn-cms` *(2026-11-23)* *(swept 2026-11-30)*
  Each line predates or escaped the reshape's greps. `ROADMAP.md:10` says "This file is a pass dimension". `.claude/skills/cairn-writing-engine-code/SKILL.md:16` says the log table changes "in the same pass". `.claude/skills/cairn-proving-setup/SKILL.md:36` says to "write it to STATUS", and a task never edits `docs/STATUS.md`. `.claude/skills/cairn-releasing/SKILL.md:261` cites "the ruling 10 carve-out in `cairn-build`", which that skill no longer carries, and :266 says the naive budget is "five" runs where `cairn-proving-setup/SKILL.md:95` and Geoff's 2026-11-10 ruling say fifteen. Reword each. Found by the review of pull request 263.
  Placement: milestone release.
- [ ] **#559** `docs/admin/setup-reference.md` says `make reference` generates it, and no such target exists `#bug` `#cairn-cms` *(2026-11-17)* *(swept 2026-11-30)*
  Line 5 of the page says it is generated by `make reference`. The Go tool's Makefile is deleted, so a reader who looks for the generator finds nothing, and the page's "do not edit by hand" has no source behind it. The route design either rebuilds the generator inside the package or retires the line. Found in the Go tool deletion (PR #260), which leaves a page's text alone.
  Placement: milestone release.
- [ ] **#558** `ROADMAP.md:79` cites a `cairn-releasing` section that no longer exists `#bug` `#cairn-cms` *(2026-11-17)* *(swept 2026-11-30)*
  The line points at "The launcher and its platform packages" in `cairn-releasing`, which the Go tool deletion (PR #260) removed with the tool's release. A reader following it lands on nothing. `ROADMAP.md` is outside that pass, so the route design repoints or drops the line when it rewrites the roadmap's tool paragraph.
  Placement: milestone release.
- [ ] **#556** Rewrite the origin bullet in `skills/cairn-extending-a-site/references/public-routes.md` `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-11-30)*
  Lines 25-29 run past the line width and pack four things into one bullet: `deploy.publicOrigin`, the scaffold's `'https://showcase.test'` literal, what the build writes (canonicals, `og:url`, feeds, sitemap), and `PUBLIC_ORIGIN`. Line 29 also says "Setup writes both values" and splits on Workers Builds, but the Go setup is deleted and Workers Builds is gone (Won't do #350). Split the bullet into short sentences, and replace :29 with the hand-change rule (edit both values, rebuild, redeploy). Run `npm run emit:template` after. Found by the diff reviewer in round `foundation` pass 3.
  Placement: milestone release.
- [ ] **#368** Make `bump.mjs` read the version when `--date` is absent `#bug` `#cairn-cms` `#tooling` *(2026-11-07)* *(swept 2026-11-13)*
  `scripts/release/bump.mjs:112-114`: with no `--date`, `dateAt` is -1, so `i !== dateAt + 1` excludes index 0 and `version` reads as `''`, which is the positional version. `node scripts/release/bump.mjs 0.99.0-rc.4` therefore fails unless `--date` is passed. Left alone, every cut that omits the flag fails its first step. Fix: test `dateAt >= 0 && i === dateAt + 1`. Source: rc.4 release retro.
  Absorbs #425.
  Placement: milestone release.
- [ ] **#371** Point the release skill at the reinstall steps, and name the `$app` prune `#improvement` `#cairn-cms` `#docs-process` *(2026-11-07)* *(swept 2026-11-13)*
  `.claude/skills/cairn-writing-engine-code/references/durable-gotchas.md` covers `npx playwright install chromium` after a reinstall or a Playwright bump (:124-128) and `npx svelte-kit sync` in a new worktree (:331-333). `.claude/skills/cairn-releasing/SKILL.md` names neither and does not point at that file. No page says that a reinstall prunes the showcase's generated `node_modules/$app`, which `npx svelte-kit sync` restores. Left alone, each pre-cut sweep rediscovers both from a failing e2e or check. Fix: one line in the release skill's dependency step pointing at the gotchas, plus the `$app` prune in the reinstall gotcha. Source: rc.4 release retro.
  Placement: milestone release.
- [ ] **#372** Make the pre-cut dependency sweep a numbered step of the release skill `#improvement` `#cairn-cms` `#docs-process` *(2026-11-07)* *(swept 2026-11-29)*
  `.claude/skills/cairn-releasing/SKILL.md:56-60` says dependencies are current before the gate, but only as prose inside step 2, ahead of the preflight. The numbered list under step 6, "Cut the candidate" (:167, list at :182-216), has no sweep step. The rc.4 run sheet, built from the numbered steps, left the sweep out, and it ran as an unplanned pass. Fix: give the sweep its own numbered step before the cut, with the skip condition in the step. Source: rc.4 release retro, a planning miss.
  Placement: milestone release.
- [ ] **#359** Move SECURITY.md's reporting contact to the public technical address `#improvement` `#cairn-cms` *(2026-11-07)* *(swept 2026-11-13)*
  `SECURITY.md:10` names the maintainer's login address as the vulnerability-report contact. Change it to `glw@907.life`, the public alias that delivers to the technical mailbox (Geoff, credential-hygiene design approved 2026-11-03, Approval Queue item 20261103T202632-2969677). #initiative:credential-hygiene
  Placement: milestone release.
- [ ] **#290** Walk sign-in, edit-and-save, and publish with a screen reader (Orca) `#improvement` `#cairn-cms` *(2026-11-02)* *(swept 2026-11-13)*
  `keyboard-walk.spec.ts` proves the keyboard path and the focus ring, not what a screen reader announces. On Nav, Tags, Tidy, Editors, and the Create dialog, a refusal is heard only through the move of focus to its alert. That alert is a `div` with `tabindex="-1"` and no role (`focusOnMount`; `NavTree.svelte:149`, `VocabularyAdmin.svelte:168`, `CairnTidySettings.svelte:349`, `ManageEditors.svelte:112`, `ConceptList.svelte:558`), so whether each screen reader speaks it is unproven; add `role="alert"` or a labelled group if one stays silent. The saved flash rides an `sr-only` `role="status"` region on Nav, Tags, and Tidy (`NavTree.svelte:143`). `ConceptList` keeps two polite regions, one for the publish-all flash and one for a delete refusal, a publish-all bounce, or a load error (`ConceptList.svelte:356-359`). Walk the three journeys in Orca with Firefox and with Chromium, and file what is not announced.
  Placement: milestone release.
- [ ] **#168** Hand cairn.pub its routing contract with the release `#improvement` `#cairn-cms` *(2026-10-31)* *(swept 2026-11-30)*
  cairn.pub renders the doc arms from the installed engine, so the release owes it a routing contract. The source is the 2026-09-22 handoff, kept at the `pre-agent-first` tag (`https://github.com/glw907/cairn-cms/blob/pre-agent-first/docs/internal/record/2026-09-22-cairn-pub-docs-handoff.md`).
  - Keep the extension-free `https://cairn.pub/docs/<arm>/<page>` shape, and redirect rather than move. Redirect every retired path to its successor, from the final page set.
  - Before the rebuilt `cairn` command ships, confirm that every URL it prints resolves on the deployed site: each `https://cairn.pub/docs/admin/is-it-working#<anchor>` in a failure block, plus `https://cairn.pub/start`, `https://cairn.pub/deploys`, and `https://cairn.pub/docs`.
  - Serve `https://cairn.pub/schema/` from the nine `schema/*.schema.json` files whose `$id` sits under it (`cairn-adopt-list`, `cairn-auth-check`, `cairn-doctor`, `cairn-health`, `cairn-health-summary`, `cairn-logs`, `cairn-setup-event`, `cairn-sites-list`, and `cairn-theme-check`), since each file's `$id` names that address (for example `schema/cairn-doctor.schema.json:3`). If the rebuilt command drops one of those streams, retire its schema instead of serving it.
  - The theme, catalog, set, and site schemas sit under `https://cairn.pub/schemas/`, which #482 owns.
  - The `0.98.0` pin ceiling stays until that release.
  Placement: milestone release.

## On touch

Each item fires when a task changes the path it names, or when the event it names happens.

- [ ] **#664** Handle a delete refusal once, so a later refresh doesn't reopen the delete dialog `#bug` `#cairn-cms` *(2026-12-07)*
  The form-failure effect in `src/lib/admin/CairnMediaLibrary.svelte` (the `$effect` that reopens the delete dialog on an in-use refusal) tracks `form` and `data.assets`. SvelteKit keeps `form` across `invalidateAll`, so after an editor cancels the reopened dialog, a later action that refreshes `data.assets` (bulk delete's Done, the orphan purge's Done) reruns the effect on the same stale refusal and reopens the dialog unasked. Not reproduced yet; found by the Svelte review of task `editor-dialog-media` (pull request 328), and it predates that change. Fix: remember the handled `form` in a plain variable and skip it, or read `data.assets` under `untrack`, with a test that refreshes after a cancelled refusal.
  Placement: on touch `src/lib/admin/CairnMediaLibrary.svelte`.
- [ ] **#663** Keep a held dialog open on a second Escape while its request runs `#bug` `#cairn-cms` *(2026-12-07)*
  The bulk delete, orphan purge, replace, and upload dialogs pass `holdOpen` to `AdminDialog`, which prevents the `cancel` event (`src/lib/admin/AdminDialog.svelte`, `handleCancel`). Chromium honors a prevented cancel once per user activation, so a second real Escape closes the dialog while the request still runs, and the component stays in its working state behind a closed dialog. Two `userEvent` Escapes during a bulk delete at `c50455967`, before the shell move, read `open` as `[true, false]`; the move keeps that behavior. Fix: the shell refuses a close while `holdOpen` (reopen it, or skip the close path), with a test that sends two real Escapes. Found by task `editor-dialog-media` (pull request 328).
  Placement: on touch `src/lib/admin/AdminDialog.svelte`.
- [ ] **#652** Drop `ConceptList`'s singular-noun fallback the type rules out `#improvement` `#cairn-cms` *(2026-12-06)*
  `src/lib/admin/ConceptList.svelte:259`, `:264`, and `:522` still write `data.singular ?? data.label`, though `ListData.singular` is `singular: string` (`src/lib/sveltekit/content-routes-list.ts:46`). `EditPage` dropped the same fallback in task `editor-state-view` (pull request 318), so left alone the two screens trust one type two ways and a reader cannot tell which is right. Drop the three fallbacks.
  Placement: on touch `src/lib/admin/ConceptList.svelte`.
- [ ] **#641** Report a committed manifest that isn't JSON as `content.manifest-invalid` `#bug` `#cairn-cms` *(2026-12-05)*
  `parseManifest` calls `JSON.parse` with no handling (`src/lib/content/manifest.ts:212`), so a broken
  file throws a bare `SyntaxError`, though the condition says it covers a manifest that doesn't parse.
  The list screen (`src/lib/sveltekit/content-routes-list.ts`) also catches that failure bare, shows a
  generic error, and logs nothing. Found on #297 and #305.
  Placement: on touch `src/lib/content/manifest.ts`.
- [ ] **#642** Keep the URL out of the `identity.logoutUrl` refusal `#bug` `#cairn-cms` *(2026-12-05)*
  `validateLogoutUrl` (`src/lib/sveltekit/guard.ts:142`) puts the whole refused URL into the message
  and `detail`, so a secret in its query lands in build logs. Predates the round; the value is trusted
  config. Security review (Low) on #303.
  Placement: on touch `src/lib/sveltekit/guard.ts`.
- [ ] **#644** Test which hosts `isLocalHost` accepts, and read the dev flag one way `#improvement` `#cairn-cms` *(2026-12-05)*
  `isLocalHost` (`src/lib/dev-flag.ts:35`) guards the dev handle's owner-session bypass with no table
  test, and its doc says a hostname is never a deployment verdict while the handle uses it as one. The
  showcase's `devBackendOptIn` also reads the flag from `process.env`, where the handle's refusal reads
  the Worker env alone. Security review (Low) on #300.
  Placement: on touch `src/lib/dev-flag.ts`.
- [ ] **#645** Cap the error string the commit-failure log records `#improvement` `#cairn-cms` *(2026-12-05)*
  `src/lib/sveltekit/commit-log.ts:41` logs `String(err)` uncapped. Security review (Low) on #300.
  Placement: on touch `src/lib/sveltekit/commit-log.ts`.
- [ ] **#646** Accept only a Cloudflare error code in `errorCode` `#improvement` `#cairn-cms` *(2026-12-05)*
  `errorCode` (`src/lib/mail/send.ts:57`) logs any string `code` with no cap or scrub. Accepting only
  `/^E_[A-Z_]{1,40}$/` would close it. Security review L2 (Low) on #302.
  Placement: on touch `src/lib/mail/send.ts`.
- [ ] **#647** Give the SvelteKit control-flow rethrow one helper `#improvement` `#cairn-cms` *(2026-12-05)*
  Five catch blocks hand-write `if (isRedirect(err) || isHttpError(err)) throw err;`, in
  `auth-routes.ts`, `cairn-admin.ts`, `admin-action.ts`, and twice in `section-action.ts`. A sixth
  site can drop it, as #637 shows. Found on #302.
  Placement: on touch `src/lib/sveltekit/section-action.ts`.
- [ ] **#648** Read the media manifest in the dev seed tool through `readMediaManifest` `#improvement` `#cairn-cms` *(2026-12-05)*
  `parseJsonOrNull` (`packages/cairn-cms-dev/src/media-seed/bin.ts:14`) repeats the missing-or-corrupt
  rule, so the two can drift. Found on #300.
  Placement: on touch `packages/cairn-cms-dev/src/media-seed/bin.ts`.
- [ ] **#649** Share the file walk and `<script>` extraction between two checks `#improvement` `#tooling` `#cairn-cms` *(2026-12-05)*
  `check-layers.mjs` and `check-errors.mjs` each hold `listFiles` and the script extraction, so a fix
  to one misses the other. Move both to `scripts/checks/shared.mjs`. Found on #298.
  Placement: on touch `scripts/checks/`.
- [ ] **#650** Give the GitHub failures that a retry can't fix their own remedy `#bug` `#cairn-cms` *(2026-12-05)*
  `github.request-failed` reads as transient while it blocks work. A tree cut at the listing cap
  (`src/lib/github/repo.ts:57`) repeats every time, and a 422 on branch create (`branches.ts`) needs
  a different fix. The round's spec fixed the wording, so it was left. Found on #297.
  Placement: on touch `src/lib/github/`.
- [ ] **#640** Fix the admin drawer overlay screenshot test that passed only on retry `#bug` `#cairn-cms` `#tooling` *(2026-12-04)*
  `examples/showcase/e2e/admin-visual.spec.ts`, `admin drawer overlay — light — 390px`, failed once and
  passed on retry in pull request 304's CI: the "Site content" dialog was not visible in time. The cause
  is untraced. Left alone it can redden an unrelated pull request.
  Placement: on touch `examples/showcase/e2e/admin-visual.spec.ts`.
- [ ] **#637** Let a redirect or error thrown by the sign-in limiter call itself through `#bug` `#cairn-cms` *(2026-12-04)*
  `signInRateLimited` (`src/lib/sveltekit/auth-routes.ts:187`) rethrows only what the site's resolver
  throws. A `redirect()` or `error()` from `limit()` degrades to open, where `section-action.ts:333`
  lets it through, so a site's hard stop is ignored at sign-in. One line and a test. Review of #302.
  Placement: on touch `src/lib/sveltekit/auth-routes.ts`.
- [ ] **#636** Cap GitHub's response body in a `github.request-failed` message `#improvement` `#cairn-cms` *(2026-12-04)*
  A refused head read on a save writes GitHub's whole response body into the `commit.failed` record's
  `error` field, and a 5xx edge page can be large HTML. `src/lib/github/repo.ts`. Cap it near 300
  characters, as `entry.save_prior_read_failed` does. Security review L1 (Low) on #301.
  `CairnError.detail` can now carry that raw body too, and its doc comment invites showing it to an
  editor. No screen does today (review L2).
  Placement: on touch `src/lib/github/`.
- [ ] **#633** Fix the media alt-and-name test that passed only on retry `#bug` `#cairn-cms` `#tooling` *(2026-12-03)*
  `examples/showcase/e2e/media-library.spec.ts`, "edit the default alt and the name: the mediaUpdate commit lands the new slug and name on main", passed only on retry in pull request 292's CI. The cause is untraced. Left alone it can redden an unrelated pull request.
  Placement: on touch `examples/showcase/e2e/media-library.spec.ts`.
- [ ] **#635** Drop the showcase's second copy of wrangler `#improvement` `#cairn-cms` `#tooling` *(2026-12-03)*
  The showcase pins wrangler 4.171.0, but `@cloudflare/vite-plugin` 1.70.2 pins 4.168.0, so its lockfile carries both and the two can behave differently. No plugin release pinned 4.171.0 when pull request 294 looked.
  Placement: trigger an `@cloudflare/vite-plugin` release that pins the showcase's wrangler.
- [ ] **#627** Warn when a site still passes the removed `auth.send` option `#improvement` `#cairn-cms` *(2026-12-03)*
  Pull request 294 removed `auth.send`. A JavaScript site that still passes it gets no error, and its mail goes through the `EMAIL` binding instead. Fix: log a warning once when the admin is built with the option present, with an event in the log vocabulary. Geoff approved filing it at the `layers` sitting.
  Placement: on touch `src/lib/sveltekit/cairn-admin.ts`.
- [ ] **#628** Correct the `HASH_RE` source in the media seed comment `#bug` `#cairn-cms` `#tooling` *(2026-12-03)*
  `packages/cairn-cms-dev/src/media-seed/assemble.ts:93` says `HASH_RE` and `R2_EXT_RE` live in `media/naming.ts`; the file imports them from `/internal`. A reader looks in the wrong place. Found by pull request 295.
  Placement: on touch `packages/cairn-cms-dev/src/media-seed/assemble.ts`.
- [ ] **#624** Update eval S02 for the removed navLayout `roles` list `#bug` `#cairn-cms` `#tooling` *(2026-12-03)*
  `.claude/skills/cairn-writing-docs/evals/site-cases/s02-sidebar-and-roles.json` cites `roleMatches` (lines 15 and 77), which commit 2fb41fa97 removed, and expectation 4 and check 2 still allow a `roles` list on a section or entry. The key is now ignored (#620), so the case can grade a site correct on a rule that does nothing. Fix: grade on the access map alone and drop both cites. Found by the layers-site task (PR 293).
  Placement: on touch `.claude/skills/cairn-writing-docs/evals/site-cases/s02-sidebar-and-roles.json`.
- [ ] **#620** Reject a leftover `roles` or `ownerOnly` key on a `navLayout` entry `#improvement` `#cairn-cms` *(2026-12-02)*
  `validateEntry` (`src/lib/sveltekit/admin-nav.ts:92`) checks the icon and the href and ignores other keys. PR 284 removed `roles` and `ownerOnly`. A site that skips the `Consumers must:` line and escapes the type check keeps the key, gets no error, and shows the link to every role the access map admits. Pages stay guarded by the access map. Fix: throw on either removed key and name the access-map rule that replaces it. Found by PR 284's diff review.
  Placement: on touch `src/lib/sveltekit/admin-nav.ts`.
- [ ] **#621** Correct the walk-root list in the `check-options` header `#bug` `#cairn-cms` `#tooling` *(2026-12-02)*
  The header comment (`scripts/checks/check-options.mjs:8-12`) lists `defineRegistry` among the root entry's walk roots and counts 20 pairs. PR 286 removed that export, so there are 19. The check passes; a reader trusts a wrong list. Found by PR 286's diff review.
  Placement: on touch `scripts/checks/check-options.mjs`.
- [ ] **#622** Retire the deferred ruling `expandablerow-colspan` `#improvement` `#cairn-cms` *(2026-12-02)*
  `docs/internal/engine-rulings.md:260` defers a `colspan` variant of `ExpandableRow` until a second consumer asks. PR 286 removed the component, so a later triage could reopen a variant of something that no longer exists. Fix: mark the entry moot. Found by PR 286's diff review.
  Placement: on touch `docs/internal/engine-rulings.md`.
- [ ] **#623** Fix four surface-leak notes that say "that action" of two actions `#bug` `#cairn-cms` `#tooling` *(2026-12-02)*
  In `scripts/checks/check-surface-leaks.json`, the notes for `BranchRef`, `MediaAltPropagateFailure`, `MediaBulkFailure`, and `MediaReplaceFailure` name two actions and then say "that action". A reader checking the verdict cannot tell which one it rests on. Found by PR 287's diff review.
  Placement: on touch `scripts/checks/check-surface-leaks.json`.
- [ ] **#614** Fix the showcase signups comment that calls the `ownerOnly` nav flag cosmetic `#bug` `#cairn-cms` *(2026-12-02)*
  `examples/showcase/src/routes/admin/signups/+page.server.ts:10` ends "the ownerOnly nav flag is cosmetic only". Task `surface-options` of `docs/internal/plans/2026-12-01-surface-spec.md` removes that flag, and the sidebar then reads the access map alone. The task leaves the comment because the route is a sign-in path, and an edit there would make it a sign-in task. A developer who copies the route reads about a flag that no longer exists. Fix: end the sentence at "would already have refused". Found while planning the round `surface` spec.
  Placement: on touch `examples/showcase/src/routes/admin/signups/+page.server.ts`.
- [ ] **#608** Count nested rules in `check-custom-surface` `#bug` `#cairn-cms` *(2026-12-01)*
  `scripts/checks/check-custom-surface.mjs` undercounts rules nested inside another rule: the count moved from 32 to 30 when pull request 274 removed no rule. The check passes while its number drifts. Found by pull request 274's reviewer.
  Placement: on touch `scripts/checks/check-custom-surface.mjs`.
- [ ] **#606** Fix the stale `ContentRoutes` citation at `engine-rulings.md:84` `#bug` `#cairn-cms` *(2026-12-01)*
  `docs/internal/engine-rulings.md:84` cites the foundations-B `ContentRoutes` precedent, a symbol pull request 275 unexported. Left as written because the file was outside that task's Files line.
  Placement: on touch `docs/internal/engine-rulings.md`.
- [ ] **#605** Add `--force` to the `d1 migrations apply` step in the Workers Builds recipe `#bug` `#cairn-cms` *(2026-12-01)*
  `docs/admin/deploys.md:94` runs `npx wrangler d1 migrations apply AUTH_DB --remote` without `--force`, the flag #582 adds to the starter deploy workflow. A site that copies this recipe stops at the prompt in a non-interactive build. Found out of scope by pull request 276.
  Placement: on touch `docs/admin/deploys.md`.
- [ ] **#604** Require a nonce hash in `issueToken` `#improvement` `#cairn-cms` *(2026-12-01)*
  `issueToken` in `src/lib/auth/store.ts` still types its nonce as `string | null`, and a `null` writes an unbound row that `consumeToken` confirms from any browser holding the link (`nonce_hash IS NULL OR nonce_hash = ?`). The one engine caller, `src/lib/sveltekit/auth-routes.ts:296`, always passes a hash, so nothing writes such a row today. Narrow the parameter to `string`, update the test call sites that pass `null`, and consider dropping the `IS NULL` arm once no row can carry it. Pre-existing; found by the security review of the `delete-signin` task (pull request 277).
  Placement: on touch `src/lib/auth/store.ts`.
- [ ] **#603** Refuse a preview row whose expiry is not a number `#improvement` `#cairn-cms` *(2026-12-01)*
  `loadPreview` in `src/lib/sveltekit/preview.ts` rejects with `row.expiresAt <= Date.now()`, which is false for NaN, so a row whose `expires_at` holds non-numeric text (a hand-edited or bad migration) is served. The old SQL `expires_at > ?` passed such a row too, so this is not a regression. Write the check as a positive validity test, `!(row.expiresAt > Date.now())`, with a test for a NaN row. `findPreviewToken` in `src/lib/auth/preview-store.ts` no longer filters expired rows either, so a future caller that reads its name as "valid token" would fail open; a name that says it returns any row would close that. Found by the security review of the `delete-signin` task (pull request 277).
  Placement: on touch `src/lib/sveltekit/preview.ts`.
- [ ] **#602** Refuse to cache an empty installation token `#improvement` `#cairn-cms` *(2026-12-01)*
  `createInstallationTokenCache` in `src/lib/github/signing.ts` caches whatever `mint` returns, an empty string included, for 55 minutes. If the token endpoint ever answered 200 with no token, every call in that window would send an empty bearer and fail on auth. Reject an empty or non-string token before caching, with a test. Pre-existing; found by the security review of the `delete-signin` task (pull request 277).
  Placement: on touch `src/lib/github/signing.ts`.
- [ ] **#581** Take prettier-plugin-svelte 4.2.0 with a showcase reformat `#improvement` `#cairn-cms` *(2026-11-29)* *(swept 2026-11-30)*
  prettier-plugin-svelte is pinned at exactly 4.1.1 in `examples/showcase/package.json` and the template, because 4.2.0 fails the showcase `format:check` on `src/routes/admin/theme-kit/+page.svelte`, `src/theme/components/SiteFooter.svelte`, and `SiteHeader.svelte`. It moves an inline element's content, such as `<span>{siteName}</span>`, onto its own lines, which can add rendered whitespace. Left alone, the pin falls behind every later release. Run `npm run format` in the showcase on 4.2.0, re-emit the template, check the header and footer for a whitespace change, and let CI's width matrix confirm no baseline moved. Found by the `deps-sweep` task (pull request 268).
  Placement: trigger the next dependency sweep.
- [ ] **#579** Clear the last four `npm audit` findings once `eslint-plugin-tsdoc` widens its `typescript-eslint` pin `#improvement` `#cairn-cms` *(2026-11-23)* *(swept 2026-11-29)*
  `eslint-plugin-tsdoc@0.5.4` (the newest) depends on `@typescript-eslint/utils` at `~8.56.0`, so `npm ls minimatch` still shows `minimatch@10.2.6` under `eslint-plugin-tsdoc/node_modules/@typescript-eslint/typescript-estree@8.56.1`. That is Dependabot alert 1 (medium, development scope: a denial of service in `minimatch` globparts, reached only through lint). The bump of `typescript-eslint` to 8.74.0 cleared the other path, and `npm audit` went from 8 findings to 4. An `overrides` entry for `@typescript-eslint/utils` under `eslint-plugin-tsdoc` did not take in `npm install`, so none is kept. The unblock condition is a `eslint-plugin-tsdoc` release past 0.5.4 whose `@typescript-eslint/utils` range admits 8.74 or later: run `npm update eslint-plugin-tsdoc`, `npm dedupe`, and confirm `npm audit` prints no findings. Until then the alert stays open and `npm audit fix --force` stays off, since its fix downgrades `eslint-plugin-tsdoc` to 0.4.0. Found by the reshape's step 9 and the `standards:dependency-upgrade` pass on 2026-11-23.
  Dependabot alert 3 (medium, 2026-12-01, `minimatch` up to 11.0.7) is the same `minimatch@10.2.6` path (checked 2026-12-03).
  Placement: trigger the next dependency sweep.
- [ ] **#575** Drop `cairn-implementer` from the component table in `docs-register.md` `#improvement` `#cairn-cms` *(2026-11-23)* *(swept 2026-11-30)*
  `.claude/skills/cairn-writing-docs/references/docs-register.md:287-288` still names the `cairn-implementer` agent, deleted by the reshape's task 1 (pull request 263). A drafter reading the register is sent to an agent that no longer exists. Reword both guidance cells to name `cairn-build`. Found by the cairn-cms reshape's task 1 review.
  Placement: on touch `.claude/skills/cairn-writing-docs/references/docs-register.md`.
- [ ] **#564** No test pins that a docs-gate or row run never checks the installs, and `--page` can leave a docs-gate run empty `#improvement` `#cairn-cms` `#tooling` *(2026-11-20)* *(swept 2026-11-30)*
  Only a `close` run checks the installs (`scripts/checks/run.mjs`), and `checks-3` relies on it, but `check-run.test.ts` has no case where `exists: () => false` leaves a docs-gate or row run unrefused. Separately, `docs-gate check:vale-rules --page docs/x.md` narrows to zero steps, still builds, and prints `check:docs-gate: OK (0 check(s))`. Found by `checks-1`'s whole-branch review (PR #261).
  Placement: on touch `scripts/checks/run.mjs`.
- [ ] **#565** `durable-gotchas.md` still tells a caller to put the heap prefix on `npm run check` `#improvement` `#cairn-cms` `#tooling` *(2026-11-20)* *(swept 2026-11-30)*
  `.claude/skills/cairn-writing-engine-code/references/durable-gotchas.md:354-365` says to run `NODE_OPTIONS=--max-old-space-size=6144 npm run check` in the light lane. The `check` row now sets that heap itself (`scripts/checks/registry.mjs:49`), so the prefix is redundant. Cut the prefix advice and keep the section's `checkJs` note on `scripts/checks/*.mjs`. Found by `checks-1`'s whole-branch review (PR #261).
  Placement: on touch `.claude/skills/cairn-writing-engine-code/references/durable-gotchas.md`.
- [ ] **#552** Record two pass-3 operational traps in `durable-gotchas.md` `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-11-17)*
  Two traps cost this pass time and are written nowhere: (1) the showcase `format:check` and the tsdoc `@param name -` rule reject a doc comment the root checks accept; (2) where the prerendered `robots.txt` and feed land in a showcase build (the parity hash run had to find them). Fix: add one anchor each to `.claude/skills/cairn-writing-engine-code/references/durable-gotchas.md` and extend the skill's description. A third trap, a `skills/**` edit leaving the emitted template copy stale, is already written there. Found in round `foundation` pass 3.
  Placement: on touch `.claude/skills/cairn-writing-engine-code/references/durable-gotchas.md`.
- [ ] **#555** The showcase hello post shows a broken hero and a literal "[Heads up]" `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-11-30)*
  The hero `media:hello-hero.00112233445566aa` (`examples/showcase/src/content/posts/2026-01-15-hello.md:5-6`) is a fixture row (`src/content/.cairn/media.json:2-14`, sha256 a repeating placeholder) with no stored bytes. `e2e/media-hero.spec.ts:37,77` asserts only the `src`, so the image 404s unnoticed. In the same post, `:::alert{role=caution}` puts `[Heads up]` on a body line (:28-29) rather than as the label (`:::alert[Heads up]{role=caution}`), so it renders literally. Every site-visual baseline cut from this page carries both. Seed a real image (or point the hero at one the showcase serves), move the label, and let CI regenerate the baselines. Found by the pass-3 visual verifiers.
  Placement: on touch `examples/showcase/src/content/`.
- [ ] **#539** Harden Pennant's `home-split.ts` banner scanner against markup the engine's sanitizer does not produce today `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-11-30)*
  `themes/pennant/components/home-split.ts` reads `<script>`, `<style>`, and `<textarea>` bodies as markup, ends a comment only at `-->` and not `--!>`, and keeps scanning after a tag it cannot parse or a negative depth instead of returning the whole body. `home-split.test.ts` lacks those cases, plus an unquoted attribute, uppercase `</DIV>`, a void tag, `<!-- </div> -->`, and single quotes. `splitAtLastRule` in `examples/showcase/src/routes/(site)/home.ts` has the same `--!>` gap. Nothing is reachable today, because the input is sanitized serializer output with double-quoted attributes and no scripts, styles, or comments. Pennant 1.0.0 merged with these open on Geoff's say. Pennant 1.0.1 shipped without them, so they land in the release after it.
  Placement: trigger the next Pennant release after 1.0.1.
- [ ] **#584** The header marks "Writing" active on a home page at `/` `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-11-15)* *(swept 2026-11-30)* *(renumbered from #502, 2026-11-30)*
  Waymark's nav treats `/` as the writing index, which was true until `home` took the address. Found by the `pennant-2` visual grade (PR #253): the active state and `aria-current` point at the wrong page. Fix: match the writing link on `/archive` when a home page exists.
  Placement: on touch `templates/waymark/src/routes/`.
- [ ] **#585** After an actions save, the commented `actions` example offers a second `actions:` key `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-15)* *(swept 2026-12-01)* *(renumbered from #501, 2026-11-30)*
  The `actions` menu ships commented out in the starter's `site.config.yaml` (`templates/waymark/src/site/site.config.yaml:18-23`, pass `pennant-2`, PR #253). `setMenu` (`src/lib/nav/site-config.ts:355`) keeps that comment across a rewrite. After the admin's first actions save, the file holds a real `actions:` key, and the comment still says "uncomment it", so a developer who follows it writes a duplicate key. Fix: drop the comment block when `setMenu` writes the `actions` key, or move the example to the docs.
  Placement: on touch `src/lib/nav/site-config.ts`.
- [ ] **#586** Test the page-2 "Newer" link on `/archive/2`, which points at `/archive/1` `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-15)* *(swept 2026-11-30)* *(renumbered from #500, 2026-11-30)*
  Found reviewing `pennant-2` (PR #253): no test asserts the link, so a change to the archive's page-1 address would break it silently.
  Placement: on touch `templates/waymark/src/routes/`.
- [ ] **#588** `/archive/1` renders a pagination nav with no links when the archive has one page `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-11-15)* *(swept 2026-11-30)* *(renumbered from #498, 2026-11-30)*
  An empty `nav` is announced to a screen reader as a landmark with nothing in it. Found in `pennant-2` (PR #253) accessibility review.
  Placement: on touch `templates/waymark/src/routes/`.
- [ ] **#589** The sitemap lists a `home` page marked `noindex` `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-11-15)* *(swept 2026-11-17)* *(renumbered from #497, 2026-11-30)*
  The home page's entry carries the sitemap row `/` by its own rule, which does not read the page's robots setting. An owner who sets `noindex` on `home` still advertises `/`. Found in `pennant-2` (PR #253) review.
  Placement: on touch `templates/waymark/src/routes/`.
- [ ] **#590** The `hasHomePage` check is copied into five route files, and `/home` is hard-coded in four places instead of reading `entry.permalink` `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-15)* *(swept 2026-11-30)* *(renumbered from #496, 2026-11-30)*
  Renaming the page's permalink would need nine edits that nothing ties together. Fix: one helper in `home.ts`, read everywhere. Found in `pennant-2` (PR #253) review.
  Placement: on touch `templates/waymark/src/routes/`.
- [ ] **#591** `EntryRow` renders its date in a `div`, not a `time` with a `datetime` attribute `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-15)* *(swept 2026-11-30)* *(renumbered from #495, 2026-11-30)*
  A machine can't read the row's date. The change alters the no-home front page's bytes, so it moves the golden in `examples/showcase/e2e/fixtures/home-golden/`. Found in `pennant-2` (PR #253) accessibility review.
  Placement: on touch `templates/waymark/src/routes/`.
- [ ] **#597** One unit test fails when the machine has no DNS, so a network outage turns the fast lane red `#bug` `#cairn-cms` `#tooling` *(2026-11-14)* *(swept 2026-11-20)* *(renumbered from #489, 2026-11-30)*
  `src/tests/unit/workflow-yaml.test.ts:471` runs actionlint through `go run github.com/rhysd/actionlint/cmd/actionlint@v1.7.12`, which fetches the module from `proxy.golang.org` when the Go cache lacks it. Fix: have the actionlint test skip with a printed reason when the module can't be fetched, or run a pinned binary. Name lookup removed from the mail tests; the outage's cause is unconfirmed.
  Placement: on touch `src/tests/unit/workflow-yaml.test.ts`.
- [ ] **#488** A lay-in of the theme a site already holds still rewrites `app.html` and `theme-names.ts`, so `vite dev` reloads once for nothing `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-14)* *(swept 2026-11-30)*
  `generateThemeNames` (`scripts/theme/theme-names.mjs:89-90`) writes both files on every call, with no comparison against what is there. Since #248 the lay-in's copy (`mirrorTheme` in `scripts/theme/lay-in.mjs`) writes only files whose bytes differ, so these two writes are what is left to trigger a reload when nothing changed. Fix: write each file only when its content differs, with a test beside "a lay-in over a laid-in theme rewrites only the files that changed". The viewer's captured dev-server output (`launch` in `scripts/theme/viewer/site.mjs`) also grows without limit for a session; cap it in the same change. Found fixing #471.
  Placement: on touch `scripts/theme/`.
- [ ] **#483** A catalog demo's canonical and feed links point at `https://showcase.test/` `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-11-14)* *(swept 2026-11-14)*
  `scripts/catalog/demo.mjs` builds over the showcase copy, whose `publicOrigin` is `'https://showcase.test'` (`examples/showcase/src/site/cairn.config.ts:37`), so every demo page's canonical URL, `og:url`, feed, and sitemap name a placeholder host. Fix: have `buildDemo` write the theme's public origin, from `DEMO_ORIGIN` with `{id}` replaced, into the composed site's `publicOrigin` before the build, with a test on the built `index.html`. Found in theme-catalog-1.
  Placement: on touch `scripts/catalog/`.
- [ ] **#482** Serve the theme, catalog, set, and site schemas at their `$id` addresses from the rebuilt cairn.pub `#feature` `#cairn-cms` `#initiative:theme-garden` *(2026-11-14)* *(swept 2026-11-15)*
  `schema/cairn-theme-1.schema.json`, `schema/cairn-catalog-1.schema.json`, and `schema/cairn-set-1.schema.json` declare `$id` addresses of the form `https://cairn.pub/schemas/<name>/1.json`, and round `foundation` pass 3 adds `schema/cairn-site-1.schema.json` in the same form. None answers today, so a reader that resolves a `$schema` or `$id` fails until cairn.pub serves them. This item owns the `https://cairn.pub/schemas/` addresses; #168 owns `https://cairn.pub/schema/`, where the `cairn` tool's own schemas sit. Found in theme-catalog-1 (design "The catalog file").
  Placement: trigger the cairn.pub rebuild.
- [ ] **#457** The standing probe cannot exercise the unsandboxed retry `#improvement` `#cairn-cms` `#harness` `#initiative:cairn-setup` *(2026-11-10)* *(swept 2026-11-13)*
  `cleanroom probe` tells its agent to run each backticked command as written, once, with no way to say "with the Bash tool's `dangerouslyDisableSandbox` parameter", so its 37 items test nothing about the retry the template now allows. The retry check on template `5975706c…` (`research/proving/retry-probe.md`) was one hand-run session: the prompt appeared, and "No" kept the command from running. Add a probe item word (for example `retry`) that the agent runs with the parameter set and that passes on the prompt, so a template change that drops the ask rule fails the probe.
  Placement: trigger the next `cleanroom` change in glw907/workstation.
- [ ] **#456** Three small gaps in the grader's and the stand-in's new handling `#improvement` `#cairn-cms` `#harness` `#initiative:cairn-setup` *(2026-11-10)* *(swept 2026-11-13)*
  Found in #235's whole-branch review. `grade --reason` takes the next argument even when it is a flag, so `--reason --end stall` records "--end" as the reason, and `--reason` with `--end budget` or with no `--end` is ignored without a word; refuse both. The stand-in waits its full 20 minutes when no nameserver can be asked (the new `undefined`) and then fails with "never answered from its zone's nameservers", which mislabels a blocked port 53. The stall reason strips control characters but not U+0085, which JavaScript's `\s` also misses; add `\u0080-\u009f` to the class.
  Placement: on touch `scripts/gate/grade.mjs`.
- [ ] **#413** A theme's unlayered `:root` roles do not recompute in a nested `[data-theme]` subtree `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-09)* *(swept 2026-11-15)*
  The engine's role defaults in `src/lib/public/cairn-public.css` sit on `:root, [data-theme]` and recompute in a nested theme, but the `:root` block `scripts/theme/build-tokens.mjs` writes into a theme's `tokens.css` (Waymark: `--cairn-scroll-cue`, which reads `--cairn-code-bg`, `--cairn-shadow`, the CTA set, and `--cairn-caption-tracking`) resolves at `:root` only, as do the two `@theme` colors. A nested `[data-theme]` subtree therefore keeps the root's values. Found by G1's whole-branch review (PR #207).
  Placement: trigger a theme or site needs a nested theme scope.
- [ ] **#415** Test the lay-in's overlap check on a symlinked theme directory `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-09)* *(swept 2026-11-15)*
  The check compares real paths since G1's review, but no test covers a symlinked theme. Found by G1's whole-branch review (PR #207).
  Placement: on touch `scripts/theme/lay-in.mjs`.
- [ ] **#417** Let a theme designer outside this project run the theme viewer `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-09)* *(swept 2026-11-15)*
  The viewer needs a clone of this repository and runs on a showcase copy. A theme designer should be able to run the viewer from the published package, without a clone, by following one docs page that names no path only this repository has (Geoff, 2026-11-09; the design says outsiders may use the viewer later). Decide what ships (the conformance set, the viewer scripts, and Chromium as a peer dependency) and how the viewer finds the engine when the package is the only install. It already needs no Cloudflare account. Found in theme-garden pass G2.
  Placement: trigger the first outside theme is offered to the catalog.
- [ ] **#418** `rehypeSlug` runs after the sanitize step, so a heading id is unprefixed and can collide with a footnote id `#improvement` `#cairn-cms` *(2026-11-09)* *(swept 2026-11-13)*
  A heading titled `user-content-fn-1` slugs to the id of the footnote definition. The author can only hijack their own page, and an unprefixed id also creates a `window[id]` named property. Fix: slug before the sanitize step, or give slug ids the sanitize prefix. Found by the web-auth-security read of theme-garden G2's T2.1 (`src/lib/render/pipeline.ts`).
  Placement: on touch `src/lib/render/`.
- [ ] **#419** Measure a font pairing an option selects, once a theme has one `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-09)* *(swept 2026-11-15)*
  The theme check's `fonts` rule sums every manifest font as the theme's one pairing, because no manifest option selects fonts yet. A theme that offers a font option needs the 400 KB limit measured per pairing. Found by G2's whole-branch review.
  Placement: trigger the first theme ships a font option.
- [ ] **#388** Give the template a neutral starter tag vocabulary `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-11-30)*
  `templates/waymark/src/site/site.config.yaml:24-34` still lists the trail demo's tags (`trail-reports`, `gear`, `weather`, `routes`, `season-notes`). No starter post uses them (none of the seven posts under `templates/waymark/src/content/posts/` has `tags`), and every new site inherits them in its `/admin` tag list. The Go scaffold that rewrote the trail description is deleted (a96deb40b), so the template is now the only carrier. Rule on a neutral starter set or an empty vocabulary, and land it in the template.
  Placement: on touch `templates/waymark/src/site/`.
- [ ] **#369** Give `preflight.mjs` a recut mode `#improvement` `#cairn-cms` `#tooling` *(2026-11-07)* *(swept 2026-11-13)*
  `scripts/release/preflight.mjs:60-61` refuses a non-stable cut with "## Unreleased is missing or empty; there is nothing to release" once the window was folded into a version section, and there is no mode that accepts a recut of the same candidate (lines 53-55 also refuse a version already published). Left alone, a recut after a failed publish or a late fix has no supported path and the maintainer edits the changelog to satisfy the check. Proposed: a `--recut` flag that checks the folded section for the version instead of `## Unreleased`. Source: rc.4 release retro.
  Placement: trigger a recut of a version already cut.
- [ ] **#374** Reword "friction" as "backlog" across the repo `#improvement` `#cairn-cms` `#docs-process` *(2026-11-07)* *(swept 2026-11-13)*
  Geoff (2026-11-07): "Any reference to friction should be removed it. should be backlog." The uses left: `docs/internal/record/2026-11-07-dependency-sweep.md:62`, and the open items in `ROADMAP.md` and `BACKLOG.md`. The proving loop's "friction list" (`.claude/skills/cairn-proving-setup/SKILL.md`, `references/owner-card.md:5`) becomes "backlog list" (Geoff, 2026-11-13). The grader's `## Friction` heading (`scripts/gate/grade.mjs:881`) and its tests are renamed in the same change, so the whole rename waits for the next task that changes `scripts/gate/`, which owes the #349 gate run. Leave quoted Done and Won't do text, URLs that name `docs-friction-log.md`, plain English ("low-friction tooling"), and the spellcheck dictionary. Source: Geoff's ruling.
  Placement: on touch `scripts/gate/`.
- [ ] **#327** Stop `npm update --save` rewriting a workspace's peer ranges `#improvement` `#tooling` *(2026-11-02)* *(swept 2026-11-13)*
  On the root manifest, `npm update --save` rewrote `packages/cairn-cms-dev`'s `peerDependencies` (`"*"` to `file:../..`, `^3` to `^3.1.1`), and a failing `prepare` (`npm run package`) rolled the install back with a SyntaxError and no hint of the cause. `standards:dependency-upgrade` step 4 should say to run `--ignore-scripts` first and to diff every workspace `package.json`. Recurred at the 0.99.0-rc.4 pre-cut sweep: `npm update --save` rewrote the `packages/cairn-cms-dev` peers again (the peer ranges at `packages/cairn-cms-dev/package.json:28-31` are the ones at risk). The same sweep's vitest major also hit ERESOLVE on the old exact `@vitest/browser` peer pins; vitest, `@vitest/browser`, and `@vitest/browser-playwright` now move together at `^5.1.0` (#331), so the lesson for the skill is to bump a major with its peers in one edit.
  Placement: trigger the next dependency sweep.
- [ ] **#245** Publish through the scoped token from an adopted site whose App holds Contents alone `#improvement` `#cairn-cms` *(2026-11-01)* *(swept 2026-11-30)*
  The scoped `installationToken` (`repositories` plus `contents: write`, `src/lib/github/signing.ts:99`) is the only token the engine mints. Its comment (`:96-98`) claims Contents write covers every engine route because the engine never commits under `.github/workflows`. The App that `skills/cairn-extending-a-site/references/adopt-cairn.md:119` teaches holds Contents alone, and no gate leg or real install has published through one. Every install so far used the deleted Go `cairn new` App, which held more. Publish an entry from an adopted site with a Contents-only App. If a ref write is refused, stop for Geoff with the cause in hand. Found by pass 1a.
  Placement: trigger the next adopt-path real install.
- [ ] **#332** Take the held major typescript 7 `#improvement` `#deps` *(2026-11-02)* *(swept 2026-11-29)*
  Held at the release sitting (Geoff, 2026-11-02). Unblock trigger: `tsgo.yml` runs green on 7, SvelteKit's peer admits `^7`, and a tsdoc lint path admits `^7`.
  Placement: trigger the next dependency sweep.
- [ ] **#333** Take the held major @types/node 26 when Geoff lifts the Node 24 hold `#improvement` `#deps` *(2026-11-02)* *(swept 2026-11-29)*
  Held at the release sitting (Geoff, 2026-11-02, and again 2026-11-07: "Hold Node 24 for now"). Sites now deploy through GitHub Actions, and `actions/setup-node` installs any version there, so no build image blocks Node 26 (Workers Builds is gone, per Won't do #350). Node 26 entered Active LTS on 2026-10-28, so the condition STATUS set has tripped and the hold is Geoff's alone. He holds it through the cleanup and decides at the release sitting (Geoff, 2026-11-29). When it lifts, these move together: the Node floor, `@types/node` (`^24.19.2` in the root, showcase, and template), every engine workflow's `node-version: 24`, and the site workflows (`scripts/build/setup-overlay/.github/workflows/deploy.yml:21` and its `check.yml`, `templates/waymark/.github/workflows/check.yml:16`).
  Placement: trigger Geoff lifts the Node 24 hold.
- [ ] **#334** Take the held major devalue 6 `#improvement` `#deps` *(2026-11-02)* *(swept 2026-11-29)*
  Held at the release sitting (Geoff, 2026-11-02). Unblock trigger: SvelteKit and Svelte admit `^6`.
  Placement: trigger the next dependency sweep.
- [ ] **#435** A run's stand-in and other rooms' sessions outlive the run, and a naive run does not end when its stand-in fails `#bug` `#cairn-cms` `#harness` `#initiative:cairn-setup` *(2026-11-09)* *(swept 2026-11-13)*
  `run-gate.sh naive` starts the stand-in as tmux session `cleanroom-<id>-stand-in` (`scripts/gate/run-gate.sh:287-290`) and kills it only when `cleanroom run` fails (`:328`); `grade` ends no session. `cleanroom stop <id>` would end it (`cleanroom` stops every session prefixed `cleanroom-<id>-`), but the preflight's hint (`run-gate.sh:206-208`) and the STATUS runbook say `cleanroom stop geoff` for every live session, so another room's session survives: round eight's `cleanroom-2611110319-stand-in` (its `node stand-in.mjs` alive 82 minutes after the grade) and `cleanroom-retry-probe`, whose ledger row stayed `running` and so counted at its full cap against the $100 (`run-gate.sh:181`). Separately, the stand-in writes a `failed` line to `stand-in.jsonl` (`stand-in.mjs:370`) and nothing reads it, so a run whose stand-in failed goes on with no signal. Fix: have `grade` run `cleanroom stop <id>` for the graded run; have the hint name the room of each session and running row the preflight lists (`cleanroom stop <name>`); and have `run-gate.sh naive` end the run when the `failed` line appears, as the design's stall row says. All three are in `scripts/gate/`; `cleanroom`'s stop code needs no change. Absorbs #458.
  Placement: on touch `scripts/gate/`.
- [ ] **#525** Waymark's header brand link overflows a 320 px viewport when the site name is long `#bug` `#cairn-cms` *(2026-11-15)* *(swept 2026-11-30)*
  Waymark's header brand link overflows a 320 px viewport when the site name is long. `whitespace-nowrap` on the brand link's name span (`themes/waymark/components/SiteHeader.svelte:89`, copied at `templates/waymark/src/theme/components/SiteHeader.svelte:89` and `scripts/theme/fixtures/options-theme/components/SiteHeader.svelte:89`) makes "The Turnagain Geographic Society" (32 characters) run 13 px past the viewport at 320 on every page of the organization demo (`scrollWidth` 333). The footer wordmark wraps at the same width. A theme must hold the 320 bar for any site name a developer sets.
  Placement: on touch `themes/waymark/`.
- [ ] **#526** The home page `<title>` repeats the site name when the home title equals `siteName` `#improvement` `#cairn-cms` *(2026-11-15)* *(swept 2026-11-30)*
  `templates/waymark/src/routes/(site)/+page.svelte:55` (and `examples/showcase/src/routes/(site)/+page.svelte:55`) passes the home `ArticleView` a `titleTemplate` of `${title} · ${siteName}`. Every catalog set demo sets `siteName` to the home page's title (`scripts/catalog/demo.mjs:69`), so the organization demo's tab reads "The Turnagain Geographic Society · The Turnagain Geographic Society". An owner who titles the home page with the site name sees the same. Fix: drop the suffix on the home route, or drop it when the two are equal, in the template and the showcase.
  Placement: on touch `templates/waymark/src/routes/`.
- [ ] **#592** Fix a loose list item's `p` nesting inside `p.cards-text` `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-11-14)* *(swept 2026-11-30)* *(renumbered from #494, 2026-11-30)*
  `card()` at `examples/showcase/src/chassis/directives/vocabulary.ts:435` wraps the item's remaining children in a `p`. A loose list item arrives with its own `p` child, so the output nests `p` in `p`, which the HTML parser splits and an axe run can flag. Found by the `pennant-1` whole-branch review. Fix: unwrap a lone `p` child before building the body.
  Placement: on touch `templates/waymark/src/chassis/directives/vocabulary.ts`.
- [ ] **#593** Show the cards block's light-mode card edge more plainly `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-14)* *(swept 2026-11-30)* *(renumbered from #493, 2026-11-30)*
  `.prose .cards-item` in the chassis `prose.css:539-546` (showcase and template) draws a 1px `--color-card-border`. Waymark sets that token in light mode to a 9% `base-content` mix (`themes/waymark/tokens/tokens.json:31`, `modes/light.css:43`), about 1.18:1 composited, against the mockup's 1.31:1. It is visible at 1x and fades on a dim screen; the `pennant-1` grade called it cosmetic. The token also draws about eight other chassis borders (`prose.css:403`, `:460`, `:583`, `:674`, ...), so stepping it moves every one of them and their baselines. Fix: give `.prose .cards-item` a stronger edge of its own in the chassis, or step the Waymark light token on purpose and regenerate the baselines.
  Placement: on touch `templates/waymark/src/chassis/prose.css`.
- [ ] **#594** Guard a linked image that the cards block reads as a title `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-11-14)* *(swept 2026-11-30)* *(renumbered from #492, 2026-11-30)*
  `card()` at `examples/showcase/src/chassis/directives/vocabulary.ts:425` takes any leading `a` as the title, so `[![alt](src)](url)` becomes a title holding an image, not a card image. An editor who links a card's image gets a broken title row. Found by the `pennant-1` whole-branch review. Fix: treat a leading `a` whose only child is an `img` as the image, or say on `skills/cairn-styling-public-pages/references/directive-cards.md` that it is unsupported.
  Placement: on touch `templates/waymark/src/chassis/directives/vocabulary.ts`.
- [ ] **#595** Lazy-load the cards block's images `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-14)* *(swept 2026-11-30)* *(renumbered from #491, 2026-11-30)*
  `card()` at `examples/showcase/src/chassis/directives/vocabulary.ts:437` emits `img` with no `loading` or `decoding`, so a block of nine cards below the fold fetches every image on page load. Found by the `pennant-1` a11y review. Fix: add `loading: 'lazy'` and `decoding: 'async'` to the image properties, with the test and skill page updated.
  Placement: on touch `templates/waymark/src/chassis/directives/vocabulary.ts`.
- [ ] **#536** Pennant's mobile header tabs in a different order than it paints, and its open menu can cover focused content `#improvement` `#cairn-cms` *(2026-11-15)* *(swept 2026-11-30)*
  Found by the close review (WCAG 2.4.3, 2.4.11). Under 760px, `.tools { display: contents }` and `order` paint the mode toggle on row one beside the name, while the DOM and tab order is Menu, Join, toggle. The open `<details>` menu panel is absolutely positioned over `<main>` and closes only on a path change or a summary click, so focus can move into content it covers. The panel now closes on Escape and when focus leaves it (pass 4 close). Still open: the tab order. Fix options: put the toggle first in the markup and give it `order` at desktop, or keep the markup and paint the toggle after Join on mobile, which moves the mockup's toggle position. Also open from the same review, all optional: a chevron on the Menu summary, a constant toggle name with `aria-pressed`, a focus ring around the whole card, a 3px current-page underline.
  Placement: trigger the next Pennant release.
- [ ] **#535** The template's root error page uses stock utility classes a theme cannot restyle, so a 404 looks like the chassis, not the theme `#improvement` `#cairn-cms` *(2026-11-15)* *(swept 2026-11-30)*
  `templates/waymark/src/routes/+error.svelte` builds the 404 from the header and footer components plus fixed utility classes: a `cairn-band` ground (the tinted base-200), a `text-step-5` heading in the body face, and a button set in `bg-primary`. A theme that owns its header, footer, display face, and button (Pennant) therefore shows a 404 body that belongs to no theme: the tinted ground, a body-face "404", and a plum button that is neither of the set's two colors. The fresh-context grader of pennant pass 4 graded it STRUCTURAL against the mockup (the 404 renders under `scripts/theme/viewer`'s harness, `out/types/*-404-*.png`). Pennant's row could not change it, since the file sits under `templates/`.
  Placement: on touch `templates/waymark/src/routes/+error.svelte`.
- [ ] **#534** Pennant's announcement strip shows only the message: no end-date pill and no link `#improvement` `#cairn-cms` *(2026-11-15)* *(swept 2026-11-30)*
  The mockup's notice reads as a color-1 "Until Dec 1" pill, the message, and an underlined "Register" link. The banner directive passes only `message` and `expires` (`themes/pennant/directives/islands/Banner.svelte`; the static fallback in `examples/showcase/src/chassis/directives/vocabulary.ts` carries neither the date nor a link), so a pill drawn from `expires` would appear only after hydration and shift the strip, and the link has no attribute to carry it. The fix is a `:::banner` attribute for a link and a fallback that prints the date, which is an engine and chassis change outside pass 4's row.
  Placement: trigger the next Pennant release.
- [ ] **#533** Theme news-row thumbnails show only when the posts concept lists `image` in `summaryFields` `#improvement` `#cairn-cms` *(2026-11-15)* *(swept 2026-11-30)*
  A theme's news row draws a thumbnail only when the site's `cairn.config.ts` lists `image` in the posts concept's `summaryFields`. The showcase (`examples/showcase/cairn.config.ts`) and the starter templates (`templates/waymark/src/site/cairn.config.ts`) list only `description`, so a theme that draws thumbnails shows none by default and the developer sees no cause. Found in pennant pass 4.
  Placement: on touch `templates/waymark/src/site/cairn.config.ts`.
- [ ] **#532** A site's `overrides.css` must repeat `:root` five times to beat the generated color rules `#bug` `#cairn-cms` *(2026-11-15)* *(swept 2026-11-30)*
  The color rules that `scripts/theme/build-tokens.mjs` writes outrank a plain `:root` override, so a token set in `src/site/overrides.css` as `:root { ... }` silently loses. Two rules do it: the mode pin `html:root:not([data-theme])` (0,2,1) beats it for a visitor with no cookie, and the dark option sheet, which lightningcss merges into `:is(:root:has(input.theme-controller[value="pennant-dark"]:checked), [data-theme="pennant-dark"])` (0,4,1), beats it for a visitor with the dark cookie. A `:root, html:root:not([data-theme])` form fixes only the first. Pennant's README now teaches `:root:root:root:root:root { ... }` (0,5,0), which wins in every state. The engine-side fix is in `build-tokens.mjs`: wrap each generated selector in `:where()` so it carries zero specificity, and a plain `:root` rule wins. That rebuilds Waymark's generated files.
  Placement: on touch `scripts/theme/build-tokens.mjs`.
- [ ] **#531** A site's `theme-contrast` audit never reads `src/site/overrides.css` or `theme-options.css` `#bug` `#cairn-cms` *(2026-11-15)* *(swept 2026-11-30)*
  The rule reads the import chain of `public.stylesheets` (`src/lib/audit/rules/static/theme-contrast.ts:396`). That chain defaults to `src/theme/theme.css` alone (`DEFAULT_PUBLIC_STYLESHEETS`, `src/lib/audit/config.ts:54`), and the scaffold's `templates/waymark/cairn-audit.config.json` (like the showcase's) sets no `public.stylesheets`. As a result, the two site sheets that `templates/waymark/src/site/cairn.config.ts:240` ships after the theme are never measured, so an override or a color option that breaks contrast passes the site's own audit. Fix: list the four public sheets in the template's and showcase's `cairn-audit.config.json`, or widen the default, with a test that an override failing contrast is reported.
  Placement: on touch `templates/waymark/cairn-audit.config.json`.
- [ ] **#428** `cleanroom` has no step that removes a home's keyrings as the clean room's user `#improvement` `#workstation` `#harness` `#initiative:cairn-setup` *(2026-11-09)* *(swept 2026-11-17)*
  `run-gate.sh grade` deletes the home's keyrings last, and under the `cleanroom` Unix user the directory is not the caller's to remove, so `grade` now reports that it left them. A `_child <name> keyrings` step, with a public form `grade` calls, would remove them as the user. The change touches `cleanroom`'s user code, which goes to Geoff.
  Placement: trigger the next `cleanroom` change in glw907/workstation.
- [ ] **#411** Give packaged `skills/` pages a drafting brief in the docs register `#docs` `#docs-process` `#cairn-cms` *(2026-11-09)* *(swept 2026-11-13)*
  `.claude/skills/cairn-writing-docs/references/docs-register.md` has no brief or surface-table row for the reference pages under `skills/`, so `register-check` grades them against Google plus the four deviation rows alone. Found in theme-garden pass G1. Also decide whether the register names a polysemy tell (one word in two senses in adjacent sentences, such as "rule" for a constraint and a horizontal line), which the reviewer proposed.
  Placement: on touch `.claude/skills/cairn-writing-docs/references/docs-register.md`.
- [ ] **#395** An R2 bucket made by a killed run cannot be adopted `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-11-17)*
  The REST API cannot list a bucket's objects (that needs the S3 API on another host with separate credentials), so a bucket with a recorded intent and no recorded id stops the resume with the four-part not-ours failure. The owner deletes the empty bucket and reruns. Acceptable; revisit if an owner meets it.
  Placement: trigger a report of a killed run's R2 bucket.
- [ ] **#383** Show an admin a failed deploy, with what to do next `#feature` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-11-30)*
  The admin shows no deploy status, and the engine reads no Actions data (there is no `actions/runs` call under `src/lib/github`). `docs/admin/deploys.md:27` sends the owner to the repository's Actions tab instead. It also says the GitHub App holds Actions read, which the deleted Go tool's manifest granted (`a96deb40b^:tool/internal/providers/github_app.go:78`) and the rebuilt command must grant again. A view would read the latest `deploy` run through the installation token, and needs a `cairn-judging-scope` check before a task builds it.
  Placement: trigger an owner reports a failed deploy they did not find.
- [ ] **#598** Tighten the definitions generator and its tests `#improvement` `#cairn-cms` *(2026-11-16)* *(swept 2026-11-20)* *(renumbered from #540, 2026-11-30)*
  The whole-branch review of the definitions pass found four small, non-blocking gaps left. (b) `scripts/build/emit-definitions.mjs` exports `readDefinitions` and `writeSchemas`, which the plan did not name. (c) `kind.defaultFeatures ?? []` and `feature.kinds ?? []` let a kind with no `defaultFeatures` pass `check:definitions`. (d) The empty-feature-list test in `scripts/build/emit-definitions.test.mjs` asserts only pass or fail, not the `not` keyword, and the catalog's "a theme with one kind twice" case in `scripts/catalog/index.test.mjs` is also pass or fail only. (e) The clause added to `docs/internal/theme-catalog.md` runs past the file's line width and sits mid-sentence before a colon.
  Placement: on touch `scripts/build/emit-definitions.mjs`.

## Unplaced

Swept first. Each sweep places these items or drops them.

- [ ] **#662** Clear a leftover hover tooltip before each EditDesk test clicks `#bug` `#cairn-cms` *(2026-12-07)*
  In a whole-project component run, three tests in `src/tests/component/EditDesk.test.ts` (the More actions delete origin, the Discard pick, and the Details toggle) time out on `click()`. A "Nothing new to publish" tooltip from an earlier hover covers the Details and More buttons at the page's top-left corner. Each file passes alone and beside its neighbours, so the whole-project lane fails on a test the change never touched. Fix: move the pointer away in the file's `beforeEach`, after its `page.viewport` call. Found in pull request 325's fast lane.
  Placement: unplaced.
- [ ] **#660** Publish from the keyboard under zen instead of saving `#bug` `#cairn-cms` *(2026-12-06)*
  Zen unmounts both Publish buttons (the shell drops the band, and `EditActionBar.svelte`'s `{#if !zen}` drops the bottom bar), so `publishButton` goes null and the Ctrl/Cmd+Shift+S chord's `editForm?.requestSubmit(publishButton)` in `src/lib/admin/EditPage.svelte` submits with no submitter. The form then posts `?/save`, and an author who asked to publish gets a save. Fix: an always-mounted hidden `?/publish` submitter inside the form, or a no-op while the ref is null; pin it with a component test that enters zen and fires the chord. Found by pull request 323's Svelte review; it predates that move. May belong to milestone `surface`.
  Placement: unplaced.
- [ ] **#661** Return focus to More actions when the Details panel closes below sm `#bug` `#cairn-cms` *(2026-12-06)*
  Below sm the standalone Details trigger is `max-sm:hidden`, and the panel opens from the More actions menu. `closeDetails` in `src/lib/admin/EditPage.svelte` calls `detailsTrigger?.focus()` on the hidden button, so focus drops to the body (WCAG 2.4.3). Fix: pass an origin through `ontoggledetails` the way `ondiscard` and `ondelete` do, and return focus there. Found by pull request 323's Svelte review; it predates that move. May belong to milestone `surface`.
  Placement: unplaced.

- [ ] **#629** Check whether a public preview's links can reveal another draft `#bug` `#cairn-cms` *(2026-12-03)*
  The preview's link targets include draft manifest rows, carried over unchanged through pull request 296. Whether `manifestLinkResolver` can then show another draft's title or permalink to a preview-link holder is untraced. Found by pull request 296's security review.
  Placement: unplaced.
- [ ] **#630** Refuse value imports of `sveltekit/auth-routes` from admin components `#improvement` `#cairn-cms` `#tooling` *(2026-12-03)*
  Pull request 296 folded `auth-error-codes.ts` into `src/lib/sveltekit/auth-routes.ts`. No component imports it as a value today, but nothing stops one, which would pull that module's server graph into the client bundle. Fix: a check or lint rule over `src/lib/admin/**`. Found by pull request 296's security review.
  Placement: unplaced.
- [ ] **#631** Log a missing `EMAIL` binding as `config.bindings-missing` `#bug` `#cairn-cms` *(2026-12-03)*
  `sendEmail` (`src/lib/mail/send.ts:43`) throws `config.bindings-missing`, but `emailSendFailure` (`:74`) maps every error without a sender code to `email.send-failed`, so the log names the wrong cause. The behavior predates pull request 294.
  Placement: unplaced.
- [ ] **#619** Tighten how `check:symbols` reads a removal note `#bug` `#cairn-cms` `#tooling` *(2026-12-02)*
  The removed-name rule counts a sentence as a note when it matches `REMOVAL_NOTE` (`scripts/checks/check-symbols.mjs:500`, applied at `:608`). Two entries pass that should fail: a removal word inside another identifier counts ("Pass `themeOverride` to `RenameDialog`"), and so does an unrelated removal word in the same sentence ("Remove the old import and pass `themeOverride`"). Either ships a changelog entry that still teaches a removed name. It also fails a sound note that names the symbol by a pronoun in the next sentence, or that an "e.g." splits; rewording clears those. Fix: strip inline code before testing for the word, which closes the first. Found by PR 283's diff review.
  Placement: unplaced.
- [ ] **#618** Have the leak check skip a type that a `Pick` or `Omit` filters out `#improvement` `#cairn-cms` `#tooling` *(2026-12-02)*
  The `aliasTypeArguments` walk (`scripts/checks/check-surface-leaks.mjs:160`) visits every type argument of an alias, so the source of a `Pick` or `Omit` is walked whole, including members the result drops. All 19 entries pull request 287 added to `check-surface-leaks.json` are of this kind: `CairnAdminRoutes.actions` is a `Pick` that leaves the nine media actions out, so no published type carries their shapes. Left alone, the registry grows with leaks no site can see, and each needs a hand-written verdict. Fix: for those utility types, walk the resulting type and not the source, keep the `Omit<Hidden, 'k'>` case from #311 caught, then drop the entries the check no longer reports. Found by pull request 287's diff review.
  Placement: unplaced.
- [ ] **#610** Measure a faster `test:theme` and `check:theme` `#improvement` `#cairn-cms` `#tooling` *(2026-12-01)*
  On the slowest CI runner measured, `npm run test:theme` took 18.6 minutes and `npm run check:theme -- --catalog` projects 17.7 (`docs/internal/plans/2026-12-01-ci-split-research.md`). The CI split gave each its own job, so neither is near a cap today, but each job's time grows with the theme catalog. Profile both scripts on a slow runner and measure a faster form, such as one shared showcase build per run or checking only the themes a change touched. Filed by the CI split spec (`docs/internal/plans/2026-12-01-ci-split-spec.md`).
  Placement: unplaced.
- [ ] **#599** Move the baseline entries the audit ruled a keep to `knip.jsonc` rules `#improvement` `#cairn-cms` `#tooling` *(2026-11-30)*
  Decision record 0001 (`docs/decisions/0001-dead-internal-code-check.md:18`) says a finding the audit rules a keep moves from `scripts/checks/dead-code-baseline.json` to a `knip.jsonc` rule that states its reason. The audit ruled 89 baseline entries a keep (`docs/internal/record/2026-11-29-cleanup-audit.md:18`). Each carries the round `none` in the ledger, so no round's spec moves them. The nine on `src/lib/audit/index.ts` went stale when pull request 292 removed that barrel and were deleted, with nothing new in their place, so 80 remain of the file's 81 entries. `src/lib/guidance/install.ts` and `src/lib/vite/internal.ts` hold 12 each, and `src/lib/audit/config.ts` 9. Filed by the delete spec.
  Placement: unplaced.
- [ ] **#487** An editor can't start a new entry from an existing one, so a recurring item is retyped each time `#feature` `#cairn-cms` *(2026-11-14)* *(swept 2026-11-14)*
  The create dialog starts every entry empty. `createAction` validates the slug and redirects to the edit page with `title` and `date` in the query, and `editLoad`'s new-entry branch seeds the form from those two alone (`src/lib/sveltekit/content-routes-entry-read.ts`, about lines 239 to 336). A club that runs the same forty events each season, or a site with a standing post format, retypes every field; the sailing club built a copy tool for it (`aksailingclub-org/migrations/asc-club/0035_event_series`). Shape from the 2026-11-14 scope read, which accepted it as an engine item for any content kind: a "Duplicate" control opens the create dialog with a hidden `from=<id>` in the same concept, `createAction` passes `from` on in its redirect, and the new-entry branch seeds frontmatter and body from that entry. Nothing commits until the editor saves. Open for Geoff: where the control sits (the entry's menu on the edit page, the list row, or both). Found while designing the events round, which doesn't need it: repeat rules cover most of the chore.
  Placement: unplaced.
- [ ] **#373** Settle the flaky `media-insert` e2e `#bug` `#cairn-cms` `#tooling` *(2026-11-07)* *(swept 2026-11-15)*
  `examples/showcase/e2e/media-insert.spec.ts:22` (the insert UI test) timed out at attempt 1 on PR #200 and passed on the rerun; `media-pass-b.spec.ts:86` (the alt-propagation round trip) also retried once. Left alone, the two add to the retry noise the create-dialog and palette flakes already cause, and a real regression hides behind a rerun. Find the wait that races (the upload decode or the placeholder resolve) and fix it, or record the cause. Source: rc.4 release retro, PR #200 e2e runs.
  Placement: unplaced.
- [ ] **#329** Say which skill owns an edit to the packaged skills under `skills/` `#improvement` `#docs-process` *(2026-11-02)* *(swept 2026-11-13)*
  `cairn-writing-docs` excludes "the packaged skills", and `.claude/rules/docs.md` loads it only for `docs/`. The release sweep's gaps landed mostly in `skills/`, with no skill to route the edit through, and `docs-fact-checker` takes only `docs/editors` and `docs/admin` pages. Name the owner (extend `cairn-writing-docs` or add a skill) and say how a skill edit is fact-checked.
  Placement: unplaced.
- [ ] **#328** State the adapter's missing edge cache on `media.md`, once the Cloudflare side is confirmed `#improvement` `#docs` *(2026-11-02)* *(swept 2026-11-13)* *(rechecked 2026-11-29)*
  Verified in `adapter-cloudflare` 8.0.0 `files/worker.js`, and again in 9.0.1's, which the template now builds on: the worker never touches the Cache API, so a Worker-rendered `/media` response or SSR page gets no adapter-level edge cache. `media.md:102` states only the one-year immutable `Cache-Control`, and `MIGRATION-NOTES.md` (Unreleased) tells a rebuilt site to add its own caching. What a site should add (a Cache Rule, or Cache-Control with a zone cache setting) is an external Cloudflare fact no verifier confirmed, so the page waits on that.
  Placement: unplaced.
- [ ] **#325** Retire `boundDictionaryChunks` once a real browser confirms spellchecker-wasm 0.4.0 `#improvement` `#cairn-cms` *(2026-11-02)* *(swept 2026-11-13)*
  0.4.0 loads the Chromium read sequence (41127 bytes, then 1068251) that trapped 0.3.3 with `unreachable`, in Node. If the browser spellcheck component tests agree, drop the guard in `src/lib/admin/spellcheck-worker.ts` and its test.
  Placement: unplaced.
- [ ] **#316** Run the packaged Stop hook's `npm` with a shell on Windows `#bug` `#cairn-cms` *(2026-11-02)* *(swept 2026-11-13)*
  The hook calls `spawnSync('npm')` with no shell, which spawns nothing on Windows. Found by the guidance owner pass.
  Placement: unplaced.
- [ ] **#315** Narrow near-miss-06's `unchanged docs/` check and close the `readOnly` Bash hole `#bug` `#cairn-cms` *(2026-11-02)* *(swept 2026-11-13)*
  The check fails a trial that writes a plan under `docs/plans/`, which is not the docs it means to protect. `readOnly` denies Write and Edit but not a Bash heredoc write. Scope the check to `docs/editors`, `docs/admin`, and `skills`, and deny the write route.
  Placement: unplaced.
- [ ] **#314** Fence the tool log in the eval judge prompt `#improvement` `#cairn-cms` *(2026-11-02)* *(swept 2026-11-13)*
  The judge prompt fences the session's reply but leaves the tool log unfenced, so text inside it can skew a grade.
  Placement: unplaced.
- [ ] **#313** Replace `cp -al` in `site-fixture.mjs` `#bug` `#cairn-cms` *(2026-11-02)* *(swept 2026-11-13)*
  `site-fixture.mjs:111` still hard-links `node_modules` with `cp -al` for site and tree trials, the same hazard `cp -a` fixed for the judge: an in-place write under it reaches later trials.
  Placement: unplaced.
- [ ] **#301** Give audit findings one owner between two skill references `#improvement` `#cairn-cms` *(2026-11-02)* *(swept 2026-11-14)*
  Audit-finding ownership still overlaps: `cairn-extending-a-site`'s `audit.md` and `cairn-building-admin-screens`'s `audit-rules.md` both answer what a finding means and how to suppress it. Pick one home and route from the other. Found by the guidance owner pass.
  Placement: unplaced.
- [ ] **#291** Regenerate a new baseline in any spec, not only two `#improvement` `#cairn-cms` *(2026-11-02)* *(swept 2026-11-13)*
  `.github/workflows/e2e.yml:148` regenerates baselines by naming `admin-visual.spec.ts` and `site-visual.spec.ts`, and `:159` stages only their snapshot directories. A baseline added in any other spec never regenerates, and its first CI run fails with no retry. The `p2-p4` pass kept every new image in `admin-visual.spec.ts` for that reason. Found by the `p2-p4` plan.
  Placement: unplaced.
- [ ] **#211** Measure tidy's latency on real entries against the deadline and the cap `#improvement` `#cairn-cms` `#initiative:shared-standards` *(2026-11-01)* *(swept 2026-11-13)*
  `DEFAULT_TIDY_TIMEOUT_MS` is 30s (`src/lib/sveltekit/content-routes-context.ts`) and `MAX_TIDY_CHARS` is 24,000 (`src/lib/sveltekit/content-routes-tidy.ts`). The only record is one run per model with a stand-in prompt: at 12,935 characters, `claude-sonnet-5-5` took 20.6s and `claude-sonnet-5` took 40.1s. If a real proofread near the cap passes the deadline, an editor gets a timeout on text the cap allowed, and the retryable 502's "try again" copy will fail the same way. Measure real entries, then keep or change either number and correct both doc comments. Found by PR #177, whose planned proofread was set aside.
  Placement: unplaced.
- [ ] **#378** Decide whether the table's scroll cue takes the `--cairn-scroll-cue` off switch `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-07)* *(swept 2026-11-15)*
  c91303d9b added `--cairn-eyebrow-case` and `--cairn-scroll-cue` (`templates/waymark/src/chassis/tokens.css:94-95`), but the scroll-cue role drives only the code block (`prose.css:250`). `.prose .table-scroll` still hard-codes its gradient (`templates/waymark/src/chassis/prose.css:364-370`), and `skills/cairn-styling-public-pages/references/prose-tables-and-figures.md:18` says the role never drives it. A gradient-free theme therefore still has to override the table's cue with an unlayered rule. Decide whether the table reads the role, or takes its own role, or whether the exclusion is deliberate, and close this either way. Source: builder A, item 9.
  Placement: unplaced.
- [ ] **#191** Harden the eval harness's session sandbox further `#improvement` `#cairn-cms` `#initiative:shared-standards` *(2026-11-01)* *(swept 2026-11-13)*
  The session sandbox's read-only filters in `ALLOWED_TOOLS` still allow writes or execution through flags, so `DENIED_TOOLS` is advisory and the fixture sandbox is the boundary. The judge-prompt fence and `cp -a` landed. The deny-list half was written and then reverted, because the live `claude -p` probe it needed was refused by the worktree guard. What remains: deny `sed *`, `*--output*` under `git diff`, `git show`, and `git log`, `*-O*` and `*--open-files-in-pager*` under `git grep`, `sort *-*o*`, and `git difftool*`, with the `git -C` forms, take `sed -n` out of the allow list, and probe each from a session outside a worktree guard. `*-O*` over-matches `git grep ...-Open...` and `sort *-*o*` over-matches `a-o.txt`; narrow them first.
  Placement: unplaced.
- [ ] **#653** Refuse a cross-origin URL in `sendAdminRequest` `#bug` `#cairn-cms` *(2026-12-06)*
  `sendAdminRequest` sends the CSRF token with whatever URL its caller passes, so a future caller could post it to another origin. Fix: refuse a URL whose origin differs from the page's. Found by `editor-calls` (#309).
  Placement: unplaced.
- [ ] **#654** Name the cause in the Tags screen's stale-save sentence `#improvement` `#cairn-cms` *(2026-12-06)*
  The sentence names no setting and doesn't say what to do. `register-check` proposed: "Someone else saved a change here after you opened this page. Reload to see it. Reloading clears your edits." Found by `editor-head` (#311).
  Placement: unplaced.
- [ ] **#655** Log a stale settings refusal as `commit.refused` with `reason: stale` `#improvement` `#cairn-cms` *(2026-12-06)*
  A stale settings refusal writes no log record. Add the event and its row in the `cairn-extending-a-site` skill's `references/log-events.md`. Found by `editor-head` (#311).
  Placement: unplaced.
- [ ] **#656** Give a screen that couldn't read the config its own message and event `#improvement` `#cairn-cms` *(2026-12-06)*
  Such a screen shows the stale-save sentence on every save. A separate message and event is new behavior, so decide it with #654 and #655. Found by `editor-head` (#311).
  Placement: unplaced.
- [ ] **#657** Fix the media dialogs' rendering defects the baselines record `#bug` `#cairn-cms` *(2026-12-06)*
  `MediaBulkDeleteDialog.svelte:187` reads "skipped.Each one" (Svelte trims the space before `{/if}`). `:240` sets no padding on the skipped list, so its row sits 40px in, as do the lists at `:329` and `:345`. `MediaOrphanTools.svelte:479` "Purge 0 files" looks enabled while disabled. The bulk-delete baseline records the first two, so the fixing task regenerates it. Found by `editor-shots-media` (#314).
  Placement: unplaced.
- [ ] **#658** Clear the stale `EditPage` references left by the keyed-mount change `#improvement` `#cairn-cms` *(2026-12-06)*
  `DetailsPanel.svelte:13`, `ShareLinkPanel.svelte:9`, and `RepeatableField.svelte:12` and `:94` still cite `EditPage`'s `{#key entryKey}`. The `closeTidyReview` and `undoTidy` doc comments need the chip's caveat. A hop during a save runs the old instance's submit callback after destroy (`EditPage.svelte:404`). `bindEditorGrant`'s identity guard (`EditPage.svelte:686`) may be removable. Found by `editor-key` (#316).
  Placement: unplaced.
- [ ] **#659** Advance the preview arbiter when a media dialog closes `#bug` `#cairn-cms` *(2026-12-06)*
  A preview in flight at close still lands. This predates `editor-calls` (#309). Five posts also lack `redirect: 'manual'`.
  Placement: unplaced.
- [ ] **#665** Share the `pageshow` reset that four files repeat `#improvement` `#cairn-cms` *(2026-12-08)*
  `refusal.ts`, `RenameDialog.svelte`, `DeleteDialog.svelte`, and `edit-submit.svelte.ts` each repeat the `pageshow`-with-`persisted` reset. One helper would hold it. Found by `editor-state-submit` (#322).
  Placement: unplaced.
- [ ] **#666** Point two CSS comments at the components that now hold the markup `#improvement` `#cairn-cms` *(2026-12-08)*
  `src/lib/admin/cairn-admin.css:777` still places the bottom action bar in `EditPage.svelte`, and `:1515` places the guarded Publish button there. They are in `EditActionBar.svelte` and `EditDesk.svelte` now. Found by `editor-markup-chrome` (#323).
  Placement: unplaced.
- [ ] **#667** Put the edit screen's failure notice and post-save warnings in a live region `#bug` `#cairn-cms` *(2026-12-08)*
  They mount outside any live region, and whether the polite or assertive message also carries their text is unconfirmed. The a11y reviewer found this in the moved markup, so it predates the move. Found by `editor-markup-body` (#325).
  Placement: unplaced.
- [ ] **#668** Size the edit screen's `btn-xs` controls and say that Sign in opens a new tab `#improvement` `#cairn-cms` *(2026-12-08)*
  The `btn-xs` controls sit at the 24px target minimum, and the Sign in link opens a new tab without saying so. Both predate the move. Found by `editor-markup-body` (#325).
  Placement: unplaced.
- [ ] **#669** Make `AdminDialog.open` ignore a second open and read an absent origin at call time `#improvement` `#cairn-cms` *(2026-12-08)*
  `open()` on an already-open dialog replaces the stored origin, though nothing reaches it today. A media dialog opened with no origin reads the focused element one render later, which only the page-wide drop does today. Found by `editor-dialog-shell` (#326) and `editor-dialog-list` (#331).
  Placement: unplaced.
- [ ] **#670** Name `AdminDialog` in the `code-idioms.md` S2 recipe `#improvement` `#cairn-cms` `#tooling` *(2026-12-08)*
  `.claude/skills/cairn-writing-engine-code/references/code-idioms.md` S2 still teaches the inline `<dialog class="modal">` recipe. `.claude/**` is off a Show task's paths. Found by `editor-dialog-shell` (#326).
  Placement: unplaced.
- [ ] **#671** Show a late create `error` and rank the list's late messages by arrival `#bug` `#cairn-cms` *(2026-12-08)*
  A create `error` that lands after the dialog closed has no visible line (WCAG 3.3.1); `submitError` in `ConceptList.svelte` could fall back to the late text. A delete refusal in `form` outranks a late create `error`, and a rare sequence re-speaks an older late message. Found by `editor-dialog-list` (#331).
  Placement: unplaced.
- [ ] **#672** Stop the shell's pathname effect from tracking its dialog refs `#bug` `#cairn-cms` *(2026-12-08)*
  A rebinding publish-all ref closes an open mobile drawer, because the effect tracks the dialog refs. It predates the branch. Fix: `untrack` the closes. Found by `editor-dialog-list` (#331).
  Placement: unplaced.
- [ ] **#673** Pass the clicked button to the library's delete dialog and the hero picker `#improvement` `#cairn-cms` *(2026-12-08)*
  Focus return in Safari needs the opener, and both dialogs had that gap before the move to `AdminDialog`. Found by `editor-dialog-media` (#328).
  Placement: unplaced.
- [ ] **#674** Say the delete refusal once, in one place `#improvement` `#cairn-cms` *(2026-12-08)*
  The refusal wording also lives in `DeleteDialog.svelte:45-56` and `content-routes-entry-destructive.ts:160,175,195`. `skills/cairn-building-admin-screens/references/exemplar-kit.md:89-91` shows "1 page now links to it.", a sample no screen says. Found by `editor-list` (#332).
  Placement: unplaced.
- [ ] **#675** Keep an acronym's case in the delete refusal's noun `#bug` `#cairn-cms` *(2026-12-08)*
  The builder lowercases the noun, so "FAQ" would read "faq". It predates the change. Found by `editor-list` (#332).
  Placement: unplaced.
- [ ] **#676** Reset a list's page when it empties and then grows back `#bug` `#cairn-cms` *(2026-12-08)*
  A list that empties and then grows back reopens the old page. It predates the change that closed #609. Found by `editor-list` (#332).
  Placement: unplaced.
- [ ] **#677** Update the two places that still teach per-field alerts `#improvement` `#cairn-cms` *(2026-12-08)*
  `src/lib/admin/ComponentInsertDialog.svelte:341-344` still says the incomplete state reaches a screen reader through per-field `role="alert"` errors, and `.claude/skills/cairn-following-admin-design/references/admin-design-system.md:739` still prescribes an inline `role="alert"` message. Found by `editor-ids` (#333).
  Placement: unplaced.
- [ ] **#678** Announce the insert form's live "is required" message `#bug` `#cairn-cms` *(2026-12-08)*
  Since #333 the message is no longer announced as it appears, and Insert is disabled then, so no alert covers it. A polite status region would restore it. Found by `editor-ids` (#333).
  Placement: unplaced.
- [ ] **#679** Mark refused repeatable slots and icon fields invalid, and name the fields in the form alert `#improvement` `#cairn-cms` *(2026-12-08)*
  A refused repeatable slot marks no item input invalid, and its message hangs on the fieldset, which screen readers read unevenly. `IconPicker.svelte:68` sets no `aria-invalid` on a refused icon field. The form alert names no field; listing the refused labels would help. Found by `editor-ids` (#333).
  Placement: unplaced.
- [ ] **#680** Document that a `nav` label titles a one-menu site's screen `#improvement` `#cairn-cms` *(2026-12-08)*
  `skills/cairn-building-admin-screens/references/sidebar-and-access.md` lines 85 and 119-122 teach `label` on the `nav` reference but not that it also titles the menu screen. `register-check` proposed: "On a site with one menu, a `label` on the `nav` reference also titles the menu screen." A label "Menu items" reads "Menu items items", and a label ending in a period gives "Links. saved."; both are cosmetic. Found by `editor-nav` (#334).
  Placement: unplaced.
- [ ] **#681** Give the toggle and button names their visible text `#bug` `#cairn-cms` *(2026-12-08)*
  The Editors role toggle's name, "Toggle role for X", lacks its visible "Make editor" (WCAG 2.5.3), and its **Change** button has no row context. The Tags **Add to list** button's name lacks its visible text. All predate the branch. Found by `editor-focus` (#335) and `editor-layout` (#336).
  Placement: unplaced.
- [ ] **#682** Keep focus when a pending save disables its button `#bug` `#cairn-cms` *(2026-12-08)*
  Pending buttons use `disabled`, so a save drops focus on four screens, and removing a row other than the last also drops it. `aria-disabled` would keep focus. Found by `editor-focus` (#335).
  Placement: unplaced.
- [ ] **#683** Announce a repeat Editors success and scope `aria-busy` to the pending button `#bug` `#cairn-cms` *(2026-12-08)*
  A second Editors success isn't announced again, and `aria-busy` marks every Editors button. Found by `editor-focus` (#335).
  Placement: unplaced.
- [ ] **#684** Fix the Tags empty state's structure and the toolbar shadow in forced colors `#improvement` `#cairn-cms` *(2026-12-08)*
  "No tags yet" is a `p` beside `h2` siblings in `VocabularyAdmin.svelte`. The toolbar's scroll shadow, like the old cue, vanishes in forced-colors mode. Found by `editor-layout` (#336).
  Placement: unplaced.
- [ ] **#685** Settle the ⌘K hint's spacing at 768 `#bug` `#cairn-cms` `#tooling` *(2026-12-08)*
  The hint's spacing drifted between CI runs at 768, which can fail a baseline for no code change. Found by `editor-layout` (#336).
  Placement: unplaced.
- [ ] **#686** Replace the `aria-label` on a role-less span in `MediaFigureControl` `#bug` `#cairn-cms` *(2026-12-08)*
  `src/lib/admin/MediaFigureControl.svelte:112-126` puts an `aria-label` on the role-less `<span data-cairn-alt-status>`, which is prohibited ARIA, so screen readers may skip it. The visible "Needs alt" and "Described" text still reads. Fix: an `sr-only` prefix in place of the label. Found by `editor-glyphs` (#337).
  Placement: unplaced.
- [ ] **#687** Add a `--cairn-icon-stroke` token for the 1.75 stroke `#improvement` `#cairn-cms` *(2026-12-08)*
  The fold chevron's stroke duplicates the 1.75 in `cairn-admin.css`. A token would make the rule the one source. Found by `editor-glyphs` (#337).
  Placement: unplaced.
- [ ] **#688** Draw the site glyph once, in `SiteGlyphIcon.svelte` `#improvement` `#cairn-cms` *(2026-12-08)*
  `ComponentInsertDialog.svelte` and `IconPicker.svelte` draw the same site glyph by hand. One component would put both under the icon-size test and shorten its named list. Found by `editor-icons` (#338).
  Placement: unplaced.
- [ ] **#689** Say in the design system that an icon is `aria-hidden` and an icon-only control carries `aria-label` `#improvement` `#cairn-cms` *(2026-12-08)*
  The "Icons" section of `.claude/skills/cairn-following-admin-design/references/admin-design-system.md` doesn't state the rule. Found by `editor-icons` (#338).
  Placement: unplaced.

## Won't do

- **#303** Fold the two audit wrapper scripts into one: `check-invisible-craft.mjs` and `check-admin-css-classes.mjs` already share `scopeReport` in `scripts/checks/audit-gate.mjs` and must keep separate scopes, so a fold would save about 50 lines (Geoff, 2026-11-30)
- **#568** `npx eslint` does not flag an unused binding in `scripts/checks/*.mjs`: `check-version.mjs` is in no lint list (`eslint.config.js:46-54`), so the rule would never reach it, and the one harmless binding goes at any touch (Geoff, 2026-11-30)
- **#563** `scripts/checks/close-prebuilt.mjs` holds only `missingInstalls`, kept for the release preflight: `run.mjs` uses the module for its `close` row, so the name fits its main caller, and moving it would split it from that caller (Geoff, 2026-11-30)
- **#566** A worktree-isolated agent refuses `git show <rev>:<path>` in a loop or `$(...)` and a node probe from `/tmp`: a harness permission trait that dotfiles #89 owns (Won't do #250), and a cairn gotcha would go stale when #89 lands (Geoff, 2026-11-30)
- **#587** (renumbered from #499) The home page's "All news" and "Latest news" strings are fixed English, and the link's name differs from the archive's h1 "Archive": every theme string is fixed English, so localizing two of them fixes nothing, and the link's name is a theme copy choice (Geoff, 2026-11-30)
- **#523** The light `cairn health` shots show four layout and copy findings: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; it grades its own output (Geoff, 2026-11-30)
- **#513** The creds check prints a raw reason token such as `reason.cred-missing` in its detail line: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design (Geoff, 2026-11-30)
- **#510** `adopt.go` joins a repository's owner and name without checking for an empty owner: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design (Geoff, 2026-11-30)
- **#509** The error block wraps before the credential scrubber sees a line, and an agent on a pty with `--json` gets the block: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; #389's auth-data path map covers the rebuild (Geoff, 2026-11-30)
- **#508** The error printer honors `--width`, and `doctor`'s help doesn't claim plain output: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; it assumes a `--width` flag and a themed frame (Geoff, 2026-11-30)
- **#507** `sites` lists two credentials where `auth list` lists three, and no capture shows the `auth check` fix arrow: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; its commands and the `reporte2e` fixture are gone (Geoff, 2026-11-30)
- **#506** The terminal colour rung ignores `COLORTERM`, so kitty paints the 256-colour palette: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; Node's `supports-color` already reads `COLORTERM` (Geoff, 2026-11-30)
- **#504** Some errors still lack a typed fix, so a terminal draws no arrow for their imperative line: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; it lists the Go error types (Geoff, 2026-11-30)
- **#503** The help layout wraps descriptions past 80 columns and carries three small wording tells: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; it concerns Fang's help bytes (Geoff, 2026-11-30)
- **#492** The terminal reports leave small gaps against the design frames, and one wrap rule disagrees with another: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; `tool/internal/render` and its frames are gone (Geoff, 2026-11-30)
- **#491** `cairn sites` never shows the GitHub token's expiry, which `cairn health` shows: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; the `cairn sites` surfaces are gone (Geoff, 2026-11-30)
- **#494** `statusTable` indexes its label tables with an unchecked Status, and `--width` can exceed the stderr width: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; `statusTable` is gone (Geoff, 2026-11-30)
- **#407** `cairn help agents` carries a compact setup guide while `cairn new` prints the docs page: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; the one-page-per-reader rule governs the rebuild's guide (Geoff, 2026-11-30)
- **#501** `cairn new` reads the ground from `rf.theme` alone, and `CAIRN_PLAIN` now reaches it: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design (Geoff, 2026-11-30)
- **#500** `adopt list` and its notice read stale on a terminal: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design (Geoff, 2026-11-30)
- **#499** Section titles lowercase `no Custom Domain`, and the vocabulary has one ban the command breaks: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; the copy standard went with it (Geoff, 2026-11-30)
- **#498** The `auth check` terminal view puts each detail under its row, and credential rows stack when a name passes 15 cells: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; `style.Table` and the terminal standard went with it (Geoff, 2026-11-30)
- **#527** remark-gfm autolinks every email address in set content, and no escape stops it: autolinking an address is the GFM spec's behavior, and the facts-row key never depends on the body's mailto (Geoff, 2026-11-30)
- **#528** The catalog index schema admits only `https://` URLs, so a publish test cannot serve its fake bucket from `127.0.0.1`: the swap is one commented line in a test, and loosening the published `cairn-catalog/1` schema for a test would weaken a public contract (Geoff, 2026-11-30)
- **#512** `cairn auth set` prints no newline after its prompt when stdin is a pipe: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design (Geoff, 2026-11-30)
- **#543** Guard the menu crumb's `decodeURIComponent` in `CairnAdminShell.svelte`: the server returns a 404 for a malformed segment first, and neither `encodeURIComponent` nor the WHATWG path set touches `!'()*` (Geoff, 2026-11-30)
- **#472** A template fetch that finds no template tells the owner to check their internet connection: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; keeping error copy off network advice is a general copy rule (Geoff, 2026-11-30)
- **#421** Name the token run's steps by the credential `cairn new` uses: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; the rebuild names its own steps (Geoff, 2026-11-30)
- **#398** Give `cairn health` a deploy code with Actions wording for a Worker with no deployment: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; `cairn health` is gone and Workers Builds is ruled out (#350 to #353) (Geoff, 2026-11-30)
- **#399** Make the two ruled Cloudflare waiting sentences pass `make check-copy`: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; the sentences, the golden, and the copy gate are gone (Geoff, 2026-11-30)
- **#391** A push killed before its record save, followed by a reinstall, stops at `remote-differs`: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; idempotent resume is basic hygiene for any new design (Geoff, 2026-11-30)
- **#396** Tighten the setup engine's child-process environment further: describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new design; #397 carries the lesson (Geoff, 2026-11-30)
- **#522** Pass 2's changelog entry says pipe output is unchanged "apart from one sentence in `cairn --help`": the entry lived in `tool/CHANGELOG.md`, which commit `a96deb40b` deleted with the Go tool, and `MIGRATION-NOTES.md:125` already names the help line (Geoff, 2026-11-22)
- **#308** Record the failed check labels in the `cairn-run-gate` run record: the writer is `~/.dotfiles/bin/.local/bin/cairn-run-gate:221-222`; refiled in `~/.dotfiles/BACKLOG.md` (Geoff, 2026-11-22)
- **#305** Name the right missing peer in `check-audit-pack`'s message: the wrong name prints only on an install that is already damaged, and the real error prints on the next line (Geoff, 2026-11-13)
- **#312** Fix the stale skill name in `guidance-hashes.json`: the list keeps retired skill names on purpose, so an install can find and delete them (Geoff, 2026-11-13)
- **#250** Let a worktree-isolated session run compound shell commands that touch no git: workstation setup, not cairn; moved to the dotfiles backlog as #89 (Geoff, 2026-11-13)
- **#69** Loosen the register's task-guide item 5 for a feature with no log event: the conflict leaves with the extend arm; admin recovery pages are not log-event pages (Geoff, 2026-10-31)
- **#50** Name a concept by its key in every concept error: `defineConcept` never receives the key, and the label plus the printed pattern already locate the concept; friction entry 49 goes with it (Geoff, 2026-10-31)
- **#39** Give the tutorial site's layout a code source: the retired facts system created the demand, the page is up for the eval, and the end-to-end Extend check tests that guidance directly (Geoff, 2026-10-31)
- **#105** A dated entry carries two dates that can disagree: The filename is the stable id, and rewriting ids on a date edit cascades renames for a repo-only cosmetic. (Geoff, 2026-10-31)
- **#108** Rename and delete treat the same inbound reference edges differently: a delete refuses with a 409 while...: The editor reads the same retry banner either way, and the block-versus-repoint split is deliberate. #136 covers the diagnosis. (Geoff, 2026-10-31)
- **#110** A section's declared `collapsed: true` applies only to a visitor with no `cairn-admin-nav-collapsed`...: The result is one open section an editor can close, which is not worth a cookie format change. (Geoff, 2026-10-31)
- **#117** The Share preview group is on by default for a feature the docs call opt-in per site: The default site ships the route and migration, and a hand-built site that wants no share control has the prop. (Geoff, 2026-10-31)
- **#119** Publish takes an entry whose `draft` is still `true` to the default branch with no guard or warning:...: Skipping a hidden entry is correct: it is announced when it unhides. (Geoff, 2026-10-31)
- **#123** Naming a file under `static.cssFiles` does not put it under every CSS-family rule: `token-colors`,...: Admin motion rules do not apply to a public theme by design, and public output stays design-agnostic. (Geoff, 2026-10-31)
- **#124** A rendered run's summary says `<n> files scanned` where `<n>` is the number of pages it visited, because...: The count is right and the shared shape is a recorded trade. No decision hangs on the noun. (Geoff, 2026-10-31)
- **#125** The engine signs its own rendered CI run in without a cookie: `norms.yml` serves a `VITE_CAIRN_E2E=1`...: The engine's CI measures the admin it owns, and a site can opt in with the one option the error names. (Geoff, 2026-10-31)
- **#126** `AssetConfig.publicBase` moves every URL the engine writes but not the route that serves them: the site...: It shows at the first image, the proposed warning cannot fire, and doctor would have to read adapter config for a rare option. (Geoff, 2026-10-31) Reversed by `cleanup-unset-options` (Geoff, 2026-11-01).
- **#131** The scaffold's audit gate runs beside its deploy, not ahead of it: `.github/workflows/check.yml` runs...: Publish-then-auto-deploy is the product. Gating an editor's publish on a design audit would hurt the core job, and the check still reports. (Geoff, 2026-10-31)
- **#139** `spellcheck.dialect` in the site config accepts any string and does nothing with it: US English is the...: The only effect is spelling squiggles, and a new refusal would guard a value no known site sets. (Geoff, 2026-10-31) Reversed by `cleanup-unset-options` (Geoff, 2026-11-01).
- **#146** `TidyConfig.model` takes any string and nothing checks it until an editor clicks Tidy: the site-config...: A known-ids list goes stale with every model release, and a bad id already gets a precise refusal on the first tidy. (Geoff, 2026-10-31)
- **#148** The `/admin/settings` key probe reads a missing `@anthropic-ai/sdk` as an `unknown` verdict, and an...: The screen says it could not verify, the first click gives the install command, and a new admin state is not worth that. (Geoff, 2026-10-31)
- **#151** The dev backend's handle injects `ANTHROPIC_API_KEY: 'sk-showcase-stub'` into every admin request's env, a...: It needs local dev, a hand-built site, and a Tidy click, and it clears when the cache window ends. (Geoff, 2026-10-31)
- **#153** Two code comments disagree on whether the SEO image has a field-name default: The same comment states the real limit in its next sentences, and ROADMAP D7 rewrites that function. (Geoff, 2026-10-31)
- **#155** The scaffold's own `alert` component builds on DaisyUI's `.alert` and `.alert-<role>` class names, and the...: The override is scoped and commented, and there is no defect. (Geoff, 2026-10-31)
- **#156** `markdownResponse` sets `Content-Type: text/markdown; charset=utf-8`, but the twin route is prerendered...: Cloudflare derives the type from `.md`, by the item's own `wrangler dev` measurement, so the harm was a page caveat. Production is unverified. (Geoff, 2026-10-31)
- **#165** A dated filename whose prefix does not match the concept's `datePrefix` keeps date digits in its public...: Migration-only, cosmetic, and visible at the first URL check. The entry still works. (Geoff, 2026-10-31)
- **#115** Return the finished link from mintPreview: `cleanup-custom-recipes` retired the hand-mount factories and the preview token verbs, so no site mints its own link. (Geoff, 2026-11-01)
- **#116** Validate preview.ttlMs when the admin is constructed: `cleanup-custom-recipes` retired the preview lifetime option. (Geoff, 2026-11-01)
- **#284** Repoint the `cairn-writing-engine-code` idiom examples at public names: no site-facing example names a hidden function now; `e3-seam-bug-fix.json` is an engine fixture and `authorizeAdminTarget` still exists, so engine-internal names are right for an engine task. (Geoff, 2026-11-02, release sitting)
- **#190** Require draft-preview links to be minted from a POST action: minting is engine-only, through the POST mint action behind `requireOrigin`; no public mint verb remains (`index.ts` exports only `loadPreview`). (Geoff, 2026-11-02, release sitting)
- **Accepted residual (#247):** the confirm page's token. `confirmLoad` puts the URL's token into page data and consumes nothing; only the CSRF-checked POST consumes it, atomically against the pending-login nonce, and `Referrer-Policy: strict-origin` keeps it out of referrers. A token on a single-use, browser-bound, referrer-stripped page adds no exposure beyond the link already in the inbox; the forwarded-link rebind is the one stated residual. (Geoff, 2026-11-02, release sitting)
- **Accepted residual (#247):** the frame-ancestors-only CSP. Clickjacking is the threat these headers close; a full CSP would have to allow SvelteKit's inline hydration and every site's own admin screens and theme, which is site-owned policy outside the engine's scope. (Geoff, 2026-11-02, release sitting)
- **#350** Detect a dead `cairn-build` registration before reusing it: no Workers Builds, no `cairn-build` registration (Geoff, 2026-11-08, cairn-setup plan)
- **#351** Stop a refused build token from deleting the saved setup token: no Workers Builds, no `cairn-build` registration (Geoff, 2026-11-08, cairn-setup plan)
- **#353** Print the reused `cairn-build` registration's uuid and token id: no Workers Builds, no `cairn-build` registration (Geoff, 2026-11-08, cairn-setup plan)
- **#340** Pass the repository-edit guard to chapter 3's reconciles: chapter 3 is gone (Geoff, 2026-11-08, cairn-setup plan)
- **#339** Give chapter 3's unheld build watch the discovery retry chapter 2 now has: chapter 3 is gone (Geoff, 2026-11-08, cairn-setup plan)
- **#382** Add self-hosted DKIM selectors to the domain probe: setup no longer copies DNS records; the case for it (self-hosted mail) is answered by setup never touching records it did not create (Geoff, 2026-11-08, cairn-setup plan)
- **#204** Keep an env token out of the state file, and write the state file atomically: the Go store writes atomically (`tool/internal/store/store.go:213`) and tokens live in the keyring (Geoff, 2026-11-08, cairn-setup plan)
- **#185** Re-capture the setup transcript with a neutral scratch path and host: the fixtures retire with the wizard; the goldens replace them (Geoff, 2026-11-08, cairn-setup plan)
