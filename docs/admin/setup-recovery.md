# Recover a setup that stopped

Setup saves its progress as it goes, so a step that fails, a browser page you close, or a run you interrupt doesn't cost you the finished steps. This page is for the moment a `cairn new` run stopped and you need to know what it kept and what to do next. It covers a run that stopped before the site went live, and it expects only that you saw setup stop. Setup has been tested on Linux only.

Two other pages cover problems at other moments:

- If a `cairn doctor` check named a problem, read [Check that your site works](./is-it-working.md).
- If the site is live and doing something wrong, and no check names it, read [Troubleshoot a live site](./troubleshooting.md).

## Continue a stopped run

Setup keeps its files in the `.cairn` folder inside your site's folder. The run file, `run.json`, records its progress. The key file, `app-key.json`, holds the GitHub App's private key until setup finishes. Git ignores the whole folder, so a push can't publish either file. Leave both in place to continue, because GitHub gives setup that key only once.

1. Open a terminal on the computer where you ran setup.
2. Go to the site's folder.
3. Run the command again:

   ```
   npx cairn new
   ```

4. If the **Continue setting up** screen appears, press Enter. It says how many of the twelve steps are done, and names the next one.

If an agent ran setup with `--apply`, the same steps continue that run on setup's screens. The agent can also continue it, as [Continue a run that stopped](./set-up-with-an-agent.md#continue-a-run-that-stopped) describes.

Setup starts at the first step that isn't done. It asks you to sign in to Cloudflare again only when the earlier sign-in no longer works. If you used a token in `CAIRN_CF_SETUP_TOKEN`, set it again before you run the command.

Setup saves its progress from the moment you choose **Create the site**. A run that stopped before then created nothing in your accounts, and the next one starts with the questions.

## Verify that the run continued

A continued run ends like any other, on the screen titled **Your site is live**. If it stops again, the screen says what to do, and names the step if one was running. The finished steps stay done.

## Read a stop

Most stops say what went wrong, what setup did, what it left in place, and what to do. The tables on this page list each stop by the words setup shows, which most screens put beside **What happened**. After any fix, run `npx cairn new` in the same folder unless the table says otherwise.

After a stop, this computer can still be signed in to Cloudflare, which lets the next run continue. To sign out, run `npx cf auth delete cairn-setup` in the site's folder.

[Setup reference](./setup-reference.md#exit-codes) lists the exit codes, for a script or a helper who asks for one.

## Fix a stop before setup creates anything

Most of these stops happen before setup creates anything in your accounts. Some can also happen when you continue a run.

| What setup says | What to do |
| --- | --- |
| Setup needs a terminal | Run the command in a terminal window, not through a pipe or a script. To run setup without its screens, use the options in [Command](./setup-reference.md#command). |
| Setup can't run over SSH | Run setup in a terminal on the computer where you use your browser. |
| The site's folder holds something setup doesn't expect | Move the files that setup lists somewhere else, or start in a new empty folder. |
| This computer has no keychain setup can reach | Run setup in a desktop session, where Cloudflare's `cf` tool can keep your sign-in in the keychain. On Linux, `cf` also needs the `secret-tool` program. If the computer has no keychain, put a Cloudflare API token in `CAIRN_CF_SETUP_TOKEN`. [Environment](./setup-reference.md#environment) lists the permissions it needs. |
| Cloudflare sign-in didn't finish | Check your internet connection. |
| Cloudflare rejected the token in `CAIRN_CF_SETUP_TOKEN` | Check that the token is active, and that no IP filter on it excludes this computer. Then compare its permissions with the list in [Environment](./setup-reference.md#environment). |
| This Cloudflare account has no active domain | Add a domain to Cloudflare, and wait until it shows **Active**. [Own your domain](./own-your-domain.md) covers adding one. |
| Your address already has a DNS record | Setup doesn't stop here. Enter another address when it asks, or delete the record in Cloudflare if nothing uses it. |
| Cloudflare already has something with this site's name | Choose another site name. If you don't need the Worker, database, or bucket that setup names, you can delete it in Cloudflare instead. |

## Fix a stop on the GitHub pages

These stops happen after setup has created the database, the bucket, and the email sending. Setup keeps those, and it keeps the App you created unless the App's key is gone.

| What setup says | What to do |
| --- | --- |
| A browser approval wasn't finished in time | Run the command again, and finish the page that setup opens. You have 15 minutes for each approval of the App. |
| The GitHub App isn't installed on one empty repository | Create an empty repository in your personal account, and install the App on that repository only. Setup had already removed three installs that didn't fit. An organization's repository isn't supported. |
| The GitHub App's key is gone | Delete the App at the address setup names, then run the command again. Setup creates a new App. If it had already written the site's files, it first asks you to move them out of the folder. |
| Setup won't use the key file | Fix what the message names, such as who can open the file or its folder. Delete `app-key.json` from the `.cairn` folder only if setup didn't write it. |

## Fix a stop while setup builds the site

These stops can happen in any later step, and some can happen earlier. Everything setup created stays in place.

| What setup says | What to do |
| --- | --- |
| A setup step failed | Fix the problem that the message describes. If it shows an error from npm or a build that you can't read, ask a developer. |
| Your Cloudflare role can't create API tokens | Ask the owner of the Cloudflare account for the Super Administrator or API Token Provisioning role. |
| A setup input is missing or can't be used | Correct what the message names. To use a different value from the saved one, [abandon the run](#abandon-a-run), and start again in a new folder. |
| Setup can't read a file it saved | If the message names `setup.json`, delete that file from the `.cairn` folder. If it names `run.json`, ask a developer to correct it, because setup needs it to find what it created. If no one can, [abandon the run](#abandon-a-run). |
| Setup couldn't reach Cloudflare or GitHub | Check your internet connection. |
| Cloudflare or GitHub refused a request | Read the message. It gives Cloudflare's reason when there is one. For GitHub, it usually gives the status code of the reply. |
| The site's address didn't answer in time | Wait a few minutes. Setup had tried the address for 15 minutes, and the next run tries again without another deploy. |

## Settle what needs attention

A run can finish with a note under **Needs Attention**. The site is live, and the note says what is left for you.

| What setup says | What to do |
| --- | --- |
| GitHub's first deploy failed | Open the link, and read why. The site is live from your computer's deploy, but what you publish won't appear until a deploy on GitHub succeeds. |
| GitHub's first deploy is still running | Open the link, and wait for the run to pass. |
| Cloudflare didn't accept the first mail | Sign in with the link on the screen. Later sign-in links go out by email, so also open the address under **Email Sending** in Cloudflare and look for a problem. |
| Setup couldn't sign out of Cloudflare | Run `npx cf auth delete cairn-setup` in the site's folder. |
| Setup couldn't delete `app-key.json` | Delete `app-key.json` from the `.cairn` folder. |

A note can also name a GitHub App that the site no longer uses. Delete it at the address in the note.

## Abandon a run

When you abandon a run, what it created stays in your accounts. The stop screen lists each thing, except that it can leave out the repository. To set up a different site, run setup in a new empty folder.

If setup can't read `run.json`, the stop screen leaves out what setup created. Look for each item yourself, by the names in [Setup reference](./setup-reference.md#names). The repository and the App can have other names if you changed them on GitHub. Your Apps are listed at [github.com/settings/apps](https://github.com/settings/apps). In Cloudflare, look for a deploy token whose name starts with `cairn-deploy-`.

1. Delete the GitHub App, at the address the stop screen shows or from your list of Apps.
2. If you created the repository, delete it on GitHub.
3. If setup created the deploy token, delete it under **API tokens** in the Cloudflare account. That token can change every Worker and every database in the account.
4. In Cloudflare, delete the site's Worker if there is one. A deploy that failed can leave it behind.
5. Delete the site's database.
6. Empty the site's bucket, and then delete it.
7. Under **Email Sending**, open the address, and select **Remove Domain** in its settings.
8. In the domain's DNS records, delete the `_dmarc` record for the address.
9. In the site's folder, run `npx cf auth delete cairn-setup` to sign this computer out of Cloudflare.
10. Delete the site's folder. The key file goes with it.

## See also

- [Create your site](./create-your-site.md) shows the setup from the start.
- [Own your domain](./own-your-domain.md) covers the domain your site uses.
- [Credentials](./credentials.md) covers each credential a site uses.
