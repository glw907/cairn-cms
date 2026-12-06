# Admin smoke test (local, per task)

## Contents

- [The session model (read this once)](#the-session-model-read-this-once)
- [Prerequisites (once per machine)](#prerequisites-once-per-machine)
- [The procedure](#the-procedure)
- [Notes](#notes)
- [Appendix: Media actions](#appendix-media-actions)


How to exercise a site's embedded `/admin` against a real Worker each task, without the
email round-trip. Run this on both consumer sites (ecnordic-ski and 907-life) after the
package gates pass; it is the live half of a task's verification.

> **Custom-domain sites: smoke against the deployed https Worker, not local http.** Both
> consumer sites declare a `custom_domain` route in `wrangler.toml` (`pattern = "907.life"`,
> `custom_domain = true`). Under `wrangler dev`, the Worker then resolves `event.url` to the
> production https origin regardless of the local request host, so a local `http://localhost`
> request to `/admin` matches the guard's deployed-http branch and serves the `0.34.0`
> "admin needs a secure connection" page (HTTP 400) instead of the login. The "wrangler dev over
> http is exempt" path below does not apply to these sites: the host the guard sees is the custom
> domain, never `localhost`. Run the checklist against the deployed `https://<site>` Worker
> instead, and insert the session row into the **remote** D1 with `wrangler d1 execute <db>
> --remote` (same SQL as the `--local` form below). Over https the guard's http branch never
> fires, so `/admin/login` returns `200` and the authed checks work. The `--local` flow below
> still fits a site with no `custom_domain` route.

## The session model (read this once)

Auth is self-owned on D1. There is no better-auth, no signed cookie, and no `AUTH_SECRET`.
A session lives in the `session` table with columns `id`, `email`, `expires_at`, and
`created_at`. The cookie value is the opaque `id` itself. The guard reads the cookie, looks
up the row by `id`, and resolves the editor by joining the `editor` table on `email`. Because
the role comes from the `editor` row on every request, a role change takes effect on the next
request, and an expired or missing session redirects to `/admin/login`.

That structure is what makes the smoke easy. To mint a session you do not need to forge or
sign anything. You seed an `editor` row, then insert a `session` row with an `id` you choose,
an `expires_at` in the future, and that editor's `email`. Sending the chosen `id` back as the
session cookie is a logged-in request.

The cookie name depends on the scheme. On the deployed https Worker the cookie is Secure and
takes the `__Host-` prefix, so the header is `Cookie: __Host-cairn_session=<id>`. On a local
http `wrangler dev` the prefix is dropped (browsers require Secure for `__Host-`), so the
header is `Cookie: cairn_session=<id>`. Use the form that matches the Worker you are hitting.

## Prerequisites (once per machine)

- The local D1 exists with the auth schema. On a consumer site, running `wrangler dev` once
  applies the migration in `migrations/`. Confirm the tables with:
  ```bash
  npx wrangler d1 execute <db> --local --command "SELECT name FROM sqlite_master WHERE type='table';"
  ```
  where `<db>` is the site's AUTH_DB name (`cairn-ecnordic-auth` / `cairn-907-auth`). You
  should see `editor`, `magic_token`, and `session`.
- A seeded editor in the local D1. If `SELECT email, role FROM editor;` has no owner, seed one
  (timestamps are epoch milliseconds):
  ```bash
  npx wrangler d1 execute <db> --local --command \
    "INSERT INTO editor (email, display_name, role, created_at) \
     VALUES ('you@example.com', 'Dev Owner', 'owner', 0);"
  ```
- **The showcase path.** The showcase does not apply its migration on `wrangler dev`. From the
  repo root run `npm run package`, then from `examples/showcase` run a plain `npm run build`
  (no `VITE_CAIRN_E2E`), apply the migration, and seed two editors: an `owner` for the minted
  session and an `editor` for the magic-link request. A link request for an address with no
  `editor` row sends nothing, so the round trip needs the second row. The session id for the
  sole-owner mint is `smoke-owner`. The `session` table stores the id's SHA-256 digest in lowercase
  hex, never the id, so the row carries `printf %s smoke-owner | sha256sum`, which prints
  `2f835475beb44a1ef7d2dd3493edfe329861904f6b53987c26220fd6404db2bf`. `INSERT OR REPLACE` lets the
  seed run twice on one local D1.
  ```bash
  npm run build
  npx wrangler d1 migrations apply AUTH_DB --local
  npx wrangler d1 execute cairn-showcase-auth --local --command "INSERT OR REPLACE INTO editor (email, display_name, role, created_at) VALUES ('smoke-owner@example.com', 'Smoke Owner', 'owner', 0), ('smoke4@example.com', 'Smoke Editor', 'editor', 0);"
  npx wrangler d1 execute cairn-showcase-auth --local --command "INSERT OR REPLACE INTO session (id, email, expires_at, created_at) VALUES ('2f835475beb44a1ef7d2dd3493edfe329861904f6b53987c26220fd6404db2bf', 'smoke-owner@example.com', 4070908800000, 0);"
  npx wrangler dev --port 8787
  ```
- After changing the adapter's `roles`, rerun the content manifest with `npx cairn-manifest`.
  `site-facts.json` goes stale when the roles change, and the build then fails.

## The procedure

1. **Check the port, then start the Worker** in the site repo. Another session's worker on the
   port would answer for this one, so first confirm nothing listens:
   ```bash
   ss -ltn 'sport = :8787'           # must print no listener; pick another port if it does
   npx wrangler dev --port 8787      # a background shell, or pipe to `sleep infinity`
   ```
   Wait until the new server's log says `Ready on http://localhost:8787`.

2. **Mint a session row** for the seeded editor. Pick any id you can recognize later, and set
   `expires_at` well into the future. The row stores the id's lowercase-hex SHA-256 digest, never
   the id, and the cookie carries the id itself. This example uses the id `smoke-owner` and the
   year 2099 in epoch milliseconds:
   ```bash
   printf %s smoke-owner | sha256sum   # 2f835475beb44a1ef7d2dd3493edfe329861904f6b53987c26220fd6404db2bf
   npx wrangler d1 execute <db> --local --command \
     "INSERT INTO session (id, email, expires_at, created_at) \
      VALUES ('2f835475beb44a1ef7d2dd3493edfe329861904f6b53987c26220fd6404db2bf', 'you@example.com', 4070908800000, 0);"
   ```
   Because the local Worker speaks http, the cookie header drops the `__Host-` prefix:
   ```bash
   CK="Cookie: cairn_session=smoke-owner"
   ```
   To smoke an editor-role session, seed an editor-role row in `editor` and mint a second
   `session` row pointing at that email, under the digest of a second id.

3. **Run the checklist.** Anon checks need no cookie; authed checks pass `-H "$CK"`. Expected
   results in parentheses.
   ```bash
   # anon: the guard sends every /admin page to login
   curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:8787/admin            # 303 -> /admin/login
   curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8787/admin/login                       # 200
   curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8787/                                   # 200

   # authed: the index redirects to the first concept, lists render
   curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" -H "$CK" http://localhost:8787/admin     # 307 -> /admin/<first concept>
   curl -s -H "$CK" http://localhost:8787/admin/<concept> | grep -o 'New Post'                        # present
   curl -s -o /dev/null -w "%{http_code}\n" -H "$CK" http://localhost:8787/admin/edit/<concept>/<id>   # 200
   ```
   Confirm the sidebar nav has one entry per `adapter` concept (ecnordic: Posts and Pages;
   907: Posts only), that an owner session shows the `/admin/editors` link and an editor session
   does not, and that the rendered HTML carries the neutral `cairn-admin` shell class. To see
   the live-role read in action, change the editor's role with an `UPDATE editor SET role = ...`
   and rerun an authed check; the new role applies on that next request without a new cookie.

   A same-origin form POST needs an `Origin` header matching the Worker URL, or SvelteKit's origin
   check returns 403 before cairn's guard runs (a missing `Origin` fails it too, and curl sends
   none), so every curl POST below carries `-H "Origin: http://localhost:8787"`.
   With `Accept: text/html` a form action returns a real 303; with curl's default `*/*` it
   returns 200 with the action result serialized in the body (both are correct). The deployed
   site has the same dependency, which is why a consuming site must force HTTPS so the magic-link
   form always posts over a stable https `Origin`. The admin track's
   [Force HTTPS at the edge](../../../../docs/admin/is-it-working.md#force-https-at-the-edge) section covers the fix.

4. **Clean up.** The `session` row holds only a digest, so clean up by the seeded email
   (`smoke-owner@example.com` on the showcase path):
   ```bash
   npx wrangler d1 execute <db> --local --command "DELETE FROM session WHERE email = 'you@example.com';"
   ```
   Stop the Worker. Every `wrangler d1 execute --local` spawns its own `workerd`, so after a
   smoke run there can be stray `workerd` processes. Stop only the PIDs this session started
   (note each PID when you launch it, then `kill <pid>`); never match by name, since other
   sessions' workers are also `workerd`.

5. **The magic-link round trip is scriptable.** `wrangler dev` writes each sent message to
   `.wrangler/tmp/email/`, so a script can request a link, read it from the newest file there, and
   post the confirm page in headless Chromium with Playwright. A second context that follows a
   spent link lands on `/admin/login?error=no-pending-request`; that is the correct refusal, so a
   "not signed in" check must allow it. The token is stored hashed and
   cannot be replayed from the database, which is why the inserted session row is the no-email
   shortcut for the curl smoke itself. Record the results in the pull request. A real login in Firefox
   stays a user step only for a go-live check of a deployed site.

## Notes

- The mint is plain SQL against the local D1, so nothing here is site-specific beyond the
  AUTH_DB name. Both sites share the same auth schema and the same guard behavior.
- This smokes the package behavior through the site shims. Because the two sites' `admin/**`
  routes are byte-identical shims (the F2 invariant), a clean run on one site plus a build and
  type-check on the other is strong; running the checklist on both is the thorough form.
- A site on a placeholder GitHub App key fails a Save at the key import (`src/lib/github/signing.ts`),
  before any commit is attempted. The log then shows `admin.action.failed`, never `commit.failed`,
  and over local http the real commit stays unexercised. Prove the commit path against a deployed
  site with a real App.

## Appendix: Media actions

The Media Library's orphan scan, purge, and bulk delete
(`src/lib/sveltekit/content-routes-media-delete.ts`: `mediaOrphanScanAction`, `mediaOrphanPurgeAction`,
`mediaBulkDeleteAction`) are SvelteKit form actions mounted on `/admin/media`, not plain GET
pages, so smoking them needs the CSRF double-submit pairing on top of the session cookie minted
above. Run these against throwaway assets: a raw R2 object seeded directly (bypassing the app)
for the scan and purge, and a disposable test image uploaded through the admin UI for the bulk
delete. Never point the purge at a real asset.

1. **Mint the CSRF pairing.** Every unsafe (POST) admin request checks a cookie/header (or
   cookie/field) pair, the cairn-owned double-submit the guard enforces
   (`src/lib/sveltekit/guard.ts`, Rule 1). The cookie is minted lazily the first time an authed
   admin page loads (`issueCsrfToken` in `src/lib/sveltekit/csrf.ts`), named `cairn_csrf` on
   local http and `__Host-cairn_csrf` on a deployed Worker with an https `PUBLIC_ORIGIN`
   configured. It carries `SameSite=Lax` set explicitly and a `Max-Age` matching the session
   cookie's own lifetime, re-anchored (never rotated) on every subsequent authed page load, so a
   token minted once keeps working across tabs for as long as the session does. A GET to
   `/admin/media` with the session cookie from the procedure above sets it if it is not already
   set from an earlier check in this run:
   ```bash
   curl -s -D - -H "$CK" http://localhost:8787/admin/media -o /dev/null | grep -i 'set-cookie: cairn_csrf'
   ```
   Take the token from the `Set-Cookie` line (everything between `cairn_csrf=` and the next
   `;`), and build a combined cookie header for the POSTs below:
   ```bash
   CSRF="<paste the token>"
   CSRF_CK="Cookie: cairn_session=smoke-owner; cairn_csrf=$CSRF"
   ```
   The guard checks the token two ways: `csrfHeaderVerdict` compares an `X-Cairn-CSRF` request
   header straight against the cookie, and only when no header was sent, `csrfTokenVerdict` reads
   the `csrf` field from a cloned form body. The Media Library itself always uses the header: its
   bulk delete (`MediaBulkDeleteDialog.svelte`), scan, and purge (`MediaOrphanTools.svelte`) each
   post a plain `FormData` with no `csrf` field through `postAdminAction` in
   `src/lib/admin/client-action.ts`, which adds the header. The recipes below match that
   transport, not the field fallback.

2. **Seed a throwaway orphan, for the scan and purge.** Put an object straight into R2, bypassing
   the app, at a key with no matching `media.json` row: exactly what `reconcileMedia`
   (`src/lib/media/reconcile.ts`) calls an orphan. The key grammar is
   `media/<first 2 hex of the hash>/<16-hex hash>.<1-5 lowercase alphanumeric ext>`
   (`MEDIA_KEY_RE`); nothing else validates it, since this skips the upload pipeline entirely.
   Find the bucket's resource name (not its Worker binding) under `r2_buckets` in the site's
   `wrangler.jsonc` (for example `{ "binding": "MEDIA_BUCKET", "bucket_name":
   "cairn-showcase-media" }`; `wrangler r2 object put` takes the `bucket_name`):
   ```bash
   echo -n 'throwaway' > /tmp/orphan.bin
   npx wrangler r2 object put <bucket-name>/media/de/deadbeef00000001.bin \
     --local --file /tmp/orphan.bin
   ```
   Use `--remote` against the deployed bucket instead of `--local` on `wrangler dev`'s simulator.

3. **Run the scan** (`?/mediaOrphanScan`). The action reads no form fields at all, but SvelteKit
   still needs a recognized form body on the POST or it 415s, so send a `FormData` with a dummy
   field (the component itself posts an empty `FormData`, which curl cannot construct directly):
   ```bash
   curl -s -X POST "http://localhost:8787/admin/media?/mediaOrphanScan" \
     -H "$CSRF_CK" -H "X-Cairn-CSRF: $CSRF" -H "Origin: http://localhost:8787" \
     -F "x=1"
   ```
   Decode the response (see the next step) and confirm `orphanedBytes` lists
   `media/de/deadbeef00000001.bin`.

4. **Decode the `ActionResult` envelope.** A no-`Accept` POST answers with SvelteKit's serialized
   action JSON, `{"type":...,"status":...,"data":...}`, where `data` is itself a devalue-encoded
   string, not plain JSON (the browser client runs `$app/forms`'s `deserialize` on it; see
   `src/lib/admin/client-action.ts`'s `postAdminAction`). Decode the same way from a shell
   with the `devalue` package (a `package.json` devDependency here, and a transitive dependency
   of `@sveltejs/kit` in any site, so it resolves even unlisted):
   ```bash
   curl -s -X POST "http://localhost:8787/admin/media?/mediaOrphanScan" \
     -H "$CSRF_CK" -H "X-Cairn-CSRF: $CSRF" -H "Origin: http://localhost:8787" -F "x=1" | node -e '
   const { parse } = require("devalue");
   const envelope = JSON.parse(require("fs").readFileSync(0, "utf8"));
   console.log(envelope.type, envelope.status, JSON.stringify(parse(envelope.data), null, 2));
   '
   ```

5. **Purge the orphan** (`?/mediaOrphanPurge`), **irreversible.** Raw R2 bytes have no git history to
   revert. Select each key (the repeated `key` field, from the scan's `orphanedBytes`) and type
   the exact selected count as `confirm`; `mediaOrphanPurgeAction` refuses and deletes nothing
   on any mismatch or empty selection (`confirm !== String(keys.length)`):
   ```bash
   curl -s -X POST "http://localhost:8787/admin/media?/mediaOrphanPurge" \
     -H "$CSRF_CK" -H "X-Cairn-CSRF: $CSRF" -H "Origin: http://localhost:8787" \
     -F "key=media/de/deadbeef00000001.bin" \
     -F "confirm=1"
   ```
   A successful purge answers `{ purged, skippedClaimed, failed }`; `purged` should list the
   seeded key.

   > **R2 delete propagation lag.** After a purge, verify with the Worker's own orphan scan
   > (rerun step 3 and confirm the key is gone from `orphanedBytes`), not `wrangler r2 object get`
   > by the exact key: a direct get can still return the byte for a short window after the
   > delete, R2's own propagation lag, not a failed purge.

6. **Bulk delete** (`?/mediaBulkDelete`). This targets committed, unreferenced `media.json` rows,
   not raw R2 orphans, so the seeded object above has nothing to delete here (it has no manifest
   row). Upload one disposable test image through the admin UI in a browser instead, copy its
   content hash from the Library screen, then:
   ```bash
   curl -s -X POST "http://localhost:8787/admin/media?/mediaBulkDelete" \
     -H "$CSRF_CK" -H "X-Cairn-CSRF: $CSRF" -H "Origin: http://localhost:8787" \
     -F "hash=<16-hex content hash>"
   ```
   Repeat `-F "hash=..."` once per asset for a real multi-select. A successful call answers
   `{ deleted, skipped, failed }`; a `skipped` row with reason `still-referenced` means the
   server's fresh recheck found a use the client's stale count missed, the authoritative gate
   `mediaBulkDeleteAction`'s own docstring describes, not a bug.

7. **Clean up.** Remove `/tmp/orphan.bin`. If the bulk delete above did not already remove the
   disposable test image's row, delete it through the Library UI, then rerun the scan once more
   to confirm nothing but the deliberately-seeded key was ever touched.

> **`wrangler ... --json` prepends a non-JSON notice line.** `wrangler d1 list --json` (and other
> `--json` subcommands) write a "Cloudflare agent skills are available..." line to stdout ahead of
> the JSON, confirmed against this machine's wrangler 4.97.0. Any script parsing piped wrangler
> `--json` output needs a slice-from-the-first-`[`-or-`{` guard, or it breaks a plain `JSON.parse`.
