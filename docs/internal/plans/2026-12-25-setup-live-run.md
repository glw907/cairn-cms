# The live run of `cairn new` on real accounts

This sheet runs setup once on real accounts, from a published snapshot to a live site, and then removes what the
run made. The session Geoff talks to runs it at one sitting and writes the results here, on this branch. Geoff
approves Cloudflare's page twice, once for setup and once for the removal, and clicks **Sign in** once on the new
site. Merging this file with `Result: passed` lets the setup pages be written and the command be listed in the
help.

Result: passed

The run passes when all of these are true:

- Setup exits 0 with a live site.
- The site repository's first workflow run passes.
- The sign-in link reaches the admin.
- The run stopped with Ctrl+C continues where it stopped.

Anything the removal can't delete is named under "Left behind" and doesn't change the result.

## Rules for the sitting

> Never use the `glw907` account for tests, never touch the Cloudflare Workers and Pages GitHub App installation on `glw907-test`, and never defeat a bot or Turnstile challenge.

A capture never shows the sign-in link or a code. The address of setup's local GitHub page holds a key, and a
capture never shows that either. Leave out Geoff's email address and the name of the Cloudflare account too, since
this repository is public.

The helper script's `screen` command hides codes, email addresses, and links that carry a secret. Read setup's
screens only with that command, and don't run `tmux capture-pane` by hand.

From the row "Store the deploy token in GitHub" until the removal, a repository on `glw907-test` holds a deploy
token that reaches every Worker and database in Geoff's Cloudflare account. Finish the removal in the same sitting.

If a secret shows in a capture, a log, or a pull request, stop. Revoke that credential before anything else, and
leave the chain stopped.

## Steps

1. Publish a dev snapshot from `main`, once its CI is green. On 2026-12-29 the newest one was `0.99.0-dev.2`, so
   the next is `0.99.0-dev.3`. Read the published versions first, and use the next free number if that one is
   taken.

   ```bash
   gh run list --repo glw907/cairn-cms --branch main --limit 5
   npm view @glw907/cairn-cms versions --json
   npm view @glw907/cairn-cms dist-tags
   gh workflow run publish.yml --repo glw907/cairn-cms --ref main -f snapshot=0.99.0-dev.3
   gh run list --repo glw907/cairn-cms --workflow publish.yml --limit 1
   gh run watch <run id from the line above> --repo glw907/cairn-cms --exit-status
   npm view @glw907/cairn-cms@gate version
   npm view @glw907/cairn-cms dist-tags
   ```

   The `gate` tag must name the new snapshot, and `latest` and `next` must read as they did before. If the
   snapshot doesn't publish, the live run doesn't start.

2. Clear what earlier test runs left. Read the first command's list before you run the second.

   ```bash
   cd "$HOME/Projects/cairn-cms/.claude/worktrees/live-run"
   bash scripts/gate/run-gate.sh sweep
   bash scripts/gate/run-gate.sh sweep --apply
   ```

   The first command exits 1 when it finds an address record on the bare domain or on `www`. The sweep never
   deletes a DNS record, so settle that one before you go on.

3. Make the run's folder, install the snapshot there, and start setup in `tmux`. The first block writes the
   run's names to a file, along with the command `live`, which gives the helper script the test account's
   credentials. Every later block reads that file.

   ```bash
   LIVE="$HOME/.cache/cairn-tmp/live-run"
   ID="$(date -u +%y%m%d%H%M)"
   mkdir -p "$LIVE/$ID/site" "$LIVE/$ID/captures"
   cat > "$LIVE/env" <<END
   export ID=$ID
   export RUN=$LIVE/$ID
   export CAIRN=$HOME/Projects/cairn-cms/.claude/worktrees/live-run
   live() ( set -a; . "\$HOME/.local/secrets"; set +a; node "\$RUN/live.mjs" "\$@" )
   END
   . "$LIVE/env"
   awk '/^```js$/ { on = 1; next } /^```$/ { on = 0 } on' \
     "$CAIRN/docs/internal/plans/2026-12-25-setup-live-run.md" > "$RUN/live.mjs"
   node --check "$RUN/live.mjs"
   cd "$RUN/site" && npm install @glw907/cairn-cms@gate
   ```

   Check that the driven browser is signed in as `glw907-test`. The command stops on any other account.

   ```bash
   . "$HOME/.cache/cairn-tmp/live-run/env"
   live who
   ```

   Start setup. The window's fixed size keeps every row on the screen and every address on one line.

   ```bash
   . "$HOME/.cache/cairn-tmp/live-run/env"
   tmux new-session -d -s cairn-live-run -x 160 -y 50 -c "$RUN/site"
   tmux set-option -t cairn-live-run window-size manual
   tmux send-keys -t cairn-live-run 'env -u CAIRN_CF_SETUP_TOKEN npx cairn new; echo "exit $?"' Enter
   ```

   Run the row timer as a background command. It writes each row's start and end to `$RUN/rows.tsv` until you
   stop it.

   ```bash
   . "$HOME/.cache/cairn-tmp/live-run/env"
   node "$RUN/live.mjs" rows
   ```

   Read a screen with the first command below, and save it as a capture with the second. The second refuses a
   screen that shows a secret. Answer with `tmux send-keys -t cairn-live-run`.

   Save each of these screens while it shows, since none can be captured later: `site`, `choose`, `review`,
   `progress` once the first row is done, `stopped`, `resume`, and `progress-end` at the last row the command
   accepts.

   ```bash
   . "$HOME/.cache/cairn-tmp/live-run/env"
   node "$RUN/live.mjs" screen
   node "$RUN/live.mjs" screen site
   ```

   Everything up to here runs without Geoff. Call him now, and have him open the run in a second terminal tab,
   where he can read Cloudflare's code. He keeps that tab open until the removal is done.

   ```bash
   tmux attach -r -t cairn-live-run
   ```

   Name the site `Cairn gate <run id>`, with the run id from `$LIVE/env`, and take the defaults for the rest.

4. Geoff approves Cloudflare's page, and the session does the GitHub part.

   Setup opens Cloudflare's page in Geoff's browser. He turns on the switch for API tokens, enters the code from
   his terminal tab, and approves. The code lasts five minutes. Once he has approved, he tells the session the
   exact label of that switch. Setup's sentence about that switch reads: "On Cloudflare's page, turn on
   the API tokens switch before you approve. It starts off, and setup needs it to create the deploy token." If the
   label differs, write the real one in the results.

   On the Choose screen, take Geoff's account, the domain `carin-test.org`, and the address `gate.carin-test.org`.
   On the Review screen, change the sign-in email to `cairn-gate@probe.907.life`, so that Geoff's address stays out
   of the test site. Then accept.

   At the row "Create the repository and the GitHub App", setup opens its GitHub page in Geoff's browser too. He
   closes that tab and selects nothing on it, since that browser may be signed in to GitHub as `glw907`. The
   session does the page's first two steps in the driven browser:

   ```bash
   . "$HOME/.cache/cairn-tmp/live-run/env"
   live create "cairn-gate-$ID"
   ```

   The command ends on GitHub's install page and installs nothing. When the screen shows "Install the app on the
   repository" as the waiting row, stop setup, check that it printed `exit 130`, and start it again. Run these
   one line at a time, and read the screen before the next one:

   ```bash
   . "$HOME/.cache/cairn-tmp/live-run/env"
   node "$RUN/live.mjs" screen
   tmux send-keys -t cairn-live-run C-c
   node "$RUN/live.mjs" screen stopped
   tmux send-keys -t cairn-live-run 'clear; env -u CAIRN_CF_SETUP_TOKEN npx cairn new; echo "exit $?"' Enter
   node "$RUN/live.mjs" screen resume
   ```

   Continue from the Resume screen. Setup should ask for no new Cloudflare approval and go straight to the install
   row. It may open the GitHub page in Geoff's browser again, and he closes it again. Then install the app on the
   one repository:

   ```bash
   . "$HOME/.cache/cairn-tmp/live-run/env"
   live install "cairn-gate-$ID"
   ```

   GitHub may send the browser to an error page after the install. Setup finds the install within a few seconds
   anyway. If the helper stops on a page it doesn't know, add `--headed` to the same command to watch it. For a
   bot challenge, stop the run and go to "If the run stops partway".

5. Record the run. At the row "Create your sign-in", setup opens the one-time sign-in link in Geoff's browser. He
   clicks **Sign in** and says whether the admin opened. Wait for setup to print `exit 0`, stop the row timer, and
   read the rest:

   ```bash
   . "$HOME/.cache/cairn-tmp/live-run/env"
   node "$RUN/live.mjs" screen
   cat "$RUN/rows.tsv"
   curl -sS -o /dev/null -w '%{http_code}\n' https://gate.carin-test.org/
   ( . "$HOME/.local/secrets"; GH_TOKEN="$GITHUB_TEST_TOKEN" gh run list --repo "glw907-test/cairn-gate-$ID" )
   ls "$RUN/captures"
   ```

   A row's time is its `done` line minus its `started` line. Both runs drew the first three rows. Take the first
   two rows' times from the run before Ctrl+C, and the install row's from the run after it. The time from deploy to
   HTTPS is the time of "Connect your address".

   Fill in the results table, and paste each capture under "Captures" after you read it for an email address or
   an account name. The Sign in and Finished screens have no capture, because each shows a secret. Change the
   result line to `Result: passed` or `Result: failed` only after step 6, then commit this file by name on this
   branch and push it.

6. Remove what the run made. Delete the GitHub App first, since its name isn't one the sweep looks for. Run the
   block twice. The second time, the deletion must print `absent`, and the list of apps must not hold this run's.

   ```bash
   . "$HOME/.cache/cairn-tmp/live-run/env"
   SLUG="$(jq -er .github.appSlug "$RUN/site/.cairn/run.json")" && live delete-app "$SLUG"
   live apps
   ```

   The sweep removes the repository, the domain, the Worker, the database, and the bucket. Check that the list
   names only this run's things before you apply it, and that the last command lists none of them.

   ```bash
   . "$HOME/.cache/cairn-tmp/live-run/env"
   cd "$CAIRN"
   bash scripts/gate/run-gate.sh sweep
   bash scripts/gate/run-gate.sh sweep --apply
   bash scripts/gate/run-gate.sh sweep
   ```

   Three things are left on Cloudflare, and they need Geoff's second approval. The last
   command below opens Cloudflare's page in his browser. He turns the API tokens switch on again, enters the code
   from his terminal tab, and approves.

   ```bash
   . "$HOME/.cache/cairn-tmp/live-run/env"
   cat >> "$HOME/.cache/cairn-tmp/live-run/env" <<END
   export CLOUDFLARE_AUTH_USE_KEYRING=true CF_SEND_TELEMETRY=false DO_NOT_TRACK=1
   export CLOUDFLARE_ACCOUNT_ID=$(jq -r .cloudflare.accountId "$RUN/site/.cairn/run.json")
   END
   tmux send-keys -t cairn-live-run 'clear; . "$HOME/.cache/cairn-tmp/live-run/env"; npx cf auth create cairn-live-removal --no-browser --scopes account:read user:read zone:read account_api_tokens:create dns_records:edit email_sending:write; echo "exit $?"' Enter
   sleep 5
   node "$RUN/live.mjs" open
   ```

   After the screen shows `exit 0`, list the three things and read each id. The email subdomain must be
   `gate.carin-test.org`, the record `_dmarc.gate.carin-test.org`, and the token `cairn-deploy-cairn-gate-<run id>`,
   with the id that `run.json` holds.

   ```bash
   . "$HOME/.cache/cairn-tmp/live-run/env"
   cd "$RUN/site"
   npx cf email-sending subdomains list --zone carin-test.org --profile cairn-live-removal
   npx cf dns records list --zone carin-test.org --name _dmarc.gate.carin-test.org --profile cairn-live-removal
   npx cf accounts tokens list --per-page 50 --profile cairn-live-removal
   jq -r .deployToken.id .cairn/run.json
   ```

   Delete each one by the id you read. Then run the three list commands again, and check that all three are gone.

   ```bash
   . "$HOME/.cache/cairn-tmp/live-run/env"
   cd "$RUN/site"
   npx cf email-sending subdomains delete <subdomain id> --zone carin-test.org --force --profile cairn-live-removal
   npx cf dns records delete <record id> --zone carin-test.org --force --profile cairn-live-removal
   npx cf accounts tokens delete <token id> --force --profile cairn-live-removal
   ```

   If Cloudflare refuses one of these, Geoff deletes that thing in the dashboard, or it goes under "Left behind".
   Last, sign the removal out, and close the window. The profile list must show neither `cairn-live-removal` nor
   `cairn-setup`.

   ```bash
   . "$HOME/.cache/cairn-tmp/live-run/env"
   cd "$RUN/site"
   npx cf auth delete cairn-live-removal
   npx cf auth list
   tmux kill-session -t cairn-live-run
   ```

   Keep `$RUN` until the results are pushed, then delete that folder.

## If the run stops partway

Run step 6 with whatever exists, in the same order. Setup's last screen lists what it left. Skip a thing that was
never created, and mark it "never created" in the table. When `run.json` has no app slug, `live apps` lists the
apps on `glw907-test`. When it has no token id, match the token by its full name. When it has no account id, setup
made nothing on Cloudflare, and the second approval isn't needed. Setup signs
out of Cloudflare only at its last row, so delete its profile too:

```bash
. "$HOME/.cache/cairn-tmp/live-run/env"
cd "$RUN/site"
npx cf auth delete cairn-setup
```

Then name anything still there under "Left behind", and set the result to `Result: failed`, with what went wrong
under "What failed". When Geoff says "send back" with what failed, a fix session builds the fix on this branch and
he merges it with the failed result. The session he talks to then publishes the next snapshot, runs this sheet
again, and commits the new result straight to `main`.

## Results

| What | Result | Time or detail |
| --- | --- | --- |
| Snapshot version | passed | `0.99.0-dev.3`, npm tag `gate` |
| Create the database, storage bucket, and email | passed | 3.5 s |
| Create the repository and the GitHub App | passed | 5 min 18 s, mostly the helper failing (see below) |
| Install the app on the repository | passed | 3 min 29 s after the restart, mostly the helper failing |
| Write the site files | passed | 11 s |
| Build the site | passed | 12 s |
| Set up the database tables | passed | 2 s |
| Deploy the site | passed | 44 s |
| Connect your address | passed | 11 s |
| Store the deploy token in GitHub | passed | 3 s |
| Push the site to GitHub | passed | 1 min 26 s |
| Create your sign-in | passed | 3 s |
| Finish | passed | setup printed `exit 0`; the site answered 200 |
| Time from deploy to HTTPS | passed | 11 s, the "Connect your address" row |
| Label of Cloudflare's API tokens switch | not recorded at the sitting. Setup now says "Account API Token Provisioning", the permission's name on the Connected Applications page as reported in [cloudflare/cf issue 433](https://github.com/cloudflare/cf/issues/433) | the approval gave a token that could create the deploy token |
| Workflow run in the site's repository | passed | success, 1 min 14 s, run 52676694507 |
| Sign-in link reached the admin | passed | Geoff, after clicking **Sign in**: "Looks good!" |
| Rerun after Ctrl+C at the install row | passed | `exit 130`, then continued from the install row with no new Cloudflare approval |
| Removed: GitHub App | removed | `live delete-app` |
| Removed: repository | removed | sweep |
| Removed: domain | removed | sweep |
| Removed: Worker | removed | sweep |
| Removed: database | removed | sweep |
| Removed: bucket | removed | sweep |
| Removed: email subdomain | removed | created 2026-11-10 by an earlier run, reused by this one |
| Removed: `_dmarc` record | removed | same date |
| Removed: deploy token | removed | by the id in `run.json` |

### What failed

Setup itself did not fail. The helper script did, three times, and each step was finished with a one-off script:

- GitHub showed `glw907-test` a one-time "Verify your two-factor authentication (2FA) settings" page before the new-repository form. The script answered it with the account's TOTP code.
- The helper selects **Create repository** before GitHub has checked the name, and the page didn't move on. Waiting a few seconds first worked.
- The install page's repository picker didn't register the helper's click on the repository name. Selecting the entry's description line did.

The `progress` and `progress-end` screens weren't saved. The first showed a link with a key, and setup had finished before the second. The sheet's `tmux send-keys` steps fail while a read-only viewer is attached, so keys went through `tmux paste-buffer -S`.

This computer held a record from an earlier test install, `cairn-rc2-install-91f0d5.json`, which setup offered to delete. It was moved aside for the run and then put back.

### Left behind

Nothing from this run. The `ws-cairn-cleanroom` token was made again for this sitting and ends on 2027-01-06.

### Captures

`site`:

```text
  DESCRIBE THE SITE                                                                                                                              1 of 4 · Site
  ━────────────────────────────────────── ────────────────────────────────────── ────────────────────────────────────── ──────────────────────────────────────

  Site name

  It shows at the top of every page.

  > Cairn gate 2612291749

  Next: kind of site, theme, AI crawlers

  Enter continue   Esc back   Ctrl+C stop
```

`choose`:

```text
  DESCRIBE THE SITE                                                                                                                              1 of 4 · Site
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ────────────────────────────────────── ────────────────────────────────────── ──────────────────────────────────────

  Site name        Cairn gate 2612291749
  Kind of site     Blog
  Theme            Waymark
  AI crawlers      Block AI training

  SIGN IN TO CLOUDFLARE                                                                                                                      2 of 4 · Accounts
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━───────────────────────── ────────────────────────────────────── ──────────────────────────────────────


  CHOOSE A DOMAIN                                                                                                                            2 of 4 · Accounts
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━━━━━━━━───────────── ────────────────────────────────────── ──────────────────────────────────────

  Account          [account hidden]
  Domain

  These domains are active in [account hidden].

    [other domains left out]
  > carin-test.org
    [other domains left out]

  Next: address

  ↑↓ choose   Enter continue   Ctrl+C stop
```

`review`:

```text
  DESCRIBE THE SITE                                                                                                                              1 of 4 · Site
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ────────────────────────────────────── ────────────────────────────────────── ──────────────────────────────────────

  Site name        Cairn gate 2612291749
  Kind of site     Blog
  Theme            Waymark
  AI crawlers      Block AI training

  SIGN IN TO CLOUDFLARE                                                                                                                      2 of 4 · Accounts
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━───────────────────────── ────────────────────────────────────── ──────────────────────────────────────


  CHOOSE A DOMAIN                                                                                                                            2 of 4 · Accounts
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ────────────────────────────────────── ──────────────────────────────────────

  Account          [account hidden]
  Domain           carin-test.org
  Address          gate.carin-test.org

  REVIEW THE SETTINGS                                                                                                                          3 of 4 · Review
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ──────────────────────────────────────

    Site name      Cairn gate 2612291749
    Kind of site   Blog
    Theme          Waymark
    AI crawlers    Block AI training

    Domain         carin-test.org
    Address        gate.carin-test.org
  > Sign-in email  [email hidden]
    Repository     cairn-gate-2612291749
    Worker         cairn-gate-2612291749
    Database       cairn-gate-2612291749-auth
    Bucket         cairn-gate-2612291749-media
    GitHub App     cairn-gate-2612291749
    Folder         ~/.cache/cairn-tmp/live-run/2612291749/site
    Deploy token   All Workers and databases in this account

    Create the site  Nothing is created before this.

  ↑↓ choose   Enter change   Ctrl+C stop
```

`stopped`:

```text
    AI crawlers    Block AI training

    Domain         carin-test.org
    Address        gate.carin-test.org
    Sign-in email  [email hidden]
    Repository     cairn-gate-2612291749
    Worker         cairn-gate-2612291749
    Database       cairn-gate-2612291749-auth
    Bucket         cairn-gate-2612291749-media
    GitHub App     cairn-gate-2612291749
    Folder         ~/.cache/cairn-tmp/live-run/2612291749/site
    Deploy token   All Workers and databases in this account

  SETUP STOPPED                                                                                                                          4 of 4 · Build · 5:45
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ━━━━━━────────────────────────────────

  Site name        Cairn gate 2612291749

  ● Create the database, storage bucket, and email
  ● Create the repository and the GitHub App
  ○ Install the app on the repository
    This step may not have finished.
  ○ Write the site files
  ○ Build the site
  ○ Set up the database tables
  ○ Deploy the site
  ○ Connect your address
  ○ Store the deploy token in GitHub
  ○ Push the site to GitHub
  ○ Create your sign-in
  ○ Finish

  What to Do

  Run npx cairn new in this folder to continue.

  What Setup Left in Place

  • Database cairn-gate-2612291749-auth. It stores the list of people who can sign in. To remove it, go to D1 SQL database in the Cloudflare account.
  • Storage bucket cairn-gate-2612291749-media. It stores the site's media files. To remove it, go to R2 object storage in the Cloudflare account, empty the
    bucket, and then delete it.
  • Email sending for gate.carin-test.org. The site sends its sign-in links through it. To remove it, open gate.carin-test.org under Email Sending in the
    Cloudflare account and select Remove Domain in its settings. Then delete its _dmarc record from the domain's DNS records.
  • GitHub App cairn-gate-2612291749. To remove it, go to github.com/settings/apps/cairn-gate-2612291749.
  • The app's key is in .cairn/app-key.json. Setup needs it to continue. To abandon this site, delete the file and the app.
  • This computer is still signed in to Cloudflare. To sign out, run npx cf auth delete cairn-setup.
exit 130
```

`resume`:

```text
  CONTINUE SETTING UP                                                                                                                           4 of 4 · Build
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ━━━━━━────────────────────────────────

  Site name        Cairn gate 2612291749

  Setup stopped earlier. It finished 2 of 12 steps.
  Press Enter to continue from Install the app on the repository.

  Enter continue   Ctrl+C stop
```

## The helper script

Step 3 copies this script out of the sheet. The gate's `scripts/gate/browser.mjs` signs in to GitHub, creates the
app, and deletes it. It has no step for GitHub's new-repository form, and it selects **Install** without choosing
one repository, so the script adds both. It has run only against made-up copies of GitHub's pages, and the live
ones may differ. When it meets a page it doesn't know, it stops, names the page, and saves a
screenshot in `$RUN`.

```js
import { execFileSync } from 'node:child_process';
import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const { CAIRN, RUN } = process.env;
const ACCOUNT = 'glw907-test';
const WAIT_MS = 60_000;
const [command, name] = process.argv.slice(2);
const load = (file) => import(pathToFileURL(join(CAIRN, 'scripts/gate', file)).href);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const readPane = () => execFileSync('tmux', ['capture-pane', '-p', '-J', '-t', 'cairn-live-run'], { encoding: 'utf8' });

// Hides every link but the site's front page and a plain GitHub address.
const SECRET_LINK = /https?:\/\/(?!(?:gate\.carin-test\.org\/?|github\.com\/[\w./-]*)[.,]?(?:\s|$))\S+/g;
// Setup shows the code after a label, and `cf` shows it alone on a line.
const CODE = /^(\s*Code\s+)\S+|^(\s*)(?=\S*(?:[\d-]|[A-Z]{2}))[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}(?=\s*$)/gm;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

function showScreen() {
  const pane = readPane().trimEnd();
  const safe = pane.replace(SECRET_LINK, '[link hidden]').replace(CODE, '$1$2[code hidden]');
  const text = `${safe.replace(EMAIL, '[email hidden]')}\n`;
  process.stdout.write(text);
  if (name === undefined) return;
  if (safe !== pane) throw new Error('This screen shows a secret, so it was not saved.');
  writeFileSync(join(RUN, 'captures', `${name}.txt`), text);
}

function openApproval() {
  const link = readPane().match(/https:\/\/dash\.cloudflare\.com\/\S+/)?.[0];
  if (link === undefined) throw new Error('The screen shows no Cloudflare link yet. Try again.');
  execFileSync('xdg-open', [link], { stdio: 'ignore' });
}

const ROWS = [
  'Create the database, storage bucket, and email',
  'Create the repository and the GitHub App',
  'Install the app on the repository',
  'Write the site files',
  'Build the site',
  'Set up the database tables',
  'Deploy the site',
  'Connect your address',
  'Store the deploy token in GitHub',
  'Push the site to GitHub',
  'Create your sign-in',
  'Finish',
];

async function timeRows() {
  const last = new Map();
  for (;;) {
    const rows = readPane().split('\n')
      .map((line) => /^\s*(\S) (.+?)\s*$/.exec(line) ?? [])
      .filter(([, , label]) => ROWS.includes(label));
    // A rerun draws the rows again, and each needs a new start line.
    if (rows.length === 0) last.clear();
    for (const [, mark, label] of rows) {
      if (mark === '○') continue;
      const state = { '●': 'done', '■': 'failed' }[mark] ?? 'started';
      if (last.get(label) === state) continue;
      last.set(label, state);
      appendFileSync(join(RUN, 'rows.tsv'), `${new Date().toISOString()}\t${state}\t${label}\n`);
    }
    await sleep(500);
  }
}

async function withGithub(work) {
  const { makeSession } = await load('gate.mjs');
  const browserTools = await load('browser.mjs');
  const session = makeSession(process.env, { headed: process.argv.includes('--headed') });
  try {
    const { github } = await session.getBrowser();
    const page = await github.newPage();
    await page.goto('https://github.com/settings/profile');
    const login = await page.locator('meta[name="user-login"]').getAttribute('content');
    if (login !== ACCOUNT) throw new Error(`The browser is not signed in as ${ACCOUNT}.`);
    await work({ page, github, creds: session.creds, ...browserTools });
  } finally {
    await session.close();
  }
}

/** Saves the page's controls and a screenshot in the run's folder, outside `captures`, then stops. */
const stop = (page, { failPage }) =>
  failPage(page, { leg: 'live', dir: RUN, kind: 'github', log: console.log }, 'the expected control is missing');

async function click(page, control, tools) {
  if (!(await tools.clickControl(page, control, tools.creds, { controlWaitMs: WAIT_MS }))) await stop(page, tools);
}

/** Answers GitHub's prompts until the control shows. */
async function waitFor(page, control, tools) {
  const deadline = Date.now() + WAIT_MS;
  while (!(await control.first().isVisible().catch(() => false))) {
    if (Date.now() > deadline) await stop(page, tools);
    if (!(await tools.answerAccountPrompts(page, tools.creds))) await sleep(250);
  }
}

function readLocalPage() {
  const address = readPane().match(/http:\/\/127\.0\.0\.1:\d+\/\?key=[\w-]+/)?.[0];
  if (address === undefined) throw new Error('The screen shows no address for the local GitHub page.');
  return address;
}

async function create(tools) {
  const { page } = tools;
  await page.goto(readLocalPage());
  const opened = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'Create the repository' }).click();
  const form = await opened;
  await click(form, /^create repository$/i, tools);
  await form.waitForURL(({ pathname }) => pathname === `/${ACCOUNT}/${name}`, { timeout: WAIT_MS });
  await page.getByRole('button', { name: 'Create the GitHub App' }).click();
  await click(page, /^create github app\b/i, tools);
  await page.waitForURL(/\/apps\/[^/]+\/installations\//, { timeout: WAIT_MS });
  console.log('The repository and the app exist. Nothing is installed.');
}

async function install(tools) {
  const { page, INSTALL_BUTTON } = tools;
  await page.goto(readLocalPage());
  await page.getByRole('link', { name: 'Install the app' }).click();
  const button = page.getByRole('button', { name: INSTALL_BUTTON });
  const account = page.getByRole('link', { name: ACCOUNT });
  await waitFor(page, button.or(account), tools);
  if (!(await button.first().isVisible())) await account.first().click();
  await waitFor(page, button, tools);
  await page.getByRole('radio', { name: /only select repositories/i }).check();
  const chosen = page.getByText(`${ACCOUNT}/${name}`, { exact: true });
  if (!(await chosen.first().isVisible())) {
    await page.getByRole('button', { name: /select repositories/i }).click();
    await page.getByPlaceholder(/search/i).fill(name);
    await page.getByText(name).last().click();
    await page.keyboard.press('Escape');
  }
  await page.getByText(/selected 1 repository/i).first().waitFor({ timeout: WAIT_MS });
  await button.first().click();
  // GitHub sends the browser back to setup's local page, which may be gone by then.
  await page.waitForURL(({ pathname }) => !pathname.includes('/installations/'), { timeout: WAIT_MS }).catch(() => {});
  console.log('The install was sent. Read the screen for the result.');
}

const COMMANDS = {
  screen: showScreen,
  open: openApproval,
  rows: timeRows,
  who: () => withGithub(() => console.log(`Signed in as ${ACCOUNT}.`)),
  create: () => withGithub(create),
  install: () => withGithub(install),
  apps: () => withGithub(async ({ github, creds, listGithubApps }) => console.log((await listGithubApps(github, creds)).join('\n'))),
  'delete-app': () => withGithub(async ({ github, creds, deleteGithubApp }) => console.log(await deleteGithubApp(github, name, creds))),
};
if (!(command in COMMANDS)) throw new Error(`Unknown command: ${command}`);
await COMMANDS[command]();
```
