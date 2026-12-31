// cairn-cms: how `vite dev` treats a site's local secrets file. The dev server must never serve it,
// and the platform proxy must be able to read it. Under `vite dev`, adapter-cloudflare 10 starts its
// platform proxy from a config file it writes into `cloudflare` under SvelteKit's `outDir`, and the
// proxy reads a `.dev.vars` file only beside that config, so the site's root `.dev.vars` never
// reaches the dev Worker env. `vite preview` reads the root file itself and needs no copy. The copy
// step moves bytes and never parses or logs them: the file holds secrets such as the GitHub App's
// private key.
//
// The copy runs only for adapter 10 or later. Adapter 8 builds its static assets into the same
// folder, which its deploy uploads with every dotfile in it, so a copy there would publish the
// secrets at `/.dev.vars`. Adapters before 10 read the root file anyway.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import type { ResolvedConfig } from 'vite';

/** The local secrets file, at a site's root and where the adapter's platform proxy reads it. */
const DEV_VARS = '.dev.vars';

/**
 * The `server.fs.deny` patterns that keep the dev server from serving {@link DEV_VARS}, its copy, or
 *  a variant such as `.dev.vars.local`. Vite matches a pattern with no slash in any folder.
 */
export const DEV_VARS_DENY = [DEV_VARS, `${DEV_VARS}.*`];

/** SvelteKit's default `outDir`. */
const DEFAULT_OUT_DIR = '.svelte-kit';

/** The folder under `outDir` that holds the config adapter-cloudflare's `vite dev` proxy starts from. */
const ADAPTER_DIR = 'cloudflare';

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

/**
 * The `outDir` SvelteKit's Vite plugin resolved, as an absolute path. SvelteKit reads its own config
 *  back from this `api.options` but doesn't document it, so a missing value means the default.
 */
function readOutDir({ root, plugins }: Pick<ResolvedConfig, 'root' | 'plugins'>): string {
  const setup = plugins.find((plugin) => plugin.name === 'vite-plugin-sveltekit-setup');
  const outDir = (setup?.api as { options?: { outDir?: unknown } } | undefined)?.options?.outDir;
  return resolve(root, typeof outDir === 'string' ? outDir : DEFAULT_OUT_DIR);
}

// WATCH: delete the copy and its call in `cairnManifest()` once adapter-cloudflare's `vite dev`
// platform proxy reads the root `.dev.vars` itself. Check by starting `vite dev` in the showcase
// with the root file alone and reading `checks.githubAppSigning.ok` from `/healthz`.
/**
 * Copy a site's root `.dev.vars` to where adapter-cloudflare 10's `vite dev` platform proxy reads
 *  it. With no root file, or with no adapter 10 or later installed, it copies nothing and removes a
 *  copy an earlier start left, so a secret the developer deleted stops reaching the dev Worker and no
 *  copy sits in an older adapter's deployable assets folder. When SvelteKit's `outDir` isn't the
 *  default, it also removes a copy left under the default folder.
 * @param config - the site's resolved Vite config
 */
export function copyRootDevVars(config: Pick<ResolvedConfig, 'root' | 'plugins'>): void {
  const { root } = config;
  const source = join(root, DEV_VARS);
  const target = join(readOutDir(config), ADAPTER_DIR, DEV_VARS);
  const defaultTarget = join(root, DEFAULT_OUT_DIR, ADAPTER_DIR, DEV_VARS);
  if (target !== defaultTarget) rmSync(defaultTarget, { force: true });
  const major = readAdapterMajor(root);
  if (!existsSync(source) || major === undefined || major < FIRST_COPYING_MAJOR) {
    rmSync(target, { force: true });
    return;
  }
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
}
