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
- `design`: the lab tools pass Wrangler's `--inspector-port` to the `preview` script, now
  `vite preview`, which fails with `Unknown option --inspectorPort`. `cf-tools` changes those call
  sites.

## Guards

Over `origin/main...origin/cf-scratch-1`, the test guard's three counts and the pixel guard's two
each print 0.
