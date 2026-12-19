import { bindings, defineConfig } from 'cf/config';

// The showcase's Cloudflare Worker config, read by the adapter at build and preview, by
// `cf deploy`, and by `cf workers types`. `cf migrate` refuses a SvelteKit project, so this file
// was converted by hand from the Wrangler config it replaces.
// - Each D1 database's migrations folder moved to the `--dir` of `cf d1 migrations apply`, in the
//   `db:migrate:local` script.
// - The dev port is gone: `vite preview` serves on 4173 unless `--port` says otherwise.
// - Source maps need no switch: `cf deploy` uploads every map in the Build Output.
// - Secrets are declared with `bindings.secret()`, which is also what types them.
// A D1 id must have the shape of a v4 UUID, and an id is what `cf d1 migrations apply --local`
// takes, so each placeholder id below is v4-shaped.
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
      ANTHROPIC_API_KEY: bindings.secret(),
    },
  },
});
