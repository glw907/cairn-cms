// cairn-cms: the runtime half of a site's dev-backend gate, read by the packaged request hook and the
// admin's tidy stub, and by a site's own test routes through the internal entry. The gate has two
// halves, and they live apart on purpose.
//
// The build-time half is `__CAIRN_DEV_BUILD__`, the Vite define the `cairnManifest()` plugin
// supplies. Vite writes it as a literal into the text of every module that names it, so a branch
// guarded by `__CAIRN_DEV_BUILD__ && devBackendOptIn(env)` folds where it is written, and Rollup drops
// it with its dynamic import of the dev package. Each call site names the define itself: a shared
// constant exported from one module folds in that module's chunk and not in the chunk that reads
// it, which would carry the dev backend into a deployable Worker.
//
// The runtime half is here. It reads variables no build can know, so it has nothing to fold. The
// `./sveltekit` barrel doesn't re-export this module and the `./stock/*` export doesn't reach it, so
// it is no part of the public surface. Each reader takes the Worker env from its caller and imports
// no `cloudflare:workers` itself: the internal entry re-exports these readers, and Node loads that
// entry through `/vite` and the dev package's media seed, where that module doesn't exist.
import { CAIRN_DEV_BACKEND_FLAG, isDevBackendFlagSet } from '../dev-flag.js';

/** The variable that picks the dev backend's content. */
const CONTENT_VARIABLE = 'CAIRN_DEV_CONTENT';

/** Where the dev backend's content comes from, as the dev package's handle names the modes. */
export type DevBackendContent = 'repository' | 'fixtures' | 'empty';

/**
 * Read one variable from the Worker env, then from the shell. A variable reaches the Worker env
 * only as a binding the site's `cloudflare.config.ts` declares: a text var, or a secret valued from
 * the root `.dev.vars` or, when the site has none, the environment. That holds under `vite preview`,
 * where the built Worker runs in workerd, and under `vite dev`, where the server runs in Node and the
 * adapter builds the Worker env from the same declarations. A variable the config doesn't declare
 * reaches only `process.env`. A value the Worker env defines wins, so a declared `.dev.vars` entry
 * overrides the shell. While a build prerenders, every Worker env read throws, and the shell is the
 * only source.
 */
function readVariable(env: object, name: string): unknown {
  let value: unknown;
  try {
    value = (env as Readonly<Record<string, unknown>>)[name];
  } catch {
    value = undefined;
  }
  if (value !== undefined) return value;
  return typeof process === 'undefined' ? undefined : process.env?.[name];
}

/**
 * Whether the operator opted this process into the dev backend with `CAIRN_DEV_BACKEND=1`.
 * @remarks
 * Call it only behind `__CAIRN_DEV_BUILD__`, which keeps the dev package out of a default build.
 * The flag counts by the engine guard's rule, so a value the guard ignores opens nothing here.
 * @param env - the Worker env, as `cloudflare:workers` exports it
 */
export function devBackendOptIn(env: object): boolean {
  return isDevBackendFlagSet(readVariable(env, CAIRN_DEV_BACKEND_FLAG));
}

/**
 * Which content the dev backend serves, from `CAIRN_DEV_CONTENT`: `fixtures` for the package's
 * seeded repository, `empty` for a site with nothing in it, and the working tree when it is unset or
 * holds anything else. The working tree needs a filesystem, so a `vite preview` launcher names one
 * of the other two.
 * @param env - the Worker env, as `cloudflare:workers` exports it
 */
export function devBackendContent(env: object): DevBackendContent {
  const value = readVariable(env, CONTENT_VARIABLE);
  return value === 'fixtures' || value === 'empty' ? value : 'repository';
}
