# Admin smoke test (local, per task)

## Contents

- [What it covers](#what-it-covers)
- [The session model](#the-session-model)
- [1. Build and migrate](#1-build-and-migrate)
- [2. Seed the editors and the session](#2-seed-the-editors-and-the-session)
- [3. Start the server](#3-start-the-server)
- [4. Run the checklist](#4-run-the-checklist)
- [5. The magic-link round trip](#5-the-magic-link-round-trip)
- [6. Clean up](#6-clean-up)
- [Notes](#notes)
- [Appendix: Delete and rename](#appendix-delete-and-rename)
- [Appendix: Media actions](#appendix-media-actions)

## What it covers

How to exercise the showcase's embedded `/admin` against a real Worker each task: a session minted
by a D1 row, then the magic-link round trip read from the local `send_email` output. Run it after
the package gates pass on an `auth-data` task; it is the live half of the task's verification.

It smokes `examples/showcase` on a default build, with no `VITE_CAIRN_E2E`, served by
`vite preview`, so the real guard answers and the dev backend is folded out. The showcase's
`cloudflare.config.ts` declares no custom domain, so the Worker sees the local request's host.

The outputs below are from a run on 2026-12-19 from a cleared `.cloudflare/state`, with `$SMOKE` a folder outside
the repository. Every `cf` command runs with `CF_SEND_TELEMETRY=false DO_NOT_TRACK=1` exported, from
`examples/showcase`. `<auth id>` is the `AUTH_DB` id in `cloudflare.config.ts`,
`00000000-0000-4000-8000-000000000000` in the showcase. Local state lives in
`examples/showcase/.cloudflare/state`, which `cf --local` and `vite preview` share, so a row a step
writes is live in a running preview with no restart.

## The session model

Sign-in is self-owned on D1. A session is a row in the `session` table (`id`, `email`,
`expires_at`, `created_at`). The row stores the lowercase-hex SHA-256 of the cookie's value, never
the value. The guard hashes the cookie, finds the row, and reads the role from the `editor` row on
every request, so a role change applies on the next request. Minting a session needs no signing: seed
an `editor` row, then insert a `session` row under the digest of an id you choose, and send that id as
the cookie. On local http the cookie is `cairn_session`; on a deployed https Worker it takes the
`__Host-` prefix.

## 1. Build and migrate

From the repository root run `npm run package`, then from `examples/showcase`:

```bash
npm run build
npm run migrate < /dev/null
```

`npm run migrate` applies both local databases: `AUTH_DB` from the package's migrations folder,
then `APP_DB` from `migrations-app`, so `/admin/signups` has its table. `npm run migrate:remote`
is the deploy's form, and a smoke never runs it. Each apply prints
`Using fallback value in non-interactive context: yes` and a status line for each file. The auth
database's lines:

```text
? About to apply 5 migration(s)
Your database may not be available to serve requests during the migration, continue?
  Using fallback value in non-interactive context: yes
[
  { "name": "0000_auth.sql", "status": "✅" },
  { "name": "0001_roles.sql", "status": "✅" },
  { "name": "0002_audit.sql", "status": "✅" },
  { "name": "0003_preview.sql", "status": "✅" },
  { "name": "0004_login_nonce.sql", "status": "✅" }
]
```

`APP_DB` then prints one line, `0000_signups.sql`, with the same status.

## 2. Seed the editors and the session

`cf d1 query --local` is refused, so the seed rows go in as a migration in a scratch folder under a
table of their own, `smoke_seed`, which keeps them out of the auth migrations' record. Two editors:
an owner for the minted session, and an editor for the magic-link request, since a request for an
address with no `editor` row sends nothing. The session id is random for each run and the row
expires in an hour, so a seed that reached a real database would hold no known cookie for long.
`INSERT OR REPLACE` lets the seed run twice on one local D1. A second run needs a new file name,
since cf records each applied file.

**Run the seed only against local state.** Every `cf` command reaches the live account unless it
says otherwise, so the seed and the cleanup carry both `--local` and `--persist-to`. Never adapt
this step to a deployed site.

```bash
SID=$(openssl rand -hex 32)
DIGEST=$(printf %s "$SID" | sha256sum | cut -d' ' -f1)
EXPIRES=$(( ($(date +%s) + 3600) * 1000 ))
mkdir -p "$SMOKE/seed"
cat > "$SMOKE/seed/0000_smoke.sql" <<SQL
INSERT OR REPLACE INTO editor (email, display_name, role, created_at)
  VALUES ('smoke-owner@example.com', 'Smoke Owner', 'owner', 0),
         ('smoke4@example.com', 'Smoke Editor', 'editor', 0);
INSERT OR REPLACE INTO session (id, email, expires_at, created_at)
  VALUES ('$DIGEST', 'smoke-owner@example.com', $EXPIRES, 0);
SQL
npx cf d1 migrations apply <auth id> --local --persist-to .cloudflare/state \
  --dir "$SMOKE/seed" --table smoke_seed < /dev/null
```

```text
? About to apply 1 migration(s)
  Using fallback value in non-interactive context: yes
[ { "name": "0000_smoke.sql", "status": "✅" } ]
```

## 3. Start the server

The default build declares `PUBLIC_ORIGIN` as `http://localhost:4173`, the origin a magic link
carries, so the server takes that port. Another session's server on the port would answer for this
one, so first confirm nothing listens:

```bash
ss -ltn 'sport = :4173'    # must print the header line alone
npx vite preview --port 4173 --strictPort    # a background shell
```

Write its output to `$SMOKE/preview.log`, which step 5 reads. It is ready when its log prints
`Local:   http://localhost:4173/`. It also prints
`Missing required secrets for Worker "cairn-showcase": GITHUB_APP_PRIVATE_KEY_B64` and serves anyway.
The warning names `.env` among the files it reads; keep a local secret in `.dev.vars`, and never
in a file git tracks. With no App key a Save fails at the key import, so this smoke covers sign-in and
the guard, never a commit. [Delete and rename](#appendix-delete-and-rename) has a build of its own.

## 4. Run the checklist

```bash
B=http://localhost:4173
CK="Cookie: cairn_session=$SID"
curl -s -o /dev/null -w '%{http_code}\n' -H "$CK" $B/admin/posts                     # 200
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' $B/admin/posts              # 303 -> /admin/login
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' $B/admin                    # 303 -> /admin/login
curl -s -o /dev/null -w '%{http_code}\n' $B/admin/login                              # 200
curl -s -o /dev/null -w '%{http_code}\n' $B/                                         # 200
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' -H "$CK" $B/admin           # 307 -> /admin/posts
curl -s -H "$CK" $B/admin/posts | grep -o 'New post' | head -1                       # present
curl -s -H "$CK" $B/admin/posts | grep -o 'href="/admin/editors"' | head -1          # present for an owner
curl -s -H "$CK" $B/admin/posts | grep -o 'cairn-admin' | head -1                    # the admin shell class
```

The run printed:

```text
200
303 http://localhost:4173/admin/login
303 http://localhost:4173/admin/login
200
200
307 http://localhost:4173/admin/posts
New post
href="/admin/editors"
cairn-admin
```

When a task changes delete or rename, also send each action without a CSRF token. The guard answers
403 to both, and the preview's log gains two `guard.refused` records with the reason `csrf`:

```bash
for a in 'posts?/delete' 'posts/2026-01-15-hello?/rename'; do
  curl -s -o /dev/null -w '%{http_code}\n' -H "$CK" -H "Origin: $B" -d 'id=x&slug=y' "$B/admin/$a"
done
```

The reference's `New Post` is now `New post`. An editor list renders no entries here, since a default
build reads content from GitHub and has no App key.

A same-origin form POST needs an `Origin` header that matches the server, or SvelteKit's origin check
answers 403 before the guard runs, so every POST below carries `-H "Origin: $B"`.

## 5. The magic-link round trip

Request a link for the seeded editor with the login form's CSRF pair, then read the message the
preview wrote. The preview's log names each message's file under
`.cloudflare/tmp/email/<miniflare id>/email-text/`.

```bash
J="$SMOKE/jar.txt"
curl -s -c "$J" $B/admin/login -o /dev/null
CSRF=$(awk '$6 == "cairn_csrf" {print $7}' "$J")
curl -s -b "$J" -c "$J" -o /dev/null -w '%{http_code}\n' -X POST -H "Origin: $B" -H 'Accept: text/html' \
  --data-urlencode "csrf=$CSRF" --data-urlencode 'email=smoke4@example.com' "$B/admin/login?/request"
F=$(ls -t .cloudflare/tmp/email/*/email-text/*.txt | head -1)
LINK=$(grep -oE 'http://localhost:4173/[^ ]+' "$F" | head -1)
curl -s -b "$J" -c "$J" "$LINK" > "$SMOKE/confirm.html"
TOK=$(grep -oE 'name="token" value="[^"]+"' "$SMOKE/confirm.html" | sed -E 's/.*value="([^"]+)"/\1/')
CS=$(grep -oE 'name="csrf" value="[^"]+"' "$SMOKE/confirm.html" | sed -E 's/.*value="([^"]+)"/\1/')
curl -s -b "$J" -c "$J" -o /dev/null -w '%{http_code} %{redirect_url}\n' -X POST -H "Origin: $B" -H 'Accept: text/html' \
  --data-urlencode "token=$TOK" --data-urlencode "csrf=$CS" "$B/admin/auth/confirm?/confirm"
grep -c cairn_session "$J"
curl -s -b "$J" -o /dev/null -w '%{http_code}\n' $B/admin/posts
```

The request answered `200` and the preview's log printed:

```text
send_email binding called with MessageBuilder:
From: cms@showcase.test
To: smoke4@example.com
Subject: Sign in to Waymark
Text: <showcase>/.cloudflare/tmp/email/miniflare-2562589930e500714ac6080a1e9b4c0e/email-text/<message id>@showcase.test.txt
```

The link was `http://localhost:4173/admin/auth/confirm?token=<redacted>`, whose page holds a form
with a hidden `token` and `csrf`. The link carries `PUBLIC_ORIGIN`'s port, never the port of the
request, which is why the server takes 4173. Request a link once per run: a second request for the
same address inside the throttle window rebinds the pending token to the jar that asked last and
sends no mail, so the newest message file still holds the live link. The confirm and the cookie it set printed:

```text
303 http://localhost:4173/admin
1
200
```

A second context that follows the spent link, with a fresh cookie jar, is refused and gets no
session cookie:

```bash
J2="$SMOKE/jar2.txt"
curl -s -c "$J2" "$LINK" > "$SMOKE/confirm2.html"
TOK2=$(grep -oE 'name="token" value="[^"]+"' "$SMOKE/confirm2.html" | sed -E 's/.*value="([^"]+)"/\1/')
CS2=$(grep -oE 'name="csrf" value="[^"]+"' "$SMOKE/confirm2.html" | sed -E 's/.*value="([^"]+)"/\1/')
curl -s -b "$J2" -c "$J2" -o /dev/null -w '%{http_code} %{redirect_url}\n' -X POST -H "Origin: $B" -H 'Accept: text/html' \
  --data-urlencode "token=$TOK2" --data-urlencode "csrf=$CS2" "$B/admin/auth/confirm?/confirm"
grep -c cairn_session "$J2"
```

```text
303 http://localhost:4173/admin/login?error=no-pending-request
0
```

The preview's log holds one record of each sign-in event, counted with
`grep -oE "event: 'auth\.[a-z.]+'" "$SMOKE/preview.log" | sort | uniq -c`:

```text
      1 event: 'auth.link.refused'
      1 event: 'auth.link.requested'
      1 event: 'auth.link.sent'
      1 event: 'auth.session.created'
      1 event: 'auth.token.confirmed'
      1 event: 'auth.token.minted'
```

The `auth.link.refused` record is the spent link's. The token is stored hashed and can't be replayed from the database, which is why
the seeded session row is the no-email shortcut for the curl checks.

## 6. Clean up

Delete the smoke sessions and the two seeded editors, through the same migration form under a table
of its own, then confirm both cookies now redirect:

```bash
mkdir -p "$SMOKE/clean"
cat > "$SMOKE/clean/0000_smoke_clean.sql" <<'SQL'
DELETE FROM session WHERE email IN ('smoke-owner@example.com', 'smoke4@example.com');
DELETE FROM editor WHERE email IN ('smoke-owner@example.com', 'smoke4@example.com');
SQL
npx cf d1 migrations apply <auth id> --local --persist-to .cloudflare/state \
  --dir "$SMOKE/clean" --table smoke_clean < /dev/null
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' -H "$CK" $B/admin/posts
curl -s -b "$J" -o /dev/null -w '%{http_code} %{redirect_url}\n' $B/admin/posts
```

```text
[ { "name": "0000_smoke_clean.sql", "status": "✅" } ]
303 http://localhost:4173/admin/login
303 http://localhost:4173/admin/login
```

Stop the server by the pid `ss -ltnp 'sport = :4173'` names, with its child `workerd`: `claude-kill <pid>` printed
`stopped: pid 707933, tree [707933, 708007]`, and `ss -ltn 'sport = :4173'` then printed the header
line alone. Never stop a `workerd` by name, since other sessions run their own. Deleting
`.cloudflare/state` resets the local D1 and R2 entirely.

## Notes

- A default build reads content from GitHub, so with no App key a Save fails at the key import
  (`src/lib/github/signing.ts`) before any commit is attempted. The log then shows
  `admin.action.failed`, never `commit.failed`. Prove the commit path against a deployed site with a
  real App.
- `cf --json` output is plain JSON. A list command also prints a `result_info:` line to stderr, so
  read stdout alone when you parse it.

## Appendix: Delete and rename

Run this when a task changes either action. It uses the end-to-end build, whose dev backend holds
the fixture content in memory and signs in a Demo Editor. That backend stands in for GitHub and for
the guard, so it proves the action's own code in workerd and neither of those two. From
`examples/showcase`, with nothing on port 4173:

```bash
B=http://localhost:4173; J="$SMOKE/dev.txt"
VITE_CAIRN_E2E=1 npx vite build
CAIRN_DEV_BACKEND=1 CAIRN_DEV_CONTENT=fixtures PUBLIC_ORIGIN=$B \
  npx vite preview --port 4173 --strictPort --host 127.0.0.1    # a background shell
curl -s -c "$J" -o /dev/null $B/admin/posts
CS=$(awk '$6 == "cairn_csrf" {print $7}' "$J")
post() { curl -s -b "$J" -X POST -H "Origin: $B" -H 'Accept: application/json' \
  -H 'x-sveltekit-action: true' --data-urlencode "csrf=$CS" --data-urlencode "$2" "$B$1"; echo; }
file() { curl -s -b "$J" -o /dev/null -w '%{http_code}\n' \
  "$B/test/branch-file?branch=main&path=src/content/posts/$1.md"; }
post '/admin/posts/2026-06-first-custom?/rename' 'slug=first-renamed'
file 2026-06-first-custom; file first-renamed
post '/admin/posts?/delete' 'id=2026-06-first-empty'
file 2026-06-first-empty
curl -s -b "$J" $B/test/last-commit    # the manifest in it lists first-renamed and neither old id
```

The run on 2027-01-02 printed:

```text
{"type":"redirect","status":303,"location":"/admin/posts/first-renamed?renamed=1"}
404
200
{"type":"redirect","status":303,"location":"/admin/posts"}
404
```

The preview's log holds two `commit.succeeded` records. Stop the server as step 6 does. Step 1
puts the default build back, and step 4 holds the guard's half of the check.

## Appendix: Media actions

The scan, the purge, and the bulk delete read the committed `media.json` from GitHub, so they need a
real GitHub App key. On a local default build with no key they stay unrun; run them against a
deployed site with its key set, with that site's origin in place of `http://localhost:4173`.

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
   curl -s -D - -H "$CK" http://localhost:4173/admin/media -o /dev/null | grep -i 'set-cookie: cairn_csrf'
   ```
   Take the token from the `Set-Cookie` line (everything between `cairn_csrf=` and the next
   `;`), and build a combined cookie header for the POSTs below:
   ```bash
   CSRF="<paste the token>"
   CSRF_CK="Cookie: cairn_session=$SID; cairn_csrf=$CSRF"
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
   The bucket's name is the `name` of `MEDIA_BUCKET`'s `bindings.r2` entry in
   `cloudflare.config.ts` (`cairn-showcase-media` in the showcase), never the binding's name:
   ```bash
   printf %s throwaway > "$SMOKE/orphan.bin"
   npx cf r2 objects put media/de/deadbeef00000001.bin --bucket-name cairn-showcase-media \
     --file "$SMOKE/orphan.bin" --local < /dev/null
   npx cf r2 objects get media/de/deadbeef00000001.bin --bucket-name cairn-showcase-media \
     --local --text < /dev/null    # prints throwaway
   ```
   Leave out `--local` to reach the deployed bucket.

3. **Run the scan** (`?/mediaOrphanScan`). The action reads no form fields at all, but SvelteKit
   still needs a recognized form body on the POST or it 415s, so send a `FormData` with a dummy
   field (the component itself posts an empty `FormData`, which curl cannot construct directly):
   ```bash
   curl -s -X POST "http://localhost:4173/admin/media?/mediaOrphanScan" \
     -H "$CSRF_CK" -H "X-Cairn-CSRF: $CSRF" -H "Origin: http://localhost:4173" \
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
   curl -s -X POST "http://localhost:4173/admin/media?/mediaOrphanScan" \
     -H "$CSRF_CK" -H "X-Cairn-CSRF: $CSRF" -H "Origin: http://localhost:4173" -F "x=1" | node -e '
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
   curl -s -X POST "http://localhost:4173/admin/media?/mediaOrphanPurge" \
     -H "$CSRF_CK" -H "X-Cairn-CSRF: $CSRF" -H "Origin: http://localhost:4173" \
     -F "key=media/de/deadbeef00000001.bin" \
     -F "confirm=1"
   ```
   A successful purge answers `{ purged, skippedClaimed, failed }`; `purged` should list the
   seeded key.

   > **R2 delete propagation lag.** After a purge, verify with the Worker's own orphan scan
   > (rerun step 3 and confirm the key is gone from `orphanedBytes`), not `cf r2 objects get`
   > by the exact key: a direct get can still return the byte for a short window after the
   > delete, R2's own propagation lag, not a failed purge.

6. **Bulk delete** (`?/mediaBulkDelete`). This targets committed, unreferenced `media.json` rows,
   not raw R2 orphans, so the seeded object above has nothing to delete here (it has no manifest
   row). Upload one disposable test image through the admin UI in a browser instead, copy its
   content hash from the Library screen, then:
   ```bash
   curl -s -X POST "http://localhost:4173/admin/media?/mediaBulkDelete" \
     -H "$CSRF_CK" -H "X-Cairn-CSRF: $CSRF" -H "Origin: http://localhost:4173" \
     -F "hash=<16-hex content hash>"
   ```
   Repeat `-F "hash=..."` once per asset for a real multi-select. A successful call answers
   `{ deleted, skipped, failed }`; a `skipped` row with reason `still-referenced` means the
   server's fresh recheck found a use the client's stale count missed, the authoritative gate
   `mediaBulkDeleteAction`'s own docstring describes, not a bug.

7. **Clean up.** Remove `$SMOKE/orphan.bin`. If the bulk delete above did not already remove the
   disposable test image's row, delete it through the Library UI, then rerun the scan once more
   to confirm nothing but the deliberately-seeded key was ever touched.
