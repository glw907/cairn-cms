# Turn on tidy and set the AI posture

Two separate decisions. Tidy is the editor's AI copy-edit, which sends text to Anthropic under the
site's key. The AI posture is what `robots.txt` says to training crawlers.

Contents:

- [Turn tidy on](#turn-tidy-on)
- [Set the AI posture](#set-the-ai-posture)

## Turn tidy on

Tidy's settings live in two places. Put each setting in its own place:

| Setting | Where |
|---|---|
| On/off, model, house conventions | `tidy` block of the committed site config (`src/site/site.config.yaml` on a scaffold) |
| Custom client | `tidyClient` on a `createCairnAdmin` call in a server module of the site's own, which the admin server route files re-export in place of the stock admin |
| API key | Worker secret `ANTHROPIC_API_KEY` |

The call deadline is fixed at 30 seconds. Neither the site config nor `createCairnAdmin` sets it.

1. Install the optional peer the tidy call imports: `npm install @anthropic-ai/sdk`. Without it,
   every call refuses with `Run npm install @anthropic-ai/sdk.` and logs `tidy.failed`
   `reason: sdk_missing`. The site still builds without it.
2. In the site config, set the switch and, if wanted, the model. Leave the existing `conventions`
   block as it is.

   ```yaml
   tidy:
     enabled: true
     model: claude-haiku-5-5
   ```

   The default model is `claude-sonnet-5-5`. The parser does not check the id; a model Anthropic
   rejects surfaces on the first call as `tidy.failed` `reason: invalid_request`.
3. To route the call through a gateway, pass `tidyClient`, a factory `({ apiKey }) => TidyClient`
   whose `tidy(request, options)` resolves `{ corrected, refused, tokens: { input, output } }`.
   A scaffold's stock admin takes no options, so build the site's own admin in a server module
   and point the two admin server route files at it, as `cairn-building-admin-screens`'s
   `admin-mount.md` shows under "An admin of the site's own".

   <!-- snippet-check-skip: continues the site's own server module, which declares runtime and the client -->
   ```ts
   const admin = createCairnAdmin({ runtime, tidyClient });
   ```
4. Tell the developer to set the key themselves, from a file. Never write a key into the repo, a
   `bindings.text` value, or a committed `.dev.vars`, and never put it on a command line. With the
   key saved in `../anthropic-key.txt`, outside the repository, these commands write it into
   `../key.json`, send the file to the Worker named by `worker.name` in `cloudflare.config.ts`, and
   delete both files:

   ```sh
   node -e "const fs = require('fs'); fs.writeFileSync('../key.json', JSON.stringify({ secrets: { ANTHROPIC_API_KEY: { type: 'secret_text', text: fs.readFileSync('../anthropic-key.txt', 'utf8').trim() } } }))"
   npx cf workers secrets bulk-edit --worker <worker> --file ../key.json
   node -e "['../key.json', '../anthropic-key.txt'].forEach((f) => require('fs').rmSync(f))"
   ```

   Keep the `secrets` object around the key: without it the command succeeds and changes nothing.
   Then declare the key: uncomment `ANTHROPIC_API_KEY: bindings.secret()` under `worker.env` in
   `cloudflare.config.ts`, the line setup writes as a comment, or add it. A deploy refuses a declared
   secret that was never set, so set the key first. On a Worker not yet deployed, pass the key to
   the first deploy's `--secrets-file` instead, as `references/adopt-cairn.md` does for the GitHub
   App key.

5. Commit and deploy. The runtime takes the site config at build, so a change to `tidy` (including
   an editor's save of the conventions on `/admin/settings`, which commits to the default branch)
   reaches tidy only after the next deploy. Until then `/admin/settings` shows the committed values
   and tidy still works from the deployed ones; the save message says so.

Under the dev backend, the scaffold's server module builds `client` from `createFakeAnthropic()`
(`@glw907/cairn-cms-dev`) inside the `__CAIRN_DEV_BUILD__` gate, and the dev handle sets a dummy key,
so local runs never reach Anthropic.

**Verify on the deployed site.** `/admin/settings` probes the key: the conventions with the model
label means on with a key (a soft-failed probe looks the same), `Tidy is not set up yet` means off or
no key, `Tidy's key isn't working` means Anthropic rejects it. Then run Tidy once on a draft; that is
the only check of the SDK and the model. The edit screen hides the Tidy button when no key is bound,
so a draft that shows no button on a site with `enabled: true` points at the key.

| Refusal message | Cause | Fix |
|---|---|---|
| `Tidy is not enabled for this site.` | Deployed config lacks `enabled: true` | Set it, deploy |
| `...the Anthropic API key is missing.` | No secret bound (the edit screen hides the button when the key is absent, so this shows only on a screen loaded before the key was removed, or on a direct request) | Set the secret from a file (step 4) |
| `This is too long to tidy at once...` | Over about 24,000 characters, or a proofread that hit the output cap | Editor tidies a selection |
| Mentions `npm install @anthropic-ai/sdk` | SDK not installed | Install, deploy |
| Tells the editor to contact the developer | Key rejected (`auth`); Tidy hides for 10 minutes | Bind a working key |
| Names the model and `tidy.model` | Model id rejected | Set a supported model |
| `Tidy could not finish. Try again.` | `timeout`, `abort`, or `model` | Retry; tidy a shorter selection for repeated timeouts |
| `...changed more than the wording, so it was discarded...` | Structural check discarded the result | None; text unchanged |

A save of the conventions answers 404 `Site config not found` when `src/site/site.config.yaml`
holds no file, and 404 `Tidy is not enabled for this site` with tidy
off. The save rewrites only `tidy.conventions`, so a comment inside that block is lost.

## Set the AI posture

1. In `cairn-site.json`, set `"aiPosture": "decline"` (or `"invite"`). `cairn.config.ts` reads it
   onto the adapter. Unset emits nothing, byte-identical to a site that never states one.
2. Serve it from the robots route. Setting it on the adapter or in the record alone changes nothing
   served: the route must hand it to `buildRobotsResponse`. The stock route does, so a site on it
   needs no edit:

   ```ts
   // src/routes/robots.txt/+server.ts
   export { robotsTxt as GET } from '@glw907/cairn-cms/stock/robots';

   export const prerender = true;
   ```

   A site with its own robots route passes `posture: cairn.aiPosture` to `buildRobotsResponse`.
   Older scaffolds omit that line.

3. Deploy. `'decline'` adds a `Content-Signal: ai-train=no` line and one `Disallow: /` group per
   known training crawler.

Say plainly that a robots.txt is a request only crawlers that honor it follow; it enforces nothing.
