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

- [ ] **#951** Save an entry's icon field `#bug` `#cairn-cms` *(2027-01-02)*
  `FieldInput.svelte:413` draws `IconPicker` with no named control, so the form posts nothing for an `icon` field. A save drops the stored icon, and an entry whose icon is required can never be saved. It needs a site that ships an icon set and declares an `icon` field on an entry. None of the four live sites does. Found while designing `beta-fixes`, and again by pull request 564.
  Placement: now.
- [ ] **#918** Read `main` at the noted head in every admin save that guards a commit `#bug` `#cairn-cms` *(2027-01-02)*
  Nav (`src/lib/sveltekit/nav-routes.ts:198`), settings (`content-routes-settings.ts:411,540`), the dictionary (`content-routes-dictionary.ts:55`), media delete (`content-routes-media-delete.ts:133`), media details (`content-routes-media-metadata.ts:193`), and media upload (`content-routes-media-ingest.ts:232`) note the head of `main`, then read the file by branch name. If GitHub answers that read with an older copy, the guard passes and the commit overwrites a newer change. Entry delete and rename already read at the head. Nav, settings, and media upload also commit with `head ?? undefined`, so a null head turns the guard off. Read in the code, not reproduced. Write the failing test first. Found by pull request 545.
  Placement: now.
- [ ] **#919** Hide drafts an editor can't open from the media screens `#bug` `#cairn-cms` `#security` *(2027-01-02)*
  The media library (`src/lib/sveltekit/content-routes-media-library.ts:117`) and the media delete refusal (`content-routes-media-delete.ts:177`) list every entry and draft that uses an image, with no `canReach` check. An editor whose role is denied a concept still sees its entry names, unpublished ones included. Found by pull request 545.
  Placement: now.
- [ ] **#920** List an entry once in the refusal that blocks a delete `#bug` `#cairn-cms` *(2027-01-02)*
  `deleteEntry` (`src/lib/sveltekit/content-routes-entry-destructive.ts:304`) passes one row for each place that refers to the entry. An entry that refers to it on `main` and in a draft is listed twice, and `ConceptList.svelte:427` and `EditNotices.svelte:84` key the list by concept and id, so the repeated key can crash the page in place of showing the refusal. Found by pull request 545.
  Placement: now.
- [ ] **#921** Stop setup from repeating a refused answer that could be a token `#bug` `#cairn-cms` `#security` *(2027-01-02)*
  `src/lib/cli/setup/answers.ts:57,129,130,143` and the choice check below it print the refused value of `--kind`, `--theme`, `--ai`, and `--theme-option`. A token pasted there by mistake is shown again and kept in an agent's transcript. Name the flag and the choices, and leave the value out, as the file does for its other answers. Found by pull request 553.
  Placement: now.

## Milestones

In the order they run. This list is the project's plan, and each entry says what done means. A
milestone's spec sweeps its items at design.

1. `setup design`: the rebuilt `cairn` command, route rounds `command`, `site-cmds`, and `setup`.
   Done when `cairn new` takes a person at a terminal to a deployed site.
2. `theme rounds`: route rounds `stock`, `themes`, `made-site`, `access`, and `survey`. Rounds
   `features` and `basics` wait until after the beta (Geoff, 2026-12-23). Done when 907.life can
   install its theme. That installer step may get its own spec.
3. `release`: route round `release`, which cuts `1.0.0-beta.1`. Done when the beta is on npm and
   907.life, the first production site, runs on it.
4. `cairn.pub rebuild`: a full redesign. Done when cairn.pub runs on the latest beta.
5. `ecxc.ski rebuild`: done when ecxc.ski runs on the latest beta.
6. `1.0.0`: the public release. Done when the checks under `### 1.0.0` hold. aksailingclub.org is
   then built on it.

Each site rebuild feeds fixes back, and an engine update, `1.0.0-beta.N`, ships before the next site
starts (Geoff, 2026-12-20).

### setup design

- [ ] **#811** Write the stock index when `cairn new` makes a site `#improvement` `#cairn-cms` *(2026-12-23)*
  No command writes `.cairn-stock/index.json` until a site's first take-over or update. When a site with no index moves by hand to a version with a changed shell text, cairn reads that shell as edited and no command prints the text it expected, so `take-over` refuses the shell and `update` keeps the old one. `cairn new` should write the index with the site's files. Record 0018 chose this reading. Found by `take-over` (#456).
  Placement: milestone setup design.
- [ ] **#807** Make a site that `siteFiles` writes build with no step of its own `#bug` `#cairn-cms` *(2026-12-21)*
  `vite build` verifies a committed `src/content/.cairn/index.json` (`src/lib/vite/internal.ts:67`, `:251`), and `siteFiles` writes none, so a fresh site's first `npm run build` exits 1 with `ENOENT: no such file or directory, open '/src/content/.cairn/index.json'`. After `npx cairn manifest`, a blog site, whose starter set holds no content, still fails prerendering: `prerender_unseen_routes` names `/(site)/[...path=md]`, which the generated `handleUnseenRoutes` (`src/lib/scaffold/generated.ts:124`) excuses only for `/(site)/archive/[page]`. An organization site, whose set carries posts and pages, builds after `cairn manifest`. Either `siteFiles` writes the manifest and setup writes nothing after it, or setup runs `cairn manifest`; and an empty blog either builds or gets a first post. Found by `cf-final`'s made-site deploy.
  Placement: milestone setup design.
- [ ] **#808** Give the generated deploy workflow's first run the GitHub key `#bug` `#cairn-cms` *(2026-12-21)*
  The generated `deploy.yml` runs `npx cf deploy --prebuilt` (`src/lib/scaffold/generated.ts:298`). On a Worker that doesn't exist yet, cf refuses while the declared `GITHUB_APP_PRIVATE_KEY_B64` is unset (`cf-account` fact (a)), and `cf workers secrets update` refuses too (`[10007] This Worker does not exist on your account`, `cf-final`'s made-site deploy), so a made site's first push fails unless something has deployed the Worker first. `cf deploy --prebuilt --secrets-file <file>` creates it with the key, and a later plain deploy keeps the key. A key set after the first deploy is live with no redeploy. Found by `cf-final`.
  Placement: milestone setup design.
- [ ] **#792** Keep the shell from overriding the GitHub key on a made site's first deploy `#bug` `#cairn-cms` *(2026-12-19)* *(swept 2026-12-20)*
  `cf deploy --prebuilt --secrets-file <file>` uploads a declared secret's value from the process environment when the environment holds the name, and the file's value is dropped ("What else the runs showed", item 1, of `docs/internal/plans/2026-12-17-cf-account-proof.md`). A first deploy run where `GITHUB_APP_PRIVATE_KEY_B64` is already exported, as `cf-account` met with `~/.local/secrets`, ships the wrong key with no warning. Setup's first deploy should run with the name unset, and the deploy docs should say so. Found by `cf-account`.
  Placement: milestone setup design.
- [ ] **#553** The Cloudflare sign-in's redirect address is fixed at port 49152, so tests need a way to avoid sharing it `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-12-20)*
  The sign-in's redirect address is fixed at port 49152, so two worktrees whose gates run its loopback tests at once fail with `port-in-use`. The rebuilt command's tests need a way to avoid sharing the port, such as binding port 0 where the provider allows it, or a gate that serializes them. Met repeatedly in round `foundation` pass 3.
  Placement: milestone setup design.
- [ ] **#461** The done screen after a no-token run says nothing about what to revoke `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-10)* *(swept 2026-12-20)*
  The token-mode done screen says "Setup stored your Cloudflare API token as an Actions secret ... revoke it in Cloudflare". The no-token screen (rehearsal 2611110552, `t20-done`) says nothing about the deploy key setup minted (a Cloudflare user token named `cairn-deploy-<run id>`, stored in the repository's Actions secrets) or about the authorization "cairn" in Connected Applications, so an owner is not told what to revoke afterwards.
  Absorbs #354.
  Placement: milestone setup design.
- [ ] **#462** The domain chooser paints with nothing selected and gives no response to Enter until the first arrow key `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-10)* *(swept 2026-12-20)*
  Rehearsal shots `t08-domain-chooser` and `t09-domain-selected`: the chooser lists the account's domains with no row selected and no "Enter next" hint, and an owner who presses Enter first sees nothing happen. The empty start is deliberate (an Enter must not accept a domain unread, PR #231), and the line "↑↓ choose" does say what to do, so this is a question for the design, not a one-line default.
  Placement: milestone setup design.
- [ ] **#463** The App name doubles when the site name starts with "Cairn" `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-10)* *(swept 2026-12-20)*
  Setup names the GitHub App `cairn-<site name>`, so a site named "Cairn gate 2611110552" gets the App `cairn-cairn-gate-2611110552`. Cosmetic: the App name is a label the owner can change on the Create page.
  Placement: milestone setup design.
- [ ] **#405** The rebuilt `cairn new` tells the owner when a finished run left a credential behind or a step undone `#bug` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-12-20)*
  The deleted Go runner (a96deb40b) recorded two things no screen showed: a keyring entry it couldn't delete (`KeysKept`) and a failed `npm install` (`Done.InstallFailed`). Its status listing named entries only for unfinished runs, so the owner never learned of either. `docs/admin/credentials.md:29` still promises that setup deletes all four keyring entries, and `:49` lists entries only under an unfinished run. The rebuilt command's finished-run output, its status listing, and its agent-lane summary each name any credential left in place, with its removal step, and any step that failed after the site went live. Absorbs #401.
  Placement: milestone setup design.
- [ ] **#400** Setup's failure sentences come from one table `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-12-20)*
  Setup fills each failure's what happened, what it did, what to do, and the prerequisite link from the table entry for its reason, never from strings at the call site, so the two can't drift. Found by P3.
  Placement: milestone setup design.
- [ ] **#468** Wire the approval chain's countdown to a runner event `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-13)* *(swept 2026-12-20)*
  `CountdownMsg` is not wired: no runner event gives the view the approval chain's timing, so the browser screen's last-five-minutes countdown never runs. A resume past the approvals also shows the four pending approvals until the runner's first request. Split from #402; found by P3.
  Placement: milestone setup design.
- [ ] **#408** Remove a GitHub App's secrets from a retired wizard record `#bug` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-09)* *(swept 2026-12-20)*
  The retired JavaScript wizard kept the App's private key, client secret, webhook secret, and Cloudflare token in plaintext in `~/.config/cairn/sites/*.json`. The Go `cairn new` that read those records is deleted (a96deb40b), so nothing finds or scrubs them, and `MIGRATION-NOTES.md` still asks the operator to delete a record by hand. Geoff's ruling stands (2026-11-09, Approval Queue item 20261109T022112-3127080): `cairn` finds old wizard records and removes their secrets, and a migration note alone is not enough. The rebuilt command carries it, and `docs/admin/credentials.md:54` names where the records live. Found by P6's security review.
  Placement: milestone setup design.
- [ ] **#470** The rebuilt setup's HTTPS wait must not trust a system resolver an early lookup has poisoned `#bug` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-13)* *(swept 2026-12-20)*
  The deleted Go `domains` wait (a96deb40b) polled the site through the system resolver for 15 minutes after the zone's nameserver held each address. A lookup before the record exists caches "no such host" for the zone's 1800-second negative TTL. Run 2611140542 waited 11.4 minutes for a site that a `curl --resolve` reached within the first few. `docs/admin/set-up-with-an-agent.md:120` warns the owner, but the wait itself must not depend on that cache. The rebuilt command dials the address the authoritative nameserver returned, with the site's host as the TLS server name, so the wait proves the certificate and the Worker. It keeps the owner-facing note that their own browser may lag.
  Placement: milestone setup design.
- [ ] **#473** Keep the rebuilt `cairn` command's GitHub App install off all repositories `#improvement` `#cairn-cms` `#security` `#initiative:cairn-setup` *(2026-11-14)* *(swept 2026-12-20)*
  The deleted Go tool's no-token approval 3 installed the App on all repositories, with administration, contents, secrets, and workflows write, so that the install's user token could create the repository. It then deleted that wide install within seconds. Commit a96deb40b deleted that code, but `docs/admin/credentials.md:29` and `docs/admin/setup-reference.md:64` (`approve-install-all`) still describe the step. Geoff accepted the wide grant once (Approval Queue item `20261114-094927-c83bd1`) on condition that a narrower order was sought. The rebuild's setup design weighs two candidates: create the repository with a user token from an authorize-only step before any install, or install on a placeholder repository the owner selects. It counts the browser approvals each one adds.
  Placement: milestone setup design.
- [ ] **#422** Verify a supplied Cloudflare token before the rebuilt `cairn` command creates anything `#improvement` `#cairn-cms` `#security` `#initiative:cairn-setup` *(2026-11-09)* *(swept 2026-12-20)*
  The deleted Go tool accepted `CAIRN_CF_SETUP_TOKEN` with no check, so an expired token, one with too few permissions, or one limited to the owner's IP address (which works locally and fails in Actions) failed partway through, after resources existed. `scope-verdict-setup-token` keeps the variable for the rebuild. Once the account is known, the rebuilt command calls Cloudflare's token verify endpoint and refuses an inactive token before it creates anything, and its docs warn about IP filtering.
  Placement: milestone setup design.
- [ ] **#424** Reopen `scope-verdict-setup-token` at the rebuild: the deploy secret is the whole setup token `#improvement` `#cairn-cms` `#security` `#initiative:cairn-setup` *(2026-11-09)* *(swept 2026-12-20)*
  Under `scope-verdict-setup-token` (`docs/internal/engine-rulings.md`), setup stores the supplied `CAIRN_CF_SETUP_TOKEN` as the site's `CLOUDFLARE_API_TOKEN` Actions secret. The deploy job then holds DNS, Workers Routes, and Email Sending edit, plus Account Settings read, beyond the Workers, D1, and R2 a deploy needs (setup-tooling-2 security read, High). The ruling reopens on a request for a narrower token. That request is this item: a second, deploy-only variable stored as the secret, with the setup token kept local and revoked after setup. Take it to Geoff with #423 when the rebuilt command's credential design is written.
  Placement: milestone setup design.
- [ ] **#397** Keep the rebuilt `cairn` command's token-bearing git calls independent of the site folder's git config `#improvement` `#cairn-cms` `#security` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-12-20)*
  The deleted Go tool (`pushCommit`, `childenv.Git`, gone in a96deb40b) pushed from an existing folder and so trusted its `.git/config`: `remote.<name>.pushurl`, `http.sslCAInfo` and `http.sslCAPath`, every URL-scoped `http.<url>.*` key, `url.*.insteadOf`, and `http.curloptResolve`. Its npm child also inherited `GIT_*` variables. If the rebuilt command pushes with a token through git, it pushes to an explicit URL with exact-URL-scoped config pairs, from a repository it created itself, and it scrubs `GIT_*` from every child's environment. A commit through the GitHub API avoids the class entirely.
  Placement: milestone setup design.

### theme rounds

- [ ] **#798** Make Pennant's `SiteHeader.svelte` a fixed point of a made site's Prettier `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-20)*
  Prettier under a made site's `.prettierrc` rewrites six lines of `src/lib/themes/pennant/SiteHeader.svelte`; Waymark's `Home.svelte` stays stable. After `cairn take-over SiteHeader`, the site's `npm run format` (glob `src/**/*.svelte`) rewrites the copy, and `give-back` and `update` then read it as edited. A site's `check.yml` runs no format check, so nothing fails today. Found by the `site-cmds` spec writer's probe (#444).
  Placement: milestone theme rounds.
- [ ] **#388** Give the blog set's starter posts a tag vocabulary, or rule that it ships none `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-11-30)*
  A new site's first `site.config.yaml` now starts with no tag vocabulary (pull request 397), and the showcase keeps its trail tags in its own owner's file. What's left for round `basics`: when it writes `sets/blog`, give the starter posts tags and the set's `site.config.yaml` the vocabulary they use, or rule that the set ships none.
  Placement: milestone theme rounds.
- [ ] **#573** Write the round `features` spec, which builds events as the first feature `#improvement` `#cairn-cms` `#initiative:theme-garden` `#milestone:events` *(2026-11-22)* *(swept 2026-11-30)*
  Round `site-events` and the round-two design are replaced (`specs/2026-11-15-round-two-design.md:3`). Events now lives in the route's round 11, `features` (`~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md:876-921`), which covers `features-1` (the feature form and `cairn add`) and `features-2` (Waymark and Pennant views). The merged `feed` step (#250, `buildICalendarResponse`) stays. Write the spec under `building-from-specs` from that round, and repoint `docs/STATUS.md:21,44-46`.
  Placement: milestone theme rounds.
- [ ] **#416** Retire the showcase's `/styleguide` route once the viewer's directives page carries its checks `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-09)* *(swept 2026-11-15)*
  The viewer's conformance pages show every directive under any theme, so `/styleguide` is a second home for the same job. It still holds the baselines in `site-visual.spec.ts`, the equivalence spec's focus pages, the only axe run over every directive (`e2e/styleguide.spec.ts`, run by `design.yml`), and a primary-menu entry in `site.config.yaml`. Retire it in this order: port the axe run to the viewer's directives page, move the 10 baselines, then delete the route. Found in theme-garden pass G2 (plan "Calls settled here").
  Placement: milestone theme rounds.
- [ ] **#708** Let a theme take the stock tokens without both `prose.css` and `composition.css` `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-11)*
  `stock/tokens.css` imports the two sheets from inside the package, so a theme keeps both or writes its own token sheet. Decide whether `tokens.css` should stop importing them, so a theme imports each one it wants. The public stylesheet contract page's "Floor, not ceiling" paragraph states today's behavior. Found by `stock-move-render` (#367).
  Placement: milestone theme rounds.
- [ ] **#745** `components-and-islands.md` puts a site's islands in a folder that is a shell for a packaged theme `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)* *(swept 2026-12-20)*
  `skills/cairn-extending-a-site/references/components-and-islands.md` says a site's islands live in `src/theme/directives/islands/`. For a site on a packaged theme, `src/theme/` holds shells, so the page needs to say where a site's own islands go. Found by `themes-waymark` (#382).
  Placement: milestone theme rounds.
- [ ] **#750** A pull request's catalog proving run resets the bucket another branch's run is using `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)*
  Every run in the `catalog-proving` environment empties its one bucket first. When two pull requests that touch theme folders run at once, each run can empty the bucket while the other is still using it. In #387, one reset landed two minutes after another branch's first run. Found by `themes-gallery-publish` (#387).
  Placement: milestone theme rounds.
- [ ] **#752** The theme contract still requires `components/` paths a theme outside the package can no longer use `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)* *(swept 2026-12-20)*
  `schema/cairn-theme-contract-1.json` requires `components/SiteHeader.svelte` and the other `components/` paths, and `contractPaths` (`scripts/theme/theme-contract.mjs:24-31`) maps them to the folder root only for a packaged theme. Since the lay-in's removal (#391) a theme outside the package is a stylesheet only, so those paths render nowhere. Found by `themes-chrome` (#384).
  Placement: milestone theme rounds.
- [ ] **#389** Name the new command's setup and credential files in the `auth-data` map of `cairn-build` `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-11-17)*
  Name the rebuilt `cairn` command's setup and credential files in `cairn-build`'s `auth-data` path map: the App key and secret storage, the over-grant sweep, the deploy-key mint, the push token, the Worker secret, and the provider write calls. A fix to any of them gets a failing test first and a per-task security read. Source: P1 whole-branch diff review.
  Placement: milestone theme rounds.
- [ ] **#393** A stopped keyring probe leaves no stray entry `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-11-17)*
  The opening check probes the keyring by writing an entry and deleting it. A probe killed between its write and its delete leaves an orphan entry, so the rebuilt command makes the probe leave no stray entry or names the entry in its record. Source: P1 whole-branch security review, L-11.
  Placement: milestone theme rounds.
- [ ] **#437** The provider clients take a base address a test harness can point at a fake `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-10)* *(swept 2026-11-17)*
  Setup's provider clients (Cloudflare, GitHub, and the npm registry) take a base address, so a test harness can point them at a fake world and a scripted setup run costs nothing and can run on every PR. It is a regression net, never a substitute for live runs: pass 3's blockers (the sandbox, the working folder, GitHub's install button, apex DNS records) were real-world, and no fake would have caught them. Raised by Geoff in pass 3 of the setup-tooling run.
  Placement: milestone theme rounds.
- [ ] **#402** Fit a suffixed closed summary in 24 rows `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-11-08)* *(swept 2026-11-17)*
  The closed summary needs 26 rows at 80 columns when the names carry a suffix (the theme row's reason, Decide 7, adds a line), so an 80x24 window shows the too-small screen for it; open edits already fit 24. Found by P3. The countdown half is #468.
  Placement: milestone theme rounds.

### release

`@glw907/cairn-cms-dev` publishes in the same cut as the engine, because a made site can't build
without it. The dress rehearsal (#855) runs before the cut. Ruling `beta-terms` holds the version,
support, and naming terms, and `check:version` changes to match it.

- [ ] **#855** Rehearse a first site from the public docs alone before the beta cut `#improvement` `#cairn-cms` *(2026-12-26)*
  A fresh machine or account, no project knowledge, and only the public docs, through to a deployed site with a working admin. An agent runs the steps that need no account, and Geoff sits in for the Cloudflare and GitHub ones.
  Placement: milestone release.
- [ ] **#857** Check that a stranger can act on every engine error message `#improvement` `#cairn-cms` *(2026-12-26)*
  One pass over each `throw` and `fail(...)` string in `src/lib` (Geoff, 2026-08-01). It pairs with the dress rehearsal.
  Placement: milestone release.
- [ ] **#858** Give a new site a command that makes it on a computer with no accounts `#improvement` `#cairn-cms` *(2026-12-26)*
  `docs/admin/create-your-site.md` teaches the local path first, with the example site (pull request 561). No command makes the owner's own new site without Cloudflare and GitHub accounts, so a person who wants to try cairn on their own content must first do the whole setup. Decide whether `cairn new` should offer it (Geoff, 2026-08-01, asked for the local path first).
  Placement: milestone release.
- [ ] **#368** Make `bump.mjs` read the version when `--date` is absent `#bug` `#cairn-cms` `#tooling` *(2026-11-07)* *(swept 2026-11-13)*
  `scripts/release/bump.mjs:112-114`: with no `--date`, `dateAt` is -1, so `i !== dateAt + 1` excludes index 0 and `version` reads as `''`, which is the positional version. `node scripts/release/bump.mjs 0.99.0-rc.4` therefore fails unless `--date` is passed. Left alone, every cut that omits the flag fails its first step. Fix: test `dateAt >= 0 && i === dateAt + 1`. Source: rc.4 release retro.
  Absorbs #425.
  Placement: milestone release.
- [ ] **#290** Walk sign-in, edit-and-save, and publish with a screen reader (Orca) `#improvement` `#cairn-cms` *(2026-11-02)* *(swept 2026-11-13)*
  `keyboard-walk.spec.ts` proves the keyboard path and the focus ring, not what a screen reader announces. On Nav, Tags, Tidy, Editors, and the Create dialog, a refusal is heard only through the move of focus to its alert. That alert is a `div` with `tabindex="-1"` and no role (`focusOnMount`; `NavTree.svelte:149`, `VocabularyAdmin.svelte:168`, `CairnTidySettings.svelte:349`, `ManageEditors.svelte:112`, `ConceptList.svelte:558`), so whether each screen reader speaks it is unproven; add `role="alert"` or a labelled group if one stays silent. The saved flash rides an `sr-only` `role="status"` region on Nav, Tags, and Tidy (`NavTree.svelte:143`). `ConceptList` keeps two polite regions, one for the publish-all flash and one for a delete refusal, a publish-all bounce, or a load error (`ConceptList.svelte:356-359`). Walk the three journeys in Orca with Firefox and with Chromium, and file what is not announced.
  Placement: milestone release.
- [ ] **#168** Hand cairn.pub its routing contract with the release `#improvement` `#cairn-cms` *(2026-10-31)* *(swept 2026-12-20)*
  cairn.pub renders the doc arms from the installed engine, so the release owes it a routing contract. The source is the 2026-09-22 handoff, kept at the `pre-agent-first` tag (`https://github.com/glw907/cairn-cms/blob/pre-agent-first/docs/internal/record/2026-09-22-cairn-pub-docs-handoff.md`).
  - Keep the extension-free `https://cairn.pub/docs/<arm>/<page>` shape, and redirect rather than move. Redirect every retired path to its successor, from the final page set.
  - Confirm that the `cairn.pub` address the package itself uses resolves on the deployed site: `https://cairn.pub/help`, the default support contact (`src/lib/site/compose.ts:24`). The failure links of the `cairn` command go to GitHub since pull request 559 (`src/lib/diagnostics/conditions.ts:615`).
  - Serve `https://cairn.pub/schema/` from the six `schema/*.schema.json` files whose `$id` sits under it (`cairn-doctor`, `cairn-pages`, `cairn-setup-event`, `cairn-setup-plan`, `cairn-stock-index`, and `cairn-theme-check`), since each file's `$id` names that address (for example `schema/cairn-doctor.schema.json:3`).
  - The theme, catalog, set, and site schemas sit under `https://cairn.pub/schemas/`, which #482 owns.
  - The `0.98.0` pin ceiling stays until that release.
  Placement: milestone release.
- [ ] **#549** The `doctor` output the docs quote must come from a recorded transcript, and a check must hold the two together `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-11-17)*
  The docs quote a `doctor` report from a recorded transcript, and a check holds the quoted blocks and the recording together. The rebuilt command needs both again: a fresh recording that includes the `config.site-record` check, and a check that fails when the quoted blocks and the recording differ. Found in round `foundation` pass 3 (plan Decisions 16).
  Placement: milestone release.

### cairn.pub rebuild

- [ ] **#859** Give cairn.pub the admin's design register and leave Waymark neutral `#improvement` `#cairn-cms` *(2026-12-26)*
  cairn.pub takes the Warm Stone tokens, type, and recipes as a public reading surface. Waymark stays the plain starter that every site reskins (Geoff, 2026-09-13).
  Placement: milestone cairn.pub rebuild.
- [ ] **#860** Build the documentation template, Topo, and move cairn's docs onto it `#feature` `#cairn-cms` *(2026-12-26)*
  A concept sidebar, an in-page table of contents, previous and next links, and search across the docs. It starts from Waymark and adds only what documentation needs.
  Placement: milestone cairn.pub rebuild.

### ecxc.ski rebuild

Nothing is filed yet.

### 1.0.0

1. The public seams have held across an initiative or two with no breaking change, and none is
   pending: the adapter and field schema, `render`, the admin mount, `createPublicRoutes`, the admin
   design vocabulary, the log event names, `/log`, and `/admin-toolkit`.
2. `check:surface`, `check:tiers`, `check:package`, and the packaging boundary test pass, and the
   surface they list is the whole intended API.
3. Every export states its contract in its doc comment, and the packaged skills and migration notes
   are current.
4. The docs are live on cairn.pub, and the items below are closed.

- [ ] **#861** Harden the repository for public use `#improvement` `#cairn-cms` `#security` *(2026-12-26)*
  The repository is already public, with `main` protected and private vulnerability reporting on. Still owed: a secrets scan of the whole git history, a check of what a fork's pull request can reach in CI, and an exposure review. Geoff widened that review on 2026-08-01 to the plans, specs, `STATUS` archives, and `CLAUDE.md`, with a ruling on whether internal docs may name the ASC site. `SECURITY.md:11` still says private vulnerability reporting is off.
  Placement: milestone 1.0.0.
- [ ] **#862** Check every factual claim in the published docs against the code `#improvement` `#cairn-cms` *(2026-12-26)*
  A sweep of the whole docs corpus, after `1.0.0-beta.1` and before `1.0.0`. It blocks the final release (Geoff, 2026-08-02).
  Placement: milestone 1.0.0.
- [ ] **#864** Decide on SvelteKit's remote functions `#improvement` `#cairn-cms` *(2026-12-26)*
  They are experimental in SvelteKit 3. When they are stable, adopt them before `1.0.0` or leave them for the first major after it.
  Placement: milestone 1.0.0.

## On touch

Each item fires when a task changes the path it names, or when the event it names happens.

- [ ] **#958** Correct the comment on `createBranch`'s missing source `#improvement` `#cairn-cms` *(2027-01-02)*
  The comment at `src/lib/github/backend.ts:146` says the save path maps the error to a 500. Since pull request 554 it doesn't. Found by pull request 554.
  Placement: on touch `src/lib/github/backend.ts`.
- [ ] **#925** Refuse an IP address and invisible characters in setup's answers `#bug` `#cairn-cms` *(2027-01-02)*
  `readHostName` (`src/lib/cli/setup/address.ts:16`) accepts an IP address, which only the later domain check refuses, with a less useful message. `NOT_ON_A_LINE` (`src/lib/cli/term/text-field.ts:16`) leaves out invisible format characters, so a pasted site name can carry one into the site and its repository. Found by pull request 549.
  Placement: on touch `src/lib/cli/setup/`.
- [ ] **#926** Escape control characters in an unknown option or command `#bug` `#cairn-cms` *(2027-01-02)*
  `src/lib/cli/frame.ts:51,75` print the unknown name as typed, so an escape sequence in it reaches the terminal. Found by pull request 549.
  Placement: on touch `src/lib/cli/frame.ts`.
- [ ] **#928** Run the built-command tests when a command's help changes `#bug` `#cairn-cms` `#tooling` *(2027-01-02)*
  `scripts/checks/gate-tier.mjs:681` adds the dist-spawn project only for `src/lib/internal.ts`, so the fast lane skips `cli-dist-spawn.test.ts` when help text under `src/lib/cli` changes. CI then fails on the recorded text. Found by pull request 555.
  Placement: on touch `scripts/checks/gate-tier.mjs`.
- [ ] **#929** Retire the role check note above `createAuthGuard` `#improvement` `#cairn-cms` *(2027-01-02)*
  The `WATCH` comment at `src/lib/sveltekit/guard.ts:239` waits for an `auth.role-wiring` check that a ruling retired, so the next person to change the function looks for a check that won't come. Found by pull request 556.
  Placement: on touch `src/lib/sveltekit/guard.ts`.
- [ ] **#930** Count setup's conditions in the page on reading a failure `#bug` `#cairn-cms` `#docs` *(2027-01-02)*
  `docs/admin/is-it-working.md:86` says that one section covers 23 more conditions. 43 conditions in `src/lib/diagnostics/conditions.ts` link there, 20 of them `setup.*`, so a reader sent from a setup failure finds no mention of it. Found by pull request 556.
  Placement: on touch `docs/admin/is-it-working.md`.
- [ ] **#931** Check every published package in `check-stable-source` `#bug` `#cairn-cms` `#tooling` *(2027-01-02)*
  `scripts/checks/check-stable-source.mjs:18` lists two packages, so a stable release never checks `create-cairn-site`. Import the list from `scripts/release/packages.mjs`. Found by pull requests 557 and 568.
  Placement: on touch `scripts/checks/check-stable-source.mjs`.
- [ ] **#932** Name all three packages in the release and proving skills `#bug` `#cairn-cms` `#docs` *(2027-01-02)*
  `.claude/skills/cairn-releasing/SKILL.md:67,226,289` describe two packages, and `.claude/skills/cairn-proving-setup/SKILL.md:96` confirms only the engine's `gate` tag after a snapshot. A release that misses `create-cairn-site` would look complete. Found by pull request 568.
  Placement: on touch `.claude/skills/cairn-releasing/SKILL.md`.
- [ ] **#933** Say `npm create cairn-site@latest` in the setup docs `#improvement` `#cairn-cms` `#docs` *(2027-01-02)*
  npm keeps running an older `create-cairn-site` from its cache when the command names no version, so a computer that ran it before can set up a site with an old engine. The setup pages and the plugin's skill leave the version out. Found by pull request 569.
  Placement: trigger the first `latest` release of `create-cairn-site`.
- [ ] **#934** Put the plan file's path in the agent page's apply command `#improvement` `#cairn-cms` `#docs` *(2027-01-02)*
  `docs/admin/set-up-with-an-agent.md:73` shows `<plan>`, because the symbol check refuses the real path, `.cairn/plan.json`. An agent must put the two together. Allow the path in `scripts/checks/check-symbols-allowlist.mjs`. Found by pull request 560.
  Placement: on touch `docs/admin/set-up-with-an-agent.md`.
- [ ] **#937** Describe Preview as a toggle in the example post on the editor `#bug` `#cairn-cms` `#docs` *(2027-01-02)*
  `examples/showcase/src/content/posts/2026-04-05-the-reading-surface.md:13` says the editor shows raw text on the left and the page on the right. Preview is a toggle, so the post misleads a person trying the editor. Found by pull request 563.
  Placement: on touch `examples/showcase/src/content/posts/`.
- [ ] **#938** Show an ellipsis where the breadcrumb cuts a long title `#bug` `#cairn-cms` *(2027-01-02)*
  `src/lib/admin/CairnAdminShell.svelte:852-855` cuts a long title with `truncate`, and no ellipsis shows, so the title reads as if it ended there. Found by pull request 563.
  Placement: on touch `src/lib/admin/CairnAdminShell.svelte`.
- [ ] **#939** Move the terminal display settings to the setup reference `#improvement` `#cairn-cms` `#docs` *(2027-01-02)*
  The section "Set how setup looks in a terminal" (`docs/admin/credentials.md:59`) says itself that it holds no credential. A reader looking for it would open `docs/admin/setup-reference.md`. Found by pull request 548.
  Placement: on touch `docs/admin/credentials.md`.
- [ ] **#941** Keep the plugin's agent from stopping a working setup `#bug` `#cairn-cms` `#initiative:cairn-setup` *(2027-01-02)*
  The agent stopped a good run on a guess that the page was hidden from the browser. In `plugins/cairn/skills/cairn-setting-up-a-site/SKILL.md` and `docs/admin/set-up-with-an-agent.md`, name the two signs that count: a network error from setup, or the person saying that the page doesn't open (P7). Fixing it voids the clean proving pair (runs 2701021120 and 2701021211), so it waits until the release round closes. Found by pull request 573.
  Placement: trigger the release round closes.
- [ ] **#942** Tell the plugin's agent to end its turn while setup waits `#bug` `#cairn-cms` `#initiative:cairn-setup` *(2027-01-02)*
  The Monitor rule in `plugins/cairn/skills/cairn-setting-up-a-site/SKILL.md:24` leads an agent to block on a loop or a sleep, which held back the sentences the person needed. Say that events bring the agent back, and that it never waits with `sleep`, `pgrep`, or a loop (P8). Fixing it voids the clean proving pair (runs 2701021120 and 2701021211), so it waits until the release round closes. Found by pull request 573.
  Placement: trigger the release round closes.
- [ ] **#943** Stop a resumed setup from asking for a repository that exists `#bug` `#cairn-cms` `#initiative:cairn-setup` *(2027-01-02)*
  A setup that continues after the repository was made asks the owner to make it again (`src/lib/cli/setup/steps-accounts.ts:71`), and GitHub then refuses the name. The smaller fix adds "if you haven't yet" to the sentence (P9). Found by pull request 573.
  Placement: on touch `src/lib/cli/setup/steps-accounts.ts`.
- [ ] **#944** Close three gaps in what setup and its guides tell the reader `#bug` `#cairn-cms` `#initiative:cairn-setup` *(2027-01-02)*
  `docs/admin/set-up-with-an-agent.md` doesn't name the suggested plugins step in its closing section. The plugin's skill doesn't say that the dry run installs the cairn that `npx cairn` runs. Setup's sentence sends an owner whose page didn't open to an address that shows only a note to run the command again (`src/lib/cli/setup/steps-accounts.ts:71,74`) (P10). Fixing it voids the clean proving pair (runs 2701021120 and 2701021211), so it waits until the release round closes. Found by pull requests 560 and 573.
  Placement: trigger the release round closes.
- [ ] **#945** Keep the probe's files out of an agent run's folder `#improvement` `#cairn-cms` `#harness` `#initiative:cairn-setup` *(2027-01-02)*
  `cleanroom` writes `probe-commands.md` and `push.sh` into every room's folder, so an agent under test sees files no real owner has. Write them only for a probe (H1). Found by pull request 573.
  Placement: trigger the next `cleanroom` change in glw907/workstation.
- [ ] **#946** Let `xdg-open` open a page in the clean room `#bug` `#cairn-cms` `#harness` `#initiative:cairn-setup` *(2027-01-02)*
  The room has no desktop portal, so `xdg-open` opens nothing and a run can't prove that setup opens its page as it does for an owner. Add a stand-in for the portal to `cleanroom` (H2). Found by pull requests 546 and 573.
  Placement: trigger the next `cleanroom` change in glw907/workstation.
- [ ] **#947** Prove a sign-in from a mailed link `#improvement` `#cairn-cms` `#harness` `#initiative:cairn-setup` *(2027-01-02)*
  No proving leg asks for a link at `/admin` and signs in from the mail, so a broken sign-in mail would pass every run. `requestSignInLink` (`scripts/gate/browser.mjs:826`) has callers only in tests and could serve the leg (H5). Found by pull requests 546 and 573.
  Placement: on touch `scripts/gate/`.
- [ ] **#948** Report GitHub's own error when a proving run's page fails `#bug` `#cairn-cms` `#harness` `#initiative:cairn-setup` *(2027-01-02)*
  `createRepository` (`scripts/gate/browser.mjs:528`) presses GitHub's form for two minutes and never reads the answer. Press once, ask the API, then fail with GitHub's words (H8). `failPage` (`:292`) keeps only the top of the page, so a form's error is missing from the evidence. Take the full page, and put `role="alert"` text first (H9). Found by pull request 573.
  Placement: on touch `scripts/gate/browser.mjs`.
- [ ] **#949** Correct three faults in a proving run's record `#bug` `#cairn-cms` `#harness` `#initiative:cairn-setup` *(2027-01-02)*
  In `scripts/gate/grade.mjs`, a scripted run's record has no length and lists `transcript.jsonl` and `state.json` as failed reads (H10). The grader doesn't check that the run's stand-in has ended (H11). The record garbles the command in a permission prompt (H12). Each makes a reader check the raw files by hand. Found by pull request 573.
  Placement: on touch `scripts/gate/grade.mjs`.
- [ ] **#950** Make the proving skill and the owner card agree on an unlisted answer `#bug` `#cairn-cms` `#harness` `#initiative:cairn-setup` *(2027-01-02)*
  `.claude/skills/cairn-proving-setup/SKILL.md` fails a run for an answer that isn't on the card. Its `references/owner-card.md` allows one when it is recorded, so two graders can judge one run differently (H13). Found by pull request 573.
  Placement: on touch `.claude/skills/cairn-proving-setup/`.
- [ ] **#356** Let a scripted leg open the stand-in's browser in a window `#bug` `#cairn-cms` *(2026-11-07)* *(swept 2026-12-20)*
  `run-gate.sh naive` takes `--headed`, and `scripts/gate/scripted.mjs:483` passes it on. The `scripted` case in `scripts/gate/run-gate.sh` accepts only `--cairn-bin`, so a scripted leg started there can't be watched or rerun headed when a GitHub page sticks. Have that case accept `--headed`. Found by the release-gate-a close reviews (#195) and again by pull request 552.
  Placement: on touch `scripts/gate/`.
- [ ] **#912** Two setup error messages show the reader something wrong `#bug` `#cairn-setup` *(2026-12-30)*
  The `setup.token-rejected` title in `src/lib/diagnostics/conditions.ts:508` holds backticks that
  `drawFailure` prints raw. `setup.provider-refused` says a provider refused a request, and setup also uses it
  for a successful answer it can't read. Found in #528 and #529.
  Placement: on touch `src/lib/diagnostics/conditions.ts`.
- [ ] **#913** The condition counts in is-it-working.md are stale `#bug` `#cairn-setup` *(2026-12-30)*
  `docs/admin/is-it-working.md` lines 97 and 259 say "Fix what the error message names" covers 23 conditions,
  and 43 conditions in `conditions.ts` point at it. Found in #514.
  Placement: on touch `docs/admin/is-it-working.md`.
- [ ] **#916** The close checklist asks for an admin smoke that can't exercise setup `#improvement` `#cairn-setup` *(2026-12-30)*
  `cairn-build` asks for a live admin smoke on every `auth-data` change. A change under `src/lib/cli/setup/`
  can't be exercised by it, so the line should exclude those paths. Found in #541.
  Placement: on touch `.claude/skills/cairn-build/SKILL.md`.
- [ ] **#905** Lift the `@lucide/svelte` cap once a fixed release is out `#improvement` `#cairn-cms` *(2026-12-30)*
  `package.json` holds `>=1.84.0 <1.97.0`. 1.97.0 was built with `dist/src` and `dist/types` while its exports point at `dist/` (lucide-icons/lucide#5545), so an admin build on a fresh install failed. The published 0.98.0 allows `^1.49.0` and stays exposed until Lucide ships a good release. Left alone, sites stay on old icons.
  Placement: trigger a `@lucide/svelte` release above 1.97.0 ships the files its exports name.

- [ ] **#906** Map `setup/commit.ts` and `setup/browser.ts` as `auth-data`, and keep the admin smoke off setup paths `#improvement` `#cairn-cms` *(2026-12-30)*
  `.claude/skills/cairn-build/SKILL.md` leaves both files out of the `auth-data` path map, so a change to either skips the security review. Its live admin smoke also applies to the setup paths #541 added, which it can't exercise. The workstation's `claude-show-merge` `CAIRN_CMS` list (workstation repo) lacks all of setup's credential paths, so the script may merge one without Geoff. Found by pull request 541.
  Placement: on touch `.claude/skills/cairn-build/SKILL.md`.
- [ ] **#903** Keep a theme question from crashing in a narrow window `#bug` `#cairn-cms` *(2026-12-28)*
  `drawPage` in `src/lib/cli/term/theme-sample.ts` pads each sample line with `' '.repeat(width - MARGIN.length - measureText(text))`, which goes negative in a window under about 39 columns and throws `RangeError: Invalid count value`. `drawSampledChoices` calls it before its fallback to a list with no sample, so setup exits with a stack trace. Seen on Ctrl+C at a theme or option question. Found by #507.
  Placement: on touch `src/lib/cli/term/theme-sample.ts`.

- [ ] **#904** Give a theme option's values a short name and a description `#improvement` `#cairn-cms` *(2026-12-28)*
  `ThemeOption.values` holds only a `label` (`src/lib/cli/setup/choices.ts:33`), so Survey's options print as one long wrapped label, such as "Survey sheet: map details throughout" (`src/lib/themes/survey/cairn-theme.json:24`), where the setup mock shows a name over a description. Left alone, the option screens stay harder to scan than the theme list. Found by #510.
  Placement: on touch `src/lib/cli/setup/choices.ts`.


- [ ] **#902** Stop naming Map detail as missing from the sample once it is answered `#bug` `#cairn-cms` *(2026-12-28)*
  After Map detail is answered, the Ink color question still prints "Map detail doesn't appear in the sample." (`src/lib/cli/term/theme-sample.ts:70`), which reads as a note about the question on screen. No capture stops there. Found by #510.
  Placement: on touch `src/lib/cli/term/theme-sample.ts`.

- [ ] **#865** Correct the doc comment on who commits an editor's change `#bug` `#cairn-cms` *(2026-12-26)*
  `CommitAuthor` says "The committer is left to the App", and `src/lib/github/repo.ts:254` repeats it. GitHub fills an omitted committer from the author. Confirm against a real commit, then fix both.
  Placement: on touch `src/lib/github/types.ts`.
- [ ] **#866** Replace only the selection when the editor inserts a link or image `#bug` `#cairn-cms` *(2026-12-26)*
  `transformSelection` (`src/lib/admin/MarkdownEditor.svelte:1159`) replaces the whole document, which coarsens undo and remaps every decoration.
  Placement: on touch `src/lib/admin/MarkdownEditor.svelte`.
- [ ] **#867** Split `CairnMediaLibrary.svelte` `#improvement` `#cairn-cms` *(2026-12-26)*
  It was left whole on purpose, because a split couples template, state, and focus. It needs its own design, checked against the visual baselines and the media end-to-end suite.
  Placement: trigger the release of `1.0.0-beta.1`.
- [ ] **#868** Read the manifest, not the whole corpus, in `loadPreview` `#improvement` `#cairn-cms` *(2026-12-26)*
  The preview route bundles every entry into the Worker. `.github/workflows/e2e.yml` fails the build when the bundle passes its budget.
  Placement: trigger a site or the showcase nearing the Worker bundle budget.
- [ ] **#869** Add a photo gallery component and inline icons `#feature` `#cairn-cms` *(2026-12-26)*
  Component attributes accept no image list, and repeatable slots show plain text inputs, so the gallery needs a new form widget. Deferred past launch (Geoff, 2026-07-03).
  Placement: trigger the aksailingclub.org rebuild.
- [ ] **#870** Package a skill for writing content components `#feature` `#cairn-cms` *(2026-12-26)*
  It should come from what several sites did, not restate the docs (Geoff, 2026-08-01).
  Placement: trigger the site rebuilds having each defined components.
- [ ] **#871** Let returning people sign in with a passkey `#feature` `#cairn-cms` *(2026-12-26)*
  After 1.0 (Geoff, 2026-08-04). It was designed on `createAuthChannel`, which is gone, so it needs a new design.
  Placement: trigger the release of `1.0.0`.
- [ ] **#872** Design how agents keep the published docs right as they work `#improvement` `#cairn-cms` *(2026-12-26)*
  It settles which pages an agent may edit, which gates it runs, and how a fix reaches cairn.pub between releases (Geoff, 2026-09-29).
  Placement: trigger the first draft of the published docs being complete.
- [ ] **#873** Let an editor restore a deleted entry `#feature` `#cairn-cms` *(2026-12-26)*
  A delete removes the file and its manifest row, so no screen can name the entry. Today the way back is git.
  Placement: trigger an editor asking to restore an entry.
- [ ] **#874** Send a test sign-in email from the admin `#feature` `#cairn-cms` *(2026-12-26)*
  It answers an editor who reports, months after setup, that no link arrived.
  Placement: trigger a site reporting that sign-in email stopped.
- [ ] **#875** Let a sign-in link open on a second device `#feature` `#cairn-cms` *(2026-12-26)*
  The link works only in the browser that asked for it. A short code shown there and asked for on the other device would keep that protection.
  Placement: trigger a report of the cross-device refusal stopping an editor.
- [ ] **#876** Allow reference fields inside objects and arrays `#feature` `#cairn-cms` *(2026-12-26)*
  The rename rewriter, the reference index, and the delete checks all need to reach nested fields.
  Placement: trigger a site that needs a nested reference.
- [ ] **#877** Map an identity provider's groups to cairn roles `#feature` `#cairn-cms` *(2026-12-26)*
  `IdentityResolver` returns an email and an advisory display name, with no groups. A verifier for Cloudflare Access is ruled on separately in `identity-seam-access-verifier`.
  Placement: trigger a site that needs group-to-role mapping.
- [ ] **#878** Let `createD1AuditSink` join a caller's `db.batch()` `#improvement` `#cairn-cms` *(2026-12-26)*
  A site can't write its change and the audit row in one transaction.
  Placement: trigger a site that needs the two written together.
- [ ] **#879** Replace CodeMirror's stock search panel and autocomplete list `#improvement` `#cairn-cms` *(2026-12-26)*
  Both are skinned, not rendered in the admin's own chrome (`cm-editing-surface-alignment.md`).
  Placement: trigger an editor asking for find and replace, or the next CodeMirror search or autocomplete upgrade.
- [ ] **#880** Import content from another CMS `#feature` `#cairn-cms` *(2026-12-26)*
  It is a separate design, outside `cairn new`.
  Placement: trigger an owner asking for it, or a second site rebuild that needs an importer.
- [ ] **#881** Set up a site under a GitHub organization `#feature` `#cairn-cms` *(2026-12-26)*
  `cairn new` covers a personal account. An organization needs the App manifest's organization path and an owner's approval.
  Placement: trigger the first site that belongs to an organization.
- [ ] **#853** Start `cf` from `cairn-media-seed` with `npx --no-install` `#improvement` `#cairn-cms` *(2026-12-26)*
  In a folder without `cf`, `npx` can install it from the registry with only a warning, and then runs it with the token (`packages/cairn-cms-dev/src/media-seed/run.ts`). #837 covers the generated deploy step only. Found by pull request 486.
  Placement: on touch `packages/cairn-cms-dev/src/media-seed/run.ts`.
- [ ] **#852** Correct what the setup pages say about Ctrl+C and the welcome screen `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-12-26)*
  `docs/admin/setup-recovery.md:41` and `:79` and `docs/admin/set-up-with-an-agent.md:159` give exit code 2 for Ctrl+C, and the new screens return 130. `docs/admin/create-your-site.md:32` says the welcome screen names four browser approvals and stops over SSH, and the new one does neither. The pages are wrong once `cairn new` ships. Found by pull requests 490 and 491.
  Placement: on touch `docs/admin/setup-recovery.md`.
- [ ] **#851** Pass the stop signal to the npm and git commands setup starts `#bug` `#cairn-cms` `#initiative:cairn-setup` *(2026-12-26)*
  Ctrl+C on a setup screen sends no signal to a running step's child, so an `npm install` keeps running after setup says it stopped. The comment at `src/lib/cli/setup/run.ts:57` assumes the child ends too. Round `setup-live` gives `child.ts` a `signal` option, but its spec doesn't say that the five local steps pass one. Found by pull requests 491 and 495.
  Placement: on touch `src/lib/cli/setup/step.ts`.
- [ ] **#850** Withhold two more Cloudflare credential names from child processes `#bug` `#cairn-cms` *(2026-12-26)*
  `cf` 1.2.0 also reads `CLOUDFLARE_ACCESS_CLIENT_SECRET` and `WRANGLER_CF_AUTHORIZATION_TOKEN`. Neither `WITHHELD` in `src/lib/cli/site/child.ts` nor its copy in `packages/cairn-cms-dev/src/media-seed/child.ts` holds them, so every child gets them. Round `setup-live` adds the third such name, `CLOUDFLARE_API_HEADERS`. Found by pull request 486.
  Placement: on touch `src/lib/cli/site/child.ts`.
- [ ] **#848** Keep the renderer-model test of `check-surface-leaks` inside its time limit `#bug` `#cairn-cms` `#tooling` *(2026-12-26)*
  "holds no renderer-model entry for a union inlined across subpaths" (`src/tests/unit/check-surface-leaks.test.ts`) ran 65 seconds against its 60-second limit once on CI, and 24 to 38 seconds in three other runs. A slow runner fails an unrelated branch. Found by pull request 484.
  Placement: on touch `src/tests/unit/check-surface-leaks.test.ts`.
- [ ] **#847** Share one function that lists the package's theme folders `#improvement` `#cairn-cms` *(2026-12-26)*
  `src/lib/site/record.ts:108`, `src/lib/cli/setup/state.ts:46`, and `src/lib/cli/setup/choices.ts:149` each read `src/lib/themes` themselves, so a change to what counts as a theme can miss one. Found by pull request 484.
  Placement: on touch `src/lib/site/record.ts`.
- [ ] **#841** Publish a release that has the `cairn` command before setup is offered `#bug` `#cairn-cms` `#initiative:cairn-setup` *(2026-12-24)*
  The published `0.99.0-rc.4` has no `cairn` command, so in a site that installs it from npm the `manifest` step of setup (`src/lib/cli/setup/manifest.ts`) fails with `could not determine executable to run`. Found by pull request 478.
  Placement: trigger the first release after the `cairn new` rounds.
- [ ] **#842** Update setup recovery, which says the setup record never lives in the site folder `#improvement` `#cairn-cms` `#initiative:cairn-setup` *(2026-12-24)*
  `docs/admin/setup-recovery.md:14` says so. The rebuilt setup writes its state file in the folder, so the page is wrong once `cairn new` ships. Found by pull request 478.
  Placement: on touch `docs/admin/setup-recovery.md`.
- [ ] **#843** Let a second setup run go on after the owner deletes a file setup wrote `#bug` `#cairn-cms` `#initiative:cairn-setup` *(2026-12-24)*
  `hasSiteFiles` (`src/lib/cli/setup/write-files.ts:159`) answers false when any indexed file is missing. `writeSiteFiles` then reads the files that later steps changed as foreign and refuses the folder with `setup.folder-not-empty`. Found by pull request 475.
  Placement: on touch `src/lib/cli/setup/write-files.ts`.
- [ ] **#844** Keep a long `siteName` on one line when an editor saves `#improvement` `#cairn-cms` *(2026-12-24)*
  `setMenu`, `setTidy`, and `setVocabulary` in `src/lib/nav/site-config.ts` fold a `siteName` over 80 characters onto two lines at the first save, a change the editor did not make. Found by pull request 475.
  Placement: on touch `src/lib/nav/site-config.ts`.
- [ ] **#846** Correct the `site-copies` comment in `test.yml` `#improvement` `#cairn-cms` *(2026-12-24)*
  The comment at `.github/workflows/test.yml:108` says each site test copies the showcase, and the newest one does not. Found by pull request 480.
  Placement: on touch `.github/workflows/test.yml`.
- [ ] **#835** Make the child-process lint rule catch the other ways to reach `child_process` `#improvement` `#cairn-cms` *(2026-12-24)*
  The rule reads only a quoted string in a dynamic import. A template literal, `require`, or `process.getBuiltinModule` passes. No file in the command does that today. Found by pull request 476.
  Placement: on touch `eslint.config.js`.
- [ ] **#836** Give the generated check workflow a read-only token `#improvement` `#cairn-cms` *(2026-12-24)*
  The generated check workflow sets no `permissions:`, so its GitHub token can be wider than reading. Found by pull request 481.
  Placement: on touch `src/lib/scaffold/generated.ts`.
- [ ] **#837** Run the deploy step's `cf` with `npx --no-install` `#improvement` `#cairn-cms` *(2026-12-24)*
  The generated deploy step runs `npx cf` without `--no-install`, so a missing `cf` is fetched while the deploy secret is in the environment. Found by pull request 481.
  Placement: on touch `src/lib/scaffold/generated.ts`.
- [ ] **#838** Build a made site in a job that holds no deploy token `#improvement` `#cairn-cms` *(2026-12-24)*
  A package's code that runs in the build step can alter the built site or later steps of the same job. Building in a separate job with no token would narrow that. Found by pull request 481.
  Placement: on touch `src/lib/scaffold/generated.ts`.
- [ ] **#839** Drop the two notes that say a new site starts with no lockfile `#improvement` `#cairn-cms` *(2026-12-24)*
  `docs/decisions/0015` line 50 and `examples/showcase/scaffold-exceptions.json` line 1484 still say so. Found by pull request 481.
  Placement: on touch `examples/showcase/scaffold-exceptions.json`.
- [ ] **#818** Give Waymark's home page a headline that is the site's own `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-23)*
  `src/lib/themes/waymark/Home.svelte` shows the fixed line "Notes, stacked one stone at a time." on every site. Found in the round `survey` research.
  Placement: on touch `src/lib/themes/waymark/Home.svelte`.
- [ ] **#819** Write a fallback for an option token that lives only in `base` `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-23)*
  `modeCss` in `scripts/theme/build-tokens.mjs` writes none, so a theme that declares an option's default only in `base` gets no value. Found by `survey-option-rule` (#462).
  Placement: on touch `scripts/theme/build-tokens.mjs`.
- [ ] **#820** Say in the retheme reference where an option token's light value goes `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-23)*
  `retheme-by-tokens.md` says an unlayered token's light value goes in `:root`, which is wrong for a token an option also sets. Found by `survey-option-rule` (#462).
  Placement: on touch `skills/cairn-styling-public-pages/references/retheme-by-tokens.md`.
- [ ] **#821** Loosen Pennant's option-token test `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-23)*
  `scripts/theme/check.test.mjs` also rejects the lower-specificity rules the build now writes. Found by `survey-option-rule` (#462).
  Placement: on touch `scripts/theme/check.test.mjs`.
- [ ] **#822** Let a theme see that a site has no description `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-23)*
  `src/lib/stock/site.ts` fills in "A cairn site." before a theme sees the gap, so Survey's home opens on that sentence and not on the site's name. Found by `survey-home` (#464).
  Placement: on touch `src/lib/stock/site.ts`.
- [ ] **#823** Keep the stock alert box from losing to daisyUI's `.alert` `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-23)*
  daisyUI's rule sits in a later cascade layer than `.prose .alert` (`src/lib/stock/prose.css`), so Waymark's alert shows no colored bar or tint and gets extra padding. Found by `survey-directives` (#466).
  Placement: on touch `src/lib/stock/prose.css`.
- [ ] **#824** Size an icon that sits inside a callout `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-23)*
  `src/lib/stock/prose.css` sizes an icon only as a direct child of the article, so a nested one fills the column. Survey sizes its own. Found by `survey-directives` (#466).
  Placement: on touch `src/lib/stock/prose.css`.
- [ ] **#825** Keep a pressed call-to-action button's label readable `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-23)*
  In `src/lib/stock/prose.css` the label takes the link color, about 1.05 contrast. Survey overrides it; Waymark and Pennant don't. Found by `survey-grade` (#468).
  Placement: on touch `src/lib/stock/prose.css`.
- [ ] **#826** Include the newest post in Waymark's tag filter and announce the count `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-23)*
  `src/lib/themes/waymark/Home.svelte` leaves the newest post out of a filtered list. Found by `survey-grade` (#468).
  Placement: on touch `src/lib/themes/waymark/Home.svelte`.
- [ ] **#827** Add the skip link to Waymark's error page `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-23)*
  `src/lib/themes/waymark/Error.svelte` has none, though #737 says each theme's does. Found by `survey-grade` (#468).
  Placement: on touch `src/lib/themes/waymark/Error.svelte`.
- [ ] **#828** Stop building every test server for one admin spec `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-23)*
  `examples/showcase/playwright.config.ts` builds them all, Survey's copy included, whichever spec runs. Found by `survey-suite` (#467).
  Placement: on touch `examples/showcase/playwright.config.ts`.
- [ ] **#829** Handle a hand theme switch in `cairn changes`, `take-over`, and `update` `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-23)*
  The stock index keeps the old theme's hashes, so `take-over` refuses with `site.shell-edited`, `update` can list shells as edited, and `cairn changes <page>` (`src/lib/cli/site/changes.ts`) compares the old theme's saved page with the new one's. Read in the code, not run. Found by `survey-land` (#471).
  Placement: on touch `src/lib/cli/site/changes.ts`.

- [ ] **#814** Name the site record when its theme has no shell table `#bug` `#cairn-cms` *(2026-12-23)*
  `themeProblem` (`src/lib/site/record.ts`) accepts any theme folder in the package, but `shellFor` draws only the themes in its own `THEMES` set (`src/lib/scaffold/shell.ts`). A theme added to one and not the other makes `cairn pages` fail with `shellFor`'s plain error, which names no condition and no fix. Found by `site-index` (#455).
  Placement: on touch `src/lib/scaffold/shell.ts`.
- [ ] **#816** Make the `ancestorConflicts` test pass when `TMPDIR` is under `$HOME` `#bug` `#cairn-cms` `#tooling` *(2026-12-23)*
  The test in `.claude/skills/cairn-writing-docs/evals/run.test.mjs` builds its fake home in the temporary folder. When that folder sits under the real `$HOME`, the walk up meets the real `$HOME/.claude` and the test fails. The `site-copies` instructions set such a `TMPDIR`, so a gate run with the same override goes red. Found by `changes` (#459).
  Placement: on touch `.claude/skills/cairn-writing-docs/evals/run.test.mjs`.
- [ ] **#806** Repoint the S04, S12, and S15 site eval cases at the stock hook, robots route, and loaders `#bug` `#cairn-cms` *(2026-12-21)*
  Since site-shells (#446) made `src/hooks.server.ts` and `src/routes/robots.txt/+server.ts` stock re-exports, two site cases can't pass. `site-cases/s04-cloudflare-access.json`'s first check wants `createAuthGuard({ ... identity` in `src/hooks.server.ts`, but `cloudflare-access.md` teaches `createSiteHandle({ guard: { identity } })`; run `20261222-001249-093a` followed the skill, passed every other check and judge items 1 and 2, and failed that check, with judge item 3 unknown for the same reason. `setups/site/s12-tidy-and-posture.mjs` faults before any session, because its anchor `posture: cairn.aiPosture,` no longer exists in the stock robots route. `site-cases/s15-adopt-and-migrate.json` checks for `createSiteResolver(` under `src`, but a session that serves posts through the stock `entryPageLoad` loader builds the same resolver inside the package; runs `20261222-010531-7e57` and `20261222-010911-f38a` did that and failed that check alone, while run `20261222-001249-093a` used `createSiteResolver` and passed. Fix: S04 checks for `identity` passed to `createSiteHandle`'s `guard` (or to `createAuthGuard`), and its judge item 3 reads against the stock hook; S12's setup writes a robots route that calls `buildRobotsResponse` without `posture`; S15 accepts the stock entry loader as well as `createSiteResolver`. Left alone, S04 and S12 fail on any branch and S15 fails on most runs. Found by cf-docs-skills.
  Placement: on touch `.claude/skills/cairn-writing-docs/evals/site-cases/`.
- [ ] **#803** Exclude `.cloudflare` from `envVarInSourceTree`'s tree walk `#bug` `#cairn-cms` `#tooling` *(2026-12-21)*
  `scripts/checks/check-symbols.mjs:395` lists `node_modules`, `.wrangler`, `.svelte-kit`, and `test-results` in `GENERATED_TREE_EXCLUDES`, but the build and `vite preview` now write the Worker's output, types, and state under `examples/showcase/.cloudflare`. The walk reads that folder: it is slow, and a token found only in the built bundle or the generated types counts as a declared environment variable. Found by the review of `cf-evals`.
  Placement: on touch `scripts/checks/check-symbols.mjs`.
- [ ] **#802** Keep `test:coverage` and `test:watch` from running the `site-copies` project `#improvement` `#cairn-cms` *(2026-12-21)*
  Both scripts run every Vitest project, so they now include `site-copies`, which builds a 750 MB showcase copy under the default `TMPDIR`. Nothing in CI or the gate runs either script. Found in site-fixtures (#445). `vitest.config.ts`, `package.json`
  Placement: on touch `vitest.config.ts`.
- [ ] **#799** Silence the Vite warning on the Cloudflare config reader's dynamic import `#bug` `#cairn-cms` *(2026-12-20)*
  Every `vite dev` start in the showcase warns "The above dynamic import cannot be analyzed by Vite" for the `import(pathToFileURL(...))` at `src/lib/vite/cloudflare-config.ts:79`, since the SSR optimizer scans `dist/vite/cloudflare-config.js`. The warning buries real start output. A `/* @vite-ignore */` comment inside the `import()` silences it. Found by pull request 447.
  Placement: on touch `src/lib/vite/cloudflare-config.ts`.
- [ ] **#797** Give each viewer preview its own inspector port `#bug` `#cairn-cms` *(2026-12-20)*
  `scripts/theme/viewer-no-account.test.mjs:38` ('headless and interactive modes both run with no Cloudflare variable and an empty home') failed in CI's `theme-tests` job on PR #443 (run 50700449672, commit `dbca8f2`). A `vite preview` server logged `Error: listen EADDRINUSE: address already in use 127.0.0.1:9229`, then the viewer reported `preview server did not answer ... within 180s`. Two previews in the job bind the same inspector port. The same code passed at `44f5fd9c3` (run 50700159597), so the race fails the job intermittently. Found by `cf-seed`.
  Pull request 566 met the same clash in `scripts/theme/viewer-headless.test.mjs:15`.
  Placement: on touch `scripts/theme/viewer/`.
- [ ] **#793** Teach `cf workers secrets bulk-edit --file` with the map under `secrets` `#bug` `#cairn-cms` *(2026-12-19)* *(swept 2026-12-20)*
  The file is sent as the raw request body. A file holding `{"NAME": {"type": "secret_text", "text": "..."}}` exits 0 and changes nothing, and only `{"secrets": {"NAME": {...}}}` sets the secret ("What else the runs showed", item 2, of `docs/internal/plans/2026-12-17-cf-account-proof.md`). Research mechanism 18 makes this the taught form, so a page that shows the bare map leaves an owner believing a secret is set. Found by `cf-account`.
  Placement: on touch `docs/admin/`.
- [ ] **#784** Import `DEFAULT_SITE_CONFIG_PATH` in the `config.site-config` check `#improvement` `#cairn-cms` *(2026-12-18)* *(swept 2026-12-20)*
  `src/lib/cli/doctor/site-config.ts:11` redeclares `DEFAULT_SITE_CONFIG_PATH`, which `src/lib/site/compose.ts:20` exports. The check could import the shared constant once the dead-code baseline can be pruned. Import it, and prune any baseline row that leaves unused. Found by `command-config-checks` (#420).
  Placement: on touch `src/lib/cli/doctor/site-config.ts`.
- [ ] **#775** Close three gaps in the `cli/` import boundary rule `#improvement` `#cairn-cms` *(2026-12-18)* *(swept 2026-12-20)*
  The `no-restricted-imports` rule that keeps `cli/` out of every other folder misses a template-literal specifier such as `` import(`../cli/bin.js`) ``, and its `(^|/)cli/` pattern misses a bare `'../cli'` or `'$lib/cli'` directory import. The same pattern would also refuse a future bare package specifier with a `cli` segment. Nothing resolves a directory import until a `cli/index.ts` exists. Found by `command-boundary` (#411).
  Placement: on touch `eslint.config.js`.
- [ ] **#777** Name `cairn audit` in the workflow comments that still say `cairn-audit` `#improvement` `#cairn-cms` *(2026-12-18)*
  `.github/workflows/design.yml:4,47` and `.github/workflows/test.yml:84` are comments that name the removed `cairn-audit` bin. The round that retired it held the workflow files and left the comments. Found by `command-audit` (#415).
  Placement: on touch `.github/workflows/design.yml`.
- [ ] **#778** Say `_headers`, not `static/_headers`, where the referrer check names its file `#improvement` `#cairn-cms` *(2026-12-18)* *(swept 2026-12-20)*
  `config.no-referrer-blanket` reads the root `_headers`, where adapter 10 requires the file. `cairn doctor --help` (`src/lib/cli/commands/doctor.ts:22`), its recorded help (`src/tests/fixtures/cli-help/doctor.txt:5`), and `docs/admin/is-it-working.md:164` still say `static/_headers`. The help rule holds the source and the fixture together, so change both in one commit, and fix the page with the docs process. Found by `command-csrf` (#418).
  Placement: on touch `src/lib/cli/commands/doctor.ts`.
- [ ] **#780** Cover the site loader's rethrow, and stop loading the config twice `#improvement` `#cairn-cms` *(2026-12-18)*
  No test covers the rethrow in `importSiteVite`, and `evalVirtual` loads a config that `loadSite` has already loaded. Found by `command-doctor` (#417).
  Placement: on touch `src/lib/vite/site-loader.ts`.
- [ ] **#781** Name the one `cairn` command in `docs-register.md`'s "Other npm bins" row `#improvement` `#cairn-cms` *(2026-12-18)*
  The row (`.claude/skills/cairn-writing-docs/references/docs-register.md:266`) lists `cairn-audit`, `cairn-guidance`, and `cairn-doctor` as bins to name. The package has one bin now, so the row should name the commands `cairn audit`, `cairn guidance`, `cairn doctor`, and `cairn manifest`. The edit changes the docs process, so `.claude/rules/evals-docs-process.md` requires both eval suites on `main` and on the branch, with the table in the pull request. The command round left it for that reason.
  Placement: on touch `.claude/skills/cairn-writing-docs/references/docs-register.md`.
- [ ] **#782** Say "derived from the doctor" where the check-id vocabulary is called "committed" `#improvement` `#cairn-cms` *(2026-12-18)*
  `scripts/checks/tool-check-ids.mjs:1-4` and `scripts/checks/check-symbols.mjs:25,337` still describe the vocabulary as committed, though `command-ids` derives it from the built doctor. The fix is wording only. Found by `command-ids` (#421).
  Placement: on touch `scripts/checks/tool-check-ids.mjs`.
- [ ] **#773** Make the made-site case in `check-symbols.test.ts` resolve against its own root `#improvement` `#cairn-cms` `#tooling` *(2026-12-17)* *(swept 2026-12-20)*
  `src/tests/unit/check-symbols.test.ts:119-127` makes a temporary root, and `pathExists` resolves the made-site paths against the real `siteFiles`, so the case passes whatever the root holds and can't catch a regression in root-relative resolution. Found by pull request 407.
  Placement: on touch `src/tests/unit/check-symbols.test.ts`.
- [ ] **#765** Make `check:route-reexports` cover a site's own admin loads `#improvement` `#cairn-cms` `#tooling` *(2026-12-17)*
  `check:route-reexports` matches four stock names (`LIVE_LOADERS`, `scripts/checks/check-route-reexports.mjs:19`). A route under `routes/admin/**` that re-exports the site's own session loader, or sets `prerender = true`, passes, and a prerendered admin route bakes one build's answer into a static file. Found by pull request 403.
  Placement: on touch `scripts/checks/check-route-reexports.mjs`.
- [ ] **#766** Parse `.svelte` module scripts in `check-surface-leaks` `#improvement` `#cairn-cms` `#tooling` *(2026-12-17)*
  `scripts/checks/check-surface-leaks.mjs` sees a type declared in a `.svelte` module script only through a barrel's type-only re-export, so a public component's prop type that no barrel re-exports stays outside the universe and can leak unnamed. Found by pull request 396.
  Placement: on touch `scripts/checks/check-surface-leaks.mjs`.
- [ ] **#767** Stop the packaged `check.yml` from assuming a site has `deploy.yml` `#bug` `#cairn-cms` *(2026-12-17)*
  `claude/snippets/check.yml:3` now runs on pull requests only and says a push to the default branch runs `deploy.yml`. A site that adopted cairn by hand may have no `deploy.yml`, so its default branch goes unchecked after it takes the snippet. Found by pull request 404.
  Placement: on touch `claude/snippets/check.yml`.
- [ ] **#768** Make an eval arm older than `write-site.mjs` build, or refuse it with a line `#bug` `#cairn-cms` `#tooling` *(2026-12-17)*
  `.claude/skills/cairn-writing-docs/evals/site-fixture.mjs` builds each arm's site with `write-site.mjs --new` at that arm's ref, so an arm whose ref predates pull request 406 fails to build with no message naming the cause. Found by pull request 407.
  Placement: on touch `.claude/skills/cairn-writing-docs/evals/site-fixture.mjs`.
- [ ] **#769** Give the demo content's manifest a regenerator `#improvement` `#cairn-cms` *(2026-12-17)*
  Pull request 408 deleted `starter-manifest.mjs`, and nothing regenerates `sets/blog/src/content/.cairn/`. An edit to a demo page leaves `index.json` and `site-facts.json` stale until someone rebuilds them by hand. Found by pull request 408.
  Placement: on touch `sets/blog/`.
- [ ] **#754** Run the guard's `dev_backend_in_prod` tripwire before a site's `before` handles `#bug` `#cairn-cms` *(2026-12-16)*
  In `createSiteHandle`, `before` handles run ahead of the guard's tripwire, so a deployed runtime polluted with the dev flag runs site code before the refusal. Found by pull request 398.
  Placement: on touch `src/lib/stock/hooks.ts`.
- [ ] **#755** Log and drop a rejected dev-backend load instead of caching it `#bug` `#cairn-cms` *(2026-12-16)*
  A rejected dev-backend load stays cached and logs nothing, so a later request fails the same silent way with no record of the cause. Found by pull request 398.
  Placement: on touch `src/lib/sveltekit/dev-gate.ts`.
- [ ] **#756** Teach the step that writes `cairn-site.json` in the adopt-cairn skill page `#improvement` `#cairn-cms` *(2026-12-16)* *(swept 2026-12-20)*
  `skills/cairn-extending-a-site/references/adopt-cairn.md` has no step that writes `cairn-site.json`, though the stock hook and `siteFiles` read it. An adopting developer follows the page and has no record file. Found by pull request 398.
  Placement: on touch `skills/cairn-extending-a-site/references/adopt-cairn.md`.
- [ ] **#757** Pin the package's shipped migrations as append-only `#improvement` `#cairn-cms` *(2026-12-16)*
  Nothing checks the names and hashes of the files in `migrations/`, and `cf d1 migrations apply` records each applied migration by file name in the database's `d1_migrations` table (fact (d) of `docs/internal/plans/2026-12-17-cf-account-proof.md`), so a renamed file would re-run and an edited one would diverge on every site. All three reviewers of pull request 401 suggested a names-and-hashes check in the gate.
  Placement: on touch `migrations/`.
- [ ] **#758** Reword the copy-model text left in the migrations comments `#improvement` `#cairn-cms` *(2026-12-16)*
  `migrations/0001_roles.sql:1` still opens "Once copied into a site migrations directory", though sites now read the package's folder. The diagnostic half, the `config.migrations-missing` title and reason, was reworded by `cf-docs-admin` (pull request 450). Found by pull request 401.
  Placement: on touch `migrations/`.
- [ ] **#759** Make the dev handle's local check survive a routed local server `#bug` `#cairn-cms` *(2026-12-16)*
  Under `vite preview`, a site that declares a route or a custom domain sees its routed host, so the dev handle refuses a local session with the deployed-environment message. Not new, and the scaffold emits no routes today. Found by pull request 402; reworded by the cf spec's research section 14.
  Placement: trigger a scaffold or site emits `domains` in `cloudflare.config.ts`.
- [ ] **#761** Read `paths.base` in the admin error page, shell, and login page `#bug` `#cairn-cms` *(2026-12-16)*
  `CairnAdminError`, `CairnAdminShell`, and `LoginPage` hard-code `/admin`, so a site under `paths.base` links to the wrong place. Related to #717, which covers the public loaders. Found by pull request 403.
  Placement: on touch `src/lib/admin/CairnAdminError.svelte`.
- [ ] **#762** Fix the stale calls in `admin-access.md` `#improvement` `#cairn-cms` *(2026-12-16)* *(swept 2026-12-20)*
  `skills/cairn-extending-a-site/references/admin-access.md:15` names `createCairnAdmin({ runtime, auth, tidy })` and `#lib/cairn.server.js`, which the stock admin retired. The `admin-smoke-test.md` half, on the mailed link's port and a repeat request, landed with the switch to `cf`. Found by pull request 403.
  Placement: on touch `skills/cairn-extending-a-site/references/admin-access.md`.
- [ ] **#763** Drop the removed `src/theme/components` check from the S10 docs eval `#bug` `#cairn-cms` *(2026-12-16)*
  `.claude/skills/cairn-writing-docs/evals/site-cases/S10-public-theme.json` checks `src/theme/components`, which round `themes` removed, so the case can pass or fail on a path that no longer exists. Found by pull request 403.
  Placement: on touch `.claude/skills/cairn-writing-docs/evals/site-cases/S10-public-theme.json`.
- [ ] **#736** Waymark's `Error.svelte` still shows the status and SvelteKit's message `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)*
  Pennant's 404 dropped both after reading published page-not-found practice (GOV.UK's "Page not found pages" and NN/g's error-message guidance, in #388). Waymark's `src/lib/themes/waymark/Error.svelte` still prints the code and the framework's wording. Found by `themes-404` (#388).
  Placement: on touch `src/lib/themes/waymark/Error.svelte`.

- [ ] **#737** Each theme's `Error.svelte` repeats its layout's skip link and focusable `main` `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)*
  A shared frame part would keep the two copies in step. Found by `themes-404` (#388).
  Placement: on touch `src/lib/themes/pennant/Error.svelte`.

- [ ] **#751** Pennant's `Error.svelte` replaces a site's own server-error message `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)*
  On a 5xx, `src/lib/themes/pennant/Error.svelte` shows "Try again later." in place of the site's own message, such as a maintenance notice. Found by `themes-404` (#388).
  Placement: on touch `src/lib/themes/pennant/Error.svelte`.
- [ ] **#738** Pennant's `Archive.svelte` is Waymark's archive markup `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)*
  Its rows aren't a list, unlike Pennant's home news list. Its rules use `--color-base-300`, not Pennant's `--color-card-border`, and it keeps Waymark's `aria-label="Writing"`. Restyling it moves the `pennant-archive2-*` baselines. Found by `themes-pages` (#386).
  Placement: on touch `src/lib/themes/pennant/Archive.svelte`.

- [ ] **#739** The archive views write an unguarded `<title>` and carry no canonical link `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)*
  Both `Archive.svelte` views build the `<title>` from `page.data.siteName` with no fallback, and neither renders `CairnHead`, so archive pages have no canonical link. The old route did the same. Found by `themes-pages` (#386).
  Placement: on touch `src/lib/stock/archive-page.ts`.

- [ ] **#740** Both headers render the wrong toggle label for a dark-OS visitor with no cookie `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)*
  `src/lib/themes/waymark/SiteHeader.svelte` and `src/lib/themes/pennant/SiteHeader.svelte` render the light-mode label on the server. A visitor whose system prefers dark and who has no cookie sees that label until hydration corrects it. Found by `themes-waymark` (#382) and `themes-pennant` (#383); it predates both.
  Placement: on touch `src/lib/themes/waymark/SiteHeader.svelte`.

- [ ] **#742** The theme check's messages name `themes/` and its catalog read accepts an empty folder `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)*
  `scripts/theme/check.mjs:84` and `:86` say `themes/${id}` and `themes/ holds no theme`, though themes live under `src/lib/themes/`. `catalogThemes` counts an empty folder there as a theme, where the manifest should decide, and `scripts/catalog/publish.mjs` reports a folder whose directories lack a manifest as "holds no theme to publish" without naming them. Found by `themes-record` (#379) and `themes-gallery-publish` (#387).
  Placement: on touch `scripts/theme/check.mjs`.

- [ ] **#743** Four comments and names still use the pre-rename scheme names or old wording `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)*
  `src/lib/themes/pennant/tokens/tokens.json:40` calls the light block "the `pennant` daisyUI block", and the built sheet names that block `light`. `src/lib/stock/tokens.css:62-66` says no template uses `.join`, and Pennant's header does. `src/tests/unit/check-public-scope.test.ts:17-18` labels made-up schemes `cairn` and `cairn-dark`. `scripts/theme/fixtures/options-theme/components/SiteHeader.svelte:22` says the toggle switches `cairn` and `cairn-dark`. Found by `themes-modes` (#378), `themes-waymark` (#382), and `themes-pennant` (#383).
  Placement: on touch `src/lib/themes/pennant/tokens/tokens.json`.

- [ ] **#744** `theme-conformance` flags no missing key in a block named `light` or `dark` `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)*
  The audit rule exempts a block named after a built-in daisyUI theme from its every-key check (`src/lib/audit/rules/static/theme-conformance.ts:5`), and every theme's blocks now carry those names. Only a test covers the house themes, so a site's own theme with a missing key passes the audit. Found by `themes-modes` (#378).
  Placement: on touch `src/lib/audit/rules/static/theme-conformance.ts`.

- [ ] **#746** The local e2e gate skips the wrong Pennant test and checks one port `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)*
  `scripts/checks/gate-tier.mjs:130`'s `--grep-invert "site home|archive page 2"` skips Pennant's "archive page 2" test by accident and keeps "pennant home", whose workstation render may differ from the CI baselines. The local e2e guard checks port 4392 only, not the Pennant port. The `examples/showcase/e2e/pennant-copy.mjs` prefix in the Pennant row of `scripts/checks/gate-table.json` never matches, because `scripts/checks/gate-tier.mjs:482-485` sets `all = true` for every path under `examples/showcase/e2e/` before it reads the map, so any map prefix under that folder is dead. Found by `themes-shots` (#376). The gate skips no Survey test by name either (round `survey`).
  Placement: on touch `scripts/checks/gate-tier.mjs`.

- [ ] **#747** No test proves a broken package view fails the theme check's `render` rule `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)*
  Two paths have no test: a real build of a broken package view, and a theme edit in the interactive viewer that reaches the page through `npm run package`. Either test would rewrite `dist` while the other theme suites read it. The two `check-render` tests that planted a broken component in a laid-in fixture became a unit test of `renderFailures`. Found by `themes-tools` (#391).
  Placement: on touch `scripts/theme/check-rules.mjs`.

- [ ] **#748** The version-rise step in `test.yml` still names themes `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)*
  The step's name and comment in `.github/workflows/test.yml` still say a theme change needs a version rise. `scripts/catalog/version-rise.mjs` reads sets only since `themes-rise` (#374). The file is held, so the edit goes in a pull request with `## Before merge`. Found by `themes-rise` (#374).
  Placement: on touch `.github/workflows/test.yml`.

- [ ] **#749** The catalog schema's screenshot items lack `"type": "object"` `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-15)* *(swept 2026-12-20)*
  `schema/cairn-catalog-1.schema.json` describes a screenshot with `allOf`, `required`, and `properties` and no `type`, so Ajv prints strict-mode warnings when it compiles the schema. Found by `themes-gallery-index` (#385).
  Placement: on touch `schema/cairn-catalog-1.schema.json`.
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
  Three catch blocks hand-write `if (isRedirect(err) || isHttpError(err)) throw err;`, in
  `auth-routes.ts:212`, `cairn-admin.ts:231`, and `section-action.ts:316`. A fourth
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
- [ ] **#636** Cap GitHub's response body in a `github.request-failed` message `#improvement` `#cairn-cms` *(2026-12-04)*
  A refused head read on a save writes GitHub's whole response body into the `commit.failed` record's
  `error` field, and a 5xx edge page can be large HTML. `src/lib/github/repo.ts`. Cap it near 300
  characters, as `entry.save_prior_read_failed` does. Security review L1 (Low) on #301.
  `CairnError.detail` can now carry that raw body too, and its doc comment invites showing it to an
  editor. No screen does today (review L2).
  Placement: on touch `src/lib/github/`.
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
- [ ] **#608** Count nested rules in `check-custom-surface` `#bug` `#cairn-cms` *(2026-12-01)*
  `scripts/checks/check-custom-surface.mjs` undercounts rules nested inside another rule: the count moved from 32 to 30 when pull request 274 removed no rule. The check passes while its number drifts. Found by pull request 274's reviewer.
  Placement: on touch `scripts/checks/check-custom-surface.mjs`.
- [ ] **#606** Fix the stale `ContentRoutes` citation at `engine-rulings.md:84` `#bug` `#cairn-cms` *(2026-12-01)*
  `docs/internal/engine-rulings.md:84` cites the foundations-B `ContentRoutes` precedent, a symbol pull request 275 unexported. Left as written because the file was outside that task's Files line.
  Placement: on touch `docs/internal/engine-rulings.md`.
- [ ] **#604** Require a nonce hash in `issueToken` `#improvement` `#cairn-cms` *(2026-12-01)*
  `issueToken` in `src/lib/auth/store.ts` still types its nonce as `string | null`, and a `null` writes an unbound row that `consumeToken` confirms from any browser holding the link (`nonce_hash IS NULL OR nonce_hash = ?`). The one engine caller, `src/lib/sveltekit/auth-routes.ts:296`, always passes a hash, so nothing writes such a row today. Narrow the parameter to `string`, update the test call sites that pass `null`, and consider dropping the `IS NULL` arm once no row can carry it. Pre-existing; found by the security review of the `delete-signin` task (pull request 277).
  Placement: on touch `src/lib/auth/store.ts`.
- [ ] **#603** Refuse a preview row whose expiry is not a number `#improvement` `#cairn-cms` *(2026-12-01)*
  `loadPreview` in `src/lib/sveltekit/preview.ts` rejects with `row.expiresAt <= Date.now()`, which is false for NaN, so a row whose `expires_at` holds non-numeric text (a hand-edited or bad migration) is served. The old SQL `expires_at > ?` passed such a row too, so this is not a regression. Write the check as a positive validity test, `!(row.expiresAt > Date.now())`, with a test for a NaN row. `findPreviewToken` in `src/lib/auth/preview-store.ts` no longer filters expired rows either, so a future caller that reads its name as "valid token" would fail open; a name that says it returns any row would close that. Found by the security review of the `delete-signin` task (pull request 277).
  Placement: on touch `src/lib/sveltekit/preview.ts`.
- [ ] **#602** Refuse to cache an empty installation token `#improvement` `#cairn-cms` *(2026-12-01)*
  `createInstallationTokenCache` in `src/lib/github/signing.ts` caches whatever `mint` returns, an empty string included, for 55 minutes. If the token endpoint ever answered 200 with no token, every call in that window would send an empty bearer and fail on auth. Reject an empty or non-string token before caching, with a test. Pre-existing; found by the security review of the `delete-signin` task (pull request 277).
  Placement: on touch `src/lib/github/signing.ts`.
- [ ] **#581** Take prettier-plugin-svelte 4.2.0 with a showcase reformat `#improvement` `#cairn-cms` *(2026-11-29)* *(swept 2026-12-20)*
  prettier-plugin-svelte is pinned at exactly 4.1.1 in `examples/showcase/package.json`, because 4.2.0 fails the showcase `format:check` on `src/routes/admin/theme-kit/+page.svelte`, `src/theme/components/SiteFooter.svelte`, and `SiteHeader.svelte`. It moves an inline element's content, such as `<span>{siteName}</span>`, onto its own lines, which can add rendered whitespace. Left alone, the pin falls behind every later release. Run `npm run format` in the showcase on 4.2.0, check the header and footer for a whitespace change, and let CI's width matrix confirm no baseline moved. Found by the `deps-sweep` task (pull request 268).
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
  `src/lib/themes/pennant/home-split.ts` reads `<script>`, `<style>`, and `<textarea>` bodies as markup, ends a comment only at `-->` and not `--!>`, and keeps scanning after a tag it cannot parse or a negative depth instead of returning the whole body. `home-split.test.ts` lacks those cases, plus an unquoted attribute, uppercase `</DIV>`, a void tag, `<!-- </div> -->`, and single quotes. `splitAtLastRule` in `src/lib/stock/home.ts` has the same `--!>` gap. Nothing is reachable today, because the input is sanitized serializer output with double-quoted attributes and no scripts, styles, or comments. Pennant merged with these open on Geoff's say (1.0.0, then 1.0.1, before themes moved into the package). The fix lands in the next package release that touches the file.
  Placement: on touch `src/lib/themes/pennant/home-split.ts`.
- [ ] **#584** The header marks "Writing" active on a home page at `/` `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-11-15)* *(swept 2026-11-30)* *(renumbered from #502, 2026-11-30)*
  Waymark's nav treats `/` as the writing index, which was true until a `home` page took the address. The showcase's `site.config.yaml` lists Writing at `/`, and `SiteHeader.svelte` marks `/` current on an exact path match, so with a home page the active state and `aria-current` point at the wrong page. Found by the `pennant-2` visual grade (PR #253). Fix: match the writing link on `/archive` when a home page exists.
  Placement: on touch `src/lib/themes/waymark/SiteHeader.svelte`.
- [ ] **#585** After an actions save, the commented `actions` example offers a second `actions:` key `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-15)* *(swept 2026-12-01)* *(renumbered from #501, 2026-11-30)*
  The `actions` menu ships commented out in the showcase's `examples/showcase/src/site/site.config.yaml:22-27` (pass `pennant-2`, PR #253). `setMenu` (`src/lib/nav/site-config.ts:303`) keeps that comment across a rewrite. After the admin's first actions save, the file holds a real `actions:` key, and the comment still says "uncomment it", so a developer who follows it writes a duplicate key. Fix: drop the comment block when `setMenu` writes the `actions` key, or move the example to the docs.
  Placement: on touch `src/lib/nav/site-config.ts`.
- [ ] **#588** `/archive/1` renders a pagination nav with no links when the archive has one page `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-11-15)* *(swept 2026-11-30)* *(renumbered from #498, 2026-11-30)*
  Each theme's `Archive.svelte` (`src/lib/themes/waymark/` and `src/lib/themes/pennant/`) renders `<nav class="pagination">` with no condition. An empty `nav` is announced to a screen reader as a landmark with nothing in it. Found in `pennant-2` (PR #253) accessibility review.
  Placement: on touch `src/lib/themes/waymark/Archive.svelte`.
- [ ] **#589** The sitemap lists a `home` page marked `noindex` `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-11-15)* *(swept 2026-11-17)* *(renumbered from #497, 2026-11-30)*
  `sitemapXml` (`src/lib/stock/sitemap.ts`), which the showcase's `sitemap.xml` route re-exports, always lists `/`. It does not read the `home` page's robots setting, so an owner who sets `noindex` on `home` still advertises `/`. Found in `pennant-2` (PR #253) review.
  Placement: on touch `src/lib/stock/sitemap.ts`.
- [ ] **#591** `EntryRow` renders its date in a `div`, not a `time` with a `datetime` attribute `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-15)* *(swept 2026-11-30)* *(renumbered from #495, 2026-11-30)*
  `src/lib/themes/waymark/EntryRow.svelte`, which the showcase's archive renders, puts the date in a `div`, so a machine can't read it. The change alters the no-home front page's bytes, so it moves the golden in `examples/showcase/e2e/fixtures/home-golden/`. Found in `pennant-2` (PR #253) accessibility review.
  Placement: on touch `src/lib/themes/waymark/EntryRow.svelte`.
- [ ] **#597** One unit test fails when the machine has no DNS, so a network outage turns the fast lane red `#bug` `#cairn-cms` `#tooling` *(2026-11-14)* *(swept 2026-11-20)* *(renumbered from #489, 2026-11-30)*
  `src/tests/unit/workflow-yaml.test.ts:471` runs actionlint through `go run github.com/rhysd/actionlint/cmd/actionlint@v1.7.12`, which fetches the module from `proxy.golang.org` when the Go cache lacks it. Fix: have the actionlint test skip with a printed reason when the module can't be fetched, or run a pinned binary. Name lookup removed from the mail tests; the outage's cause is unconfirmed.
  Placement: on touch `src/tests/unit/workflow-yaml.test.ts`.
- [ ] **#482** Serve the theme, catalog, set, and site schemas at their `$id` addresses from the rebuilt cairn.pub `#feature` `#cairn-cms` `#initiative:theme-garden` *(2026-11-14)* *(swept 2026-11-15)*
  `schema/cairn-theme-1.schema.json`, `schema/cairn-catalog-1.schema.json`, and `schema/cairn-set-1.schema.json` declare `$id` addresses of the form `https://cairn.pub/schemas/<name>/1.json`, and round `foundation` pass 3 adds `schema/cairn-site-1.schema.json` in the same form. None answers today, so a reader that resolves a `$schema` or `$id` fails until cairn.pub serves them. This item owns the `https://cairn.pub/schemas/` addresses; #168 owns `https://cairn.pub/schema/`, where the `cairn` tool's own schemas sit. Found in theme-catalog-1 (design "The catalog file").
  Placement: trigger the cairn.pub rebuild.
- [ ] **#457** The standing probe cannot exercise the unsandboxed retry `#improvement` `#cairn-cms` `#harness` `#initiative:cairn-setup` *(2026-11-10)* *(swept 2026-11-13)*
  `cleanroom probe` tells its agent to run each backticked command as written, once, with no way to say "with the Bash tool's `dangerouslyDisableSandbox` parameter", so its 37 items test nothing about the retry the template now allows. The retry check on template `5975706c…` (`research/proving/retry-probe.md`) was one hand-run session: the prompt appeared, and "No" kept the command from running. Add a probe item word (for example `retry`) that the agent runs with the parameter set and that passes on the prompt, so a template change that drops the ask rule fails the probe.
  Placement: trigger the next `cleanroom` change in glw907/workstation.
- [ ] **#413** A theme's unlayered `:root` roles do not recompute in a nested `[data-theme]` subtree `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-09)* *(swept 2026-11-15)*
  The engine's role defaults in `src/lib/public/cairn-public.css` sit on `:root, [data-theme]` and recompute in a nested theme, but the `:root` block `scripts/theme/build-tokens.mjs` writes into a theme's `tokens.css` (Waymark: `--cairn-scroll-cue`, which reads `--cairn-code-bg`, `--cairn-shadow`, the CTA set, and `--cairn-caption-tracking`) resolves at `:root` only, as do the two `@theme` colors. A nested `[data-theme]` subtree therefore keeps the root's values. Found by G1's whole-branch review (PR #207).
  Placement: trigger a theme or site needs a nested theme scope.
- [ ] **#417** Let a theme designer outside this project run the theme viewer `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-09)* *(swept 2026-11-15)*
  The viewer needs a clone of this repository and runs on a showcase copy. A theme designer should be able to run the viewer from the published package, without a clone, by following one docs page that names no path only this repository has (Geoff, 2026-11-09; the design says outsiders may use the viewer later). Decide what ships (the conformance set, the viewer scripts, and Chromium as a peer dependency) and how the viewer finds the engine when the package is the only install. It already needs no Cloudflare account. Found in theme-garden pass G2.
  Placement: trigger an outside theme author asks to run the viewer.
- [ ] **#418** `rehypeSlug` runs after the sanitize step, so a heading id is unprefixed and can collide with a footnote id `#improvement` `#cairn-cms` *(2026-11-09)* *(swept 2026-11-13)*
  A heading titled `user-content-fn-1` slugs to the id of the footnote definition. The author can only hijack their own page, and an unprefixed id also creates a `window[id]` named property. Fix: slug before the sanitize step, or give slug ids the sanitize prefix. Found by the web-auth-security read of theme-garden G2's T2.1 (`src/lib/render/pipeline.ts`).
  Placement: on touch `src/lib/render/`.
- [ ] **#419** Measure a font pairing an option selects, once a theme has one `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-09)* *(swept 2026-11-15)*
  The theme check's `fonts` rule sums every manifest font as the theme's one pairing, because no manifest option selects fonts yet. A theme that offers a font option needs the 400 KB limit measured per pairing. Found by G2's whole-branch review.
  Placement: trigger the first theme ships a font option.
- [ ] **#369** Give `preflight.mjs` a recut mode `#improvement` `#cairn-cms` `#tooling` *(2026-11-07)* *(swept 2026-11-13)*
  `scripts/release/preflight.mjs:60-61` refuses a non-stable cut with "## Unreleased is missing or empty; there is nothing to release" once the window was folded into a version section, and there is no mode that accepts a recut of the same candidate (lines 53-55 also refuse a version already published). Left alone, a recut after a failed publish or a late fix has no supported path and the maintainer edits the changelog to satisfy the check. Proposed: a `--recut` flag that checks the folded section for the version instead of `## Unreleased`. Source: rc.4 release retro.
  Placement: trigger a recut of a version already cut.
- [ ] **#374** Reword "friction" as "backlog" across the repo `#improvement` `#cairn-cms` `#docs-process` *(2026-11-07)* *(swept 2026-11-13)*
  Geoff (2026-11-07): "Any reference to friction should be removed it. should be backlog." The uses left: `docs/internal/record/2026-11-07-dependency-sweep.md:62`, and the open items in `BACKLOG.md`. The proving loop's "friction list" (`.claude/skills/cairn-proving-setup/SKILL.md`, `references/owner-card.md:5`) becomes "backlog list" (Geoff, 2026-11-13). The grader's `## Friction` heading (`scripts/gate/grade.mjs:881`) and its tests are renamed in the same change, so the whole rename waits for the next task that changes `scripts/gate/`, which owes the #349 gate run. Leave quoted Done and Won't do text, URLs that name `docs-friction-log.md`, plain English ("low-friction tooling"), and the spellcheck dictionary. Source: Geoff's ruling.
  Placement: on touch `scripts/gate/`.
- [ ] **#327** Stop `npm update --save` rewriting a workspace's peer ranges `#improvement` `#tooling` *(2026-11-02)* *(swept 2026-11-13)*
  On the root manifest, `npm update --save` rewrote `packages/cairn-cms-dev`'s `peerDependencies` (`"*"` to `file:../..`, `^3` to `^3.1.1`), and a failing `prepare` (`npm run package`) rolled the install back with a SyntaxError and no hint of the cause. `standards:dependency-upgrade` step 4 should say to run `--ignore-scripts` first and to diff every workspace `package.json`. Recurred at the 0.99.0-rc.4 pre-cut sweep: `npm update --save` rewrote the `packages/cairn-cms-dev` peers again (the peer ranges at `packages/cairn-cms-dev/package.json:28-31` are the ones at risk). The same sweep's vitest major also hit ERESOLVE on the old exact `@vitest/browser` peer pins; vitest, `@vitest/browser`, and `@vitest/browser-playwright` now move together at `^5.1.0` (#331), so the lesson for the skill is to bump a major with its peers in one edit.
  Placement: trigger the next dependency sweep.
- [ ] **#245** Publish through the scoped token from an adopted site whose App holds Contents alone `#improvement` `#cairn-cms` *(2026-11-01)* *(swept 2026-11-30)*
  The scoped `installationToken` (`repositories` plus `contents: write`, `src/lib/github/signing.ts:99`) is the only token the engine mints. Its comment (`:96-98`) claims Contents write covers every engine route because the engine never commits under `.github/workflows`. The App that `skills/cairn-extending-a-site/references/adopt-cairn.md:119` teaches holds Contents alone, and no gate leg or real install has published through one. Every install so far used the deleted Go `cairn new` App, which held more. Publish an entry from an adopted site with a Contents-only App. If a ref write is refused, stop for Geoff with the cause in hand. Found by pass 1a.
  Placement: trigger the next adopt-path real install.
- [ ] **#332** Take the held major typescript 7 `#improvement` `#deps` *(2026-11-02)* *(swept 2026-11-29)*
  Held at the release sitting (Geoff, 2026-11-02). Unblock trigger: `tsgo.yml` runs green on 7, SvelteKit's peer admits `^7`, and a tsdoc lint path admits `^7`. A green weekly `tsgo.yml` run is the first sign. Settle it before the beta, or expect to stay on 6 for a long time (Geoff).
  Placement: trigger the next dependency sweep.
- [ ] **#333** Take the held major @types/node 26 when Geoff lifts the Node 24 hold `#improvement` `#deps` *(2026-11-02)* *(swept 2026-11-29)*
  Held at the release sitting (Geoff, 2026-11-02, and again 2026-11-07: "Hold Node 24 for now"). Sites now deploy through GitHub Actions, and `actions/setup-node` installs any version there, so no build image blocks Node 26 (Workers Builds is gone, per Won't do #350). Node 26 entered Active LTS on 2026-10-28, so the condition STATUS set has tripped and the hold is Geoff's alone. He holds it through the cleanup and decides at the release sitting (Geoff, 2026-11-29). When it lifts, these move together: the Node floor, `@types/node` (`^24.19.2` in the root, showcase, and template), every engine workflow's `node-version: 24`, and the site workflows (`scripts/build/setup-overlay/.github/workflows/deploy.yml:21` and its `check.yml`, `templates/waymark/.github/workflows/check.yml:16`).
  Placement: trigger Geoff lifts the Node 24 hold.
- [ ] **#334** Take the held major devalue 6 `#improvement` `#deps` *(2026-11-02)* *(swept 2026-11-29)*
  Held at the release sitting (Geoff, 2026-11-02). Unblock trigger: SvelteKit and Svelte admit `^6`.
  Placement: trigger the next dependency sweep.
- [ ] **#435** End a naive run when its stand-in fails `#bug` `#cairn-cms` `#harness` `#initiative:cairn-setup` *(2026-11-09)* *(swept 2026-11-13)*
  The stand-in writes a `failed` line to `stand-in.jsonl`, and only the grade reads it, after the run. Until then a run whose stand-in failed goes on with nobody to approve its pages, and uses up its time. Have `run-gate.sh naive` end the run when the line appears. Ending the sessions of a graded run landed in pull request 562, which left this part open. Absorbs #458.
  Placement: on touch `scripts/gate/`.
- [ ] **#525** Waymark's header brand link overflows a 320 px viewport when the site name is long `#bug` `#cairn-cms` *(2026-11-15)* *(swept 2026-11-30)*
  Waymark's header brand link overflows a 320 px viewport when the site name is long. `whitespace-nowrap` on the brand link's name span (`src/lib/themes/waymark/SiteHeader.svelte:99`, and the same class in `scripts/theme/fixtures/options-theme/components/SiteHeader.svelte:95`) makes "The Turnagain Geographic Society" (32 characters) run 13 px past the viewport at 320 on every page of the organization demo (`scrollWidth` 333). The footer wordmark wraps at the same width. A theme must hold the 320 bar for any site name a developer sets.
  Placement: on touch `src/lib/themes/waymark/`.
- [ ] **#592** Fix a loose list item's `p` nesting inside `p.cards-text` `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-11-14)* *(swept 2026-11-30)* *(renumbered from #494, 2026-11-30)*
  `card()` at `src/lib/stock/directives/vocabulary.ts:440` wraps the item's remaining children in a `p`. A loose list item arrives with its own `p` child, so the output nests `p` in `p`, which the HTML parser splits and an axe run can flag. Found by the `pennant-1` whole-branch review. Fix: unwrap a lone `p` child before building the body.
  Placement: on touch `src/lib/stock/directives/vocabulary.ts`.
- [ ] **#593** Show the cards block's light-mode card edge more plainly `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-14)* *(swept 2026-11-30)* *(renumbered from #493, 2026-11-30)*
  `.prose .cards-item` in `src/lib/stock/prose.css:539-546` draws a 1px `--color-card-border`. Waymark sets that token in light mode to a 9% `base-content` mix (`themes/waymark/tokens/tokens.json:31`, `modes/light.css:43`), about 1.18:1 composited, against the mockup's 1.31:1. It is visible at 1x and fades on a dim screen; the `pennant-1` grade called it cosmetic. The token also draws about eight other stock borders (`prose.css:403`, `:460`, `:583`, `:674`, ...), so stepping it moves every one of them and their baselines. Fix: give `.prose .cards-item` a stronger edge of its own in the stock sheet, or step the Waymark light token on purpose and regenerate the baselines.
  Placement: on touch `src/lib/stock/prose.css`.
- [ ] **#594** Guard a linked image that the cards block reads as a title `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-11-14)* *(swept 2026-11-30)* *(renumbered from #492, 2026-11-30)*
  `card()` at `src/lib/stock/directives/vocabulary.ts:429` takes any leading `a` as the title, so `[![alt](src)](url)` becomes a title holding an image, not a card image. An editor who links a card's image gets a broken title row. Found by the `pennant-1` whole-branch review. Fix: treat a leading `a` whose only child is an `img` as the image, or say on `skills/cairn-styling-public-pages/references/directive-cards.md` that it is unsupported.
  Placement: on touch `src/lib/stock/directives/vocabulary.ts`.
- [ ] **#595** Lazy-load the cards block's images `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-14)* *(swept 2026-11-30)* *(renumbered from #491, 2026-11-30)*
  `card()` at `src/lib/stock/directives/vocabulary.ts:442` emits `img` with no `loading` or `decoding`, so a block of nine cards below the fold fetches every image on page load. Found by the `pennant-1` a11y review. Fix: add `loading: 'lazy'` and `decoding: 'async'` to the image properties, with the test and skill page updated.
  Placement: on touch `src/lib/stock/directives/vocabulary.ts`.
- [ ] **#536** Pennant's mobile header tabs in a different order than it paints, and its open menu can cover focused content `#improvement` `#cairn-cms` *(2026-11-15)* *(swept 2026-11-30)*
  Found by the close review (WCAG 2.4.3, 2.4.11). Under 760px, `.tools { display: contents }` and `order` paint the mode toggle on row one beside the name, while the DOM and tab order is Menu, Join, toggle. The open `<details>` menu panel is absolutely positioned over `<main>` and closes only on a path change or a summary click, so focus can move into content it covers. The panel now closes on Escape and when focus leaves it (pass 4 close). Still open: the tab order. Fix options: put the toggle first in the markup and give it `order` at desktop, or keep the markup and paint the toggle after Join on mobile, which moves the mockup's toggle position. Also open from the same review, all optional: a chevron on the Menu summary, a constant toggle name with `aria-pressed`, a focus ring around the whole card, a 3px current-page underline.
  Placement: trigger the next Pennant release.
- [ ] **#534** Pennant's announcement strip shows only the message: no end-date pill and no link `#improvement` `#cairn-cms` *(2026-11-15)* *(swept 2026-11-30)*
  The mockup's notice reads as a color-1 "Until Dec 1" pill, the message, and an underlined "Register" link. The banner directive passes only `message` and `expires` (`src/lib/themes/pennant/directives/islands/Banner.svelte`; the static fallback in `src/lib/stock/directives/vocabulary.ts` carries neither the date nor a link), so a pill drawn from `expires` would appear only after hydration and shift the strip, and the link has no attribute to carry it. The fix is a `:::banner` attribute for a link and a fallback that prints the date, which is an engine change outside pass 4's row.
  Placement: on touch `src/lib/themes/pennant/directives/islands/Banner.svelte`.
- [ ] **#533** Theme news-row thumbnails show only when the posts concept lists `image` in `summaryFields` `#improvement` `#cairn-cms` *(2026-11-15)* *(swept 2026-11-30)*
  A theme's news row draws a thumbnail only when the site's `cairn.config.ts` lists `image` in the posts concept's `summaryFields`. The showcase (`examples/showcase/src/site/cairn.config.ts:97`), whose config a new site copies, lists only `description`, so a theme that draws thumbnails shows none by default and the developer sees no cause. Found in pennant pass 4.
  Placement: on touch `examples/showcase/src/site/cairn.config.ts`.
- [ ] **#532** A site's `overrides.css` must repeat `:root` five times to beat the generated color rules `#bug` `#cairn-cms` *(2026-11-15)* *(swept 2026-11-30)*
  The color rules that `scripts/theme/build-tokens.mjs` writes outrank a plain `:root` override, so a token set in `src/site/overrides.css` as `:root { ... }` silently loses. Two rules do it: the mode pin `html:root:not([data-theme])` (0,2,1) beats it for a visitor with no cookie, and the dark option sheet, which lightningcss merges into `:is(:root:has(input.theme-controller[value="pennant-dark"]:checked), [data-theme="pennant-dark"])` (0,4,1), beats it for a visitor with the dark cookie. A `:root, html:root:not([data-theme])` form fixes only the first. Pennant's README now teaches `:root:root:root:root:root { ... }` (0,5,0), which wins in every state. The engine-side fix is in `build-tokens.mjs`: wrap each generated selector in `:where()` so it carries zero specificity, and a plain `:root` rule wins. That rebuilds Waymark's generated files.
  Placement: on touch `scripts/theme/build-tokens.mjs`.
- [ ] **#531** A site's `theme-contrast` audit never reads `src/site/overrides.css` or `theme-options.css` `#bug` `#cairn-cms` *(2026-11-15)* *(swept 2026-11-30)*
  The rule reads the import chain of `public.stylesheets` (`src/lib/audit/rules/static/theme-contrast.ts:375`). That chain defaults to `src/theme/theme.css` alone (`DEFAULT_PUBLIC_STYLESHEETS`, `src/lib/audit/config.ts:55`), and `examples/showcase/cairn-audit.config.json`, which a new site copies, sets no `public.stylesheets`. As a result, the site sheets that `examples/showcase/src/site/cairn.config.ts:281` ships after the theme are never measured, so an override or a color option that breaks contrast passes the site's own audit. Fix: list the four public sheets in the showcase's `cairn-audit.config.json`, or widen the default, with a test that an override failing contrast is reported.
  Placement: on touch `src/lib/audit/config.ts`.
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
- [ ] **#691** Log a send-failure code only from an allow-list `#improvement` `#cairn-cms` `#security` *(2026-12-09)*
  `errorCode` (`src/lib/mail/send.ts:61`) returns the first `E_` match, so a real code after an unbounded token piece is dropped, and a quoted-printable fold just before an `E_` run at a token's end could log a short tail as `code`. Neither leaks a usable token. Logging only allow-listed codes would close both. Found by `fixes-token` (#340).
  Placement: on touch `src/lib/mail/send.ts`.
- [ ] **#693** Close the two media-dialog close paths that ignore a held request `#bug` `#cairn-cms` *(2026-12-09)*
  The upload dialog's header Cancel button (`MediaUploadDialog.svelte`) still closes the dialog while an upload runs, and `AdminDialog`'s `method="dialog"` backdrop closes a held dialog, since `closedby` does not govern a form submit. No held dialog turns the backdrop on today. Both predate `fixes-hold` (#341).
  Placement: on touch `src/lib/admin/AdminDialog.svelte`.
- [ ] **#694** Make `redirect: 'manual'` the default in `sendAdminRequest` `#improvement` `#cairn-cms` `#security` *(2026-12-09)*
  Nine call sites pass it, and no caller in `src/lib` relies on `follow`. A default would also close the case from `fixes-origin`'s security review (Low): `fetch` follows a redirect, so a same-origin action that answered a 307 to another origin would send `X-Cairn-CSRF` there if that origin allowed the preflight. No admin action redirects off-site today. `edit-submit.svelte.ts:83-91` runs its own resolve-and-compare check for redirects, which a shared helper could serve. Whether `sendAdminRequest` is a public export is unchecked. Found by `fixes-posts` (#345) and `fixes-origin` (#355).
  Placement: on touch `src/lib/admin/client-action.ts`.
- [ ] **#696** Give `runReplaceUpload` an arbiter `#bug` `#cairn-cms` *(2026-12-09)*
  Closing and reopening the Replace dialog during an upload runs the old upload's preview against the reopened session. `fixes-posts` advanced the arbiter on the close path for the preview fetch only (#345).
  Placement: on touch `src/lib/admin/MediaReplaceDialog.svelte`.
- [ ] **#697** Share the media tests' fixtures and cover an expired orphan scan `#improvement` `#cairn-cms` *(2026-12-09)*
  `PNG_BYTES` and `entry()` are copied across about nine component test files, and no test expires only the orphan scan post. Found by `fixes-posts` (#345).
  Placement: on touch `src/tests/component/media-expired-session.test.ts`.
- [ ] **#698** Settle the insert form's required and submit messages `#bug` `#cairn-cms` *(2026-12-09)*
  After a refused submit, clearing the field keeps the stale submit message, which wins over the required message, so the status region announces nothing for it. Clearing `submitErrors[key]` in `markTouched` would let the required message take over. `IconPicker`'s `onChange` never marks its field touched, so a required icon field never shows or announces "is required". A repeatable slot refused for its content with no empty item marks no item invalid. `role="status"` is atomic by default, so with several required fields each change re-reads every message still in the region, and `aria-atomic="false"` would read only additions, though screen readers vary. Found by `fixes-insert` (#348).
  Placement: on touch `src/lib/admin/ComponentForm.svelte`.
- [ ] **#699** Guard the settings hold's two adjacent calls `#improvement` `#cairn-cms` *(2026-12-09)*
  `refusal.ts:63-64` needs `setPending(false)` and `onResult` adjacent. A `// WATCH:` comment there would guard it. Found by `fixes-list` (#351).
  Placement: on touch `src/lib/admin/refusal.ts`.
- [ ] **#700** Make the component tests' form helper honor `cancel()` and clear `form` `#improvement` `#cairn-cms` *(2026-12-09)*
  `_app-forms.ts`'s default `update()` never clears `form`, so tests miss Kit's empty moment, and a cancelled submit is recorded as sent. Honoring `cancel()` would retire the wrapper `fixes-pending` added. Found by `fixes-list` (#351) and `fixes-pending` (#354).
  Placement: on touch `src/tests/component/_app-forms.ts`.
- [ ] **#701** Say a late create error where an editor can find it `#improvement` `#cairn-cms` *(2026-12-09)*
  A late "That did not go through. Your text is still here..." on the list has no referent once the dialog is closed (WCAG 3.3.1, uncertain). Found by `fixes-list` (#351).
  Placement: on touch `src/lib/admin/ConceptList.svelte`.
- [ ] **#702** Fix the Editors screen's role-select name and its edit while pending `#improvement` `#cairn-cms` *(2026-12-09)*
  The custom-vocabulary role select is named "Change role for X" beside the button "Change role, X", and `register-check` suggests "Role, X". On a custom role vocabulary the role select stays editable while a request runs (`ManageEditors.svelte:208`). Found by `fixes-names` (#352) and `fixes-pending` (#354).
  Placement: on touch `src/lib/admin/ManageEditors.svelte`.
- [ ] **#703** Announce a Navigation row's removal `#improvement` `#cairn-cms` *(2026-12-09)*
  Removing a Navigation row announces nothing, where Tags says "Removed X." (`NavTree.svelte`, `removeRow`, WCAG 4.1.3). It predates `fixes-pending` (#354).
  Placement: on touch `src/lib/admin/NavTree.svelte`.
- [ ] **#704** Log a failed config read at load `#improvement` `#cairn-cms` *(2026-12-09)*
  The settings, nav, and vocabulary loads swallow a failed config read with no log (`nav-routes.ts:133`, `content-routes-settings.ts:353`, `:459`). `config.unread` records it only when the editor saves, and without GitHub's error, so a load-time event with the error would name the cause. `config.unread` versus `commit.refused` also follows the client's posted `version`, so a signed-in editor can choose which refusal event a refused save logs (Low; nothing commits either way). Found by `fixes-stale` (#356).
  Placement: on touch `src/lib/sveltekit/nav-routes.ts`.
- [ ] **#705** Keep the rename dialog's noun in its written case `#improvement` `#cairn-cms` *(2026-12-09)*
  The rename dialog still lowercases its noun with `toLowerCase()`, so it shows "faq", where #675 keeps "FAQ" in the delete refusal. Found by `fixes-refusal` (#344).
  Placement: on touch `src/lib/admin/RenameDialog.svelte`.
- [ ] **#685** Settle the ⌘K hint's spacing at 768 `#bug` `#cairn-cms` `#tooling` *(2026-12-08)*
  The hint's spacing drifted between CI runs at 768, which can fail a baseline for no code change. Found by `editor-layout` (#336). It fires when a baseline fails at 768 on the hint's spacing alone.
  Placement: trigger a baseline fails at 768 on the ⌘K hint alone.
- [ ] **#548** Import named keys from `cairn-site.json` so unused record fields stay out of client chunks `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-16)* *(swept 2026-11-30)*
  `examples/showcase/src/site/cairn.config.ts:31` default-imports the whole record, so a client chunk that imports the config inlines `scaffold.engine` and `themeOptions` along with the public `deploy` values. A showcase build at `55c8ea0a6` shows it. Nothing secret is in the record, but a field added later reaches the browser unasked. The other halves landed: `virtual:site-config` exports each record key by name (#360), and the schema description says the record is public. Fix: use Vite's named JSON imports in `cairn.config.ts`, and check the client output for the two fields. Found by the `web-auth-security-reviewer` in round `foundation` pass 3.
  Placement: on touch `examples/showcase/src/site/cairn.config.ts`.
- [ ] **#710** Run `cairn guidance check --strict` against a whole site in a test `#improvement` `#cairn-cms` *(2026-12-11)* *(swept 2026-12-20)*
  The one test that did ran against the deleted template. No test now runs `check --strict` against a whole site. Found by `stock-delete` (#361).
  Placement: on touch `src/tests/unit/cli-guidance.test.ts`.
- [ ] **#713** Let `transpile-dist-svelte.mjs` take the `dist` directory `#improvement` `#cairn-cms` *(2026-12-11)*
  The script finds `dist` under the repo root, so a build into another directory has to copy it and `scripts/repo-root.mjs`, as `shipped-source.mjs` does. An optional directory argument would let it run in place. Found by `stock-probe` (#363).
  Placement: on touch `scripts/build/transpile-dist-svelte.mjs`.
- [ ] **#714** Use the word "address" for one thing in the rename and create flows `#improvement` `#cairn-cms` *(2026-12-11)*
  The Details panel calls the full path the address. The create dialog and the rename box still label the short slug "Address", and the notice after a rename reads "The address is now new-slug." (`src/lib/admin/edit-notices.svelte.ts:172`). The non-routable rename hint in `RenameDialog.svelte` also keeps ", so nothing breaks", which the register edit cut from its twin. Found by `stock-address` (#364).
  Placement: on touch `src/lib/admin/RenameDialog.svelte`.
- [ ] **#715** Tie the rename input to its hint `#bug` `#cairn-cms` *(2026-12-11)*
  The rename input has no `aria-describedby`, so a screen reader doesn't hear the resulting address on focus. Found by `stock-address` (#364).
  Placement: on touch `src/lib/admin/RenameDialog.svelte`.
- [ ] **#716** Stop a linked engine install from answering 500 for a stock loader's redirect or 404 `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-11)*
  A `file:`- or `link:`-installed engine can resolve a second copy of `@sveltejs/kit`, whose `redirect` and `HttpError` the site's Kit doesn't recognize. The showcase and the `vite.config.ts` that `siteFiles` generates set `resolve.dedupe: ['@sveltejs/kit']`, and a site that writes its own config may not. The public loaders build their 404 from a dynamic Kit import (`src/lib/delivery/public-routes.ts` `notFound`). Found by `stock-entry` (#365) and `stock-move-content` (#369).
  Placement: on touch `src/lib/delivery/public-routes.ts`.
- [ ] **#717** Strip `paths.base` before a public loader looks up an entry `#bug` `#cairn-cms` *(2026-12-11)*
  The public loaders look up `event.url.pathname`, which includes `paths.base`, so a site under a base path would answer 404 for every entry. Predates round `stock`. Found by `stock-entry` (#365).
  Placement: on touch `src/lib/delivery/public-routes.ts`.
- [ ] **#718** Give `conceptEntryLoad` the `references` a theme's article view reads `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-11)*
  `conceptEntryLoad` returns the engine's `EntryData`. Waymark's `ArticleView` reads `references`, which `withReferences` adds for the catch-all, so a custom route can't use the view as is. Found by `stock-entry` (#365).
  Placement: on touch `src/lib/stock/concept-entry.ts`.
- [ ] **#719** Type the stock loaders' data by the site's concepts `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-11)*
  Stock data is the untyped `EntryData`, so a theme's `ArticleView` props no longer type frontmatter by concept. Making the stock types generic over the site would restore that, a public type change. Found by `stock-loader` (#368) and `stock-move-content` (#369).
  Placement: on touch `src/lib/stock/entry-data.ts`.
- [ ] **#720** Point `cairn audit`'s default theme roots at what a new site has `#improvement` `#cairn-cms` *(2026-12-11)*
  `DEFAULT_THEME_ROOTS` (`src/lib/audit/config.ts:51`) names `src/chassis/tokens.css`. That is right for a site with its own chassis copy, and a site built on the stock sheet has no such file. Found by `stock-move-render` (#367).
  Placement: on touch `src/lib/audit/config.ts`.
- [ ] **#722** Compose the stock home head through the engine's page head `#improvement` `#cairn-cms` *(2026-12-11)*
  `src/lib/stock/home.ts` builds the home page's head by hand, apart from the engine's page-head composition, so the two can drift. Found by `stock-loader` (#368).
  Placement: on touch `src/lib/stock/home.ts`.
- [ ] **#723** Read the home page's address from its entry, not a `/home` literal `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-11)*
  `hasHomePage` now answers for every route (#590), and `/home` is still written out in `src/lib/stock/{home,entry,sitemap}.ts`. A site that changes the pages permalink needs all three to follow. Found by the round `stock` closeout.
  Placement: on touch `src/lib/stock/home.ts`.
- [ ] **#724** Count a renamed stock re-export as a use in `check:self-use` `#improvement` `#cairn-cms` `#tooling` *(2026-12-11)*
  `check-self-use.mjs` reads `export { x as load } from '@glw907/cairn-cms/stock/...'` as no use, so each stock loader needs an allowlist row with the same reason. Found by `stock-move-content` (#369) and `stock-move-endpoints` (#371).
  Placement: on touch `scripts/checks/check-self-use.mjs`.
- [ ] **#726** Send `cache-control: no-cache` when the catalog reference check reads a demo `#bug` `#cairn-cms` `#tooling` *(2026-12-11)*
  `read` in `scripts/catalog/reference-check.mjs` sends no `cache-control`, though `publish.mjs:104` does, so it can read an edge-cached demo page and fail the CI `publish` job seconds after a good deploy. A rerun passes. Found by `stock-theme` (#370).
  Placement: on touch `scripts/catalog/reference-check.mjs`.
- [ ] **#727** Simplify the surface check's handling of theme views `#improvement` `#cairn-cms` `#tooling` *(2026-12-11)*
  `check:surface` keeps one leak record per published view, and its one-path rule skips `default` by name. Both work and could be one rule. Found by `stock-theme` (#370).
  Placement: on touch `scripts/checks/check-surface.mjs`.
- [ ] **#729** Validate the sign-up demo's `remove` id and `create` email `#bug` `#cairn-cms` `#security` *(2026-12-11)*
  `examples/showcase/src/lib/signups.server.ts` checks only that `create`'s email is non-empty, and passes `remove`'s `Number(form.get('id'))` to the query unchecked. Found by `stock-move-endpoints` (#371).
  Placement: on touch `examples/showcase/src/lib/signups.server.ts`.
- [ ] **#731** Keep the showcase's fixture routes from writing audit rows when deployed `#improvement` `#cairn-cms` *(2026-12-11)*
  The fixture routes under `examples/showcase/src/routes/test/` write audit rows in a deployed showcase. Informational. Found by `stock-move-endpoints` (#371).
  Placement: on touch `examples/showcase/src/routes/test/`.
- [ ] **#732** Stop hand-kept script counts and `full` slots from colliding across branches `#improvement` `#cairn-cms` `#tooling` *(2026-12-11)*
  Two branches that each add a check edit the same count and the same numbered `full` slot in `scripts/checks/registry.mjs`, so the second to merge conflicts or passes with a wrong count. Found by `stock-move-endpoints` (#371).
  Placement: on touch `scripts/checks/registry.mjs`.
- [ ] **#733** Run `check:shipped-source` in CI `#improvement` `#cairn-cms` `#tooling` *(2026-12-11)*
  The check sits only in the `full` group (`scripts/checks/registry.mjs`), and no workflow runs it. It is what reads every stock and theme declaration map in the packed tarball, because `check:package` passes a wildcard export when any one file matches. Found by the round `stock` closeout, from `stock-frame` (#366) and `stock-loader` (#368).
  Placement: on touch `.github/workflows/test.yml`.
- [ ] **#630** Refuse value imports of `sveltekit/auth-routes` from admin components `#improvement` `#cairn-cms` `#tooling` *(2026-12-03)*
  Pull request 296 folded `auth-error-codes.ts` into `src/lib/sveltekit/auth-routes.ts`. No component imports it as a value today, but nothing stops one, which would pull that module's server graph into the client bundle. Fix: a check or lint rule over `src/lib/admin/**`. Found by pull request 296's security review.
  Placement: on touch `eslint.config.js`.
- [ ] **#785** Let `MediaHeroField`'s backdrop use `AdminDialog`'s `backdrop` prop `#improvement` `#cairn-cms` *(2026-12-18)*
  `MediaHeroField.svelte:612` keeps a hand-written backdrop button. It could pass `backdrop` now that `AdminDialog` renders its own as a `div`, but that might move pixels in the `hero-picker` baseline, so the change needs a pixel read. Found by `flakes-sidebar` (#427).
  Placement: on touch `src/lib/admin/MediaHeroField.svelte`.
- [ ] **#786** Stop `AdminDialog`'s backdrop closing a dialog while `holdOpen` is set `#bug` `#cairn-cms` *(2026-12-18)*
  The backdrop button calls `close()` even when `holdOpen` is set. No caller sets both today, so nothing breaks, and the first one that does gets a dialog its own code meant to keep open. Found by `flakes-sidebar` (#427).
  Placement: on touch `src/lib/admin/AdminDialog.svelte`.

## Unplaced

Swept first. Each sweep places these items or drops them.

- [ ] **#952** Hide a server error's text in the Survey and Waymark error pages `#bug` `#cairn-cms` `#initiative:theme-garden` *(2027-01-02)*
  `src/lib/themes/survey/Error.svelte:62` and `src/lib/themes/waymark/Error.svelte:47` print `page.error.message` for a 5xx. Under a site `handleError` that returns raw messages, a visitor reads them. Pennant prints "Try again later." instead. A change under `src/lib/themes/**` publishes on merge. #736 covers the rest of Waymark's wording. Found while designing `beta-fixes`.
  Placement: unplaced.
- [ ] **#953** Stop a save at an empty required group or list in the browser `#improvement` `#cairn-cms` *(2027-01-02)*
  Only the server refuses one (`src/lib/content/fieldset.ts:166`), so the editor hears of it after the post. Pull request 564 added the browser check for images and references through `data-cairn-required`. Found while designing `beta-fixes`.
  Placement: unplaced.
- [ ] **#954** Keep a Content-Security-Policy that a site sets for its admin pages `#bug` `#cairn-cms` *(2027-01-02)*
  `applySecurityHeaders` (`src/lib/sveltekit/admin-response.ts:42`) calls `headers.set`, which replaces the site's policy with cairn's. Sending cairn's as a second header would keep both. Found by pull request 550.
  Placement: unplaced.
- [ ] **#955** Send the admin security headers from the dev backend `#improvement` `#cairn-cms` *(2027-01-02)*
  `packages/cairn-cms-dev/src/handle.ts` sets none of them, so end-to-end tests run without the policy a deployed site has, and a screen the policy breaks passes. Found by pull request 550.
  Placement: unplaced.
- [ ] **#956** Post body edits when JavaScript is off `#bug` `#cairn-cms` *(2027-01-02)*
  The fallback text box at `src/lib/admin/MarkdownEditor.svelte:1220` has no `name`, and the hidden input above it holds the text as loaded. A save without JavaScript keeps the old body and says nothing. Found by pull request 554.
  Placement: unplaced.
- [ ] **#957** Keep the edits when GitHub fails during a save without JavaScript `#bug` `#cairn-cms` *(2027-01-02)*
  Pull request 554 keeps them for a refused save. Other GitHub failures still throw, so the typed fields are lost. Publishing an existing entry with no draft branch also loses them when the default branch is missing, because the reload answers 404 (`src/lib/sveltekit/content-routes-entry-read.ts:383`). Found by pull request 554.
  Placement: unplaced.
- [ ] **#959** Keep the edit page's error box in view `#bug` `#cairn-cms` *(2027-01-02)*
  On a narrow screen, or far down a long entry, the box that names the empty required field can be covered or off screen. The editor sees only the red mark on the button. Found by pull request 564.
  Placement: unplaced.
- [ ] **#960** Keep a refused field marked until that field changes `#bug` `#cairn-cms` *(2027-01-02)*
  After a server refusal, changing an unrelated image, reference, or row clears the button's red mark. `settleButton` (`src/lib/admin/edit-submit.svelte.ts:292`) returns early only when the browser's check set the mark. Found by pull request 564.
  Placement: unplaced.
- [ ] **#961** Return keyboard focus after an image is chosen `#bug` `#cairn-cms` *(2027-01-02)*
  `confirm` in `src/lib/admin/MediaHeroField.svelte:259` closes the dialog and focus falls to the page, so a keyboard user starts again from the top. Found by pull request 564.
  Placement: unplaced.
- [ ] **#962** Read a single reference's chosen entry to a screen reader `#bug` `#cairn-cms` *(2027-01-02)*
  The button at `src/lib/admin/ReferenceField.svelte:119` has an `aria-label` of the field's name, which replaces the chosen entry's title. Found by pull request 564.
  Placement: unplaced.
- [ ] **#963** Mark a required image or reference before the save `#improvement` `#cairn-cms` *(2027-01-02)*
  Nothing on the field says it is required, so the editor learns it when Save stops. Found by pull request 564.
  Placement: unplaced.
- [ ] **#964** Stop teaching a 5xx message that the admin hides `#improvement` `#cairn-cms` *(2027-01-02)*
  `examples/showcase/src/lib/signups.server.ts:39` and the sample at `skills/cairn-building-admin-screens/references/custom-screen.md:62` throw `error(500, 'This screen is not configured.')`. Since pull request 565 the admin error page hides 5xx text, so a developer who copies the sample expects words nobody sees. Found by pull request 565.
  Placement: unplaced.
- [ ] **#922** Keep a draft that changes while its entry is deleted or renamed `#bug` `#cairn-cms` *(2027-01-02)*
  `deleteEntry` removes the draft branch with no check of its head (`src/lib/sveltekit/content-routes-entry-destructive.ts:348,375`), so a draft saved during the delete is lost. Rename looks for a draft only at its start, so one opened during the rename keeps the old id. Read in the code, not reproduced. Found by pull request 545.
  Placement: unplaced.
- [ ] **#923** Refuse a delete when a draft's file can't be found `#bug` `#cairn-cms` *(2027-01-02)*
  `src/lib/content/cross-branch-index.ts:114` reads a 404 from GitHub as a draft with no references, in `strict` mode too. If GitHub is late to show a new branch, a delete goes ahead and leaves that draft with a broken link. Found by pull request 545.
  Placement: unplaced.
- [ ] **#924** Let an entry that refers to itself be deleted, and keep the refusal on screen `#bug` `#cairn-cms` *(2027-01-02)*
  `deleteEntry` (`src/lib/sveltekit/content-routes-entry-destructive.ts:304`) counts the entry's own references, so an entry that links to itself can't be deleted until the link is taken out. Separately, a failed create replaces `form`, so the delete refusal in `src/lib/admin/ConceptList.svelte:54` disappears. Found by pull request 545.
  Placement: unplaced.
- [ ] **#927** Stop two `--apply` runs in one folder `#bug` `#cairn-cms` *(2027-01-02)*
  No lock guards `cairn new --apply`, so two runs at once can delete each other's deploy token (`src/lib/cli/setup/steps-deploy.ts:113`) or ask the owner for two GitHub apps. An agent whose first call timed out while still running can start the second. Found by pull request 555.
  Placement: unplaced.
- [ ] **#935** Fix the first admin page of a freshly started example site `#bug` `#cairn-cms` *(2027-01-02)*
  On a fresh start, the first admin page of `examples/showcase` can answer 500 with `lifecycle_outside_component`, and the server prints a harmless error about `$app/tsconfig`. The local tutorial starts there, so it can be the first thing a new person sees. Not reproduced since. Found by pull request 561.
  Placement: unplaced.
- [ ] **#936** Show the example site's typeface in the admin preview `#bug` `#cairn-cms` *(2027-01-02)*
  The preview of `examples/showcase` was seen with body text in a fallback typeface where the public page uses Source Sans 3, so the preview doesn't match the page. Check the cause first. Found by pull request 561.
  Placement: unplaced.
- [ ] **#940** Find out whether setup's first lookup can hide the new address `#bug` `#cairn-cms` `#initiative:cairn-setup` *(2027-01-02)*
  Setup can ask `1.1.1.1` for the site's address before the record exists. The "no such name" answer can then be kept for 30 minutes, longer than the 10 minutes the first sign-in link lasts. Nothing has reproduced it, so reproduce it before any change (P5). Found by pull request 573.
  Placement: unplaced.
- [ ] **#917** Clear the `ws` Dependabot alerts `#bug` `#cairn-setup` *(2026-12-30)*
  Three high alerts opened on 2026-12-30: `ws` below 8.23.2 can be crashed by a crafted frame. The root lockfile
  holds 8.23.1 through `@vitest/browser` and `miniflare`, both test and build tools, and `examples/showcase`
  has its own copy. Goes through `standards:dependency-upgrade`.
  Placement: unplaced.
- [ ] **#911** Setup accepts an extra certificate authority from the shell `#improvement` `#cairn-setup` *(2026-12-30)*
  `src/lib/cli/setup/http.ts:78` refuses a shell with `NODE_TLS_REJECT_UNAUTHORIZED=0` but not one with
  `NODE_EXTRA_CA_CERTS`. Someone who controls that variable and the network path could pose as GitHub and read
  a token. Found in #529.
  Placement: unplaced.
- [ ] **#914** Check whether Cloudflare can now limit the deploy token to one Worker `#improvement` `#cairn-setup` *(2026-12-30)*
  `cloudflare/token.ts`, `term/review.ts`, and decision 0033 say it can't, after Cloudflare refused such a
  policy. #540 found that Cloudflare now lists a role for it. Not tested.
  Placement: unplaced.
- [ ] **#915** Signing out with `cf auth delete` may leave the grant active `#improvement` `#cairn-setup` *(2026-12-30)*
  Setup and `docs/admin/credentials.md` tell the owner to run `npx cf auth delete cairn-setup`. Reading cf's
  source suggests the grant can stay active at Cloudflare. Not run. Found in #540.
  Placement: unplaced.
- [ ] **#907** Setup says a wait can take 30 minutes longer, and the wait ends at 15 `#bug` `#cairn-cms` *(2026-12-30)*
  `src/lib/cli/setup/steps-deploy.ts:103` promises up to 30 more minutes. `waitForHttps` (`src/lib/cli/setup/https-wait.ts:174,193`) fails with `setup.https-timeout` after 15, so an owner who waits as told sees a failure. Found by pull request 539.
  Placement: unplaced.

- [ ] **#908** The supplied-token check misses rights that later setup steps use `#bug` `#cairn-cms` *(2026-12-30)*
  `checkSuppliedToken` (`src/lib/cli/setup/cloudflare/session.ts:243`) doesn't test every permission setup uses later. A token that passes can fail partway through a run, after setup has created parts. Found by pull request 539.
  Placement: unplaced.

- [ ] **#909** Setup takes a public repository without saying so `#improvement` `#cairn-cms` *(2026-12-30)*
  Setup accepts a public repository with no notice, so an owner can publish the site's source without meaning to. The missing-repository screen also doesn't say that setup removed the App's install. Found by pull request 525.
  Placement: unplaced.

- [ ] **#910** The scripted gate run waits for a setup sentence that no longer exists `#bug` `#cairn-cms` *(2026-12-30)*
  `scripts/gate/scripted.mjs:144` matches `Shown at the top of every page`, which no file under `src/lib` prints since the wording change. A scripted run stalls at the site-name question. Found by the setup-live chain.
  Placement: unplaced.
- [ ] **#885** Fix three accessibility gaps in the admin toolkit `#bug` `#cairn-cms` *(2026-12-26)*
  The scrolling region in `AdminTable.svelte` can't take keyboard focus and has no name. `Pagination.svelte:103` shows the current page by color alone. The toolbar select and facet edges in `ListToolbar.svelte` measure about 1.2:1 against the 3:1 floor, and a unit test pins those numbers until the edges are fixed or ruled an exception.
  Placement: unplaced.
- [ ] **#886** Return the real status when an admin load fails `#bug` `#cairn-cms` *(2026-12-26)*
  While `pendingEntries` streams (`src/lib/sveltekit/content-routes-shell.ts:158,242`), an error page is sent with status 200 (sveltejs/kit#12987).
  Placement: unplaced.
- [ ] **#887** Stop the dev backend replacing a site's `APP_DB` and media `#bug` `#cairn-cms` *(2026-12-26)*
  `packages/cairn-cms-dev/src/handle.ts:229-230` puts its doubles over the site's bindings: `APP_DB` on admin routes, `MEDIA_BUCKET` on admin, media, and preview routes. A site's admin screens can't read its local data, and its seeded images don't load. The old roadmap records a ruling to keep the in-memory media double, so read it first (`e7beda8b7:ROADMAP.md`).
  Placement: unplaced.
- [ ] **#888** Build a Worker that imports each server-only entry point `#improvement` `#cairn-cms` `#tooling` *(2026-12-26)*
  The showcase imports neither `/auth-crypto` nor `/cloudflare`, so no Workers build covers them. Also check that `sideEffects` in `package.json` matches every `dist/**/browser.js` stub.
  Placement: unplaced.
- [ ] **#889** Close three gaps in `cairn audit` `#bug` `#cairn-cms` *(2026-12-26)*
  It takes no path (`src/lib/cli/commands/audit.ts:17`). `radius-scale` passes `rounded-full` side forms on a badge. The generated config names `dist/admin/cairn-admin.css` (`src/lib/scaffold/generated.ts:223`). Check too whether it misses class names held in `.ts` files.
  Placement: unplaced.
- [ ] **#890** Make the visual suite catch small shifts and run the same everywhere `#improvement` `#cairn-cms` `#tooling` *(2026-12-26)*
  `maxDiffPixels: 120` passes a 1.5-pixel shift on an icon, and the drawer cases allow 1000. The CI regeneration skips a baseline that still passes, so it can go stale. Local Chromium also differs from the runner's. Changing the number moves every baseline at once.
  Placement: unplaced.
- [ ] **#891** Limit the length of the `?title=` a new entry opens with `#bug` `#cairn-cms` *(2026-12-26)*
  `src/lib/sveltekit/content-routes-entry-read.ts:391` takes any length.
  Placement: unplaced.
- [ ] **#892** Make `/healthz` check that the App can reach the repository `#improvement` `#cairn-cms` *(2026-12-26)*
  It checks the signing key only, so a site whose App was never installed on its repository reports healthy while every save fails. Weigh it with #735.
  Placement: unplaced.
- [ ] **#893** Refuse to delete an entry that an open draft links to in its body `#bug` `#cairn-cms` *(2026-12-26)*
  The delete check covers reference fields across every branch, and body links on the main branch only.
  Placement: unplaced.
- [ ] **#894** Let an owner restrict the media purge alone `#feature` `#cairn-cms` *(2026-12-26)*
  The purge shares the `media` permission with uploads and edits (`mediaOrphanPurgeAction`, `src/lib/sveltekit/content-routes-media-delete.ts:417`). Editors keep it by default (Geoff, 2026-09-29).
  Placement: unplaced.
- [ ] **#895** Work through what is left of the ambient-defaults audit `#improvement` `#cairn-cms` *(2026-12-26)*
  `html_handling`, minimum TLS, a DMARC and SPF check, headers on guard redirects, and the prerender and charset checks. The list is the [2026-08-03 report](https://github.com/glw907/cairn-cms/blob/pre-agent-first/docs/internal/record/2026-08-03-ambient-defaults-audit.md). Check each against today's code first.
  Placement: unplaced.
- [ ] **#898** Clear the leftovers of the August setup spikes `#chore` `#cairn-cms` `#security` *(2026-12-26)*
  The old roadmap listed these as Geoff's hand steps, and nobody has checked which are done: delete the scratch GitHub Apps `cairn-t4b-live-03cd31`, `cairn-t5-scratch`, and `cairn-cairn-capture-scratch`; revoke the T4c spike token and three Cloudflare tokens named for `create-cairn-site`; confirm Workers Paid; and fix 907.life's push-to-deploy.
  Placement: unplaced.
- [ ] **#899** Teach a theme builder to give a daisyUI site its own identity `#docs` `#cairn-cms` *(2026-12-26)*
  Geoff, 2026-09-24: a short section on theming a site so that it doesn't read as stock daisyUI, linking to daisyUI's theme docs. It was meant for the designer's theme guide, which the packaged skills now cover.
  Placement: unplaced.
- [ ] **#900** Check the gate's leftover cost and coverage gaps `#improvement` `#cairn-cms` `#tooling` *(2026-12-26)*
  Filed 2026-10-08 to 2026-10-10 and not rechecked in full: select node tests with `vitest --changed`, build `dist` once per gate and once in CI, and keep a package README from running the component project. Two are still in the code: `gate-tier.mjs --pin` returns before `--class` applies (`scripts/checks/gate-tier.mjs:538`), so a pinned `auth-data` task drops the sign-in browser tests, and `.github/actions/` is missing from the `protected` list in `gate-table.json`.
  Placement: unplaced.
- [ ] **#849** Find why `scripts/catalog/archive.test.mjs` sometimes never exits `#bug` `#cairn-cms` `#tooling` *(2026-12-26)*
  Its tests pass, but the process stays open, and the `theme-catalog` job of `test.yml` stops at its 600-second limit. It turned the job red on pull requests 491 and 495 and on `main` at `50360337d`, and passed when run again. The cause isn't known. Found by pull request 491.
  Placement: unplaced.
- [ ] **#830** Nest a block inside an alert on a conformance page `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-12-23)*
  No page does, so no frame would catch an unsized nested icon again. Found by `survey-directives` (#466).
  Placement: unplaced.
- [ ] **#831** Fix two contrast and color-alone faults in the Survey design system `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-23)*
  In `glw907/survey`, muted text over a light contour line reads 4.46, under 4.5, and `DESIGN.md` relies on an alert's heading color to carry meaning. Found by `survey-grade` (#468).
  Placement: unplaced.
- [ ] **#832** Work through the open findings of Survey's grading `#bug` `#cairn-cms` `#initiative:theme-garden` *(2026-12-23)*
  Caution and note alerts differ only by color (WCAG 1.4.1; the approved look keeps it); alert titles are always `h2`; related links read as plain text until hover; the error title gives only the status; a static banner has `role="status"`; a site's replaced glyph is ignored in callouts and video; "Archive" counts only the page in view; `/archive/1` beside a `home` page lacks description and canonical link; a reference to a kind with no public pages links to a 404. Several hold for Waymark too. Found by `survey-grade` (#468).
  Placement: unplaced.
- [ ] **#817** Drop the theme header's unused styles from a site that takes over `SiteHeader` `#improvement` `#cairn-cms` *(2026-12-23)*
  Each theme's `Layout.svelte` and `Error.svelte` import the theme's own header statically, so a site that takes over `SiteHeader` ships both headers' styles. On the showcase, 1,303 bytes of chrome CSS become 2,100. Found by `take-over-part` (#457).
  Placement: unplaced.
- [ ] **#804** Close the eval runner's `cf` deny list against forms that command text cannot match `#improvement` `#cairn-cms` `#tooling` *(2026-12-21)*
  `DENIED_TOOLS` in `.claude/skills/cairn-writing-docs/evals/run.mjs` matches command text, so a script or `package.json` entry a session adds can still call `cf`, as can `npm x cf`, `pnpm cf`, `yarn cf`, `env cf`, `time cf`, an env-prefixed call such as `CF_SEND_TELEMETRY=false cf ...`, a pipe or `||` before `cf`, and a subshell or newline-joined `cf`, with the workstation login in HOME. Sessions carry no Cloudflare token, so the reach is the login alone. `cf` is a devDependency of every made site, so `node_modules/.bin` reaches it whatever PATH holds. A closing fix hides the login instead: run the session's shell with HOME and the XDG config folders pointed at a folder with no cf credentials, while keeping the claude login reachable (`loginEnv`, `run.mjs`), which no glob needs. Found in task cf-evals (PR #449), review of `6e52e59cf`.
  Placement: unplaced
- [ ] **#794** Keep a local `.dev.vars` from overriding the e2e and lab switches `#improvement` `#cairn-cms` `#tooling` *(2026-12-19)* *(swept 2026-12-20)*
  Under `vite preview`, miniflare reads `.dev.vars.production` or `.dev.vars` in place of the process environment, so a showcase that holds one drops the `CAIRN_DEV_BACKEND`, `CAIRN_DEV_CONTENT`, and `PUBLIC_ORIGIN` the e2e and lab commands supply, and a `.dev.vars` naming `CAIRN_DEV_BACKEND=1` turns the dev backend on in every flagged preview. The comments in `examples/showcase/cloudflare.config.ts` and `scripts/lab/made-site.mjs` say the process environment fills them. Have the serve commands refuse to start beside a `.dev.vars*` file, or point the plugin's env folder at an empty one. Found by `cf-switch` (#442).
  Placement: unplaced
- [ ] **#795** Harden the preview copies and serves the e2e suite makes `#improvement` `#cairn-cms` `#tooling` *(2026-12-19)* *(swept 2026-12-20)*
  `examples/showcase/e2e/pennant-copy.mjs` copies `.dev.vars*`, `.env*`, `*.pem`, and `*.b64` into fixed `/tmp/cairn-*-showcase-<port>` folders, and every preview serves the Vite plugin's local explorer (`/cdn-cgi/local/explorer`, read and write on local D1 and R2) unless `X_LOCAL_EXPLORER=false`. Everything binds loopback today. Skip the secret files, make the folders with `mkdtempSync`, and set `X_LOCAL_EXPLORER=false` in the e2e, lab, and smoke serves. Found by `cf-switch` (#442).
  Placement: unplaced
- [ ] **#796** Decide how a made site's config names its custom domain `#improvement` `#cairn-cms` *(2026-12-19)* *(swept 2026-12-20)*
  `cloudflareConfig` writes `workersDev: false` when the record's origin is the site's own domain, and declares no `domains`, so the Worker's one address is the domain setup attaches. A failed domain step, or a site moved to its own domain after setup, leaves no address or a stale `workers.dev` one. Either write `domains: [host]` so `cf deploy` keeps the domain, or have the site's `record.test.ts` assert the pair. The generated deploy workflow also runs `npx cf` with the token, which falls back to a registry download if `cf` is missing; `npx --no-install` closes it. Found by `cf-switch` (#442).
  Placement: unplaced
- [ ] **#771** Make the workstation's Vale run agree with CI's on spelling `#bug` `#cairn-cms` `#tooling` *(2026-12-17)*
  On pull request 408, `npm run check:vale` on the workstation passed "scaffolded" in `examples/showcase/README.md` at `b533098`, and CI's Vale rejected it. A prose change that passes locally can fail CI. Find whether the Vale version, the synced styles, or the vocabulary differ. Found by pull request 408.
  Placement: unplaced.
- [ ] **#764** Refuse a production build that carries `VITE_CAIRN_E2E=1` `#bug` `#cairn-cms` *(2026-12-16)*
  A committed `.env` holding `VITE_CAIRN_E2E=1` turns the dev define on in a production build, which folds the dev backend into the deployed bundle. The fold check proves the default build only. Found by pull request 403.
  Placement: unplaced.
- [ ] **#629** Check whether a public preview's links can reveal another draft `#bug` `#cairn-cms` *(2026-12-03)*
  The preview's link targets include draft manifest rows, carried over unchanged through pull request 296. Whether `manifestLinkResolver` can then show another draft's title or permalink to a preview-link holder is untraced. Found by pull request 296's security review.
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
- [ ] **#610** Measure a faster `test:theme` and `check:theme` `#improvement` `#cairn-cms` `#tooling` *(2026-12-01)* *(swept 2026-12-23)*
  On the slowest CI runner measured, `npm run test:theme` took 18.6 minutes and `npm run check:theme -- --catalog` projects 17.7 (`docs/internal/plans/2026-12-01-ci-split-research.md`). The CI split gave each its own job, so neither is near a cap today, but each job's time grows with the theme catalog. Profile both scripts on a slow runner and measure a faster form, such as one shared showcase build per run or checking only the themes a change touched. Filed by the CI split spec (`docs/internal/plans/2026-12-01-ci-split-spec.md`).
  Placement: unplaced.
- [ ] **#599** Move the baseline entries the audit ruled a keep to `knip.jsonc` rules `#improvement` `#cairn-cms` `#tooling` *(2026-11-30)*
  Decision record 0001 (`docs/decisions/0001-dead-internal-code-check.md:18`) says a finding the audit rules a keep moves from `scripts/checks/dead-code-baseline.json` to a `knip.jsonc` rule that states its reason. The audit ruled 89 baseline entries a keep (`docs/internal/record/2026-11-29-cleanup-audit.md:18`). Each carries the round `none` in the ledger, so no round's spec moves them. The nine on `src/lib/audit/index.ts` went stale when pull request 292 removed that barrel and were deleted, with nothing new in their place, so 80 remained of the file's 81 entries then. The baseline holds 74 entries now: `src/lib/guidance/install.ts` holds 11, `src/lib/audit/config.ts` 9, and `src/lib/vite/internal.ts` 6. Filed by the delete spec.
  Placement: unplaced.
- [ ] **#487** An editor can't start a new entry from an existing one, so a recurring item is retyped each time `#feature` `#cairn-cms` *(2026-11-14)* *(swept 2026-11-14)*
  The create dialog starts every entry empty. `createAction` validates the slug and redirects to the edit page with `title` and `date` in the query, and `editLoad`'s new-entry branch seeds the form from those two alone (`src/lib/sveltekit/content-routes-entry-read.ts`, about lines 239 to 336). A club that runs the same forty events each season, or a site with a standing post format, retypes every field; the sailing club built a copy tool for it (`aksailingclub-org/migrations/asc-club/0035_event_series`). Shape from the 2026-11-14 scope read, which accepted it as an engine item for any content kind: a "Duplicate" control opens the create dialog with a hidden `from=<id>` in the same concept, `createAction` passes `from` on in its redirect, and the new-entry branch seeds frontmatter and body from that entry. Nothing commits until the editor saves. Open for Geoff: where the control sits (the entry's menu on the edit page, the list row, or both). Found while designing the events round, which doesn't need it: repeat rules cover most of the chore.
  Placement: unplaced.
- [ ] **#373** Record the cause of the `media-insert` chip pair `#bug` `#cairn-cms` `#tooling` *(2026-11-07)* *(swept 2026-11-15)*
  `examples/showcase/e2e/media-insert.spec.ts:22` (the insert UI test) timed out at attempt 1 on PR #200 and passed on the rerun, and `media-pass-b.spec.ts:86` (the alt-propagation round trip) also retried once, three weeks apart. The first guess, the upload decode or the placeholder resolve, fits only those two. Nine of eleven later `media-insert` failures were the popover never opening before hydration, which pull request 423 fixed with a hydration wait and an editor-mount wait. The same pull request notes that its editor-mount wait fixes the chip failure the research had listed as unproven, so a new red here has another cause. Keep it as the record of the pair. Source: rc.4 release retro, PR #200 e2e runs.
  Placement: unplaced.
- [ ] **#329** Say which skill owns an edit to the packaged skills under `skills/` `#improvement` `#docs-process` *(2026-11-02)* *(swept 2026-12-20)*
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
- [ ] **#291** Regenerate a new baseline in any spec, not only three `#improvement` `#cairn-cms` *(2026-11-02)* *(swept 2026-11-13)*
  `.github/workflows/e2e.yml:153` regenerates baselines by naming `admin-visual.spec.ts`, `site-visual.spec.ts`, and `pennant-visual.spec.ts`, and `:164` stages only their three snapshot directories. A baseline added in any other spec never regenerates, and its first CI run fails with no retry. The `p2-p4` pass kept every new image in `admin-visual.spec.ts` for that reason. Found by the `p2-p4` plan.
  Placement: unplaced.
- [ ] **#211** Measure tidy's latency on real entries against the deadline and the cap `#improvement` `#cairn-cms` `#initiative:shared-standards` *(2026-11-01)* *(swept 2026-11-13)*
  `DEFAULT_TIDY_TIMEOUT_MS` is 30s (`src/lib/sveltekit/content-routes-context.ts`) and `MAX_TIDY_CHARS` is 24,000 (`src/lib/sveltekit/content-routes-tidy.ts`). The only record is one run per model with a stand-in prompt: at 12,935 characters, `claude-sonnet-5-5` took 20.6s and `claude-sonnet-5` took 40.1s. If a real proofread near the cap passes the deadline, an editor gets a timeout on text the cap allowed, and the retryable 502's "try again" copy will fail the same way. Measure real entries, then keep or change either number and correct both doc comments. Found by PR #177, whose planned proofread was set aside.
  Placement: unplaced.
- [ ] **#378** Decide whether the table's scroll cue takes the `--cairn-scroll-cue` off switch `#improvement` `#cairn-cms` `#initiative:theme-garden` *(2026-11-07)* *(swept 2026-11-15)*
  c91303d9b added `--cairn-eyebrow-case` and `--cairn-scroll-cue` (`src/lib/stock/tokens.css:92-93`), but the scroll-cue role drives only the code block (`src/lib/stock/prose.css:250`). `.prose .table-scroll` still hard-codes its gradient (`prose.css:364-370`), and `skills/cairn-styling-public-pages/references/prose-tables-and-figures.md:18` says the role never drives it. A gradient-free theme therefore still has to override the table's cue with an unlayered rule. Decide whether the table reads the role, or takes its own role, or whether the exclusion is deliberate, and close this either way. Source: builder A, item 9.
  Placement: unplaced.
- [ ] **#191** Harden the eval harness's session sandbox further `#improvement` `#cairn-cms` `#initiative:shared-standards` *(2026-11-01)* *(swept 2026-11-13)*
  The session sandbox's read-only filters in `ALLOWED_TOOLS` still allow writes or execution through flags, so `DENIED_TOOLS` is advisory and the fixture sandbox is the boundary. The judge-prompt fence and `cp -a` landed. The deny-list half was written and then reverted, because the live `claude -p` probe it needed was refused by the worktree guard. What remains: deny `sed *`, `*--output*` under `git diff`, `git show`, and `git log`, `*-O*` and `*--open-files-in-pager*` under `git grep`, `sort *-*o*`, and `git difftool*`, with the `git -C` forms, take `sed -n` out of the allow list, and probe each from a session outside a worktree guard. `*-O*` over-matches `git grep ...-Open...` and `sort *-*o*` over-matches `a-o.txt`; narrow them first.
  Placement: unplaced.
- [ ] **#657** Finish the media dialogs' rendering fixes `#bug` `#cairn-cms` *(2026-12-06)*
  `fixes-pixels` (#347) fixed "skipped. Each one", took the bulk delete's lists to `p-0`, and moved the orphan Purge to `btn btn-sm btn-error`. Still open: `MediaOrphanTools.svelte:306` and `:316` keep the 40px indent, the confirm Purge (`:386`) looks enabled while disabled, and the two Remove link buttons sit 1 to 2px apart. The Purge fix could not reach the spec's count of 0 for `bg-[var(--color-error)]`, since removing those three classes drops them from the shipped sheet. A follow-up task that may change the sheet carries it, with a changelog entry, an inventory update, and an edit to `CairnMediaLibrary.test.ts:1960`. Found by `editor-shots-media` (#314).
  Placement: unplaced.
- [ ] **#658** Close the two halves of the keyed-mount cleanup that no check shows `#improvement` `#cairn-cms` *(2026-12-06)*
  A hop during a save runs the old instance's submit callback after destroy (`EditPage.svelte:404`), and `bindEditorGrant`'s identity guard (`EditPage.svelte:686`) may be removable. The stale `{#key entryKey}` comments and the tidy doc comments are fixed (#342). Found by `editor-key` (#316).
  Placement: unplaced.
- [ ] **#674** Change the exemplar's delete-refusal sample to a sentence a screen says `#improvement` `#cairn-cms` *(2026-12-08)*
  `fixes-refusal` (#344) builds the delete refusal once, in `refusal.ts`, and corrected `content-model.md`. `skills/cairn-building-admin-screens/references/exemplar-kit.md:89-91` still shows "1 page now links to it.", a sample no screen says. Changing it needs a fixture edit and four regenerated `admin-theme-kit-*` baselines, so a pixel task carries it. Found by `editor-list` (#332).
  Placement: unplaced.
- [ ] **#692** Decide whether the confirm page should refuse plain http `#improvement` `#cairn-cms` `#security` *(2026-12-09)*
  An http-opened confirm link sends its token over the network in cleartext, and the confirm page carries the raw token in its HTML. The same-browser nonce check guards both, and #639 only took the token off the refusal page. It predates `fixes-token` (#340).
  Placement: unplaced.
- [ ] **#734** Keep site content out of the browser bundle when a component imports `stock/site` `#improvement` `#cairn-cms` `#security` *(2026-12-11)*
  `stock/site` globs every markdown body, drafts included, and nothing stops a `.svelte` component from importing it or a loader built on it. `./stock/*` has no server-only condition. Nothing does so today. One fix is for the Vite plugin to refuse `virtual:site-config` outside the server build. Draft media is separately readable by its hashed URL, which is by design. Severity Low. Found by `stock-move-content` (#369) and `stock-move-endpoints` (#371).
  Placement: unplaced.
- [ ] **#787** Bound every `node --test` row in the check registry `#improvement` `#cairn-cms` `#tooling` *(2026-12-18)*
  `test:catalog` now runs under `timeout 600`, and each card test under a 60-second timeout. The other `node --test` rows in `scripts/checks/registry.mjs` (`test:theme`, `test:emit`, and the rest) carry no run bound, so the same silent hang to a job's time limit stays possible there. A general form is a `timeoutMs` field that `run.mjs` passes on. Found by `flakes-catalog` (#426).
  Placement: unplaced.
- [ ] **#788** Replace GNU `timeout` in `npm run test:catalog` `#improvement` `#cairn-cms` `#tooling` *(2026-12-18)*
  `registry.mjs` runs `test:catalog` under `timeout 600`, which is GNU coreutils, so a contributor on stock macOS gets "command not found". CI and the workstation have it. A bound in `run.mjs` (see #787) removes the dependency. Found by `flakes-catalog` (#426).
  Placement: unplaced.
- [ ] **#789** Fix the edit page's inert window before hydration `#bug` `#cairn-cms` *(2026-12-18)*
  Between the server-rendered page and hydration, a keypress or click on the edit page lands on markup with no handler, so the editor's action is silently dropped. The e2e suite works around it with `clickWhenHydrated` and `awaitClickHandler`. A fix is a visible pending state or a disabled control until hydration, and it needs a design read, since it changes what an editor sees. Found by the flakes round (#419, #423).
  Placement: unplaced.
- [ ] **#790** Make the edit page's chunk-delay probe reach its captures `#improvement` `#cairn-cms` `#tooling` *(2026-12-18)*
  Under the 600 ms chunk delay, CodeMirror mounts at about 10.5 seconds, so the eight edit-page captures of `admin-visual.spec.ts` time out at the new 5-second `.cm-content` wait before their count check runs. A probe copy with that wait raised to 60 seconds passes all eight. The wait guard bars raising it in the spec, so the probe cannot prove the captures at `HEAD` as written. A fix is a probe-only wait or a lower delay for the editor chunks. Found by `flakes-sidebar` (#427).
  Placement: unplaced.
- [ ] **#791** Fix `viewer-interactive.test.mjs` if it reds a fourth time `#bug` `#cairn-cms` `#tooling` *(2026-12-18)*
  The test already waits through a dev server that can refuse or stall, with a 180-second read loop and an 800-second test timeout. Its three reds in 537 jobs fail inside Vite's module transport, and one local timeout was a loaded workstation (#375). A fix needs the viewer's server, outside the flakes round's evidence, so it waits for a fourth red. Found by the flakes research.
  Placement: unplaced.

## Won't do

- **#856** Publish the package under the unscoped name `cairn-cms` on beta day: the package keeps its scoped name, `@glw907/cairn-cms` (Geoff, 2026-12-28)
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
