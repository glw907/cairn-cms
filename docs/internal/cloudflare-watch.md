# Platform watch: Cloudflare

These are the Cloudflare features cairn has looked at and doesn't use. A monthly cloud routine,
`cairn Cloudflare capability review (monthly)`, reads this list and emails a report. When a status
changes, update its entry here. When a trigger fires, file a `BACKLOG.md` item and remove the entry.

## Cache API caching for `/media`

- **Status (2026-10-06):** available, not used (Geoff, 2026-10-04).
- **Today:** `src/lib/sveltekit/media-route.ts` sends `Cache-Control: public, max-age=31536000,
  immutable`. A read reaches R2 unless the browser or the zone cache holds the file.
- **Why not:** the [Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/) stores
  and deletes in one data center only, so a deleted image would stay for up to a year in the others.
  A global purge needs a token and zone ID for each site.
- **Trigger:** a measured R2 cost or `/media` latency problem on a production site.

## R2 Local Uploads

- **Status (2026-08-21):** [open beta since 2026-02-03](https://developers.cloudflare.com/changelog/post/2026-02-03-r2-local-uploads/).
- **Today:** `src/lib/media/store.ts` makes a plain `bucket.put()` call.
- **Why not:** an operator turns it on for each bucket, so the engine has nothing to change.
- **Trigger:** general availability. `docs/admin` then gets a one-line tip.

## Secrets Store for a shared GitHub App key

- **Status (2026-08-21):** [beta since 2025-04-09](https://developers.cloudflare.com/changelog/post/2025-04-09-secrets-store-beta/).
- **Today:** each site holds its own copy of `GITHUB_APP_PRIVATE_KEY_B64` as a Worker secret.
- **Why not:** the operator decides where a secret lives. `cairn new` is where cairn would offer it.
- **Trigger:** general availability, and a binding that `cairn new` can write into a site's
  `cloudflare.config.ts`.

## Email Sending event subscriptions

- **Status (2026-08-21):** [shipped 2026-07-15](https://developers.cloudflare.com/changelog/post/2026-07-15-event-subscriptions/), delivered through Queues.
- **Today:** `src/lib/mail/send.ts` sees only a failure at the moment it sends. A later bounce or
  complaint is invisible.
- **Why not:** sign-in mail alone doesn't justify running a queue consumer.
- **Trigger:** a site loses mail to silent bounces, or the engine needs a queue consumer anyway.

## Email Sending named recipients

- **Status (2026-08-21):** [generally available](https://developers.cloudflare.com/email-service/examples/email-sending/recipients/).
- **Today:** `src/lib/mail/send.ts` sends bare addresses, with no display name.
- **Why not:** a sender name is the site's choice, and no site has asked.
- **Trigger:** a site wants a display name on its sign-in mail.

## D1 Sessions API and read replication

- **Status (2026-08-21):** public beta since 2025-04-10, by the [D1 release notes](https://developers.cloudflare.com/d1/platform/release-notes/).
- **Today:** `src/lib/auth/store.ts` uses the plain D1 binding.
- **Why not:** sign-in traffic is low, and its reads must be correct.
- **Trigger:** general availability in the D1 release notes.

## Images binding

- **Status (2026-08-21):** [generally available since 2026-06-10](https://developers.cloudflare.com/changelog/post/2026-06-10-hosted-images-binding/).
- **Today:** the engine serves the full-size file. A theme that wants another size builds a
  `/cdn-cgi/image/` URL, as the `cairn-extending-a-site` skill's `references/media.md` shows.
- **Why not:** those URLs are cached at the edge and use no Worker CPU time.
- **Trigger:** a site needs a transform that the URL form can't express.
