import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { cairnManifest } from '@glw907/cairn-cms/vite';

export default defineConfig({
  plugins: [
    tailwindcss(),
    // The whole SvelteKit config lives here, so the site carries no svelte.config.js. The `#`
    // specifiers the site's files import are subpath imports declared in package.json: #site is the
    // site's files (src/site/), #theme the theme's shells (src/theme/), and #lib the site's helpers
    // (src/lib/).
    sveltekit({
      preprocess: vitePreprocess(),
      // remoteBindings: false keeps every binding local under `vite dev` and `vite preview`, so a
      // binding marked `remote` never asks for Cloudflare account credentials. CAIRN_STATE_DIR
      // gives a preview its own local D1 and R2 state, so two previews of one build never share it.
      adapter: adapter({
        remoteBindings: false,
        persistState: process.env.CAIRN_STATE_DIR ? { path: process.env.CAIRN_STATE_DIR } : true,
      }),
      prerender: {
        // The cairnManifest() plugin verifies the manifest in buildStart, outside the prerender
        // lifecycle, so a stale manifest fails the build red regardless of the policy below.
        //
        // SvelteKit's default ('fail') already throws on every prerender HTTP error. /admin is
        // excluded from the crawl at the source (rel="external" on every /admin link, decided by
        // the shared isAdminHref predicate SiteHeader and SiteFooter both read), so the crawler
        // never reaches it, and nothing else in the site links to a route that legitimately
        // answers non-2xx during a build-time crawl. A custom handler stands in for the bare
        // 'fail' string anyway, matching the throw-unless-named idiom handleUnseenRoutes already
        // uses below: today there is nothing to name, so it throws on everything, and a future
        // legitimate case has to be added here by name rather than reintroducing a blanket 'warn'.
        handleHttpError: ({ message }) => {
          throw new Error(message);
        },
        // /archive/[page]'s own `entries` export (archive.ts's paginateArchive) enumerates the real
        // page numbers 2..N from the content index at build time. On a small or early-stage corpus
        // this legitimately returns zero entries: the whole corpus fits on page one, so no page 2
        // exists yet. A site with enough entries to paginate produces /archive/2 and beyond, but a
        // smaller site's returns none, and SvelteKit's crawl-completeness check has no
        // way to tell "correctly empty" from "misconfigured entries", so it fails the whole build
        // on that route alone. Scope the exception to that one route by id; any other unseen
        // prerenderable route still fails the build, same as the default.
        handleUnseenRoutes: ({ routes, message }) => {
          const hasUnexpected = routes.some((route) => route !== '/(site)/archive/[page]');
          if (hasUnexpected) throw new Error(message);
        },
      },
    }),
    // Before it verifies the manifest, the plugin checks `cairn-site.json` against the record's
    // rules, so a broken record fails the build with one line naming the field.
    cairnManifest({ configModule: '/src/site/cairn.config.ts' }),
  ],
  // dedupe keeps Vite from resolving a second @sveltejs/kit when the engine is linked rather than
  // installed, which would break the engine's `instanceof Redirect` check. An installed engine
  // already shares the site's copy, so the line changes nothing there.
  resolve: { dedupe: ['@sveltejs/kit'] },
});
