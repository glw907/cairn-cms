// Under `vite dev`, adapter-cloudflare's platform proxy reads a site's local secrets from
// `cloudflare/.dev.vars` under SvelteKit's `outDir` (`.svelte-kit` by default), beside the config it
// writes there, and never from the site's root `.dev.vars`. The cairnManifest plugin copies the root
// file across before any server starts its proxy. Most cases drive the real plugin object's `config`
// and `configResolved` hooks against a throwaway site folder, in the order Vite calls them. The
// `outDir` cases resolve a config over the installed SvelteKit. Adapter 8 builds its deployable static
// assets into `.svelte-kit/cloudflare`, so the copy must never land there for an older adapter.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sveltekit } from '@sveltejs/kit/vite';
import { resolveConfig, type ResolvedConfig } from 'vite';
import { cairnManifest } from '../../lib/vite/internal.js';

const SECRET = 'GITHUB_APP_PRIVATE_KEY_B64=dGhyb3dhd2F5LXRlc3Qta2V5LXZhbHVl\n';
const COPY = join('.svelte-kit', 'cloudflare', '.dev.vars');

type ConfigHook = (c: object, env: { command: string; mode: string; isPreview?: boolean }) => Promise<unknown>;
type ResolvedHook = (c: Pick<ResolvedConfig, 'root' | 'plugins'>) => void;

const dirs: string[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/**
 * A throwaway site root, with a root `.dev.vars` holding `vars` when given, and an installed
 *  adapter-cloudflare at `adapter` (10.0.1 by default), or none when `adapter` is null.
 */
function site(vars?: string, adapter: string | null = '10.0.1'): string {
  const dir = mkdtempSync(join(tmpdir(), 'cairn-dev-vars-'));
  dirs.push(dir);
  if (vars !== undefined) writeFileSync(join(dir, '.dev.vars'), vars);
  if (adapter !== null) {
    const pkg = join(dir, 'node_modules', '@sveltejs', 'adapter-cloudflare');
    mkdirSync(pkg, { recursive: true });
    writeFileSync(
      join(pkg, 'package.json'),
      JSON.stringify({ name: '@sveltejs/adapter-cloudflare', version: adapter, exports: { './package.json': './package.json' } }),
    );
  }
  return dir;
}

/** Leave a copy at the adapter's path, as an earlier dev start would have. */
function leaveCopy(root: string): void {
  mkdirSync(join(root, '.svelte-kit', 'cloudflare'), { recursive: true });
  writeFileSync(join(root, COPY), SECRET);
}

/**
 * Run the plugin's two config hooks for one Vite command, over the resolved `plugins`. A build passes the define, so the
 *  hook never loads the site's Vite to read the e2e flag.
 */
async function start(
  root: string,
  command: 'serve' | 'build',
  { isPreview = false, plugins = [] }: { isPreview?: boolean; plugins?: ResolvedConfig['plugins'] } = {},
): Promise<void> {
  const plugin = cairnManifest({ configModule: '/src/lib/cairn.config.ts' });
  const userConfig = command === 'build' ? { root, define: { __CAIRN_DEV_BUILD__: 'false' } } : { root };
  await (plugin.config as ConfigHook)(userConfig, { command, mode: 'development', isPreview });
  (plugin.configResolved as ResolvedHook)({ root, plugins });
}

/** Resolve a `vite dev` config over the installed SvelteKit, whose `outDir` is `outDir`. */
async function startWithSvelteKit(root: string, outDir: string): Promise<void> {
  await resolveConfig(
    {
      root,
      configFile: false,
      envDir: false,
      logLevel: 'silent',
      plugins: [sveltekit({ outDir }), cairnManifest({ configModule: '/src/lib/cairn.config.ts' })],
    },
    'serve',
  );
}

describe('cairnManifest copies .dev.vars for vite dev', () => {
  it('copies the root .dev.vars where the adapter reads it', async () => {
    const root = site(SECRET);

    await start(root, 'serve');

    expect(readFileSync(join(root, COPY), 'utf8')).toBe(SECRET);
  });

  it('copies under the outDir the installed SvelteKit resolves', async () => {
    const root = site(SECRET);

    await startWithSvelteKit(root, '.kit-probe');

    expect(readFileSync(join(root, '.kit-probe', 'cloudflare', '.dev.vars'), 'utf8')).toBe(SECRET);
  });

  it('removes the stray copy when outDir is not .svelte-kit', async () => {
    const root = site(SECRET);
    leaveCopy(root);

    await startWithSvelteKit(root, '.kit-probe');

    expect(existsSync(join(root, COPY))).toBe(false);
  });

  it('falls back to .svelte-kit when SvelteKit exposes no outDir', async () => {
    const root = site(SECRET);

    await start(root, 'serve', { plugins: [{ name: 'vite-plugin-sveltekit-setup', api: {} }] });

    expect(readFileSync(join(root, COPY), 'utf8')).toBe(SECRET);
  });

  it('copies nothing when the site has no .dev.vars', async () => {
    const root = site();

    await start(root, 'serve');

    expect(existsSync(join(root, COPY))).toBe(false);
  });

  it('removes a copy left by an earlier start once the root file is gone', async () => {
    const root = site();
    leaveCopy(root);

    await start(root, 'serve');

    expect(existsSync(join(root, COPY))).toBe(false);
  });

  it('never copies for an adapter before 10, whose build deploys .svelte-kit/cloudflare as assets', async () => {
    const root = site(SECRET, '8.0.2');
    leaveCopy(root);

    await start(root, 'serve');

    expect(existsSync(join(root, COPY))).toBe(false);
  });

  it('copies nothing when the site installs no adapter-cloudflare', async () => {
    const root = site(SECRET, null);

    await start(root, 'serve');

    expect(existsSync(join(root, COPY))).toBe(false);
  });

  it('never copies during a build', async () => {
    const root = site(SECRET);

    await start(root, 'build');

    expect(existsSync(join(root, COPY))).toBe(false);
  });

  it('never copies for vite preview, which reads the root file itself', async () => {
    const root = site(SECRET);

    await start(root, 'serve', { isPreview: true });

    expect(existsSync(join(root, COPY))).toBe(false);
  });

  it('logs no value from the file', async () => {
    const root = site(SECRET);
    const written: string[] = [];
    const record = (...args: unknown[]): void => {
      written.push(args.map(String).join(' '));
    };
    for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      vi.spyOn(console, method).mockImplementation(record);
    }
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => (record(chunk), true));
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => (record(chunk), true));

    await start(root, 'serve');

    expect(readFileSync(join(root, COPY), 'utf8')).toBe(SECRET);
    expect(written.join('\n')).not.toContain('dGhyb3dhd2F5');
  });
});
