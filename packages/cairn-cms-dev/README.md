# @glw907/cairn-cms-dev

The local-development backend for [cairn-cms](https://github.com/glw907/cairn-cms) sites. It stands
in for the GitHub App commit pipeline and the magic-link sign-in loop, so you can run a site's
`/admin` with no cloud accounts. You edit, save, and publish against in-memory doubles, signed in as
an owner.

Install it as a `devDependency`, and never in production. The package installs an authentication
bypass. `devBackendHandle({ runtime })` mints an owner session with no email loop, and it also runs fake GitHub,
R2, D1, and Anthropic doubles. The bypass is an authentication breach if it reaches a deployed site,
so the package ships behind a three-layer fence and must stay out of every production install.

## Use it

A site's `src/hooks.server.ts` re-exports the engine's stock request hook, which activates this
backend behind a build-time flag and an explicit runtime opt-in:

```ts
export { handle } from '@glw907/cairn-cms/stock/hooks';
```

The `cairnManifest()` plugin in your `vite.config.ts` defines the build-time flag,
`__CAIRN_DEV_BUILD__`, as a literal: `true` under `vite dev` and in a build that sets
`VITE_CAIRN_E2E=1`, and `false` in a default build. The stock hook names the flag in its dev branch
and imports this package dynamically, on the first request. A site that runs handles of its own
replaces the shell with `export const handle = createSiteHandle({ before: [...] })`, importing
`createSiteHandle` from `@glw907/cairn-cms/stock/hooks`. The dev gate holds in that form too.

Then start the dev server with the opt-in set:

```
CAIRN_DEV_BACKEND=1 npm run dev
```

Open `/admin`. The dev backend resolves an owner session and layers the binding doubles over
the Worker env with `withEnv`, so the admin runs with no GitHub App and no D1.

`vite preview` serves the built Worker in workerd, and it passes the Worker only the names
`cloudflare.config.ts` declares. To run the dev admin there, as an end-to-end suite does, copy the
showcase's end-to-end branch of `cloudflare.config.ts`: when `VITE_CAIRN_E2E` is `1`, it declares
`CAIRN_DEV_BACKEND`, `CAIRN_DEV_CONTENT`, and `PUBLIC_ORIGIN` as secrets. A default build declares
neither switch, and `PUBLIC_ORIGIN` stays a text binding. Then build with the flag and set the
values in the preview's environment, which fills each declared secret:

```
VITE_CAIRN_E2E=1 npm run build
CAIRN_DEV_BACKEND=1 CAIRN_DEV_CONTENT=fixtures PUBLIC_ORIGIN=http://localhost:4173 npx vite preview
```

The default content reads the working tree, which workerd can't.

## Choose the content

`CAIRN_DEV_CONTENT` picks what the dev admin serves. The stock hook reads it the way it reads the
opt-in, from the Worker env and then the shell, and passes it to `devBackendHandle` as `content`.

| `CAIRN_DEV_CONTENT` | What the admin serves |
| --- | --- |
| unset, or any other value (`'repository'`) | Your site's files. Each branch is an in-memory overlay over the working tree. |
| `fixtures` | The package's seeded in-memory repo: sample posts, media, fragments, and a tag vocabulary. |
| `empty` | The same in-memory repo holding only a `site.config.yaml` with a `siteName`, so every concept lists nothing. It runs under `vite preview`, and it shows the first-run state. |

In `'repository'` mode a read answers the overlay first and the disk second, so the admin lists the
entries in your `src/content`, your manifest, your site config, and your media record. A save,
delete, rename, publish, Settings save, nav save, or media upload writes only the overlay, so
nothing reaches disk and a restart drops every edit. The admin says so in one persistent notice:
"Edits are held in memory. They're discarded when the dev server stops." An edit you make to a file
on disk shows on the next request, unless the dev admin has already written that file, in which case
the admin's copy wins until the dev server restarts.

The limits:

- The mode reads the filesystem, so it throws under `vite preview`, whose workerd has none. Set
  `CAIRN_DEV_CONTENT=fixtures` for a `vite preview` session, which is also what a site's end-to-end
  suite that asserts seeded content wants.
- Uploaded media bytes land in the in-memory R2 double, not your local R2, so a thumbnail for a file
  you uploaded before the restart is gone after it.
- Paths resolve against `process.cwd()`, so start the dev server from the site's root.

## The fence

Three independent layers keep the bypass out of production. The bypass ships only if all three fail.

1. The build-time gate. A default production build substitutes `false` for `__CAIRN_DEV_BUILD__` in
   the text of every branch that names it, so Rollup drops the branch with its dynamic `import()`
   and the deployed bundle holds no dev-backend code. Name the define at each call site. A shared
   `export const` read from a helper module does not work: SvelteKit's SSR build folds the constant
   inside its chunk but does not propagate the value across the module boundary, so the
   consuming chunk keeps the branch and this package rides into the deployed Worker. Gate every
   import from this package the same way: the package re-exports its whole surface from one module,
   so a single static `import` pulls the bypass into the build. Verify a release by grepping the
   artifact Cloudflare actually receives for a bypass string such as `createDevBackend` or
   `devBackendHandle`. A default `npm run build` writes it to
   `.cloudflare/output/v1/workers/default/bundle`, the folder `cf deploy --prebuilt` uploads. Leave
   out the `.map` files, whose embedded source still names the imports the fold removed.
2. The `devDependency` boundary. The engine names this package as an optional peer, so installing
   the engine never installs it. A production install with `npm ci --omit=dev` skips it, so a forced
   import throws at runtime instead of bypassing.
3. The engine tripwire. If `CAIRN_DEV_BACKEND` reaches a deployed runtime, cairn's auth guard refuses
   the request with a 503 and logs `guard.refused` with `reason: "dev_backend_in_prod"`. A polluted
   environment fails closed. A build that folded the dev backend in mounts `devBackendHandle` in
   place of the guard, so the handle carries the same refusal: with the flag set, a request to a
   non-local host gets the same 503 and the same log reason.

The handle also refuses a request addressed to a host that isn't local. It answers only
`localhost`, `127.0.0.1`, `0.0.0.0`, `[::1]`, or a name ending in `.localhost`. Under `npm run dev` the
flag usually reaches the hook from the shell, not the Worker env, so the tripwire can't see it. When a
browser on another machine opens a dev server started with `--host`, it gets a 503 whose message
says to open the site at `localhost`, and the handle logs `guard.refused` with
`reason: "dev_backend_non_local"`. The rule reads the host the request names, which a client can
forge, so it stops an accident and not an attacker. Don't run the dev backend with `--host` on a
network you don't trust, or behind a tunnel or proxy that rewrites the host to `localhost`.

## Two risk tiers

The package carries two kinds of fake, held to different bars. The owner-session bypass mints a
session with no email loop; in production it is an authentication breach, and it earns the strictest
fence. The GitHub, R2, D1, and Anthropic doubles only fake persistence; in production they degrade to
saves that do not persist. Never relax the bypass's fence by analogy to the harmless mock.
