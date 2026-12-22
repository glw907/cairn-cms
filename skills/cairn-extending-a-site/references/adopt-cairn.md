# Add cairn to an existing SvelteKit app

The `cairn` command is being rebuilt inside the `@glw907/cairn-cms` package, and the commands in this skill don't run until it ships.

A scaffolded site already has all of this. On a hand-built app, wire
the engine in this order, then content, then (only if asked) the admin and production.

Contents:

- [Engine wiring](#engine-wiring)
- [Site config, adapter, content](#site-config-adapter-content)
- [Render entries](#render-entries)
- [Dev backend admin](#dev-backend-admin)
- [Production](#production)
- [Agent tooling](#agent-tooling)
- [Report what is left](#report-what-is-left)

## Engine wiring

1. Dependencies: `@glw907/cairn-cms` (dependency), `@cloudflare/workers-types` `^5` (dev
   dependency, a required peer). `ERESOLVE` means the app still pins `@sveltejs/kit` `^2`.
2. `src/app.d.ts`: `import '@glw907/cairn-cms/ambient';` above `declare global`. It types
   `App.Locals` and declares `__CAIRN_DEV_BUILD__`.
3. Imports: SvelteKit 3 throws on `$lib`. Use the `package.json` `imports` map
   (`"#lib/*": "./src/lib/*"`), and import site modules as `#lib/<file>.js`. Add the map if absent.
4. A custom route that needs a binding reads it from `cloudflare:workers` (adapters 8 to 10 declare
   no `App.Platform`). Its `env` is typed by `.cloudflare/types/index.d.ts`, which `vite build`,
   `vite dev`, `svelte-kit sync`, and `npx cf workers types` write from `cloudflare.config.ts`.
   Reference it from `src/app.d.ts` with `/// <reference path="../.cloudflare/types/index.d.ts" />`
   and keep `.cloudflare` out of git. The types follow the config, so a binding edit needs no
   regeneration step.
5. A test that imports code reaching the engine's server modules needs
   `test.server.deps.inline: ['@glw907/cairn-cms']` in `vitest.config.ts`, so
   `vi.mock('cloudflare:workers')` applies to the engine's import. Without it Node's loader
   rejects the `cloudflare:` scheme. The scaffold sets it.

## Site config, adapter, content

1. `src/site/site.config.yaml` with a non-empty `siteName` (unknown top-level keys are rejected).
   The nav editor, Settings, and the tag vocabulary read and write that fixed path.
2. `src/lib/cairn.config.ts` exports `cairn = defineAdapter({ content, backend, email, rendering, editor })`
   and `siteConfig = parseSiteConfig(siteYaml)` (imported with `?raw`). Declare a field for every
   frontmatter key the content keeps (`references/content-model.md`). `backend` takes
   `createGithubApp({ owner, repo, branch, appId, installationId })`; until production these are
   placeholders (`appId: '0'`). `email: { from }` likewise. `rendering.render` is
   `createRenderer({ blocks }).render`, which forwards `resolveLink`, `resolveMedia`, and `resolveFragment`.
3. `src/lib/content.ts`: one literal eager `?raw` glob in the absolute form `/src/content/**/*.md`
   into `createSiteResolver(cairn, files)`; export `site` and an `origin` constant. A relative
   glob's `../content/...` keys are refused.
4. `vite.config.ts`: `cairnManifest({ configModule: '/src/lib/cairn.config.ts' })`
   after `sveltekit()`.
5. `npx cairn manifest`, then commit `src/content/.cairn/index.json`. Every
   build fails on a stale manifest.

## Render entries

`src/routes/[...path]/+page.server.ts` with `prerender = true`, `entries`, and `load` from
`createPublicRoutes({ site, render: cairn.rendering.render, origin, siteName, description,
resolveMedia: null })`; `+page.svelte` renders `{@html data.html}`. Shape and head: `references/public-routes.md`. A posts
concept with default routing serves each entry at `/posts/<slug>`.

Done when `npm run check` and `npm run build` pass. A build failure table is in
`references/public-routes.md`.

## Dev backend admin

1. `src/lib/cairn.server.ts`: `runtime = composeRuntime({ adapter: cairn, siteConfig })` and
   `admin = createCairnAdmin({ runtime })`.
2. Mount the catch-all and layout (`references/admin-access.md`).
3. `npm install -D @glw907/cairn-cms-dev @types/node`. The `cairnManifest` plugin
   already adds both packages to `ssr.noExternal`, so `vite.config.ts` needs no line for them.
4. `src/hooks.server.ts` is one line:

   ```ts
   export { handle } from '@glw907/cairn-cms/stock/hooks';
   ```

   The stock hook runs the engine guard. In a dev build with the dev backend on, it serves the dev
   backend instead. The hook reads the site through `@glw907/cairn-cms/stock/site`. The site needs a
   `cairn-site.json` at its root, valid against
   `node_modules/@glw907/cairn-cms/schema/cairn-site-1.schema.json`. The `cairnManifest` plugin
   defines `__CAIRN_DEV_BUILD__`, and a default build drops the dev package. Set no define of your
   own. A site that runs handles of its own replaces the shell with
   `export const handle = createSiteHandle({ before: [...] })`, importing `createSiteHandle` from
   `@glw907/cairn-cms/stock/hooks`. The admin-mount reference in `cairn-building-admin-screens`
   has the full example.
5. `CAIRN_DEV_BACKEND=1 npm run dev` opens `/admin` signed in as owner. `CAIRN_DEV_CONTENT` picks the
   content, and the hook reads it from the Worker env and then the shell:

   - Unset, or any other value: each branch is an in-memory overlay on the working tree, and nothing
     is written to disk. This mode throws under workerd.
   - `fixtures`: the package's seeded sample repo. It runs anywhere.
   - `empty`: only `site.config.yaml` with a `siteName`, so every concept lists nothing. It runs
     under workerd.

   Under `vite preview`, the build must set `VITE_CAIRN_E2E=1`, and `cloudflare.config.ts` must
   declare `CAIRN_DEV_BACKEND` and `CAIRN_DEV_CONTENT` as `bindings.secret()` in that build only, as
   the showcase's end-to-end branch does. The preview fills each declared secret from its
   environment: `CAIRN_DEV_BACKEND=1 CAIRN_DEV_CONTENT=fixtures npx vite preview`. While the dev backend holds content in memory (all three modes
   do), the admin shows **Edits are held in memory.** The edits are discarded when the dev server
   stops.

## Production

Production needs the Workers Paid plan. Every binding below goes under `worker.env` in
`cloudflare.config.ts`, from `bindings` in `cf/config`. Until they exist, `/admin` shows
**Worker bindings are missing** (`config.bindings-missing`).

1. GitHub App: one repository permission, **Contents: Read and write**, no webhook, installed on the
   site's repo only. Put App ID and installation ID in `createGithubApp`. Declare the key as
   `GITHUB_APP_PRIVATE_KEY_B64: bindings.secret()`, and write its value to a file outside the
   repository, so it never reaches a command line:

   ```sh
   { printf 'GITHUB_APP_PRIVATE_KEY_B64='; base64 < key.pem | tr -d '\n'; echo; } > ../key.env
   ```

   Keep the `.pem` outside every repository too. The first deploy (step 4) uploads the file.
2. Auth database: `npx cf d1 create --name <site>-auth` prints its id. Declare
   `AUTH_DB: bindings.d1({ name: '<site>-auth', id: '<id>' })`. The config has no migrations key, so
   add the two scripts a scaffolded site carries to `package.json`:

   ```jsonc
   // package.json, under "scripts"
   "migrate": "cf d1 migrations apply <id> --local --dir node_modules/@glw907/cairn-cms/migrations",
   "migrate:remote": "cf d1 migrations apply <id> --dir node_modules/@glw907/cairn-cms/migrations"
   ```

   The site keeps no copies, and an engine upgrade brings its new migrations. Run
   `npm run migrate:remote`, and `npm run migrate` for `vite preview`. That applies every migration
   the package ships, `0001_roles`, `0002_audit`, and `0003_preview` among them. cairn writes the
   `audit_log` table that `0002_audit` creates only through an audit sink the site wires, and that
   sink still goes on a database of its own ([Audit database](admin-access.md#audit-database)).
   Never add a migration file for `AUTH_DB`: the folder is in `node_modules`, so the file would
   vanish at the next install. Then seed the first owner row, since no sign-in creates one:

   ```sh
   npx cf d1 query <id> --sql "INSERT INTO editor (email, display_name, role, created_at) VALUES (lower(trim('you@example.com')), 'Your Name', 'owner', unixepoch() * 1000)"
   ```

   Double any `'` in the email or name, and add `--local` for `vite preview`.
3. Email: `npx cf email-sending subdomains create --zone <zone> --name <domain>`, where `<zone>` is
   the Cloudflare zone that holds the domain; `EMAIL: bindings.sendEmail({})`; a custom domain,
   `domains: ['<host>']` under `worker`; `PUBLIC_ORIGIN: bindings.text('<https origin>')`, equal to
   `deploy.publicOrigin` in `cairn-site.json` and the content module's `origin`;
   `observability: { enabled: true }` under `worker`; `email.from` on the domain. Also declare
   `ASSETS: bindings.assets()`, which setup writes and `cairn doctor` expects.
4. `cairn doctor` (passes `config.site-record`), commit, push, `npm run build`,
   `npx cf deploy --prebuilt --secrets-file ../key.env`, then delete `../key.env`. Run the deploy in a
   shell that doesn't export `GITHUB_APP_PRIVATE_KEY_B64`: a declared secret in the environment wins
   over the file. A first deploy with a declared secret unset fails. Later deploys keep the secret
   and need no file.
5. Sign in with the seeded owner email, publish an edit, confirm the
   commit on `main`, pull, rebuild, redeploy.

| Symptom | Fix |
|---|---|
| **Worker bindings are missing** | Declare `AUTH_DB` and `EMAIL` in `cloudflare.config.ts`, redeploy |
| `config.public-origin-invalid` | Set `PUBLIC_ORIGIN` to the https origin |
| No sign-in email, with an `auth.link.send_failed` record | Onboard the domain for Email Sending |
| No sign-in email, with no `auth.link.send_failed` record | Run `SELECT email FROM editor`: if the address is missing, seed the owner; if it is there, delivery can lag on a new sending domain, so wait and retry |
| Store error naming `0004_login_nonce.sql` | `npm run migrate:remote`; a site that keeps its own migration files copies it from `node_modules/@glw907/cairn-cms/migrations` first |
| Publish fails, `github.app-unreachable` | Check App permission, installation, and the key secret |

Sign-in email: the site name and sender come from the runtime, and the message goes out
through the Worker's `EMAIL` binding. A test fakes that binding rather than passing a sender.
The message's Reply-To is `email.replyTo` (one address); leave it out and the message carries none.

## Agent tooling

A one-time setup on the developer's machine, beyond what the engine needs to run.

**The Stop hook.** Add this to `.claude/settings.json` to run the audit whenever an agent session
stops working on the site, so a drifted admin screen surfaces before the commit:

```json
{
  "hooks": {
    "Stop": [
      {
        "matcher": "",
        "hooks": [
          {
            "type": "command",
            "command": "node -e \"let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{let a=false;try{a=JSON.parse(d).stop_hook_active===true}catch{}if(a)process.exit(0);const r=require('child_process').spawnSync('npm',['run','check:cairn','--if-present'],{encoding:'utf8'});if(r.status===0)process.exit(0);process.stderr.write((r.stdout||'')+(r.stderr||'')+(r.error||''));process.exit(2)})\""
          }
        ]
      }
    ]
  }
}
```

It runs on `Stop`, not `PostToolUse`: the audit earns a full run once a session settles on a
result, not after every tool call. A failing audit exits 2 with its output on stderr, and Claude
Code hands that to the agent as the reason to keep working. Exit 1 would be a non-blocking error
the agent never sees. The `stop_hook_active` guard ends the loop on the continuation turn, so a
finding the agent cannot fix does not block forever. The command reads its payload with `node`,
which means it needs no `jq`.

**daisyUI tooling.** Install the published daisyUI skill
(`npx skills add saadeghi/daisyui --agent claude-code`) for the component reference. A free
documentation MCP server is available at `https://gitmcp.io/saadeghi/daisyui`. Blueprint is the
paid option, a rules enforcer and quality inspector for daisyUI markup:
https://daisyui.com/blueprint/.

## Report what is left

When stopping before production, list each placeholder still in the code and each piece unwired:
the `createGithubApp` values and the App itself, `GITHUB_APP_PRIVATE_KEY_B64`, `email.from`,
the seeded owner row, the `origin` constant and `PUBLIC_ORIGIN`, the admin mount and hooks, `AUTH_DB`
and its migrations, the `EMAIL` binding and domain.
