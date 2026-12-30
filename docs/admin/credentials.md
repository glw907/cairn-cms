# Give cairn its credentials

A cairn site has two kinds of credential. Setup, `npx cairn new`, uses the first kind to create your site, and [What setup holds](#what-setup-holds) says where it keeps them. The second kind is two read-only tokens that the `cairn` CLI uses to check a live site's Cloudflare zone and its GitHub repository. To create those, start at [Before you create the tokens](#before-you-create-the-tokens).

The `cairn` command is being rebuilt inside the `@glw907/cairn-cms` package, and the commands on this page that start with `cairn` or `npx cairn` don't run until it ships.

## What setup holds

While it runs, setup keeps two credentials on your computer:

- **Your Cloudflare sign-in.** Setup signs you in with cf, Cloudflare's command-line tool, under a profile named `cairn-setup`. cf encrypts the sign-in with a key that it keeps in your computer's keyring: Keychain on macOS, Credential Manager on Windows, or the Secret Service on Linux. Setup stops on a computer with no keyring, because cf could then keep the sign-in only in a plain file.
- **The GitHub App's private key.** GitHub hands the key to setup when you create the App. Setup keeps it in one file, `app-key.json` in the `.cairn` folder inside the site's folder, until the site is live. On macOS and Linux, only your user account can read the file. On Windows, the access rules of your user folder protect it. Git ignores the whole `.cairn` folder.

Setup never saves a GitHub token or the App's client secret to disk. A Cloudflare token that you supply in `CAIRN_CF_SETUP_TOKEN` replaces the sign-in. Setup never stores that token.

The `.cairn` folder also holds `run.json`, the record of the run. It holds your answers, the names and IDs setup needs to continue, and how far the run got. It never holds a secret.

Two credentials stay with the site, because it needs them to work:

- A Cloudflare token named `cairn-deploy-` followed by the site's name, which lets GitHub Actions deploy your site. The site's name is in the same short form as your repository's name. Setup stores it only as the repository secret `CLOUDFLARE_API_TOKEN`. [Deploys](./deploys.md#know-what-the-deploy-token-can-do) says what the token can change and how to revoke it.
- The GitHub App's private key, which setup stores in your Worker as the secret `GITHUB_APP_PRIVATE_KEY_B64`. [Rotate the GitHub App key](./rotate-the-github-app-key.md) replaces it.

## When setup deletes each part

Setup deletes each of the following at a fixed moment:

- **An installation of the App on the wrong repositories.** The App must reach exactly one empty repository in your GitHub account. If you install it on all repositories, on several, or on one that already has files, setup removes that installation and asks you to install the App again. After three removals, setup stops. Once setup has accepted an installation, it doesn't remove it. If you widen that one later, setup stops and asks you to select only the site's repository.
- **The key file.** Setup deletes `app-key.json` in its last step, after the first deploy, when the site is live. The Worker keeps its copy of the key. If setup can't delete the file, the last screen asks you to delete it yourself.
- **The Cloudflare sign-in.** The same step signs cf out of the `cairn-setup` profile. If that fails, the last screen tells you to run `npx cf auth delete cairn-setup`.

An earlier version of cairn kept its records in another folder, `~/.config/cairn/sites` on most computers, and those records can hold secrets. When setup finds any, its first screen says so, and setup deletes them when you continue.

## What a stopped run keeps

A run that stops before the end leaves its credentials in place, so that the next run can continue. The key file stays in the site's folder, and cf stays signed in to Cloudflare. The stop's message lists each thing the run left and how to remove it. To continue, run `npx cairn new` again in the same folder. If you supplied a Cloudflare token, set `CAIRN_CF_SETUP_TOKEN` again first.

## Remove what an unfinished run holds

Remove a run's parts when you don't plan to continue it. Do this once for each site you abandon, and skip a step if the run didn't create that part. The stop's message lists the parts by name. If you no longer have the message, the file `run.json` in the site's `.cairn` folder holds the App's name as `appSlug` and the site's name as `siteName`. The names in the steps use a short form of the site's name. It is in lowercase, a hyphen replaces each run of characters other than a to z and 0 to 9, and it has at most 40 characters. For example, `Café Zoë` becomes `caf-zo`.

1. To sign out of Cloudflare, run the following command in the site's folder. It also signs out any other unfinished run on this computer. Skip it if you supplied a token.

   ```sh
   npx cf auth delete cairn-setup
   ```

2. Delete each GitHub App that the message lists, at `https://github.com/settings/apps/<app name>`. Deleting the App ends every key it has.
3. In the Cloudflare dashboard, delete the deploy token. It is an [account API token](https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/) named `cairn-deploy-` followed by the site's name.
4. Delete the Worker, which has the site's name.
5. Delete the D1 database, which has the site's name followed by `-auth`.
6. Empty the R2 bucket, which has the site's name followed by `-media`, and then delete it.
7. If the run turned on Email Sending, open the site's address under Email Sending and select **Remove Domain** in its settings. Then delete the `_dmarc` record from the domain's DNS records, unless it was there before setup.
8. Optional: On GitHub, delete the repository in its **Settings**. If you skip this step, GitHub keeps its copy of the site's files.
9. Delete the site's folder. To keep the files on your computer, delete only its `.cairn` folder, which holds the App's key.

## Verify that the run is gone

1. Open [your GitHub Apps](https://github.com/settings/apps), and confirm that the site's App isn't listed.
2. In the Cloudflare dashboard, open the account's API tokens, and confirm that no token carries the site's name.

## Before you create the tokens

The rest of this page is for the `cairn` CLI's tokens.

You need the following:

- The `cairn` CLI, installed as [Check that your site works](./is-it-working.md#run-the-check) describes.
- A Cloudflare account where you can create API tokens, and that account's ID.
- A GitHub account that owns your site's repository.
- A site in cairn's registry, for the per-site checks. `cairn adopt` registers a site.

## Create the tokens

The `cairn` CLI reads three values: `CAIRN_CF_ACCOUNT_ID`, `CAIRN_CF_READ_TOKEN`, and `CAIRN_GH_READ_TOKEN`.

1. In the Cloudflare dashboard, create an API token with the permissions in [Cloudflare](#cloudflare).
2. On GitHub, create a fine-grained personal access token with the permissions in [GitHub](#github).
3. Note your Cloudflare account ID.

## Token scopes

`cairn auth check` confirms these permissions against your two tokens. Zone Settings, DNS, Email Sending, and GitHub's Contents are checked against one registered site with `cairn auth check <site>`, and the rest need only the credentials.

### Cloudflare

Create `CAIRN_CF_READ_TOKEN` as an API token scoped to the account that `CAIRN_CF_ACCOUNT_ID` names and to all zones in that account. Give it read permission in the following seven groups, named as the dashboard names them:

- Workers Scripts
- Workers Builds Configuration
- Workers Observability
- Zone
- Zone Settings
- DNS
- Email Sending

Without Zone Settings, the check that your site forces HTTPS can't read the setting. It reports UNKNOWN on every run rather than an error, so the check gives no sign that the scope is missing.

### GitHub

Create `CAIRN_GH_READ_TOKEN` as a fine-grained personal access token with Contents and Metadata read, with the shortest expiration date that suits your schedule. Choose all repositories your account owns, not a hand-picked list. Adopting a second site then needs no new token, and the `cairn` CLI reads only the repositories the sites you adopted name. It also reads the public `glw907/cairn-cms` repository for the changelog check, which a token limited to your account's repositories still reaches. A narrower token fails silently: a check that cannot read a repository reports UNKNOWN and never CRITICAL.

## Store the tokens

Use one of two ways. The `cairn` CLI reads the environment first, so a scheduled job or a container works without your system's credential store.

The `cairn` command is being rebuilt inside the `@glw907/cairn-cms` package. Until it ships, `cairn auth set` in this section and the checks in the next one don't run.

### Store the tokens in environment variables

On Linux and macOS, export the three values from a file your shell reads on login. A file keeps a value out of your shell history, and a value typed at a prompt can land there.

```sh
export CAIRN_CF_ACCOUNT_ID="..."
export CAIRN_CF_READ_TOKEN="..."
export CAIRN_GH_READ_TOKEN="..."
```

On Windows, set them as user environment variables in Settings, which keeps the values out of your shell history. From a shell, use `setx`:

```powershell
setx CAIRN_CF_ACCOUNT_ID "..."
setx CAIRN_CF_READ_TOKEN "..."
setx CAIRN_GH_READ_TOKEN "..."
```

Replace each `...` with the value for that name. `setx` takes effect in new shells only, not the one that ran it.

### Store the tokens in the system credential store

`cairn auth set` keeps a value out of every file you manage. It stores the value in Keychain on macOS, Credential Manager on Windows, or the Secret Service on Linux. The Secret Service must be running, and most desktop sessions start it.

1. Run `cairn auth set` for one name, and enter the value when it asks. It asks with echo off.

   ```sh
   cairn auth set CAIRN_GH_READ_TOKEN
   ```

2. Repeat for the other two names.

With no terminal, such as in a script, pipe the value in. In this command, `$v` holds the token value.

```sh
printf %s "$v" | cairn auth set CAIRN_GH_READ_TOKEN
```

## Confirm that the tokens work

1. Run `cairn auth list`. It reports whether the environment, the credential store, or neither answers for each of the three names, and never prints a value.
2. Run `cairn auth check` to confirm the account-scoped permissions.
3. Run `cairn auth check <site>` with the name of a site you registered, to confirm Zone Settings, DNS, Email Sending, and Contents. Without a site name, those four rows report `skip`.

A GitHub token over a public repository can't prove its Contents permission, because GitHub serves a public repository to anyone. A real confirmation needs a site whose repository is private. A private repository that the token can't see returns `not-found`, not `forbidden`. If a repository you expect the token to reach reports `not-found`, check the token's repository list first.

## Set how cairn prints in a terminal

Four environment variables change how `cairn` prints in a terminal. None holds a credential, and none can make a command fail.

The `cairn` command is being rebuilt inside the `@glw907/cairn-cms` package, and these variables have no effect until it ships.

| Variable | Value | Effect |
| --- | --- | --- |
| `CAIRN_PLAIN` | `1` | Prints with no color, no bold, and no animation, and draws every mark in ASCII. The screens still redraw in place. Any other value, including `true`, does nothing. |
| `NO_COLOR` | Any value that isn't empty | Prints with no color and no bold. |
| `CAIRN_THEME` | `dark` or `light` | Says whether your terminal's background is dark or light. `cairn` then uses the set of colors for that background. |
| `COLORFGBG` | A pair such as `0;15` | `cairn` takes the last field as the background color: `7` or `15` means a light background, and any other number means a dark one. |

`cairn` takes your terminal's background from the first of these sources that gives it:

1. The value of `CAIRN_THEME`.
2. The terminal's answer when `cairn` asks for its background color. `cairn` waits up to 1 second for it.
3. The value of `COLORFGBG`.

`cairn` doesn't ask the terminal when color is off or when the terminal has 16 colors or fewer. With so few, the terminal's own palette sets the colors, and the background makes no difference. `cairn` ignores a `CAIRN_THEME` value other than `dark` or `light`, and a `COLORFGBG` value whose last field isn't a number.

If no source gives the background, `cairn` uses colors that are legible on both dark and light backgrounds. If the terminal answers with a middle tone, where neither set of colors is legible, `cairn` prints without color.

These variables don't change `--json` output or output to a pipe or a file. Body text uses your terminal's own foreground color, so it's legible on any background.

## Replace a token before it expires

`cairn health` reports a token that is close to expiring.

The `cairn` command is being rebuilt inside the `@glw907/cairn-cms` package, and `cairn health` and `cairn auth` don't run until it ships.

1. Create a new token with the same permissions.
2. Store the new value where you stored the old one: update the environment variable, or run `cairn auth set` for that name again.
3. Run `cairn auth check` to confirm the new token.

A GitHub token expires on the date you set when you created it. The `cairn` CLI checks a Cloudflare token against Cloudflare's token verification endpoint.

## See also

- [Recover a setup that stopped](./setup-recovery.md), for what each stop of `cairn new` keeps and what to do next.
- [Check that your site works](./is-it-working.md), for the doctor checks these tokens feed.
- [Rotate the GitHub App key](./rotate-the-github-app-key.md), for the key your site signs its commits with.
