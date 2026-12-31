# The /admin mount

## Contents

- [The five route files](#the-five-route-files)
- [The root layout must be chrome-free](#the-root-layout-must-be-chrome-free)
- [Hooks, types, and CSRF](#hooks-types-and-csrf)
- [/healthz](#healthz)
- [Media library actions](#media-library-actions)

A scaffolded site already ships this shape; copy it into a hand-built site, or compare against
it when the admin misbehaves. The engine serves every built-in view through one `load` and one
`actions` record, so a site restates no route table and wires no action names; an action-adding
release reaches the site through the version bump alone.

## The five route files

A scaffolded site's five `/admin` route files are shells: `shellFor` writes each one, and the
site never edits them. The two server shells re-export from `@glw907/cairn-cms/stock/admin`, which
builds the admin once on the site's stock runtime, so the request hook, the admin, and every stock
loader share one composed value.

```ts
// src/routes/admin/[...path]/+page.server.ts
export { adminLoad as load, adminActions as actions } from '@glw907/cairn-cms/stock/admin';

export const prerender = false;
```

```svelte
<!-- src/routes/admin/[...path]/+page.svelte -->
<script lang="ts">
  import { CairnAdmin } from '@glw907/cairn-cms/admin';
  import type { AdminData } from '@glw907/cairn-cms/sveltekit';
  import { cairn } from '#site/cairn.config.js';
  import type { ActionData } from './$types';

  let { data, form }: { data: AdminData; form: ActionData } = $props();
</script>

<CairnAdmin {data} {form} rendering={cairn.rendering} />
```

```ts
// src/routes/admin/+layout.server.ts
export { shellLoad as load } from '@glw907/cairn-cms/stock/admin';

export const prerender = false;
```

```svelte
<!-- src/routes/admin/+layout.svelte -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { CairnAdminShell } from '@glw907/cairn-cms/admin';
  import type { AdminShellData } from '@glw907/cairn-cms/sveltekit';
  import '../../admin.css';

  let { data, children }: { data: { shell: AdminShellData }; children: Snippet } = $props();
</script>

<CairnAdminShell data={data.shell}>{@render children()}</CairnAdminShell>
```

```svelte
<!-- src/routes/admin/+error.svelte -->
<script lang="ts">
  import { CairnAdminError } from '@glw907/cairn-cms/admin';
</script>

<CairnAdminError />
```

- `CairnAdminError` renders a failure under `/admin` inside the admin shell. A 403 reads **You
  don't have access to this page.** with the role copy, except that a 403 whose message starts
  `No access rule` (the guard throws it on a dev-backend request) shows that message as written. A
  404 reads **This page doesn't exist.**, any other 4xx shows the thrown message, and a status of
  500 or more shows **Try again, or go back to the dashboard.** A failure in the admin layout's own
  load falls through to the root error page.
- Keep `prerender = false` on both server shells. A site that prerenders by default would
  otherwise bake a build-time snapshot of a session-gated page. `check:route-reexports` fails a
  route file that re-exports `shellLoad`, `adminLoad`, `healthCheck`, or `previewPageLoad` without
  it.
- The layout pair is what puts a custom screen inside the shell: every `/admin/**` route renders
  as its children.
- In a dev build with `CAIRN_DEV_BACKEND=1`, the stock admin's tidy action calls the dev package's
  stub in place of the Anthropic SDK. A default build drops that branch.

### An admin of the site's own

The stock admin takes no options. A site that passes `attention`, or a `tidyClient` of its own,
builds its admin with `createCairnAdmin` in a server module and points the two server route files
at that module in place of the shells. `createCairnAdmin` takes one config with a required
`runtime`. The magic-link email takes its site name and sender from the runtime.

<!-- snippet-check-skip: a site's own server module and the routes that re-export it -->
```ts
// src/lib/admin.server.ts
import { createCairnAdmin } from '@glw907/cairn-cms/sveltekit';
import { runtime } from '@glw907/cairn-cms/stock/site';
import { attention } from './attention.js';

const admin = createCairnAdmin({ runtime, attention });
export const shellLoad = admin.shellLoad;
export const adminLoad = admin.load;
export const adminActions = admin.actions;

// src/routes/admin/+layout.server.ts
export { shellLoad as load } from '#lib/admin.server.js';
export const prerender = false;

// src/routes/admin/[...path]/+page.server.ts
export { adminLoad as load, adminActions as actions } from '#lib/admin.server.js';
export const prerender = false;
```

## The root layout must be chrome-free

The root `+layout.svelte` wraps every route, `/admin` included. If it renders a header, a footer,
or a width cap, or imports the site's `app.css`, the admin shell cannot fill the viewport. In dev,
the shell logs one `console.error` naming the width-capping ancestor; rendering is unchanged.

Fix it by moving the public chrome into a URL-transparent group:

```text
src/routes/
  +layout.svelte        bare: {@render children()} and nothing else
  (site)/               the public pages and their layout; URLs do not change
    +layout.svelte      imports app.css, renders nav, <main>, footer
  admin/                the mount above, outside the chrome
  feed.xml/ sitemap.xml/ robots.txt/ healthz/   endpoints stay at the root
```

Keep `app.css` inside `(site)` and never import an engine admin component onto a public page. The
admin sheet's `@keyframes` and `@property` rules are document-global, and they stay harmless only
because the sheet loads on `/admin` alone.

## Hooks, types, and CSRF

The guard gates the whole `/admin` subtree before any `load` runs. A new site's
`src/hooks.server.ts` is a one-line shell that re-exports the stock hook:

```ts
export { handle } from '@glw907/cairn-cms/stock/hooks';
```

A site with a handle of its own replaces that shell with a file that passes the handle to
`createSiteHandle` as `before`. The handles in `before` run in order, then the guard. In a dev
build with the dev backend on, they run ahead of the dev backend instead. The packaged hook keeps
the dev gate either way:

<!-- snippet-check-skip: imports the site's own theme-handle module -->
```ts
// src/hooks.server.ts
import { createSiteHandle } from '@glw907/cairn-cms/stock/hooks';
import { theme } from './theme-handle.js';

export const handle = createSiteHandle({ before: [theme] });
```

`src/app.d.ts` types `event.locals.cairnEditor` and the bindings:

<!-- snippet-check-skip: references the site's generated .cloudflare/types/index.d.ts, which only a site has -->
```ts
/// <reference path="../.cloudflare/types/index.d.ts" />
import '@glw907/cairn-cms/ambient';
```

`vite build`, `vite dev`, `svelte-kit sync`, and `npx cf workers types` write that file from
`cloudflare.config.ts`, so a binding edit needs no regeneration step.

Write `({}) as Env satisfies CairnPlatformBindings;` in any server module to catch a missing
binding at compile time; a media-enabled site adds `CairnMediaBindings`.

Two CSRF layers apply. SvelteKit's origin check covers every route and runs before any handle; a
form POST with an absent, `null`, or foreign `Origin` gets SvelteKit's plain 403 (`Cross-site POST
form submissions are forbidden`) with no cairn log record. The admin serves
`Referrer-Policy: strict-origin` so that check passes. The guard then requires the double-submit
token (`CsrfField`) on every unsafe form POST under `/admin`. Widening `csrf.trustedOrigins`
widens `/admin` too; the `cairn` tool's `doctor` command flags `'*'` and `'null'`.

## /healthz

A deploy health check needs no session, so it lives at the site root, not under `/admin`:

```ts
// src/routes/healthz/+server.ts
export { healthCheck as GET } from '@glw907/cairn-cms/stock/health';

export const prerender = false;
```

The stock handler wraps `loadHealth`: it answers 200 or 503 by the check's verdict, sets `no-store`
and `nosniff` on every answer, and answers a thrown check with 503 and a fixed body in place of an
unguarded 500.
A site that wants another shape writes its own handler over `loadHealth` from
`@glw907/cairn-cms/sveltekit`.

`/healthz?live=1` in a browser signed in as an owner also mints one installation token and reports
the result under `githubAppToken`. A visitor, an editor, or a `curl` gets the plain answer with no
`githubAppToken`. A settled verdict answers every live request from an owner in the same isolate for
60 seconds, and parallel callers share one mint. The admin side of the check is
`docs/admin/rotate-the-github-app-key.md`.

The guard sets `event.locals.cairnEditor` for this check at `/healthz?live=1` and nowhere else
outside `/admin`. A health route at another address outside `/admin` always gives the plain answer.
So does `/healthz` on a site whose identity gate, such as Cloudflare Access, covers only `/admin`,
since the resolver finds no identity to prove there.

`prerender = false` is required on a site that prerenders by default: without it the build
freezes a permanent `ok: false` taken when the GitHub App key is absent.

## Media library actions

`createCairnAdmin` is the one mount for the auth, content, and editor routes. The media library's
nine janitorial actions (`mediaDelete`, `mediaUpdate`, the replace, alt, bulk delete, and orphan
actions) exist only on `createCairnAdmin`'s runtime object and are absent from
the declared `CairnAdminRoutes` type. `export const actions = admin.actions` still wires them;
`mediaLibraryUpload` is typed on `CairnAdminRoutes`; code that needs the rest typed spreads `{ ...admin.actions }` or casts.
