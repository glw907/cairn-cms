// The getPlatformProxy media-delivery smoke (ROADMAP "Now" item, born 2026-07-08). The
// vitest-plugin integration project and the showcase's `wrangler dev` e2e both bind R2
// natively (no RPC boundary), so neither drives the media route through the same magic-proxy
// RPC boundary a consumer's `vite dev` does. Two miniflare serialization bugs (a live Headers
// object passed into a bucket method, and into `bucket.get`'s options) shipped past a green suite
// this way. `getPlatformProxy` reproduces that exact boundary: it starts a real Miniflare instance
// from Node and returns bindings as RPC stubs, the same shape the Worker env has under `vite dev`,
// where the adapter's `cloudflare:workers` stand-in reads them from this same proxy.
// It runs in this file's own Node process, never inside workerd, so it belongs in the `unit`
// project (environment: 'node'), not `integration` (which itself already runs inside workerd).
// Wrangler's config reader takes no `cloudflare.config.ts`, so the setup parses the test config
// through Cloudflare's loader and hands `getPlatformProxy` the converted Wrangler file.
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { convertToWranglerConfig, loadAndParseConfig } from '@cloudflare/config';
import { getPlatformProxy } from 'wrangler';
import type { RequestHandler } from '@sveltejs/kit';
import { createMediaRoute } from '../../lib/sveltekit/media-route.js';
import { createGithubApp } from '../../lib/index.js';
import { r2Key } from '../../lib/media/naming.js';
import type { ResolvedMediaConfig } from '../../lib/media/config.js';
import type { CairnRuntime } from '../../lib/site/types.js';
import { setFakeEnv } from '../helpers/cloudflare-workers-fake.js';

const HASH = 'f1e2d3c4b5a69788';
const EXT = 'png';
const KEY = r2Key(HASH, EXT);
const SLUG_PATH = `smoke.${HASH}.${EXT}`;
const BYTES = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

const resolvedOn: ResolvedMediaConfig = {
  enabled: true,
  bucketBinding: 'MEDIA_BUCKET',
};

/** A minimal composed runtime; createMediaRoute reads only `media` off it. */
function runtime(media: ResolvedMediaConfig): CairnRuntime {
  return {
    siteName: 'T',
    siteConfigPath: 'src/lib/site.config.yaml',
    navMenus: [],
    concepts: [],
    backend: createGithubApp({ owner: 'o', repo: 'r', branch: 'main', appId: '1', installationId: '2' }),
    email: { from: 'cms@test' },
    manifestPath: 'src/content/.cairn/index.json',
    mediaManifestPath: 'src/content/.cairn/media.json',
    dictionaryPath: 'src/content/.cairn/dictionary.txt',
    media,
    vocabulary: [],
  };
}

let platformEnv: Record<string, unknown>;
let dispose: (() => Promise<void>) | undefined;
let configDir: string | undefined;

beforeAll(async () => {
  const { config } = await loadAndParseConfig('./cloudflare.test.config.ts', {
    isPreview: false,
    mode: 'test',
  });
  configDir = await mkdtemp(path.join(tmpdir(), 'cairn-platform-proxy-'));
  const configPath = path.join(configDir, 'wrangler.json');
  await writeFile(configPath, JSON.stringify(convertToWranglerConfig(config)));
  // `persist: false` keeps the seeded object in memory for this process only, so the smoke needs
  // no on-disk fixture and cannot collide with the workerd-pool integration project's own bucket.
  const proxy = await getPlatformProxy({ configPath, persist: false });
  platformEnv = proxy.env as Record<string, unknown>;
  dispose = proxy.dispose;
  const bucket = platformEnv.MEDIA_BUCKET as {
    put: (key: string, body: Uint8Array, opts?: unknown) => Promise<unknown>;
  };
  await bucket.put(KEY, BYTES, { httpMetadata: { contentType: 'image/png' } });
}, 60_000);

afterAll(async () => {
  // A failed setup leaves `dispose` unset. The temp folder still goes, and the setup's error
  // stays the one reported.
  try {
    await dispose?.();
  } finally {
    if (configDir) await rm(configDir, { recursive: true, force: true });
  }
});

describe('media route under getPlatformProxy (Task T3)', () => {
  it('serves the seeded object 200 with the stored Content-Type through the RPC-proxy binding', async () => {
    const handler: RequestHandler = createMediaRoute({ runtime: runtime(resolvedOn) });
    const request = new Request(`https://site.example/media/${SLUG_PATH}`);
    setFakeEnv(platformEnv);
    const event = { params: { path: SLUG_PATH }, request };

    const res = await handler(event as unknown as Parameters<RequestHandler>[0]);

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/png');
  });
});
