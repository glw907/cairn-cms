// stock/admin.ts is a site's admin mount: the shell load, the catch-all's load, and its actions,
// built once over the stock runtime. Under the dev gate the tidy action calls the dev package's
// deterministic stub, loaded on the first call. The define is a bare global here, since the tests
// run without the cairnManifest() plugin, so each test stubs it before a fresh import.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const dev = vi.hoisted(() => ({ keys: [] as string[] }));

vi.mock('@glw907/cairn-cms-dev', () => ({
  createFakeAnthropic: () => (opts: { apiKey: string }) => {
    dev.keys.push(opts.apiKey);
    return { tidy: async () => ({ stub: true }) };
  },
}));

const built = vi.hoisted(() => ({ configs: [] as Array<{ runtime: unknown; tidyClient?: unknown }> }));

vi.mock('../../lib/sveltekit/cairn-admin.js', () => ({
  createCairnAdmin: (config: { runtime: unknown; tidyClient?: unknown }) => {
    built.configs.push(config);
    return { shellLoad: 'shell-load', load: 'admin-load', actions: 'admin-actions' };
  },
}));

/** The tidy client the admin is built with under the dev gate. */
type TidyClient = (opts: { apiKey: string }) => { tidy: (request: unknown, options: unknown) => Promise<unknown> };

beforeEach(() => {
  vi.resetModules();
});

/**
 * Load a fresh stock admin under a build flag and a Worker env. The reset gives the admin a fresh
 * copy of the env fake as well, so the env is set on the copy it reads.
 */
async function loadAdmin(build: boolean, env: Record<string, unknown>) {
  vi.stubGlobal('__CAIRN_DEV_BUILD__', build);
  const { setFakeEnv } = await import('../helpers/cloudflare-workers-fake.js');
  setFakeEnv(env);
  return import('../../lib/stock/admin.js');
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  built.configs.length = 0;
  dev.keys.length = 0;
});

describe('the stock admin', () => {
  it('builds one admin over the stock runtime and exports its shell load, load, and actions', async () => {
    const admin = await loadAdmin(false, {});
    const { runtime } = await import('../../lib/stock/site.js');

    expect(built.configs).toEqual([{ runtime, tidyClient: undefined }]);
    expect(admin.shellLoad).toBe('shell-load');
    expect(admin.adminLoad).toBe('admin-load');
    expect(admin.adminActions).toBe('admin-actions');
  });

  it('leaves the tidy client unset when the build flag is off, even with the opt-in set', async () => {
    await loadAdmin(false, { CAIRN_DEV_BACKEND: '1' });

    expect(built.configs[0].tidyClient).toBeUndefined();
  });

  it('leaves the tidy client unset when the build flag is on and the opt-in is not', async () => {
    await loadAdmin(true, { CAIRN_DEV_BACKEND: 'true' });

    expect(built.configs[0].tidyClient).toBeUndefined();
  });

  it('gives the tidy action the dev stub, loaded on its first call, under the dev gate', async () => {
    await loadAdmin(true, { CAIRN_DEV_BACKEND: '1' });

    const tidyClient = built.configs[0].tidyClient as TidyClient;
    expect(typeof tidyClient).toBe('function');
    const client = tidyClient({ apiKey: 'dev-key' });
    expect(dev.keys).toEqual([]);
    expect(await client.tidy({ body: 'text' }, {})).toEqual({ stub: true });
    expect(dev.keys).toEqual(['dev-key']);
  });
});
