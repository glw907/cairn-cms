# Rotate the GitHub App key

A GitHub App's private key never expires, so the key a cairn site signs with stays in service until its developer replaces it. The Worker holds the key as `GITHUB_APP_PRIVATE_KEY_B64` and signs with it whenever it needs an installation token. That token is a short-lived credential, and every save and publish commits with it. GitHub names one occasion for replacing the key: a copy of it may have been exposed. An organization that rotates credentials on a schedule it sets has a second reason. The rotation happens on GitHub, which holds the App's keys, and in Cloudflare, where `wrangler secret put` deploys the new key to the Worker at once. The App ID and the installation ID in the adapter stay as they are. No source file changes, and no build runs.

An App can hold several private keys at once, and a new key does not invalidate the old one. That overlap lets the rotation run without an outage. The new key joins the App beside the old one and goes into the Worker, and the old key is deleted only once the new key is confirmed. A developer who can edit the site's GitHub App and deploy its Worker can follow that order to replace the App's private key without a publishing outage, prove the new key before the old one goes, and recover if the new key fails. Until the deletion, the old key still works, and a failed new key can be rolled back. After the deletion, GitHub cannot restore the old key, and the recovery is a third key.

Proving the new key takes at least 55 minutes, since the Worker caches each installation token that long and a publish inside that window can run on a token the old key minted. Because GitHub accepts the old key until it is deleted, a key that may have been exposed stays valid through that window, and that window is the cost of a rotation with no outage. GitHub's plan for a compromised key follows the same order, with the new key in use before the old one is deleted. The rollback needs a copy of the old key. A site that `create-cairn-site` created kept no copy outside the Worker, so on such a site a failed new key is recovered with a third key. If a key already fails, the recovery starts at [Recover from a failed key](#recover-from-a-failed-key).

The page assumes you can use a terminal on your platform, Wrangler's secret commands, and a Workers Logs query. This page leaves out registering the App for the first time. A hand-built site registers it in [Register the GitHub App](add-cairn-to-a-sveltekit-app.md#register-the-github-app), and the setup command registers it for a scaffolded site. [The GitHub App's reach](security-model.md#the-github-apps-reach) explains why the key is held only as a Worker secret and what the App's installation token can write.

## Before you begin

The rotation needs a deployed site, access to its GitHub App, its Worker, and its admin, and the two signals the checks read:

- A deployed site whose Worker holds the App's key as `GITHUB_APP_PRIVATE_KEY_B64`. The setup command creates the App and deploys the site in one run. A hand-built site reaches the same state through [Store the App's credentials](add-cairn-to-a-sveltekit-app.md#store-the-apps-credentials).
- A GitHub account that can edit the App's settings, where its private keys are managed. GitHub's [Managing private keys for GitHub Apps](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps) page describes those controls.
- Wrangler signed in, through `npx wrangler login`, to the Cloudflare account that holds the site's Worker.
- A terminal open in the site's directory.
- A sign-in to the deployed admin as an editor who can publish an entry. The checks publish from the admin, and their log query reads a record that an editor's admin visit writes. The setup command writes its runner's owner row and opens a sign-in link. A hand-built site's first owner signs in as [Verify the production site](add-cairn-to-a-sveltekit-app.md#verify-the-production-site) shows.
- Workers Logs on for the Worker, through `observability.enabled` set to `true` in `wrangler.jsonc`. The scaffold sets it, and a hand-built site adds it in [Add the Email Sending binding and name the origin](add-cairn-to-a-sveltekit-app.md#add-the-email-sending-binding-and-name-the-origin). Without that setting, an empty log proves nothing.
- A `/healthz` route at the site root. The scaffold ships one, and a hand-built site adds it from the [`loadHealth`](../reference/sveltekit.md#loadhealth) entry.
- A copy of the current key's PEM file, for the rollback. A site the setup command created holds the key only in the Worker's secret store. Without a copy kept elsewhere, [Roll back to the old key](#roll-back-to-the-old-key) is unavailable, and the recovery is a third key.

## Generate a new key

A new key joins the App beside the old one, so generating it changes nothing until the Worker starts using it.

To generate the key, follow this step:

- On the App's settings page on GitHub, generate a private key and download its file, as [Managing private keys for GitHub Apps](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps) describes.

An App with only one key needs a new key before the old one can be deleted. The old key also keeps the site publishing until [Delete the old key](#delete-the-old-key).

> **Warning:** GitHub keeps only the public portion of a key, so the downloaded file is the only copy of the new private key.

## Push the new key to the Worker

The Worker reads the key as one line of base64, so each command encodes the PEM file and pipes it to `wrangler secret put`. `GITHUB_APP_PRIVATE_KEY_B64` holds the PEM file base64-encoded with no line breaks.

To push the key, follow this step:

- In the site's directory, run the command for your platform, with the path replaced by the new key file's location.

On Linux or macOS, the Node form produces the same encoding as the setup command:

```bash
node -e "process.stdout.write(require('fs').readFileSync('path/to/new-key.pem').toString('base64'))" | npx wrangler secret put GITHUB_APP_PRIVATE_KEY_B64
```

On Linux, the GNU `base64 -w 0` form turns off the default wrapping, so its output is one line:

```bash
base64 -w 0 path/to/new-key.pem | npx wrangler secret put GITHUB_APP_PRIVATE_KEY_B64
```

On Windows, the PowerShell form uses `[Convert]::ToBase64String`, which returns unwrapped base64:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes('C:\path\to\new-key.pem')) | npx wrangler secret put GITHUB_APP_PRIVATE_KEY_B64
```

The PowerShell form pipes the value straight to Wrangler and saves no file. If you save the value with `Out-File` instead, Windows PowerShell 5.1 writes UTF-16LE at two bytes per character, and PowerShell 7 writes `utf8NoBOM`.

`wrangler secret put` creates a new version of the Worker and deploys it immediately, so no build or deploy follows. A site on gradual deployments uses `wrangler versions secret put` instead. Cloudflare's [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/) page covers that path, and the rest of this page assumes `wrangler secret put`.

Only the secret changes, since the App ID and the installation ID stay as non-secret values in the adapter's `createGithubApp` call. For local development, `wrangler dev` reads `.dev.vars`, never the deployed secret, and a key kept there needs the same replacement.

A copy of the new key file kept after this push is what the next rotation's rollback re-pushes.

## Verify the new key

The `/healthz` check proves at once that the new key signs, and a publish after the token cache expires proves that GitHub accepts it.

A publish check has to wait out the installation token cache. The Worker caches each installation token it mints, per isolate, for 55 minutes, and mints a new one only on a miss. A warm isolate keeps a token minted with the old key until its entry expires, and a cold isolate mints from the current secret. A publish in the first 55 minutes after the push can therefore succeed without the new key reaching GitHub.

To confirm the new key, follow these steps:

1. In a terminal, request `/healthz` from the deployed site:

   ```bash
   curl https://<your-site>/healthz
   ```

   A passing check returns this response:

   ```json
   {"ok":true,"checks":{"githubAppSigning":{"ok":true}}}
   ```

   The route answers with status 200 even when the check fails, so read the `ok` field. An `ok: true` result proves the secret decodes, imports, and signs. The check makes no network call, and it never proves that GitHub accepts the key. If the result is `ok: false`, the response names the failure's detail, and [Recover from a failed key](#recover-from-a-failed-key) matches each detail to its fix.

2. Wait 55 minutes from the push, so that every token cached before the push has expired.
3. In the deployed admin, signed in, open an entry.

   Opening any admin view also runs the shell read that the `github.unreachable` query in Workers Logs looks for.

4. In the editor, change a line you are ready to publish.

   Publish saves first, so no separate save step follows.

5. In the editor, publish the edit.

   The editor shows this note:

   ```text
   Published. The live site is rebuilding.
   ```

   That completed publish from the deployed Worker confirms the new key. If the publish does not complete, go to [Recover from a failed key](#recover-from-a-failed-key).

6. In Workers Logs, query `github.unreachable` over the time since the push.

   No record with `scope: 'shell'` means the Worker minted a token GitHub accepted. That holds only with observability on, since an empty log proves nothing without it. Cloudflare's [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) page describes the query interface.

`commit.failed` and `publish.failed` come only from the commit step, and they are not the query for a key GitHub refuses. The `github.unreachable` row in the [log events reference](../reference/log-events.md) lists the event's other two scopes.

## Delete the old key

Once every check passes, the old key is deleted on GitHub. GitHub cannot restore a deleted key.

To delete the old key, follow this step:

- On the App's settings page on GitHub, delete the private key generated before the new one, as [Managing private keys for GitHub Apps](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps) describes.

The key that stays is the one added in [Generate a new key](#generate-a-new-key).

From here on, a failure of the new key is recovered with a third key, as [Generate a third key](#generate-a-third-key) describes.

## Recover from a failed key

A failed key is rolled back while the old key exists on GitHub, and replaced with a third key once the old key is deleted.

To find which failure the key has, check the signals from [Verify the new key](#verify-the-new-key) in this order:

1. If `/healthz` reports the detail `GITHUB_APP_PRIVATE_KEY_B64 is not configured`, the Worker holds no key. The same missing secret fails publishing on first token use with the error `github.app-unreachable`, a different name from the `github.unreachable` log event. Run the push from [Push the new key to the Worker](#push-the-new-key-to-the-worker) again.
2. If `/healthz` reports `key import or sign failed` or `malformed JWT`, the secret is not a usable private key. Check that the path named the new key file and that the value was not saved with `Out-File` under Windows PowerShell 5.1, then push again.
3. If `/healthz` reports `ok: false` with any other detail, the secret does not sign. Recover the key through [Roll back to the old key](#roll-back-to-the-old-key) while the old key exists, or through [Generate a third key](#generate-a-third-key) after its deletion.
4. If `/healthz` reports `ok: true` but Workers Logs shows `github.unreachable` with `scope: 'shell'` and `Error: GitHub installation token failed: <status>`, GitHub refused the signed JWT. Roll back with [Roll back to the old key](#roll-back-to-the-old-key) while the old key exists, or follow [Generate a third key](#generate-a-third-key) after its deletion.
5. If `/healthz` reports `ok: true` and Workers Logs shows no `github.unreachable` record with `scope: 'shell'`, GitHub accepted the new key. Keep the new key, and read the failed publish's log record through [Debug your site](debug-your-site.md).

For reading the Worker's logs beyond these checks, see [Debug your site](debug-your-site.md).

### Roll back to the old key

Until the old key is deleted, pushing its base64 with the same command restores signing with it immediately.

To roll back, follow this step:

- In the site's directory, run the command for your platform from [Push the new key to the Worker](#push-the-new-key-to-the-worker), with the old key's file in place of the new one.

The push deploys at once, so the site publishes on the old key while the new key is diagnosed. The rollback needs the old key's file. A site the setup command created never kept one, so on such a site [Generate a third key](#generate-a-third-key) applies.

### Generate a third key

After the deletion, a failed key is replaced with a third key.

To replace a failed key after the deletion, follow these steps:

1. Generate another key, as in [Generate a new key](#generate-a-new-key).
2. Push it, as in [Push the new key to the Worker](#push-the-new-key-to-the-worker).
3. Run the checks in [Verify the new key](#verify-the-new-key).
4. On the App's settings page on GitHub, delete the failed key, which is the one generated before the third key.

## See also

The following pages cover the setup, the reasoning, and the references this page links:

- [Register the GitHub App](add-cairn-to-a-sveltekit-app.md#register-the-github-app), for registering the App the first time.
- [The GitHub App's reach](security-model.md#the-github-apps-reach), for what the key and its installation token can write.
- The [`loadHealth`](../reference/sveltekit.md#loadhealth) reference entry, for the signing self-test behind `/healthz`.
- The [log events reference](../reference/log-events.md), for the `github.unreachable` row.
- GitHub's [Managing private keys for GitHub Apps](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps), for the key controls.
- Cloudflare's [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/), for `wrangler secret put` and gradual deployments.
