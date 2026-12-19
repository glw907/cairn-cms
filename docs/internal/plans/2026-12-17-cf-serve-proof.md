# cf-serve proof

The proof for task `cf-serve` of `docs/internal/plans/2026-12-17-cf-spec.md`. The work lives on
`cf-scratch-1`, cut from `origin/main` at `5da3005e0fde95d9f9764765f20ef75266242ca3`. Its draft pull
request ran CI and was closed unmerged.

Scratch 1: 051130bed4b81e3834dd5c231d26ea551062f773

## The three servers

Measured on 2026-12-18 with `E2E_PORT=4400`, so the ports are 4400, 4402, and 4404. CI leaves
`E2E_PORT` unset, which gives 4173, 4175, and 4177. Each command is the one `playwright.config.ts`
prints for that entry. The adapter takes no inspector port, so the Vite plugin takes the first free
one from 9229, and the entries start in order.

Server fixtures: port 4400, state examples/showcase/.cloudflare/state, inspector 9229, command VITE_CAIRN_E2E=1 npm run build && CAIRN_DEV_BACKEND=1 CAIRN_DEV_CONTENT=fixtures PUBLIC_ORIGIN=http://localhost:4400 npx vite preview --port 4400 --strictPort --host 127.0.0.1
Server empty: port 4402, state /tmp/cairn-empty-showcase-4402/.cloudflare/state, inspector 9230, command node e2e/pennant-copy.mjs /tmp/cairn-empty-showcase-4402 && cd /tmp/cairn-empty-showcase-4402 && npm run build:admin-css && VITE_CAIRN_E2E=1 npx vite build --logLevel warn && CAIRN_DEV_BACKEND=1 CAIRN_DEV_CONTENT=empty PUBLIC_ORIGIN=http://localhost:4402 npx vite preview --port 4402 --strictPort --host 127.0.0.1
Server pennant: port 4404, state /tmp/cairn-pennant-showcase-4404/.cloudflare/state, inspector 9231, command node e2e/pennant-copy.mjs /tmp/cairn-pennant-showcase-4404 && node ../../scripts/build/write-site.mjs /tmp/cairn-pennant-showcase-4404 --theme pennant && cd /tmp/cairn-pennant-showcase-4404 && npm run build:admin-css && VITE_CAIRN_E2E=1 npx vite build --logLevel warn && CAIRN_DEV_BACKEND=1 CAIRN_DEV_CONTENT=fixtures PUBLIC_ORIGIN=http://localhost:4404 npx vite preview --port 4404 --strictPort --host 127.0.0.1

The inspector ports come from each server's log, where the second and third print
`Default inspector port 9229 not available, using 9230 instead` and `... using 9231 instead`, and
from `ss -ltn`, which listed 127.0.0.1 on 9229, 9230, 9231, 4400, 4402, and 4404.

## Local

With the three servers up, `curl -s -o /dev/null -w '%{http_code}'` on each one's `/admin/posts`:

```text
4400 localhost:200 127:200
4402 localhost:200 127:200
4404 localhost:200 127:200
```

The fixture post `2026-06-hello` appears on 4400 and 4404 and not on 4402, which serves the empty
site.

## CI

Scratch pull request #428 ran once on `051130bed4b81e3834dd5c231d26ea551062f773` and was closed
unmerged. Its `e2e` check passed (run 50444960955, conclusion `success`):

```text
523 passed (10.9m)
##[notice]none
OK: no dev-backend artifact in the deployable Worker
Worker bundle (gzip): 4498850 bytes; hard budget: 5242880 bytes; free-tier threshold: 3145728 bytes
OK: Worker bundle 4498850 bytes (gzip) is under the 5242880-byte v1 hard budget
OK: gate self-test: markers present in the flagged build's deployable bundle
```

The `##[notice]none` line is the retries notice. The fold step's `npx cf deploy --prebuilt --dry-run`
printed `--dry-run: exiting now.`

Four checks were red, and the task counts none of them:

- `test`: the `check` leg failed to load `examples/showcase/vite.config.ts` with
  `Cannot find package '@sveltejs/adapter-cloudflare'`. The spec expects `test` red until
  `cf-scaffold`.
- `theme-tests` and `theme-catalog`: each made site the lab tools build still carries adapter 9's
  options, which adapter 10 refuses. `cf-scaffold` changes the scaffold.
- `design`: the lab tools pass the old serve's `--inspector-port` to the `preview` script, now
  `vite preview`, which fails with `Unknown option --inspectorPort`. `cf-tools` changes those call
  sites.

## Guards

Over `origin/main...origin/cf-scratch-1`, the test guard's three counts and the pixel guard's two
each print 0.

# cf-green proof

The proof for task `cf-green` of the same spec. The work lives on `cf-scratch-2`, cut from
`origin/cf-scratch-1` at `051130bed4b81e3834dd5c231d26ea551062f773`. Its draft pull request ran CI
and was closed unmerged.

Scratch 2: 04a6a75dde69882cebeb4d36e9a3b8c94984ab54

## CI

The `e2e` suite was already green on `cf-scratch-1`, so this step's one push carries one commit: the
`WATCH` comment in `examples/showcase/src/lib/fixtures/test-routes.server.ts` names the Build Output
grep in place of the dry run's output folder. The second push the task allows went unused.

Scratch pull request #430 ran once on `04a6a75dde69882cebeb4d36e9a3b8c94984ab54` and was closed
unmerged. Its `e2e` check passed (run 50458475757, attempt 1, conclusion `success`), and these lines
come from that run's log:

```text
523 passed (8.1m)
##[notice]none
OK: no dev-backend artifact in the deployable Worker
--dry-run: exiting now.
Worker bundle (gzip): 4498800 bytes; hard budget: 5242880 bytes; free-tier threshold: 3145728 bytes
OK: Worker bundle 4498800 bytes (gzip) is under the 5242880-byte v1 hard budget
OK: gate self-test: markers present in the flagged build's deployable bundle
```

The `##[notice]none` line is the retries notice, so no test was retried. The guard command's
`grep -o 'title=retries::.*'` matches nothing in a downloaded log, which prints the notice in this form.

Four checks were red, with the causes `cf-serve` recorded, and the task counts none of them:

- `test`: the `check` leg fails to load `examples/showcase/vite.config.ts` with
  `Cannot find package '@sveltejs/adapter-cloudflare'`.
- `theme-tests` and `theme-catalog`: the made sites the lab tools build still carry adapter 9's
  options; the catalog render fails at `node ../dist/cli/bin.js manifest`.
- `design`: `Error: Unknown option` for `--inspectorPort`, which the lab tools still pass to
  `vite preview`.

## The admin smoke procedure

This is the procedure `cf-switch` lands in `.claude/skills/cairn-build/references/admin-smoke-test.md`.
It starts from that reference and replaces each of its commands with a `cf` or `vite preview` form.
The two consumer sites the reference names are retired, so the procedure smokes the showcase, whose
`cloudflare.config.ts` declares no custom domain. It runs on a default build, with no
`VITE_CAIRN_E2E`, so the real guard answers and the dev backend is folded out.

The outputs below are from one run on 2026-12-19 from a cleared `.cloudflare/state`, with
`$SMOKE` a folder outside the repository. Every `cf` command runs with `CF_SEND_TELEMETRY=false DO_NOT_TRACK=1` exported, from
`examples/showcase`. `<auth id>` is the `AUTH_DB` id in `cloudflare.config.ts`,
`00000000-0000-4000-8000-000000000000` in the showcase. Local state lives in
`examples/showcase/.cloudflare/state`, which `cf --local` and `vite preview` share, so a row a step
writes is live in a running preview with no restart.

### The session model

Sign-in is self-owned on D1. A session is a row in the `session` table (`id`, `email`,
`expires_at`, `created_at`). The row stores the lowercase-hex SHA-256 of the cookie's value, never
the value. The guard hashes the cookie, finds the row, and reads the role from the `editor` row on
every request, so a role change applies on the next request. Minting a session needs no signing: seed
an `editor` row, then insert a `session` row under the digest of an id you choose, and send that id as
the cookie. On local http the cookie is `cairn_session`; on a deployed https Worker it takes the
`__Host-` prefix.

### 1. Build and migrate

From the repository root run `npm run package`, then from `examples/showcase`:

```bash
npm run build
npx cf d1 migrations apply <auth id> --local --dir node_modules/@glw907/cairn-cms/migrations < /dev/null
```

The migration prints `Using fallback value in non-interactive context: yes` and a status line for
each file:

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

### 2. Seed the editors and the session

`cf d1 query --local` is refused, so the seed rows go in as a migration in a scratch folder under a
table of their own, `smoke_seed`, which keeps them out of the auth migrations' record. Two editors:
an owner for the minted session, and an editor for the magic-link request, since a request for an
address with no `editor` row sends nothing. The session id is `smoke-owner`, whose digest
`printf %s smoke-owner | sha256sum` prints as
`2f835475beb44a1ef7d2dd3493edfe329861904f6b53987c26220fd6404db2bf`. `INSERT OR REPLACE` lets the seed
run twice on one local D1. A second run needs a new file name, since cf records each applied file.

```bash
mkdir -p "$SMOKE/seed"
cat > "$SMOKE/seed/0000_smoke.sql" <<'SQL'
INSERT OR REPLACE INTO editor (email, display_name, role, created_at)
  VALUES ('smoke-owner@example.com', 'Smoke Owner', 'owner', 0),
         ('smoke4@example.com', 'Smoke Editor', 'editor', 0);
INSERT OR REPLACE INTO session (id, email, expires_at, created_at)
  VALUES ('2f835475beb44a1ef7d2dd3493edfe329861904f6b53987c26220fd6404db2bf', 'smoke-owner@example.com', 4070908800000, 0);
SQL
npx cf d1 migrations apply <auth id> --local --dir "$SMOKE/seed" --table smoke_seed < /dev/null
```

```text
? About to apply 1 migration(s)
  Using fallback value in non-interactive context: yes
[ { "name": "0000_smoke.sql", "status": "✅" } ]
```

### 3. Start the server

The default build declares `PUBLIC_ORIGIN` as `http://localhost:4173`, the origin a magic link
carries, so the server takes that port. Another session's server on the port would answer for this
one, so first confirm nothing listens:

```bash
ss -ltn 'sport = :4173'    # must print the header line alone
npx vite preview --port 4173 --strictPort    # a background shell; note its pid
```

It is ready when its log prints `Local:   http://localhost:4173/`. It also prints
`Missing required secrets for Worker "cairn-showcase": GITHUB_APP_PRIVATE_KEY_B64, ANTHROPIC_API_KEY`
and serves anyway. With no App key a Save fails at the key import, so this smoke covers sign-in and
the guard, never a commit.

### 4. Run the checklist

```bash
B=http://localhost:4173
CK="Cookie: cairn_session=smoke-owner"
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

The reference's `New Post` is now `New post`. An editor list renders no entries here, since a default
build reads content from GitHub and has no App key.

A same-origin form POST needs an `Origin` header that matches the server, or SvelteKit's origin check
answers 403 before the guard runs, so every POST below carries `-H "Origin: $B"`.

### 5. The magic-link round trip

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
Text: <showcase>/.cloudflare/tmp/email/miniflare-2f513c787aa53eaca864234b643f9d5f/email-text/3WAH4YOmB2YlLHKZxpVvAz3HjNq3GBxuWBhu@showcase.test.txt
```

The link was `http://localhost:4173/admin/auth/confirm?token=<redacted>`, whose page holds a form
with a hidden `token` and `csrf`. The confirm and the cookie it set printed:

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
`grep -oE "event: 'auth\.[a-z.]+'" preview.log | sort | uniq -c`:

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

### 6. Clean up

Delete the smoke sessions by email, through the same migration form under a table of its own, then
confirm both cookies now redirect:

```bash
mkdir -p "$SMOKE/clean"
printf "%s\n" "DELETE FROM session WHERE email IN ('smoke-owner@example.com', 'smoke4@example.com');" > "$SMOKE/clean/0000_smoke_clean.sql"
npx cf d1 migrations apply <auth id> --local --dir "$SMOKE/clean" --table smoke_clean < /dev/null
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' -H "$CK" $B/admin/posts
curl -s -b "$J" -o /dev/null -w '%{http_code} %{redirect_url}\n' $B/admin/posts
```

```text
[ { "name": "0000_smoke_clean.sql", "status": "✅" } ]
303 http://localhost:4173/admin/login
303 http://localhost:4173/admin/login
```

Stop the server by the pid you noted, with its child `workerd`: `claude-kill <pid>` printed
`stopped: pid 2237236, tree [2237236, 2237273]`, and `ss -ltn 'sport = :4173'` then printed the header
line alone. Never stop a `workerd` by name, since other sessions run their own. Deleting
`.cloudflare/state` resets the local D1 and R2 entirely.

### The media appendix

The reference's media appendix seeds a raw R2 object with one command, whose `cf` form is:

```bash
printf %s throwaway > "$SMOKE/orphan.bin"
npx cf r2 objects put media/de/deadbeef00000001.bin --bucket-name cairn-showcase-media --file "$SMOKE/orphan.bin" --local < /dev/null
npx cf r2 objects get media/de/deadbeef00000001.bin --bucket-name cairn-showcase-media --local --text < /dev/null
```

```text
{
  "key": "media/de/deadbeef00000001.bin",
  "etag": "8957a7e865c41c02e58f18bcd7c9f2b9",
  "size": 9,
  "version": "08bf4c82008ec2aab1ce06cbd7d0bef1"
}
throwaway
```

The bucket's name is the `name` of `MEDIA_BUCKET`'s `bindings.r2` entry in `cloudflare.config.ts`.
The appendix's scan, purge, and bulk delete read the committed `media.json` from GitHub, so they need
a real App key and stay unrun on a local default build. Their curl recipes change only in the port.

## Guards

Over `origin/main...origin/cf-scratch-2`, the test guard's three counts and the pixel guard's two
each print 0.
