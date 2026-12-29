import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cloudflareConfig, type CloudflareResources } from '../../lib/scaffold/cloudflare.js';
import type { SiteRecord } from '../../lib/site/record.js';
import { cloudflareConfigLoader, type ConfigLoader, type LoadedConfig } from './_cloudflare-config.js';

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

const record = recordWith('https://made.test');

let configs: ConfigLoader;

beforeAll(async () => {
  configs = await cloudflareConfigLoader();
});

afterAll(() => configs?.dispose());

const loaded = (text: string): Promise<LoadedConfig> => configs.loadText(text);

describe('cloudflareConfig: a made site first cloudflare.config.ts', () => {
  it('writes a config that loadAndParseConfig accepts', async () => {
    const config = await loaded(cloudflareConfig(record, resources));
    expect(config.worker.name).toBe('made-site');
    expect(config.worker.compatibilityDate).toBe('2026-08-21');
    expect(config.worker.observability).toEqual({ enabled: true });
    expect(config.worker.assets).toEqual({ notFoundHandling: 'none' });
  });

  it('declares AUTH_DB with its name and id, MEDIA_BUCKET, EMAIL, ASSETS, and PUBLIC_ORIGIN', async () => {
    const { env } = (await loaded(cloudflareConfig(record, resources))).worker;
    expect(env.AUTH_DB).toEqual({ type: 'd1', name: 'made-site-auth', id: '11111111-2222-3333-4444-555555555555' });
    expect(env.MEDIA_BUCKET).toEqual({ type: 'r2', name: 'made-site-media' });
    expect(env.EMAIL).toEqual({ type: 'send-email' });
    expect(env.ASSETS).toEqual({ type: 'assets' });
    expect(env.PUBLIC_ORIGIN).toEqual({ type: 'text', value: 'https://made.test' });
  });

  it('declares each secret of the picked branch', async () => {
    const text = cloudflareConfig(record, resources);
    const { env } = (await loaded(text)).worker;
    const secrets = Object.keys(env).filter((name) => env[name].type === 'secret');
    expect(secrets).toEqual(['GITHUB_APP_PRIVATE_KEY_B64']);
    expect(text).toContain('      // ANTHROPIC_API_KEY: bindings.secret(),\n');
  });

  it('writes accountId when the resources carry one', async () => {
    const without = await loaded(cloudflareConfig(record, resources));
    expect(without.accountId).toBeUndefined();
    const withId = await loaded(cloudflareConfig(record, { ...resources, accountId: '120c269ad6d3dfbe6d63a0bb53758ca0' }));
    expect(withId.accountId).toBe('120c269ad6d3dfbe6d63a0bb53758ca0');
  });

  it('keeps a name holding a quote and a backslash', async () => {
    const odd = 'a"b\\c';
    const config = await loaded(
      cloudflareConfig(recordWith(`https://${odd}.test`), {
        workerName: odd,
        authDatabase: { name: odd, id: resources.authDatabase.id },
        mediaBucket: odd,
        accountId: odd,
      }),
    );
    expect(config.accountId).toBe(odd);
    expect(config.worker.name).toBe(odd);
    expect(config.worker.env.PUBLIC_ORIGIN.value).toBe(`https://${odd}.test`);
    expect(config.worker.env.AUTH_DB).toMatchObject({ name: odd });
    expect(config.worker.env.MEDIA_BUCKET.name).toBe(odd);
  });

  it('refuses a database id that is not a UUID', () => {
    for (const id of ['abc', 'x; rm -rf ~', `${resources.authDatabase.id} --remote`, '']) {
      const bad = { ...resources, authDatabase: { ...resources.authDatabase, id } };
      expect(() => cloudflareConfig(record, bad)).toThrow(/^cairn: the auth database id .* is not a UUID$/);
    }
  });

  it('turns off the preview addresses, and the workers.dev address once the origin is the site domain', async () => {
    const own = (await loaded(cloudflareConfig(record, resources))).worker;
    expect(own.previewUrls).toBe(false);
    expect(own.workersDev).toBe(false);
    for (const origin of ['http://localhost:4173', 'https://made-site.someone.workers.dev']) {
      const worker = (await loaded(cloudflareConfig(recordWith(origin), resources))).worker;
      expect(worker.previewUrls).toBe(false);
      expect(worker.workersDev).toBeUndefined();
    }
  });

  it("names the site's own domain under domains when the origin is that domain", async () => {
    for (const [origin, host] of [
      ['https://made.test', 'made.test'],
      ['https://www.made.test:8443/', 'www.made.test'],
    ]) {
      const { worker } = await loaded(cloudflareConfig(recordWith(origin), resources));
      expect(worker.domains).toEqual([host]);
    }
  });

  it('writes no domains for a workers.dev or local origin', async () => {
    for (const origin of ['https://made-site.someone.workers.dev', 'http://localhost:4173', 'http://127.0.0.1:4173']) {
      const { worker } = await loaded(cloudflareConfig(recordWith(origin), resources));
      expect(worker.domains).toBeUndefined();
    }
  });

  it('throws for a record with no deploy block', () => {
    expect(() => cloudflareConfig({} as Pick<SiteRecord, 'deploy'>, resources)).toThrow(/^cairn: /);
  });
});
