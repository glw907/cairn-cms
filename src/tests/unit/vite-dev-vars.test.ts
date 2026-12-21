// Under `vite dev`, adapter-cloudflare's platform proxy reads a site's local secrets from
// `.svelte-kit/cloudflare/.dev.vars`, beside the Wrangler config it writes there, and never from the
// site's root `.dev.vars`. The cairnManifest plugin copies the root file across before any server
// starts its proxy. Each case drives the real plugin object's `config` and `configResolved` hooks
// against a throwaway site folder, the order Vite calls them in.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ResolvedConfig } from 'vite';
import { cairnManifest } from '../../lib/vite/internal.js';

const SECRET = 'GITHUB_APP_PRIVATE_KEY_B64=dGhyb3dhd2F5LXRlc3Qta2V5LXZhbHVl\n';
const COPY = join('.svelte-kit', 'cloudflare', '.dev.vars');

type ConfigHook = (c: object, env: { command: string; mode: string; isPreview?: boolean }) => Promise<unknown>;
type ResolvedHook = (c: Pick<ResolvedConfig, 'root'>) => void;

const dirs: string[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A throwaway site root, with a root `.dev.vars` holding `vars` when given. */
function site(vars?: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'cairn-dev-vars-'));
  dirs.push(dir);
  if (vars !== undefined) writeFileSync(join(dir, '.dev.vars'), vars);
  return dir;
}

/**
 * Run the plugin's two config hooks for one Vite command. A build passes the define, so the
 *  hook never loads the site's Vite to read the e2e flag.
 */
async function start(root: string, command: 'serve' | 'build', isPreview = false): Promise<void> {
  const plugin = cairnManifest({ configModule: '/src/lib/cairn.config.ts' });
  const userConfig = command === 'build' ? { root, define: { __CAIRN_DEV_BUILD__: 'false' } } : { root };
  await (plugin.config as ConfigHook)(userConfig, { command, mode: 'development', isPreview });
  (plugin.configResolved as ResolvedHook)({ root });
}

describe('cairnManifest copies .dev.vars for vite dev', () => {
  it('copies the root .dev.vars where the adapter reads it', async () => {
    const root = site(SECRET);

    await start(root, 'serve');

    expect(readFileSync(join(root, COPY), 'utf8')).toBe(SECRET);
  });

  it('copies nothing when the site has no .dev.vars', async () => {
    const root = site();

    await start(root, 'serve');

    expect(existsSync(join(root, COPY))).toBe(false);
  });

  it('removes a copy left by an earlier start once the root file is gone', async () => {
    const root = site();
    mkdirSync(join(root, '.svelte-kit', 'cloudflare'), { recursive: true });
    writeFileSync(join(root, COPY), SECRET);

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

    await start(root, 'serve', true);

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
