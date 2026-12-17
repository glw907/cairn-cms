# Rotate the GitHub App key

A GitHub App's private keys never expire, so the key a cairn site signs with stays in service until its developer replaces it. The Worker holds that key as the secret `GITHUB_APP_PRIVATE_KEY_B64` and signs with it whenever it needs an installation token. That token is a short-lived credential, and every save and publish commits with it. GitHub names a compromised private key as the reason to rotate an App's key. A scheduled rotation is the organization's choice, because nothing rotates a key unless its owner does. The rotation touches two services. GitHub holds the App's keys, and in Cloudflare `wrangler secret put` deploys the new key to the Worker at once. The App id and installation id in the adapter stay as they are, so no source file changes and no build runs.

A GitHub App can hold several private keys at once, and a new key does not invalidate the old one. That overlap removes the outage: the new key goes onto the App beside the old one and then into the Worker, and the old key is deleted only after the new one is confirmed. The steps that follow let a developer who can edit the site's GitHub App and deploy its Worker replace the App's private key without a publishing outage, prove the new key before the old one goes, and recover if the new key fails. Until the deletion, the old key still works and a failed new key can be rolled back. After the deletion, GitHub cannot restore the old key, and the recovery is a third key.

Proving the new key takes at least 55 minutes, because the Worker caches each installation token that long and a publish inside that window can run on a token the old key minted. The old key stays valid through that window, and for a compromised key the exposure is the price of avoiding an outage. GitHub's plan for a compromised key runs in the same order, with the old key deleted last. The rollback needs a copy of the old key. A site that `create-cairn-site` created kept no copy outside the Worker, so on such a site a failed new key is recovered with a third key. A reader whose key already fails can start at [Recover from a failed key](#recover-from-a-failed-key).

The page assumes you can work in a terminal on your platform, run Wrangler's secret commands, and query Workers Logs. Registering the App for the first time is covered in [Register the GitHub App](add-cairn-to-a-sveltekit-app.md#register-the-github-app), and a scaffolded site gets its App from the setup command. The key's custody and what the App's token can write are covered in [The GitHub App's reach](security-model.md#the-github-apps-reach).

## Before you begin

The rotation needs a deployed site, access to that site's GitHub App, Worker, and admin, and the two signals that the checks read:

- A deployed site whose Worker holds the App's key as `GITHUB_APP_PRIVATE_KEY_B64`. The setup command creates the App and deploys the site in one run, and a hand-built site reaches the same state through [Store the App's credentials](add-cairn-to-a-sveltekit-app.md#store-the-apps-credentials).
- A GitHub account that can edit the App's settings. The App's private keys are managed there, as GitHub's [Managing private keys for GitHub Apps](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps) describes.
- Wrangler signed in through `npx wrangler login` to the Cloudflare account that holds the site's Worker, and a terminal in the site's directory.
- A sign-in to the deployed admin as an editor who can publish. The confirming publish runs there, and the log query looks for a record that an editor's admin visit writes. The setup command writes its runner's owner row and opens a sign-in link, and a hand-built site's first owner signs in as [Verify the production site](add-cairn-to-a-sveltekit-app.md#verify-the-production-site) shows.
- Workers Logs recording the Worker's logs, which requires `observability.enabled` set to `true` in `wrangler.jsonc`. The scaffold sets it, and a hand-built site adds it in [Add the Email Sending binding and name the origin](add-cairn-to-a-sveltekit-app.md#add-the-email-sending-binding-and-name-the-origin).
- A `/healthz` route at the site root. The scaffold ships one, and a hand-built site adds the route that the [`loadHealth`](../reference/sveltekit.md#loadhealth) entry shows.
- For the rollback, the current key's PEM file. A site the setup command created holds the key only in the Worker's secret store, so without a copy kept elsewhere the rollback is unavailable and a failed key is recovered with a third key.

## Generate a new key

A new key joins the App beside the old one, so generating it changes nothing until the Worker starts using it.

- On the App's settings page on GitHub, generate a private key and download its PEM file, as [Managing private keys for GitHub Apps](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps) describes.

The old key stays in place. An App with only one key needs the new key before the old one can be deleted, and the old key keeps the site publishing until [Delete the old key](#delete-the-old-key).

> **Warning:** GitHub keeps only the public portion of a key, so the downloaded file is the only copy of the new private key.

## Push the new key to the Worker

The Worker reads the key as one line of base64, so each command encodes the PEM file and pipes it to `wrangler secret put`. The secret is `GITHUB_APP_PRIVATE_KEY_B64`, the PEM encoded as base64 with no line breaks.

- In the site's directory, run the command for your platform, replacing the path with the new key file's location.

  Each platform takes one of the following forms.

  **Linux or macOS, with Node.** This form produces the same encoding that the setup command writes.

  ```bash
  node -e "process.stdout.write(require('fs').readFileSync('path/to/new-key.pem').toString('base64'))" | npx wrangler secret put GITHUB_APP_PRIVATE_KEY_B64
  ```

  **Linux, with GNU `base64`.** The `-w 0` option turns off the default line wrapping, so the output is one line.

  ```bash
  base64 -w 0 path/to/new-key.pem | npx wrangler secret put GITHUB_APP_PRIVATE_KEY_B64
  ```

  **Windows, in PowerShell.** `[Convert]::ToBase64String` returns base64 with no line breaks.

  ```powershell
  [Convert]::ToBase64String([IO.File]::ReadAllBytes('C:\path\to\new-key.pem')) | npx wrangler secret put GITHUB_APP_PRIVATE_KEY_B64
  ```

  Writing the value to a file with `Out-File` first gives a different file in each PowerShell version. Windows PowerShell 5.1 writes UTF-16LE, two bytes per character where the Node form writes one, and PowerShell 7 writes `utf8NoBOM`. The PowerShell command therefore pipes the value straight to Wrangler and writes no file.

`wrangler secret put` creates a new version of the Worker and deploys it immediately, so no build or deploy follows. A site on gradual deployments uses `wrangler versions secret put` instead. Cloudflare's [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/) page covers that path, and the rest of this page assumes `wrangler secret put`.

Both the App id and the installation id are non-secret values in the adapter's `createGithubApp` call, and neither changes. Local development is separate: `wrangler dev` reads `.dev.vars`, never the deployed secret, so a key kept there needs the same replacement.

## Verify the new key

The `/healthz` check proves at once that the new key signs, and a publish after the token cache expires proves that GitHub accepts it.

The publish waits on the Worker's token cache. Each isolate caches the installation token it mints for 55 minutes and mints again only on a miss. A warm isolate keeps a token minted with the old key until its entry expires, and a cold isolate mints from the current secret. A publish within 55 minutes of the push can therefore succeed without the new key ever reaching GitHub. The old key keeps working throughout, so the site publishes normally during the wait.

To confirm the new key, follow these steps:

1. In a terminal, request `/healthz` from the deployed site:

   ```bash
   curl https://<your-site>/healthz
   ```

   The expected response:

   ```json
   {"ok":true,"checks":{"githubAppSigning":{"ok":true}}}
   ```

   The route answers with status 200 even when the check fails, so read the `ok` field. The check makes no network call. A `true` value proves that the secret decodes, imports, and signs, never that GitHub accepts the key. If `ok` is `false`, go to [Recover from a failed key](#recover-from-a-failed-key).

2. Wait 55 minutes from the push, so that no isolate still holds a token minted with the old key.
3. In the deployed admin, open an entry.

   Opening the admin also runs the shell read that the Workers Logs query checks.

4. In the editor, change a line you are ready to publish.

   Publish saves first, so no separate save step follows.

5. In the editor, publish the edit.

   The note reads "Published. The live site is rebuilding." That completed publish from the deployed Worker is the confirmation. If the publish does not complete, go to [Recover from a failed key](#recover-from-a-failed-key).

6. In [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/), query `github.unreachable` over the time since the push.

   No record with `scope: 'shell'` means the Worker minted a token that GitHub accepted. An empty result counts only with observability on, since without it the log proves nothing.

`commit.failed` and `publish.failed` come only from the commit step, so neither is the query for a key GitHub refuses. The `github.unreachable` row in [Log events](../reference/log-events.md) lists the event's other two scopes.

## Delete the old key

Once every check passes, the old key can go, and the deletion is final because GitHub cannot restore a deleted key.

- On the App's settings page on GitHub, delete the old private key, as [Managing private keys for GitHub Apps](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps) describes.

From here on, a failure of the new key is recovered with a third key, as [Generate a third key](#generate-a-third-key) describes.

## Recover from a failed key

A failed key is rolled back while the old key still exists on GitHub, and replaced with a third key once the old key is deleted.

To find which case applies, read the signals from [Verify the new key](#verify-the-new-key) in order:

1. If `/healthz` reports the detail `GITHUB_APP_PRIVATE_KEY_B64 is not configured`, the Worker holds no key.

   The same missing secret fails publishing with a `github.app-unreachable` error on first token use. From the site's directory, run the command in [Push the new key to the Worker](#push-the-new-key-to-the-worker) again.

2. If `/healthz` reports `key import or sign failed` or `malformed JWT`, the secret is not a usable private key.

   Check that the path names the new key's file and that no `Out-File` step ran under Windows PowerShell 5.1, then push again.

3. If `/healthz` reports `ok: true` but Workers Logs holds a `github.unreachable` record with `scope: 'shell'`, read the record's `error` field.

   An `error` of `Error: GitHub installation token failed: <status>` means GitHub refused the signed JWT. Before the deletion, follow [Roll back to the old key](#roll-back-to-the-old-key). After it, follow [Generate a third key](#generate-a-third-key).

For reading the Worker's logs in general, see [Debug your site](debug-your-site.md).

### Roll back to the old key

Until the old key is deleted, pushing its base64 with the same command restores signing with it immediately.

- In the site's directory, run the command for your platform from [Push the new key to the Worker](#push-the-new-key-to-the-worker), with the old key's file in place of the new one.

The push deploys at once, and the site publishes on the old key while you diagnose the new one. The rollback needs the old key's file. A site the setup command created never kept one, and on such a site [Generate a third key](#generate-a-third-key) applies.

### Generate a third key

GitHub cannot restore a deleted key, so a failure after the deletion is recovered by generating a third key.

To replace a failed key after the deletion, follow these steps:

1. On the App's settings page on GitHub, generate another key, as in [Generate a new key](#generate-a-new-key).
2. In the site's directory, push that key, as in [Push the new key to the Worker](#push-the-new-key-to-the-worker).
3. From the deployed site and its admin, run the checks in [Verify the new key](#verify-the-new-key).
4. On the App's settings page on GitHub, delete the key that failed.

## See also

The following pages cover the subjects this page leaves out, followed by the vendor pages its steps link:

- [Register the GitHub App](add-cairn-to-a-sveltekit-app.md#register-the-github-app) registers the App the first time on a hand-built site.
- [The GitHub App's reach](security-model.md#the-github-apps-reach) sets out what the key and its installation token can write.
- [`loadHealth`](../reference/sveltekit.md#loadhealth) documents the signing self-test behind `/healthz`.
- [Log events](../reference/log-events.md) lists `github.unreachable` with its three scopes.
- GitHub's [Managing private keys for GitHub Apps](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps) covers the App's key list and its limits.
- Cloudflare's [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/) covers `wrangler secret put` and gradual deployments.
