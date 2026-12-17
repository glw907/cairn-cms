// cairn-cms: a site's request hook. A site's `src/hooks.server.ts` re-exports `handle`. A site that
// runs handles ahead of the guard, or gives the guard an identity gate, exports
// `createSiteHandle(config)` from that file instead. Both forms keep the dev gate.
//
// The dev branch names `__CAIRN_DEV_BUILD__` in this module. A default build writes `false` there,
// folds the branch, and drops its dynamic import of the dev package, so no deployable Worker carries
// that package. The dev package is an optional peer, which a site installs only as a dev
// dependency. Its declarations are built from this package, and a local interface types the import
// instead. The
// import runs on the first request and never at the top level. Workerd never settles a top-level
// `await import()` in the Worker the Cloudflare adapter deploys.
import { sequence } from '@sveltejs/kit/hooks';
import type { Handle } from '@sveltejs/kit/hooks';
import { createAuthGuard, type AuthGuardConfig } from '../sveltekit/guard.js';
import { devBackendContent, devBackendOptIn, type DevBackendContent } from '../sveltekit/dev-gate.js';
import { env } from '../sveltekit/workers-env.js';
import type { CairnRuntime } from '../site/types.js';
import { runtime } from './site.js';

/**
 * What `createSiteHandle` takes: the guard's options, and the site handles to run ahead of it.
 * @beta
 */
export interface SiteHandleConfig {
  /** The guard's options apart from the runtime, which the hook reads from the site. */
  guard?: Omit<AuthGuardConfig, 'runtime'>;
  /**
   * The site handles to run in order ahead of the guard. A dev build runs them ahead of the dev
   * backend. Each one calls `resolve` on every path, since one that answers a request itself skips
   * the guard for it. None answers an `/admin` path or writes `locals.cairnEditor` or
   * `locals.cairnAccess`, which the guard owns.
   */
  before?: readonly Handle[];
}

/** The member of the dev package the hook calls, typed here since that package's types build from this one. */
interface DevPackage {
  devBackendHandle(config: { runtime: Pick<CairnRuntime, 'roles' | 'access'>; content: DevBackendContent }): Handle;
}

/**
 * A handle that loads the dev backend on its first request and shares the one it built after that,
 * so concurrent first requests share one in-memory store.
 */
function createDevHandle(): Handle {
  let devHandle: Promise<Handle> | undefined;
  const load = async (): Promise<Handle> => {
    const dev = (await import('@glw907/cairn-cms-dev' as string)) as DevPackage;
    return dev.devBackendHandle({ runtime, content: devBackendContent(env) });
  };
  return async (input) => {
    devHandle ??= load();
    return (await devHandle)(input);
  };
}

/**
 * Build a site's request hook. In a dev build with `CAIRN_DEV_BACKEND=1` set, it serves the dev
 * backend from the content `CAIRN_DEV_CONTENT` names. Otherwise it runs the site's `before` handles,
 * then the engine guard over the site's runtime.
 * @param config - {@link SiteHandleConfig}
 * @returns the handle a site's `src/hooks.server.ts` exports
 * @beta
 */
export function createSiteHandle(config: SiteHandleConfig = {}): Handle {
  // WATCH: the e2e workflow's dry-run marker grep proves this branch folds out of a default build,
  // over the showcase, which links the engine by `file:`. Only a hand run proves a site installed
  // from the packed tarball, so a change to how the plugin defines the flag reruns both.
  const last =
    __CAIRN_DEV_BUILD__ && devBackendOptIn(env) ? createDevHandle() : createAuthGuard({ ...config.guard, runtime });
  return config.before?.length ? sequence(...config.before, last) : last;
}

/**
 * The stock request hook: {@link createSiteHandle} with no options.
 * @beta
 */
export const handle: Handle = createSiteHandle();
