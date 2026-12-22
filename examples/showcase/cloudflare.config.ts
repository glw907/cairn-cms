import { bindings, defineConfig } from 'cf/config';

// The showcase's Cloudflare Worker config, read by the adapter at build and preview, by
// `cf deploy`, and by `cf workers types`, which also types each secret declared here. Each D1
// database migrates through `cf d1 migrations apply --dir`, locally by the `migrate` script and on
// deploy by `migrate:remote`. The command takes the database's id, so each placeholder id has the
// v4 UUID shape cf requires.
//
// An e2e build (VITE_CAIRN_E2E=1) declares the dev-backend switches and the origin as secrets.
// Only a declared binding reaches the Worker, and `vite preview` fills a declared secret from its
// process environment, so each preview supplies its own values. A default build declares none of
// the switches, so no later serve of it can inherit them.
const e2e = process.env.VITE_CAIRN_E2E === '1';

export default defineConfig({
  worker: {
    name: 'cairn-showcase',
    compatibilityDate: '2026-08-21',
    observability: {
      enabled: true,
    },
    assets: {
      // A request that matches no static asset passes through to the Worker, so an unmatched path
      // renders the root `+error.svelte` through SvelteKit. "404-page" would serve an unthemed file
      // from the edge and never reach the Worker.
      notFoundHandling: 'none',
    },
    // No preview or version address, so an old version is never served beside the live one.
    previewUrls: false,
    env: {
      ...(e2e
        ? {
            PUBLIC_ORIGIN: bindings.secret(),
            CAIRN_DEV_BACKEND: bindings.secret(),
            CAIRN_DEV_CONTENT: bindings.secret(),
          }
        : // Canonical origin for magic-link confirmation links, never read from a request header.
          { PUBLIC_ORIGIN: bindings.text('http://localhost:4173') }),
      // cairn's own sign-in store, migrated from the installed package's migrations folder, so an
      // engine upgrade brings its migrations with it. Never add a migration for it here.
      AUTH_DB: bindings.d1({
        name: 'cairn-showcase-auth',
        id: '00000000-0000-4000-8000-000000000000',
      }),
      // The developer's database, holding the signups table /admin/signups reads. It migrates from
      // its own folder, never AUTH_DB's.
      APP_DB: bindings.d1({
        name: 'cairn-showcase-app',
        id: '00000000-0000-4000-8000-000000000001',
      }),
      // The media library's bucket; the /media route streams content-addressed bytes from it.
      MEDIA_BUCKET: bindings.r2({
        name: 'cairn-showcase-media',
      }),
      // Email Sending, for magic links to any recipient.
      EMAIL: bindings.sendEmail({}),
      ASSETS: bindings.assets(),
      GITHUB_APP_PRIVATE_KEY_B64: bindings.secret(),
      // Uncomment the next line after you set the ANTHROPIC_API_KEY secret on the Worker.
      // ANTHROPIC_API_KEY: bindings.secret(),
    },
  },
});
