// The one server-side composition point. The runtime composes once here, and every server
// route that needs it (the /admin mount, /healthz) imports it instead of re-running
// composeRuntime per route.
import { composeRuntime } from '@glw907/cairn-cms';
import { createCairnAdmin } from '@glw907/cairn-cms/sveltekit';
import type { CairnAdminConfig } from '@glw907/cairn-cms/sveltekit';
import { cairn, siteConfig } from '#site/cairn.config.js';
import { devBackendOptIn } from './dev-gate.js';

export const runtime = composeRuntime({ adapter: cairn, siteConfig });

// Under the dev backend the tidy action calls a deterministic stub instead of the real Anthropic
// SDK. The dev content backend rides event.locals.cairnBackend, set by the fenced devBackendHandle.
// The block reads __CAIRN_DEV_BUILD__, the Vite define, directly
// (see ./dev-gate.ts), and the fake-anthropic import is dynamic, so a default production build
// substitutes `false` here and Rollup drops the whole block, keeping the dev package's bypass
// barrel out of the deployed bundle. A real deployment leaves `client` unset: the content routes
// build the real Anthropic client from ANTHROPIC_API_KEY, and the engine connects the real GitHub
// backend via its provider.
// /admin/editors runs against the in-memory AUTH_DB double in fake-auth-db.ts, which
// hooks.server.ts layers into the Worker env.
// The stub loads on the first tidy call, never at the top level, because workerd never settles a
// top-level `await import()` in the unbundled Worker adapter-cloudflare 9 deploys.
let client: NonNullable<CairnAdminConfig['tidy']>['client'] | undefined;
if (__CAIRN_DEV_BUILD__ && devBackendOptIn()) {
  client = (opts) => ({
    async tidy(request, options) {
      const { createFakeAnthropic } = await import('@glw907/cairn-cms-dev');
      return createFakeAnthropic()!(opts).tidy(request, options);
    },
  });
}

export const admin = createCairnAdmin({ runtime, tidy: { client } });
