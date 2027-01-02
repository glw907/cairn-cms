# The cairn new setup reference

This page lists the names, files, steps, and exit codes of `cairn new`, the command that creates a cairn site. It is for a reader who already knows how setup runs and wants one fact. [Create your site](./create-your-site.md) walks through a run, and [Recover a setup that stopped](./setup-recovery.md) covers each stop.

## Command

In a new folder, run `npm create cairn-site`. It installs cairn in the folder and starts `cairn new`. In a folder that already has cairn, which includes the folder of a stopped run, `npx cairn new` does the same. Setup has been tested on Linux only.

With no options, setup asks its questions on screen. It needs a terminal window on the computer where you use your browser, and it can't run over SSH.

Three options run setup without its screens. A run takes one of them at a time, and each prints JSON.

| Option | What it does | Over SSH |
| --- | --- | --- |
| `--dry-run` | Checks the form of the answers and prints the plan. It connects to nothing. | Yes |
| `--plan` | Checks the answers with Cloudflare and writes the plan to `plan.json` in the `.cairn` folder. It creates nothing in your accounts. | Only with `CAIRN_CF_SETUP_TOKEN` set |
| `--apply <plan>` | Creates the site from the plan in that file. You still approve pages in your browser. | No |

`--dry-run` and `--plan` take the answers as more options, and [Set up a site with an agent](./set-up-with-an-agent.md#ask-the-owner-for-the-answers) lists them. When you use `npm create cairn-site`, put `--` before the options, as in `npm create cairn-site -- --help`. `--help` prints every option.

A new folder can hold only npm's files for cairn, which are `package.json`, `package-lock.json`, and `node_modules`, and the `.cairn` folder that an earlier plan or run left. Folders with no files in them, such as an empty `.claude`, don't count.

## Environment

The following table describes the variable you can set for a run.

| Variable | Meaning |
| --- | --- |
| `CAIRN_CF_SETUP_TOKEN` | A Cloudflare API token that setup uses instead of signing you in. Setup checks the token before it creates anything, and never stores it. |

The token must be active, and any IP filter on it must allow your computer. Give it the permissions that setup asks for when you sign in, on the account and the domain that the site uses. The following table lists them.

| Permission | Access |
| --- | --- |
| Account API Tokens | Edit |
| Account Settings | Read |
| D1 | Edit |
| DNS | Edit |
| Email Sending | Edit |
| User Details, for a token that belongs to a user | Read |
| Workers R2 Storage | Edit |
| Workers Routes | Edit |
| Workers Scripts | Edit |
| Zone | Read |

Cloudflare's screens for account tokens and user tokens name some permissions differently.

Setup's first check doesn't test every permission. It tests that the token can read zones, which are your domains in Cloudflare, and that the deploy token can be given its permissions. For a token that belongs to the account, it also tests that the token can create the deploy token. It can't test that for a token that belongs to a user. Without a permission it needs, setup can stop at a later step, after it has created something in your account.

Set the variable again to continue a stopped run. Without it, setup asks you to sign in to Cloudflare.

The token replaces only the Cloudflare sign-in. You still give the answers and approve the GitHub pages.

## Names

Setup makes every name from the site name, in lower case. A hyphen replaces each run of characters other than `a` to `z` and `0` to `9`, and setup drops a hyphen at the start or end. The site name needs at least one of those letters or digits. Setup shortens the site's part of a name to 40 characters, and the App's whole name to 34. If the site's part already starts with `cairn-`, the App's name doesn't repeat it. The following table shows the names for a site named `My Site`.

| What | Name |
| --- | --- |
| Repository | `my-site` |
| Worker | `my-site` |
| D1 database | `my-site-auth` |
| R2 bucket | `my-site-media` |
| GitHub App | `cairn-my-site` |
| Deploy token | `cairn-deploy-my-site` |

Setup never adds a suffix to a name that's taken. When Cloudflare already has a Worker, database, or bucket with one of these names, setup stops before it creates anything.

You can change the repository's name and the App's name on GitHub's pages, and setup uses what you chose. The site's folder is the one where you run the command, whatever its name.

## Files

Setup keeps its progress in a `.cairn` folder inside the site's folder, and Git ignores that folder.

| File | What it holds |
| --- | --- |
| `plan.json` | The plan that `--plan` writes, with your answers and what setup would create. It holds no secret. |
| `run.json` | Your answers and what setup learns as it runs, such as the ids of what it creates. It holds no secret. |
| `setup.json` | The inputs that setup builds the site from. It holds no secret. |
| `app-key.json` | The GitHub App's private key. Setup limits the file to your user account, and deletes it in the last step. |

Deleting the key file doesn't revoke the key, because the site's Worker holds a copy as a secret. [Rotate the GitHub App key](./rotate-the-github-app-key.md) covers replacing it.

## Steps

Setup runs these steps after you choose **Create the site**, or when you run `--apply`. A continued run starts at the first one that isn't done.

| Step | What happens |
| --- | --- |
| Create the database, storage bucket, and email | Setup creates the D1 database and the R2 bucket, and turns on email sending for the address. |
| Create the repository and the GitHub App | You create both on GitHub, from the page setup opens. |
| Install the app on the repository | You install the App on the one new repository. Setup removes an install on all repositories, on several, or on one that has files, and asks again. |
| Write the site files | Setup writes the site, installs its packages, and commits it. |
| Build the site | Your computer builds the site. |
| Set up the database tables | Setup creates the tables that hold sign-ins. |
| Deploy the site | Your computer deploys the site to Cloudflare. |
| Connect your address | Setup waits up to 15 minutes for the address to answer over HTTPS. |
| Store the deploy token in GitHub | Setup creates the token and stores it as the repository secret `CLOUDFLARE_API_TOKEN`. |
| Push the site to GitHub | Setup pushes the site and waits up to 10 minutes for GitHub's first deploy. |
| Create your sign-in | Setup adds you as the owner, opens a sign-in link, and emails you a note that the site is live. |
| Finish | Setup deletes the key file and signs out of Cloudflare. |

The deploy token can change every Worker and every database in the Cloudflare account, and it doesn't expire.

The GitHub App can read and write the repository's contents, workflow files, and secrets, and read its workflow runs.

## Exit codes

The following table lists the code that `cairn new` returns when it ends.

| Code | Meaning |
| --- | --- |
| 0 | The site is live, or the plan was printed or written. |
| 1 | Setup had no terminal, ran over SSH, or couldn't finish, or no one approved a page in time. An answer that fails a check with Cloudflare, such as an address already in use, also gives this code. |
| 2 | An argument, an option, an answer, or the plan file can't be used, an answer is missing, or `--plan` ran in a folder where setup has started. |
| 130 | You stopped setup with Ctrl+C. |

## See also

- [Credentials](./credentials.md) lists each credential a site uses.
- [Before you start](./before-you-start.md) covers what the accounts and the computer need.
