// Test-only Worker config consumed by @cloudflare/vitest-plugin.
// This package is a library and is never deployed; this file exists solely
// to give the integration tests a real miniflare D1 binding and R2 bucket.
import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'cairn-cms-test',
    compatibilityDate: '2026-08-21',
    env: {
      // A placeholder id in the version-4 UUID shape Cloudflare issues; the pool runs D1 locally.
      AUTH_DB: bindings.d1({ name: 'cairn-test', id: '00000000-0000-4000-8000-000000000000' }),
      MEDIA_BUCKET: bindings.r2({ name: 'cairn-test-media' }),
      // The engine reads PUBLIC_ORIGIN from the Worker env (`cloudflare:workers`), so the fixtures'
      // shared origin is a text binding here; a test that needs another origin, or none, layers it
      // with `withTestEnv` (src/tests/helpers/with-test-env.ts).
      PUBLIC_ORIGIN: bindings.text('https://test.dev'),
    },
  },
});
