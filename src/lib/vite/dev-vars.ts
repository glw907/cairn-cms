// cairn-cms: the `vite dev` step that hands a site's local secrets to the platform proxy. Under
// `vite dev`, adapter-cloudflare 10 starts Wrangler's platform proxy from a config it writes to
// `.svelte-kit/cloudflare/wrangler.json`, and Wrangler reads a `.dev.vars` file only beside that
// config, so the site's root `.dev.vars` never reaches the dev Worker env. `vite preview` reads the
// root file itself and needs no copy. The step moves bytes and never parses or logs them: the file
// holds secrets such as the GitHub App's private key.
//
// The copy runs only for adapter 10 or later. Adapter 8 builds its static assets into
// `.svelte-kit/cloudflare`, which `wrangler deploy` uploads with every dotfile in it, so a copy there
// would publish the secrets at `/.dev.vars`. Adapters before 10 read the root file anyway.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

/** The local secrets file, at a site's root and where the adapter's platform proxy reads it. */
const DEV_VARS = '.dev.vars';

/** Where adapter-cloudflare writes the Wrangler config its `vite dev` platform proxy starts from. */
const ADAPTER_DIR = join('.svelte-kit', 'cloudflare');

/** The first adapter-cloudflare major whose `vite dev` proxy reads secrets only from {@link ADAPTER_DIR}. */
const FIRST_COPYING_MAJOR = 10;

/** The major version of the adapter-cloudflare the site installs, or undefined when none resolves. */
function readAdapterMajor(root: string): number | undefined {
  try {
    const manifest = createRequire(join(root, 'package.json')).resolve('@sveltejs/adapter-cloudflare/package.json');
    const { version } = JSON.parse(readFileSync(manifest, 'utf8')) as { version?: unknown };
    const major = typeof version === 'string' ? Number.parseInt(version, 10) : Number.NaN;
    return Number.isNaN(major) ? undefined : major;
  } catch {
    return undefined;
  }
}

// WATCH: delete this module and its call in `cairnManifest()` once adapter-cloudflare's `vite dev`
// platform proxy reads the root `.dev.vars` itself. Check by starting `vite dev` in the showcase
// with the root file alone and reading `checks.githubAppSigning.ok` from `/healthz`.
/**
 * Copy a site's root `.dev.vars` to where adapter-cloudflare 10's `vite dev` platform proxy reads
 *  it. With no root file, or with no adapter 10 or later installed, it copies nothing and removes a
 *  copy an earlier start left, so a secret the developer deleted stops reaching the dev Worker and no
 *  copy sits in an older adapter's deployable assets folder.
 * @param root - the site's resolved Vite root
 */
export function copyRootDevVars(root: string): void {
  const source = join(root, DEV_VARS);
  const target = join(root, ADAPTER_DIR, DEV_VARS);
  const major = readAdapterMajor(root);
  if (!existsSync(source) || major === undefined || major < FIRST_COPYING_MAJOR) {
    rmSync(target, { force: true });
    return;
  }
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
}
