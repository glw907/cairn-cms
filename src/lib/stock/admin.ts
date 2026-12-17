// cairn-cms: a site's admin mount. The admin layout's server route re-exports `shellLoad`, and the
// `/admin/[...path]` catch-all re-exports `adminLoad` and `adminActions`. All three come from one
// admin built over the stock runtime, so the request hook, the admin, and every stock loader share
// one composed value. Each route file also sets `prerender = false`, since the admin answers a
// signed-in request.
//
// The dev branch names `__CAIRN_DEV_BUILD__` in this module, as the request hook does. Under the dev
// backend the tidy action calls the dev package's deterministic stub in place of the Anthropic SDK.
// A default build writes `false` there and drops the branch with its dynamic import, so no
// deployable Worker carries the dev package. The stub loads on the first tidy call and never at the
// top level, because workerd never settles a top-level `await import()` in the Worker the Cloudflare
// adapter deploys. A deployed site leaves `tidyClient` unset, and the content routes build the real
// client from `ANTHROPIC_API_KEY`.
import { createCairnAdmin, type CairnAdminConfig } from '../sveltekit/cairn-admin.js';
import { devBackendOptIn } from '../sveltekit/dev-gate.js';
import { env } from '../sveltekit/workers-env.js';
import { runtime } from './site.js';

/** The member of the dev package the admin calls, typed here since that package's types build from this one. */
interface DevPackage {
  createFakeAnthropic(): CairnAdminConfig['tidyClient'];
}

let tidyClient: CairnAdminConfig['tidyClient'];
// WATCH: the e2e workflow's dry-run marker grep proves this branch folds out of a default build,
// over the showcase, which links the engine by `file:`. Only a hand run proves a site installed
// from the packed tarball, so a change to how the plugin defines the flag reruns both.
if (__CAIRN_DEV_BUILD__ && devBackendOptIn(env)) {
  tidyClient = (opts) => ({
    async tidy(request, options) {
      const dev = (await import('@glw907/cairn-cms-dev' as string)) as DevPackage;
      return dev.createFakeAnthropic()!(opts).tidy(request, options);
    },
  });
}

const admin = createCairnAdmin({ runtime, tidyClient });

/**
 * The admin layout's load: the shell's chrome for every `/admin/**` route, a site's own screens
 * included. The admin layout's server route re-exports it as `load`.
 * @beta
 */
export const shellLoad = admin.shellLoad;

/**
 * The `/admin/[...path]` catch-all's load, which resolves the view the path names. The catch-all's
 * server route re-exports it as `load`.
 * @beta
 */
export const adminLoad = admin.load;

/**
 * The `/admin/[...path]` catch-all's form actions. The catch-all's server route re-exports them as
 * `actions`.
 * @beta
 */
export const adminActions = admin.actions;
