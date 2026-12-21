// cairn-cms: the `vite dev` step that hands a site's local secrets to the platform proxy. Under
// `vite dev`, adapter-cloudflare starts Wrangler's platform proxy from a config it writes to
// `.svelte-kit/cloudflare/wrangler.json`, and Wrangler reads a `.dev.vars` file only beside that
// config, so the site's root `.dev.vars` never reaches the dev Worker env. `vite preview` reads the
// root file itself and needs no copy. The step moves bytes and never parses or logs them: the file
// holds secrets such as the GitHub App's private key.
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** The local secrets file, at a site's root and where the adapter's platform proxy reads it. */
const DEV_VARS = '.dev.vars';

/** Where adapter-cloudflare writes the Wrangler config its `vite dev` platform proxy starts from. */
const ADAPTER_DIR = join('.svelte-kit', 'cloudflare');

// WATCH: delete this module and its call in `cairnManifest()` once adapter-cloudflare's `vite dev`
// platform proxy reads the root `.dev.vars` itself. Check by starting `vite dev` in the showcase
// with the root file alone and reading `checks.githubAppSigning.ok` from `/healthz`.
/**
 * Copy a site's root `.dev.vars` to where the adapter's `vite dev` platform proxy reads it. With no
 *  root file it removes a copy an earlier start left, so a secret the developer deleted stops
 *  reaching the dev Worker.
 * @param root - the site's resolved Vite root
 */
export function copyRootDevVars(root: string): void {
  const source = join(root, DEV_VARS);
  const target = join(root, ADAPTER_DIR, DEV_VARS);
  if (!existsSync(source)) {
    rmSync(target, { force: true });
    return;
  }
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
}
