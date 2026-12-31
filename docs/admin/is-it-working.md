# Check that your site works

The `cairn` command is being rebuilt inside the `@glw907/cairn-cms` package, and the commands on this page don't run until it ships.

The `cairn doctor` command checks a cairn site's configuration and prints a report of every check. When a check fails, the report also prints a link to the section of this page that explains the check. A reader who arrives from one result needs only the section its link names. `cairn doctor` reads the files in the site's folder, makes one request for the site's `robots.txt`, needs no credential, and changes nothing.

The following list routes you to the right page for each situation.

- If a `cairn doctor` check named a problem, the sections below cover it.
- If a build, a command, or the admin stopped with an error, read [Fix what the error message names](#fix-what-the-error-message-names).
- If a setup step failed, stopped, or was interrupted before the site went live, read [Recover a setup that stopped](./setup-recovery.md).
- If the site is live and doing something wrong, and no check names it, read [Troubleshoot a live site](./troubleshooting.md).

## Run the check

1. Open a terminal in the site's folder.
2. Run the check:

   ```
   cairn doctor
   ```

In a terminal, the report groups the checks under headings: failing checks first, each with its fix and link, then the checks that couldn't run, then any notes. The passing checks fold to one count line, such as `3 passing`, and the skipped ones to one line, such as `2 do not apply`, that names them. When the output goes to a pipe, a file, or a CI log, the report prints one line for each check instead, in the form that follows.

The following report comes from a run against the showcase site in cairn's repository. Every check passed.

```
PASS  Site record matches cloudflare.config.ts: cairn-site.json validates, and cloudflare.config.ts declares each binding cairn reads
PASS  Site config validates: src/site/site.config.yaml parses
PASS  Workers Logs keeps the logs: observability.enabled is true in cloudflare.config.ts
PASS  Framework dependencies meet the engine floors: @cloudflare/workers-types 5.20261202.1, @sveltejs/kit 3.4.1, svelte 5.59.2
PASS  SvelteKit's origin check is on: csrf.trustedOrigins is empty, so SvelteKit's origin check covers every route
PASS  No site-wide no-referrer policy: checked src/hooks.server.ts

6 passed, 0 failed, 0 skipped, 0 info, 0 unchecked
```

In this form, each line starts with one of five words:

- `PASS`: the check ran and the site is fine.
- `FAIL`: the check ran and found a problem. A blocker stops someone from signing in or the site from working. A warning is a real problem that blocks nobody today.
- `SKIP`: the check doesn't apply, usually because there was nothing local to read.
- `UNCHECKED`: the check applied but couldn't read the input it needed.
- `INFO`: the check couldn't see enough to answer, or it carries an advisory.

A terminal shows the same five results without the words. A `FAIL` check sits under `failing`, an `UNCHECKED` one under `could not run`, and an `INFO` one under `notes`. A `PASS` counts toward the `passing` line, and the skip line, which reads `1 does not apply` or `<n> do not apply`, names each `SKIP`. The rest of this page uses the five words for both forms.

A skip is neither a pass nor a failure. It means the check had nothing to examine. The Referrer-Policy check, for one, skips a site that has neither of the two files it reads, and its line says to check the policy by hand.

When a check fails, the report adds a block that names the problem and gives the link:

```
FAIL  Workers Logs has no sink: observability.enabled is not true in cloudflare.config.ts
[...]
Workers Logs has no sink failed.
  Why: observability.enabled is not true in cloudflare.config.ts, so the structured log records go nowhere and a runtime failure leaves nothing to read.
  Fix: Set worker.observability.enabled to true in cloudflare.config.ts, then re-deploy.
  Docs: https://cairn.pub/docs/admin/is-it-working#turn-on-observability

5 passed, 1 failed, 0 skipped, 0 info, 0 unchecked
```

The report names a check by its title and never by its condition id. This page files each check under its condition id, a name such as `config.bindings-missing`, because the id is how the rest of cairn's diagnostics refer to the same problem. A check's title changes with its result, so a passing line and a failing line word the same check differently. Each section heading names the remedy. The following table maps each title to its section.

A site that `cairn new` built starts with Workers Logs switched on and the `EMAIL`, `AUTH_DB`, and `MEDIA_BUCKET` bindings declared in its template, so the logging and bindings checks fail only after someone changes the site's configuration. The dependency check can still fail later as packages drift, with nothing customized.

Apart from fetching the public `robots.txt`, `cairn doctor` never runs the checks that need a deployed site or a credential, and neither does any other `cairn` command. The table in the next section says "No command" or "No `cairn` command" beside each of them.

Two other tools look at the live site. The first needs a Cloudflare sign-in, which `npx cf auth login` gives you.

- `npx cf observability tail --worker <worker>`, run from the site's folder, streams the site's log records while you reproduce a problem. Replace `<worker>` with `worker.name` from the site's `cloudflare.config.ts`. It shows nothing until [Workers Logs is on](#turn-on-observability).
- The site's `/healthz` page, at `https://<your-site>/healthz`, reports whether the site can sign with its GitHub App key. It contains `"ok":true` when it can. [Verify the new key](./rotate-the-github-app-key.md#verify-the-new-key) explains the rest of the answer.

Neither one reports on deploys. To see whether the latest deploy worked, [read its result on GitHub](./deploys.md#read-a-deploys-result).

## Find a check by its title

The following table maps each report title to its section and to the command that runs the check.

| Report title | Section | Checked by |
| --- | --- | --- |
| Always Use HTTPS | [Force HTTPS at the edge](#force-https-at-the-edge) | No command |
| Email sending domain | [Onboard the sending domain](#onboard-the-sending-domain) | No `cairn` command. `npx cf email-sending subdomains list` shows it |
| Worker bindings | [Deploy the Worker with its bindings](#deploy-the-worker-with-its-bindings) | No command. `cairn doctor` reports a missing binding as "Site record does not match the Cloudflare config" |
| Media bucket binding | [Declare the media bucket binding](#declare-the-media-bucket-binding) | `cairn doctor` |
| Workers Logs | [Turn on observability](#turn-on-observability) | `cairn doctor` |
| Trusted origins | [Keep SvelteKit's origin check on](#keep-sveltekits-origin-check-on) | `cairn doctor` |
| Site-wide Referrer-Policy | [Scope a site-wide no-referrer policy](#scope-a-site-wide-no-referrer-policy) | `cairn doctor` |
| PUBLIC_ORIGIN | [Set the public origin](#set-the-public-origin) | `cairn doctor` |
| Site config | [Validate the site config](#validate-the-site-config) | `cairn doctor` |
| Site record | [Validate the site record](#validate-the-site-record) | `cairn doctor` |
| Framework dependencies | [Meet the dependency floors](#meet-the-dependency-floors) | `cairn doctor` |
| AI posture | [Make the stated AI posture effective](#make-the-stated-ai-posture-effective) | `cairn doctor` |
| Guard role vocabulary | [Provision the auth store](#provision-the-auth-store) | No command |
| Auth store migrations | [Provision the auth store](#provision-the-auth-store) | No command |
| Sign-in database | [Provision the auth store](#provision-the-auth-store) | No command |
| Custom /admin mount | [Wire the admin mount](#wire-the-admin-mount) | `cairn doctor` |
| GitHub App | [Install the GitHub App](#install-the-github-app) | No command |

Three conditions never appear in a report, because your site answers with the refusal itself, at the moment it happens: [Admin CSRF token rejected](#admin-csrf-token-rejected), [Sign-in gate refused the request](#sign-in-gate-refused-the-request), and [You're not on this site's editor roster](#youre-not-on-this-sites-editor-roster). Four older checks no longer exist, and a short note for each keeps its link working: [Non-admin origin rejected](#non-admin-origin-rejected), [Wire cairn's CSRF guard](#wire-cairns-csrf-guard), [Configure the Tidy API key](#configure-the-tidy-api-key), and [Probe the deployed admin](#probe-the-deployed-admin).

Two sections cover 24 more conditions that have no line of their own in a report. [Fix what the error message names](#fix-what-the-error-message-names) covers 23, and [Install the GitHub App](#install-the-github-app) covers `github.request-failed`.

## Force HTTPS at the edge

**`edge.https-not-forced`, a blocker.** No command checks this one. Your Cloudflare zone must send every visit to HTTPS. The admin's sign-in page posts a plain form, and cairn refuses to serve the admin over plain HTTP, so an admin reached over `http://` shows a help page and nobody can sign in.

**Act:** turn on Always Use HTTPS for the zone and keep HSTS on. Cloudflare's [Always Use HTTPS](https://developers.cloudflare.com/ssl/edge-certificates/additional-options/always-use-https/) page shows where the setting lives.

## Admin CSRF token rejected

**`auth.csrf-token-invalid`, a blocker.** `cairn doctor` never reports this one. Your site's guard refuses a request on the spot and logs it as `guard.refused` with the reason `csrf`. An admin form arrived without a valid CSRF token, a value the browser must send back with each form. A stale browser tab or a browser that blocks cookies for the site is almost always the cause.

**Act:** open the sign-in page fresh, allow cookies for the site, and request a new sign-in link.

## Non-admin origin rejected

An earlier version of cairn refused a form outside the admin when its `Origin` header didn't match the site. That condition is retired. SvelteKit's own origin check now refuses such a form before cairn sees it, so cairn logs no event for it and no condition names it. If a form on your site is refused with a 403 and the cause isn't a stale tab, see [Scope a site-wide no-referrer policy](#scope-a-site-wide-no-referrer-policy), which covers the usual cause, and [Troubleshooting](./troubleshooting.md).

## Sign-in gate refused the request

**`auth.identity-unresolved`, a blocker.** This appears only on a site whose developer replaced magic-link sign-in with the site's own identity gate, such as Cloudflare Access. The gate refused the request or failed while cairn tried to learn who was asking, so cairn couldn't start a session. The guard logs `guard.refused` with the reason `identity`.

**Act:** sign in through the gate again. If it keeps happening, ask whoever runs the site to check the gate's configuration and the log record's `detail` field.

## You're not on this site's editor roster

**`auth.identity-unknown`, a warning.** This appears only on a site with an identity gate. The gate confirmed who you are, but your email address isn't on cairn's roster of people who may sign in. The site logs `auth.identity.unknown`.

**Ask an owner:** have an owner add your confirmed address on the **Editors** screen. [Invite editors](./invite-editors.md) shows how.

## Onboard the sending domain

**`email.sender-not-onboarded`, a blocker.** The domain in your site's sign-in address must be an enabled Cloudflare sending subdomain. Without one, the site can't send a sign-in email, and nobody besides the owner can sign in. `cairn new` turns on sending for your domain.

To check that it's still on, run `npx cf email-sending subdomains list --zone <zone>` from the site's folder, and look for the domain with `enabled` set to `true`. Replace `<zone>` with the Cloudflare zone that holds the domain.

**Act:** run `npx cf email-sending subdomains create --zone <zone> --name <domain>`. Replace `<domain>` with the domain of the site's configured sign-in sender, and `<zone>` with the Cloudflare zone that holds that domain.

**`email.send-failed`, a blocker.** The sending domain is onboarded, but a real send still failed. The cause is a delivery error or a misconfigured `EMAIL` binding. No command checks this one. The site logs `auth.link.send_failed`.

**Act, or ask a developer:** find the matching `auth.link.send_failed` record in your logs and read its `code` and `error` fields. [Troubleshooting](./troubleshooting.md#read-your-sites-logs) explains how to read the logs. A problem with your sender address is yours to fix. A problem with the `EMAIL` binding needs a developer.

## Deploy the Worker with its bindings

**`config.bindings-missing`, a blocker.** `cloudflare.config.ts`, which is Cloudflare's configuration file for the site, declares no `bindings.sendEmail` binding named `EMAIL`, no `bindings.d1` binding named `AUTH_DB`, or neither. Sign-in mail then has nothing to send through and sessions have nowhere to live.

**Ask a developer:** declare both bindings under `worker.env` in `cloudflare.config.ts`, then redeploy. The [adopt-cairn guide](https://github.com/glw907/cairn-cms/blob/main/skills/cairn-extending-a-site/references/adopt-cairn.md) shows the shape.

## Declare the media bucket binding

**`config.media-bucket-missing`, a warning.** The site is set up to store uploaded images, but `cloudflare.config.ts` declares no matching `bindings.r2` binding, so uploads have nowhere to go. `cairn doctor` reports a missing bucket binding as a failure of its site record check.

**Ask a developer:** declare a `bindings.r2` binding whose name matches the site's media bucket setting, then redeploy. The [media guide](https://github.com/glw907/cairn-cms/blob/main/skills/cairn-extending-a-site/references/media.md) shows the shape.

## Turn on observability

**`config.observability-off`, a warning.** `observability.enabled` isn't `true` in `cloudflare.config.ts`, so the site's structured logs go nowhere you can read. Nothing is broken today. A future failure would leave nothing to look at.

**Ask a developer:** set `worker.observability.enabled` to `true` in `cloudflare.config.ts`, then redeploy.

## Keep SvelteKit's origin check on

**`config.csrf-trusted-origins-wildcard`, a warning.** SvelteKit, the framework the site is built on, checks that each form post comes from the site's own address. A `"*"` entry in the Vite config's `csrf.trustedOrigins` turns that check off on every route, and a `"null"` entry admits posts from sandboxed pages that any attacker can produce.

**Ask a developer:** remove the `"*"` and `"null"` entries from `csrf.trustedOrigins`, and list only the exact origins that must post to the site. Each listed origin also widens the check on `/admin`.

## Scope a site-wide no-referrer policy

**`config.no-referrer-blanket`, a warning.** This check reads `src/hooks.server.ts`, or the same hooks file written in JavaScript, and the `_headers` file at the site's root for a `Referrer-Policy: no-referrer` header that the site serves on every route. A browser that sends that policy strips the `Origin` header from a same-origin form post, so the post arrives as `Origin: null`. SvelteKit's origin check refuses it, and the site's own forms fail with a 403.

A PASS covers only those two files. It says nothing about a policy set in a module the files import, in a layout, or in a Cloudflare response-header rule outside the repository. A SKIP means the check found neither file, and it doesn't mean the site is safe.

**Ask a developer:** serve `strict-origin-when-cross-origin` or `same-origin` as the site's default `Referrer-Policy`. Restrict `no-referrer` to routes protected by a double-submit token. cairn's own `/admin` responses send `strict-origin`.

## Set the public origin

**`config.public-origin-invalid`, a blocker.** `PUBLIC_ORIGIN` is unset, doesn't parse as a URL, or uses plain `http` on a host that isn't local. Sign-in links and feed URLs build from it, so the site can't mint a usable sign-in link without it.

**Ask a developer:** set `PUBLIC_ORIGIN` to the site's `https://` address as a `bindings.text` binding under `worker.env` in `cloudflare.config.ts`, then redeploy.

## Validate the site config

**`config.site-config-invalid`, a blocker.** `site.config.yaml` doesn't parse, or it lacks a `siteName`, so the site can't resolve its content at all. The check looks for the file at four conventional paths and reports UNCHECKED when it finds none.

**Ask a developer:** when the record breaks a rule, the error names the failing field. Correct `site.config.yaml` to match.

## Validate the site record

**`config.site-record-invalid`, a blocker.** `cairn-site.json` at the site's root is missing, isn't valid JSON, or breaks the record's rules, such as an unknown key, a kind that isn't on the list, or no `deploy.publicOrigin`. cairn's Vite plugin checks this file when the site builds and stops the build when the record is invalid, so the site can't deploy. A failure appears in a report under the title `Site record does not match the Cloudflare config`.

This check also fails when `PUBLIC_ORIGIN` in `cloudflare.config.ts` is a text value naming an address that isn't local and differs from `deploy.publicOrigin` in `cairn-site.json`. The error names both values.

**Ask a developer:** when the record breaks a rule, the error names the failing field. Correct `cairn-site.json` to match, or make the two origins agree, then redeploy.

## Meet the dependency floors

**`config.dependency-floors-unmet`, a blocker.** The lockfile resolves `svelte` or `@sveltejs/kit` below the range that cairn requires. Sites compile cairn's shipped `.svelte` sources directly, so an older compiler can miscompile them without any error at build time.

**Ask a developer:** raise the affected package in `package.json` to the required range and reinstall, for example with `npm install --save-dev svelte@^5.56.10`.

## Make the stated AI posture effective

**`ai.posture-not-effective`, a warning.** The site states a position on AI crawlers, but the `robots.txt` it serves carries nothing consistent with that position, so crawlers read a different position than the one the site states.

**Act, or ask a developer:** if the served file doesn't match, something ahead of the site is probably adding to it, usually a managed `robots.txt` on your Cloudflare zone. That layer prepends its rules to the site's file and serves both as one response, so it adds to the site's file and doesn't replace it. Check the zone's settings on Cloudflare's [managed `robots.txt`](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/) page. If the served file matches what the site declares and the position is still wrong, a developer has to fix it. The [tidy and AI posture guide](https://github.com/glw907/cairn-cms/blob/main/skills/cairn-extending-a-site/references/tidy-and-ai-posture.md) describes how a site declares one.

## Provision the auth store

Seven conditions concern the database that records who may sign in. No command checks any of them now.

**`auth.store-unreachable`, a blocker.** The `AUTH_DB` database is missing, lacks the sign-in tables, or holds no owner row, so nobody can sign in. No command checks this condition, and a real failure almost always means a site wired by hand.

**Ask a developer:** create the sign-in tables, seed the owner row, and confirm that the `AUTH_DB` binding names the right database. The [adopt-cairn guide](https://github.com/glw907/cairn-cms/blob/main/skills/cairn-extending-a-site/references/adopt-cairn.md) shows the steps.

**`auth.store-unmigrated`, a blocker.** The database lacks the `0004_login_nonce.sql` migration, which adds the column that binds each sign-in link to the browser that asked for it. Every sign-in attempt fails until the migration runs.

**Ask a developer:** run `npm run migrate:remote`. When the script's `--dir` names the package's folder, `node_modules/@glw907/cairn-cms/migrations`, the file is already there. A site that keeps its own migration files copies `0004_login_nonce.sql` from that folder into its own folder first.

**`auth.store-roles-unmigrated`, a warning.** The database lacks the `0001_roles.sql` migration, so adding an editor with a role beyond `owner` and `editor` fails. Sign-in and publishing still work.

**Ask a developer:** run `npm run migrate:remote`. A site that keeps its own migration files copies `0001_roles.sql` in first. The migration rebuilds the `editor` table with the engine's four columns, so carry any column the site added across by hand.

**`config.migrations-missing`, a warning.** The site's migrations folder lacks a file the installed package ships and the sign-in database needs, such as `0000_auth.sql` or `0004_login_nonce.sql`, so `npm run migrate:remote` never applies it. Compare that folder with the package's `node_modules/@glw907/cairn-cms/migrations` folder by hand. A file in the folder can still be unapplied, and step 1 below shows what the database lacks. The roles, audit, and preview migrations are optional, so a site can go without them.

**Ask a developer:** when the site's migrations folder holds only the package's files under their shipped names, apply the package's folder in place:

1. Run `npx cf d1 migrations list <id> --dir node_modules/@glw907/cairn-cms/migrations`, with the `id` of the `AUTH_DB` binding in `cloudflare.config.ts`, to see what the database lacks.
2. Point the `--dir` of the `migrate` and `migrate:remote` scripts in `package.json` at `node_modules/@glw907/cairn-cms/migrations`.
3. Run `npm run migrate:remote`.

The switch applies every package migration the database lacks. `0001_roles.sql` rebuilds the `editor` table with the engine's four columns, so carry any column the site added across by hand first. A site that keeps its own migrations in that folder copies each listed file into it instead.

**`auth.unknown-role`, a warning.** An editor's row carries a role the site doesn't declare, usually after a pruned configuration or a hand-edited row. That person can sign in, but the guard refuses everything else.

**Act:** set the person to a role your site declares, on the **Editors** screen. [Invite editors](./invite-editors.md) shows how.

**`auth.role-wiring-missing`, a warning.** The site declares custom roles, but its guard was never passed the runtime, so the guard can't read those roles. At this engine version the site fails at startup with a `TypeError`. No command checks this condition now.

**Ask a developer:** The [admin access guide](https://github.com/glw907/cairn-cms/blob/main/skills/cairn-extending-a-site/references/admin-access.md) describes the wiring.

**`auth.email-not-normalized`, a warning.** An editor's address is stored with capital letters or stray spaces, usually after a manual database edit, and the rest of the sign-in system assumes trimmed lowercase.

**Act:** correct the stored row. Adding or editing editors through [Invite editors](./invite-editors.md) always writes the address correctly.

## Install the GitHub App

**`github.app-unreachable`, a blocker.** No command checks this one. The App's key fails to parse, the App fails to authenticate, its short-lived token fails to mint, or the repository refuses a read. Saves and publishes can't commit while this fails.

To check, publish an edit and confirm that the newest commit on `main` names your site's App, the App's name followed by `[bot]`, as its committer. An empty error log proves nothing unless `observability.enabled` is on.

**Act, or ask a developer:** check three things before you replace any key. The App's installation covers your repository: confirm it at [GitHub's installations page](https://github.com/settings/installations). The App holds Contents read and write permission, on the App's settings page. The `deploy.github.repo` in the site's `cairn-site.json` matches the repository's current name. Any of the three can fail the token request with a good key. If all three hold, suspect the private key secret, the App id, or the installation id, after ruling out a suspended installation or GitHub outage. Cloudflare secrets are write-only, so nobody can read the key back, and a key GitHub refuses needs replacing once the `appId` proves correct. [Recover from a failed key](./rotate-the-github-app-key.md#recover-from-a-failed-key) tells the cases apart.

**`github.request-failed`, a blocker.** No command checks this one. GitHub refused a read or a commit, or cut a listing short, so the save, publish, or read that asked for it failed. A 403 or 429 status can mean a rate limit.

**Act:** if it happened once, try again. If it keeps happening, check the three things listed for `github.app-unreachable` above, then check [GitHub's status page](https://www.githubstatus.com/).

## Wire the admin mount

**`admin.mount-incomplete`, a warning.** This is a best-effort text check that the site's `/admin` route renders cairn's admin shell. A site wired in an unusual way can trip it without being broken, so treat a result as a prompt to look, not a verdict. On a failure the report lists it under `notes` in a terminal, and prints INFO and never FAIL in the one-line form.

**Ask a developer:** compare the site's `/admin` mount with the canonical mount in the [admin mount guide](https://github.com/glw907/cairn-cms/blob/main/skills/cairn-building-admin-screens/references/admin-mount.md).

## Fix what the error message names

A build, a command, or the admin raises each of these 23 conditions while it runs, so none has a line of its own in a report.

**`config.declaration-invalid`, a blocker.** A declaration in the site's code, such as a field, a role, or an access rule, fails cairn's validation. The site fails wherever it uses the declaration, usually when it builds or starts.

**Ask a developer:** correct the declaration that the message names, then build again.

**`config.vite-config-missing`, a blocker.** A command reads the site through its Vite config, and the folder the command ran in holds none.

**Ask a developer:** run the command in the folder that holds the site's `package.json` and its Vite config.

**`config.manifest-plugin-missing`, a blocker.** The site's Vite config doesn't use the `cairnManifest()` plugin, which tells a command where the site's settings are. Without the plugin, the build doesn't check the content manifest either.

**Ask a developer:** import `cairnManifest` from `@glw907/cairn-cms/vite`, and add `cairnManifest({ configModule: '/src/site/cairn.config.ts' })` to the plugins in the Vite config. Set `configModule` to the module that exports the site's `cairn` adapter.

**`config.cloudflare-config-unreadable`, a blocker.** cairn can't read the site's bindings from `cloudflare.config.ts`. The file is missing, Cloudflare's `cf` tool isn't installed in the site, or the file fails to load or validate.

**Ask a developer:** run the command in the folder that holds `cloudflare.config.ts`. Run `npm install` there so that `cf` is installed, and fix what the message names in the file.

**`content.manifest-invalid`, a blocker.** The committed content manifest doesn't match the site's content, doesn't parse, or carries a version this engine can't read. The build stops. A manifest that doesn't parse or carries an unknown version also stops the admin from listing or opening entries.

**Ask a developer:** run `npx cairn manifest` and commit the files it writes. Don't edit the manifest by hand, because the command regenerates it.

**`content.entries-invalid`, a blocker.** Part of an entry is invalid: its fields, a link, a reference, an include, a media reference, or its permalink. The build stops before it publishes a broken page.

**Act, or ask a developer:** fix each entry that the message names, then build again.

**`audit.cannot-run`, a warning.** `cairn audit` stops before it finishes. One of its inputs is missing or invalid: its config, its flags, a file it should audit, the built admin style sheet, or a package it needs.

**Ask a developer:** fix what the message names, then run `cairn audit` again. The [audit guide](https://github.com/glw907/cairn-cms/blob/main/skills/cairn-extending-a-site/references/audit.md#exit-code-2) lists the causes.

**`tidy.sdk-missing`, a warning.** The default Tidy client needs the `@anthropic-ai/sdk` package. Without it, the client refuses every request and shows the editor the install command.

**Ask a developer:** run `npm install @anthropic-ai/sdk` in the site, then deploy again, as the [Tidy guide](https://github.com/glw907/cairn-cms/blob/main/skills/cairn-extending-a-site/references/tidy-and-ai-posture.md#turn-tidy-on) describes.

**`tidy.reply-truncated`, a warning.** A reply from cairn's default Tidy client hit the length limit for Tidy, so the reply is a partial document. The engine discards it instead of offering it as a correction. The editor sees a note that the text is too long to tidy at once.

**Act:** select a shorter passage and tidy that instead.

**`admin.action-unaudited`, a warning.** An action on a custom admin screen succeeded without calling `ctx.audit`, so whatever it changed has no audit record. In development cairn raises an error after the action runs. In production cairn logs `admin.action.unaudited` and keeps the change.

**Ask a developer:** in the action's handler, call `ctx.audit` on every success path before the handler returns, as the [custom admin screen guide](https://github.com/glw907/cairn-cms/blob/main/skills/cairn-building-admin-screens/references/custom-screen.md#build-it) shows.

**`site.index-unreadable`, a blocker.** The stock index, `index.json` in the site's `.cairn-stock` folder, records what cairn last wrote into the site and which pages and parts the site took over. The index has one of these faults:

- It can't be read, isn't valid JSON, or doesn't match its schema.
- It records a page or part that the site's theme doesn't offer.
- It records the wrong path for a copy or for its saved stock text.

With any of these faults, cairn can't rely on what the index says. The command stops before it lists or changes anything.

**Ask a developer:** restore the folder from the last commit with `git restore --source=HEAD --staged --worktree .cairn-stock`, then run the command again. If the same error comes back, that commit holds the same index, so restore from an earlier one. If no commit holds the folder, delete the index instead. cairn then treats each file that differs from what it writes as edited, and never overwrites it. Don't edit the index by hand.

**`site.unknown-page`, a blocker.** The name typed after the command isn't a page or part that the site's theme offers. Names are case-sensitive, so `home` doesn't match `Home`. The command stops before it writes anything.

**Ask a developer:** run the command again with a name that the theme offers. `npx cairn pages` lists them.

**`site.page-taken-over`, a blocker.** The stock index already records a copy of the page or part named in the `cairn take-over` command. Copying it again would replace the site's copy, so the command stops before it writes anything.

**Ask a developer:** edit the copy that the message names. If it's gone, restore it from the site's Git history.

**`site.import-unpublished`, a blocker.** cairn reads a page or part from the installed package and points each import of a cairn file at a path the package publishes. One import names a file with no published path, so a copy couldn't build. The command stops before it writes anything. The fault is in the installed cairn release, not in the site.

**Act, or ask a developer:** [open an issue in cairn's repository](https://github.com/glw907/cairn-cms/issues) and include the message.

**`site.shell-edited`, a blocker.** A command needs to rewrite or delete a shell or generated file that doesn't hold the text cairn expects there, or to rewrite one that is missing. Continuing could lose an edit, so the command stops before it writes anything.

**Ask a developer:** restore each file that the message names to the text cairn last wrote, or to the installed version's text if the stock index doesn't list the file. Then run the command again. If you committed that text, the site's Git history holds it. If you still need an edit, make it again after the command finishes.

If the message says that giving a page or part back would delete the files, the installed version no longer writes them. Restoring them lets the command delete them, so first save any edit you need somewhere else. To keep the route instead, remove the import of the site's copy from every file in it, then run the command again.

**`site.path-taken`, a blocker.** `cairn take-over` copies a page or part into `src/theme/`, and a file that the stock index doesn't record as the site's copy already has that name. The command stops before it writes anything.

**Ask a developer:** move or rename the file that the message names, update whatever imports it, then run the command again.

**`site.copy-edited`, a blocker.** `cairn give-back` deletes the site's copy of a page or part. The copy differs from the stock text saved when the site took it over, formatting included, or that saved text is gone. Deleting the copy could lose an edit, so the command stops before it writes anything.

**Ask a developer:** to keep the edits, leave the copy as it is. To delete them, run the command again with `--force`. Git can bring back only the edits that were committed.

**`site.page-not-taken-over`, a blocker.** The command names a page or part that the stock index records no copy of, so there's no recorded copy to work on. The command stops before it writes anything.

**Ask a developer:** run `npx cairn pages` to see which pages and parts the site took over.

**`site.tree-not-clean`, a blocker.** `cairn update` starts only from a Git working tree with no uncommitted change, so that after a failed update it can confirm that every file is back. An untracked file counts as a change, and a file that Git ignores doesn't. The command also stops here when Git can't read the folder. It stops before it installs or writes anything.

**Ask a developer:** commit or discard each change that `git status` lists, then run the command again. If Git can't read the folder, fix the error it printed first. The site must be in a Git repository.

**`site.update-install-failed`, a blocker.** `cairn update` asks npm to install cairn's two packages at the version or npm tag given, and `latest` when none is given. The value given isn't a version or tag, the version doesn't exist, or npm failed. If npm had started, the command restores the site's files and the version it started with.

**Ask a developer:** if the version is wrong, run `npm view @glw907/cairn-cms versions` to list the published ones. If the site's `.npmrc` file reads `GITHUB_TOKEN`, npm can't sign in, because `cairn update` starts npm without that variable. Have the file read a variable with another name, such as `NPM_TOKEN`, set that variable, and commit the change to the file. If npm reported another error, fix that. Then run the command again.

**`site.update-versions-differ`, a blocker.** A site runs `@glw907/cairn-cms` and `@glw907/cairn-cms-dev` at one version. The npm tag or version range given to `cairn update` points the two packages at different versions, which can happen while a release is being published. When the versions differ, the command restores the site's files and the version it started with.

**Ask a developer:** name one exact version that both packages have, as in `npx cairn update 1.0.0`. During a release, waiting a few minutes can be enough.

**`site.update-check-failed`, a blocker.** After the install, `cairn update` asks the new version which files it writes into the site, and updates the ones that nobody edited. It then runs the site's type check (`npm run check`) and the new version's `cairn doctor`. One of these steps failed, and a doctor warning counts as a failure. The message shows what the failed step printed. When the type check or the doctor failed, it also lists each taken-over page or part whose copy that output names. The command then restores the site's files and the version it started with.

**Ask a developer:** work on the restored version:

1. Run `npm run check` and `npx cairn doctor`, and fix what they report.
2. If both pass, the new version is the likely cause. Change the code that the message names so that it works with the new version. For a taken-over page or part, you can return to the stock one instead with `npx cairn give-back <page>`. An edited copy needs `--force`, which deletes the edits.
3. Commit the changes, then run `npx cairn update` again.

**`site.view-dropped`, a blocker.** The site took over a page or part, and the version that `cairn update` installed no longer ships the stock file it came from. Without that file, cairn can't tell which files should use the site's copy. The message names each page or part and its copy. The command restores the site's files and the version it started with.

**Ask a developer:** to update, return each page or part that the message names to the stock one:

1. If the copy holds edits, save it outside the site's folder. Giving it back deletes them.
2. Run `npx cairn give-back <page>`. Add `--force` if the copy holds edits.
3. Commit the change, then run `npx cairn update` again.

To keep the page or part as it is, stay on a version that still has it.

## Wire cairn's CSRF guard

An earlier doctor checked that the site had handed form protection from the framework to cairn's guard. That check is retired. SvelteKit's origin check now covers every route, so [Keep SvelteKit's origin check on](#keep-sveltekits-origin-check-on) replaces it. Old reports and the links in them still point here.

## Configure the Tidy API key

An earlier doctor checked for the API key that the optional Tidy feature needs. That check is retired, and no command checks the key now. To test it, open `/admin/settings`: the editor settings show when Tidy is on and a key is bound that Anthropic hasn't rejected, and otherwise a setup or broken-key note shows. Then run one Tidy suggestion on a draft. The edit screen hides the Tidy button when no key is bound. A developer sets the key on the Worker from a file, by the steps in [Push the new key to the Worker](./rotate-the-github-app-key.md#push-the-new-key-to-the-worker) with one change: the key goes in as it is, never encoded. With the key saved in `anthropic-key.txt`, this command writes `key.json` in the shape those steps send, with the `secrets` object that `npx cf workers secrets bulk-edit --worker <worker> --file key.json` needs: `node -e "const fs = require('fs'); fs.writeFileSync('key.json', JSON.stringify({ secrets: { ANTHROPIC_API_KEY: { type: 'secret_text', text: fs.readFileSync('anthropic-key.txt', 'utf8').trim() } } }))"`. After the send, delete both files with `node -e "['key.json', 'anthropic-key.txt'].forEach((f) => require('fs').rmSync(f))"`. The developer then uncomments the `ANTHROPIC_API_KEY` line in `cloudflare.config.ts`. The [tidy guide](https://github.com/glw907/cairn-cms/blob/main/skills/cairn-extending-a-site/references/tidy-and-ai-posture.md) covers the rest of the feature's setup.

## Probe the deployed admin

An earlier version of `cairn doctor` probed the site's `workers.dev` address to see whether the admin answered without a gate. That check is retired, and it matters only to a site whose main address sits behind an access gate such as Cloudflare Access. A default site, which signs in by email link, has no such gate to bypass.

**Ask a developer:** on a gated site, open the site's `workers.dev` address and its preview address with `/admin` added, in a private browser window. If either one loads the admin without asking you to sign in, it is reachable with nothing in front of it. Put the address behind the same access gate as your main address, or set `workersDev: false` and `previewUrls: false` under `worker` in `cloudflare.config.ts`.
