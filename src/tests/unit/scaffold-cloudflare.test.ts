import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { findPackageJSON } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cloudflareConfig, type CloudflareResources } from '../../lib/scaffold/cloudflare.js';
import type { SiteRecord } from '../../lib/site/record.js';

const ROOT = process.cwd();

const resources: CloudflareResources = {
  workerName: 'made-site',
  authDatabase: { name: 'made-site-auth', id: '11111111-2222-3333-4444-555555555555' },
  mediaBucket: 'made-site-media',
};

function recordWith(publicOrigin: string): Pick<SiteRecord, 'deploy'> {
  return {
    deploy: {
      publicOrigin,
      emailFrom: 'cms@made.test',
      github: { owner: 'o', repo: 'r', branch: 'main', appId: '1', installationId: '2' },
    },
  };
}

interface Binding {
  type: string;
  name?: string;
  id?: string;
  value?: string;
}
interface LoadedConfig {
  accountId?: string;
  worker: { name: string; compatibilityDate: string; observability: unknown; assets: unknown; env: Record<string, Binding> };
}
type Loader = (path: string, options: { isPreview: boolean; mode: undefined }) => Promise<{ config: LoadedConfig }>;

// The loader is found from `cf`'s own folder, as a site's tools find it. The config is written
// outside `node_modules`, where Node refuses to strip types, beside a link that resolves `cf/config`.
let load: Loader;
let dir: string;
let seq = 0;

beforeAll(async () => {
  const cf = findPackageJSON('cf', pathToFileURL(join(ROOT, 'package.json')));
  const pkg = cf && findPackageJSON('@cloudflare/config', pathToFileURL(cf));
  if (!pkg) throw new Error('cf and @cloudflare/config must be installed');
  ({ loadAndParseConfig: load } = (await import(pathToFileURL(join(dirname(pkg), 'dist/index.mjs')).href)) as { loadAndParseConfig: Loader });
  dir = mkdtempSync(join(tmpdir(), 'cloudflare-config-'));
  symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
});

afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

async function loaded(text: string): Promise<LoadedConfig> {
  const file = join(dir, `cloudflare-${seq++}.config.ts`);
  writeFileSync(file, text);
  return (await load(file, { isPreview: false, mode: undefined })).config;
}

describe('cloudflareConfig: a made site first cloudflare.config.ts', () => {
  it('writes a config that loadAndParseConfig accepts', async () => {
    const config = await loaded(cloudflareConfig(recordWith('https://made.test'), resources));
    expect(config.worker.name).toBe('made-site');
    expect(config.worker.compatibilityDate).toBe('2026-08-21');
    expect(config.worker.observability).toEqual({ enabled: true });
    expect(config.worker.assets).toEqual({ notFoundHandling: 'none' });
  });

  it('declares AUTH_DB with its name and id, MEDIA_BUCKET, EMAIL, ASSETS, and PUBLIC_ORIGIN', async () => {
    const { env } = (await loaded(cloudflareConfig(recordWith('https://made.test'), resources))).worker;
    expect(env.AUTH_DB).toEqual({ type: 'd1', name: 'made-site-auth', id: '11111111-2222-3333-4444-555555555555' });
    expect(env.MEDIA_BUCKET).toEqual({ type: 'r2', name: 'made-site-media' });
    expect(env.EMAIL).toEqual({ type: 'send-email' });
    expect(env.ASSETS).toEqual({ type: 'assets' });
    expect(env.PUBLIC_ORIGIN).toEqual({ type: 'text', value: 'https://made.test' });
  });

  it('declares each secret of the picked branch', async () => {
    const text = cloudflareConfig(recordWith('https://made.test'), resources);
    const { env } = (await loaded(text)).worker;
    const secrets = Object.keys(env).filter((name) => env[name].type === 'secret');
    expect(secrets).toEqual(['GITHUB_APP_PRIVATE_KEY_B64']);
    expect(text).toContain('      // ANTHROPIC_API_KEY: bindings.secret(),\n');
  });

  it('writes accountId when the resources carry one', async () => {
    const without = await loaded(cloudflareConfig(recordWith('https://made.test'), resources));
    expect(without.accountId).toBeUndefined();
    const withId = await loaded(cloudflareConfig(recordWith('https://made.test'), { ...resources, accountId: '120c269ad6d3dfbe6d63a0bb53758ca0' }));
    expect(withId.accountId).toBe('120c269ad6d3dfbe6d63a0bb53758ca0');
  });

  it('keeps a name holding a quote and a backslash', async () => {
    const odd = 'a"b\\c';
    const config = await loaded(
      cloudflareConfig(recordWith(`https://${odd}.test`), {
        workerName: odd,
        authDatabase: { name: odd, id: odd },
        mediaBucket: odd,
        accountId: odd,
      }),
    );
    expect(config.accountId).toBe(odd);
    expect(config.worker.name).toBe(odd);
    expect(config.worker.env.PUBLIC_ORIGIN.value).toBe(`https://${odd}.test`);
    expect(config.worker.env.AUTH_DB).toMatchObject({ name: odd, id: odd });
    expect(config.worker.env.MEDIA_BUCKET.name).toBe(odd);
  });

  it('throws for a record with no deploy block', () => {
    expect(() => cloudflareConfig({} as Pick<SiteRecord, 'deploy'>, resources)).toThrow(/^cairn: /);
  });
});
