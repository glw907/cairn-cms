// The site's one admin composition point, read by `admin/+layout.server.ts` and the `/admin`
// catch-all. The runtime is the stock one (`@glw907/cairn-cms/stock/site`), so the
// request hook, the admin, and every stock loader share one composed value. The admin is built
// here, not in a stock module, because its dev-backend tidy stub must read the build define
// directly.
//
// Every other route the chassis once served now re-exports a stock loader, so this file is
// removable only with the `/admin` mount itself: a site with no editor-facing CMS drops this file,
// the admin routes, and the request hook's guard together.
import { createCairnAdmin } from '@glw907/cairn-cms/sveltekit';
import type { CairnAdminConfig } from '@glw907/cairn-cms/sveltekit';
import { runtime } from '@glw907/cairn-cms/stock/site';
import { devBackendOptIn } from '@glw907/cairn-cms/internal';
import { env } from 'cloudflare:workers';

export { runtime };

// Under the dev backend the tidy action calls a deterministic stub instead of the real Anthropic
// SDK. The dev content backend rides event.locals.cairnBackend, set by the fenced devBackendHandle.
// The block reads __CAIRN_DEV_BUILD__, the Vite define, directly, and the fake-anthropic import is
// dynamic, so a default production build substitutes `false` here and Rollup drops the whole block, keeping the dev package's bypass
// barrel out of the deployed bundle. A real deployment leaves `tidyClient` unset: the content routes
// build the real Anthropic client from ANTHROPIC_API_KEY, and the engine connects the real GitHub
// backend via its provider.
// /admin/editors runs against the in-memory AUTH_DB double in fake-auth-db.ts, which the
// packaged request hook layers into the Worker env.
// The stub loads on the first tidy call, never at the top level, because workerd never settles a
// top-level `await import()` in the unbundled Worker adapter-cloudflare 9 deploys.
let tidyClient: CairnAdminConfig['tidyClient'];
if (__CAIRN_DEV_BUILD__ && devBackendOptIn(env)) {
  tidyClient = (opts) => ({
    async tidy(request, options) {
      const { createFakeAnthropic } = await import('@glw907/cairn-cms-dev');
      return createFakeAnthropic()!(opts).tidy(request, options);
    },
  });
}

/** The site's admin: the shell load for the admin layout, and the catch-all's load and actions. */
export const admin = createCairnAdmin({ runtime, tidyClient });

/** The `/admin` catch-all's load, which `admin/[...path]/+page.server.ts` re-exports as `load`. */
export const adminLoad = admin.load;

/** The `/admin` catch-all's actions, which `admin/[...path]/+page.server.ts` re-exports as `actions`. */
export const adminActions = admin.actions;
