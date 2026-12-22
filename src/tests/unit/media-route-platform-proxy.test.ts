// The getPlatformProxy media-delivery smoke (ROADMAP "Now" item, born 2026-07-08). The
// vitest-plugin integration project and the showcase's previewed e2e both bind R2 natively (no RPC
// boundary), so neither drives the media route through the same magic-proxy RPC boundary a
// consumer's `vite dev` does. Two miniflare serialization bugs (a live Headers object passed into a
// bucket method, and into `bucket.get`'s options) shipped past a green suite this way. Under
// `vite dev` the adapter's `cloudflare:workers` stand-in reads the bindings from a platform proxy,
// which is a Miniflare instance started from Node whose `getBindings()` returns each binding as an
// RPC stub. This file starts that Miniflare instance itself, from the bindings of the test config
// as Cloudflare's loader parses them, and reproduces that exact boundary.
// It runs in this file's own Node process, never inside workerd, so it belongs in the `unit`
// project (environment: 'node'), not `integration` (which itself already runs inside workerd).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import type { RequestHandler } from '@sveltejs/kit';
import { createMediaRoute } from '../../lib/sveltekit/media-route.js';
import { createGithubApp } from '../../lib/index.js';
import { r2Key } from '../../lib/media/naming.js';
import type { ResolvedMediaConfig } from '../../lib/media/config.js';
import type { CairnRuntime } from '../../lib/site/types.js';
import { setFakeEnv } from '../helpers/cloudflare-workers-fake.js';
import { cloudflareConfigLoader } from './_cloudflare-config.js';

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
let mf: Miniflare | undefined;

beforeAll(async () => {
  const loader = await cloudflareConfigLoader();
  const { worker } = await loader.loadFile('./cloudflare.test.config.ts').finally(loader.dispose);
  const bucket = worker.env.MEDIA_BUCKET;
  if (bucket?.type !== 'r2' || bucket.name === undefined) {
    throw new Error('cloudflare.test.config.ts declares no named MEDIA_BUCKET R2 binding');
  }
  // With no persist option Miniflare keeps the seeded object in memory for this process only, so
  // the smoke needs no on-disk fixture and cannot collide with the workerd-pool integration
  // project's own bucket. The script is a stub: the smoke reads the bindings, never the Worker.
  // The platform proxy builds its options in this same v4 shape and converts them the same way.
  // WATCH: this mirrors `getPlatformProxy` as adapter-cloudflare 10 calls it (`platform.js`); when
  // the adapter's `vite dev` proxy stops starting Miniflare this way, follow it here.
  mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: 'export default { fetch() { return new Response(null, { status: 404 }); } };',
      compatibilityDate: worker.compatibilityDate,
      r2Buckets: { MEDIA_BUCKET: bucket.name },
    }),
  );
  platformEnv = (await mf.getBindings()) as Record<string, unknown>;
  const media = platformEnv.MEDIA_BUCKET as {
    put: (key: string, body: Uint8Array, opts?: unknown) => Promise<unknown>;
  };
  await media.put(KEY, BYTES, { httpMetadata: { contentType: 'image/png' } });
}, 60_000);

afterAll(async () => {
  await mf?.dispose();
});

describe('media route under the platform proxy (Task T3)', () => {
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
