// cairn-cms: the files cairn writes into every made site and rewrites on update. Each is a string
// constant, so the module reads no file, and no text depends on the site's record or theme. An owner
// never edits one of these files: a change belongs here, where every site takes it.

/** Each generated file's text, keyed by its path from the site's root. */
export const GENERATED_FILES: ReadonlyMap<string, string> = new Map([
  [
    'src/app.html',
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <script>
      // The no-flash theme read. Runs synchronously before the first paint, so a returning
      // visitor's explicit choice (SiteHeader.svelte's toggle) never flashes the system default
      // first. No cookie leaves \`data-theme\` unset, and theme.css's prefers-color-scheme
      // block picks the system scheme with no JS involved at all. Every theme names its color
      // modes \`light\` and \`dark\`, and the regex accepts only those, so any other cookie value
      // falls back to the system scheme.
      (function () {
        var match = document.cookie.match(/(?:^|; )cairn-site-theme=(dark|light)(?:;|$)/);
        if (match) document.documentElement.setAttribute('data-theme', match[1]);
      })();
    </script>
    %sveltekit.head%
  </head>
  <body data-sveltekit-preload-data="hover">
    <div>%sveltekit.body%</div>
  </body>
</html>
`,
  ],
  [
    'src/app.d.ts',
    `// The Worker's bindings are typed by .cloudflare/types/index.d.ts, which \`vite build\`, \`vite dev\`,
// \`svelte-kit sync\`, and \`cf workers types\` write from cloudflare.config.ts; \`cloudflare:workers\`
// types its \`env\` export with that \`Env\`. It infers \`Env\` from the config, so a binding edit needs
// no regeneration step.
/// <reference path="../.cloudflare/types/index.d.ts" />
import type { NavNode } from '@glw907/cairn-cms';
// App.Locals.cairnEditor (set by the engine's auth guard) ships with the engine.
import '@glw907/cairn-cms/ambient';

declare global {
  namespace App {
    // The root layout server load's return shape, declared app-wide so a component mounted in
    // more than one route tree (SiteHeader, in the theme's layout and error views)
    // reads page.data without a cast. Optional members: an error page outside a load's reach
    // still type-checks against the empty default.
    interface PageData {
      nav?: NavNode[];
      footerNav?: NavNode[];
      siteName?: string;
      hasIslands?: boolean;
      // The features cairn-site.json turns on.
      features?: readonly string[];
      // The site's \`menus.actions\`, present only when that menu holds a link.
      actions?: NavNode[];
    }
  }
}

export {};
`,
  ],
  [
    'src/admin.css',
    `@layer theme, base, components, utilities;
@import "tailwindcss/theme.css" layer(theme);
@import "tailwindcss/utilities.css" layer(utilities) source(none);
@source "./routes/admin";
@source "./lib/admin";
/* The site sheet and the engine's packaged sheet share one utilities layer, so within that
   layer only source order decides a collision, and Tailwind emits a base utility before its
   responsive variant. Importing the engine's sources file here makes the site sheet a
   superset of the engine's utility set in Tailwind's order, so every engine variant this
   sheet also compiles still follows its base utility instead of landing ahead of it. */
@import "@glw907/cairn-cms/admin-sources.css";
`,
  ],
  [
    'vite.config.ts',
    `import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { cairnManifest } from '@glw907/cairn-cms/vite';

export default defineConfig({
  plugins: [
    tailwindcss(),
    // The whole SvelteKit config lives here, so the site carries no svelte.config.js. The \`#\`
    // specifiers the site's files import are subpath imports declared in package.json: #site is the
    // site's files (src/site/), #theme the theme's shells (src/theme/), and #lib the site's helpers
    // (src/lib/).
    sveltekit({
      preprocess: vitePreprocess(),
      // remoteBindings: false keeps every binding local under \`vite dev\` and \`vite preview\`, so a
      // binding marked \`remote\` never asks for Cloudflare account credentials.
      adapter: adapter({ remoteBindings: false }),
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
        // /archive/[page]'s own \`entries\` export (archive.ts's paginateArchive) enumerates the real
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
    // Before it verifies the manifest, the plugin checks \`cairn-site.json\` against the record's
    // rules, so a broken record fails the build with one line naming the field.
    cairnManifest({ configModule: '/src/site/cairn.config.ts' }),
  ],
  // dedupe keeps Vite from resolving a second @sveltejs/kit when the engine is linked rather than
  // installed, which would break the engine's \`instanceof Redirect\` check. An installed engine
  // already shares the site's copy, so the line changes nothing there.
  resolve: { dedupe: ['@sveltejs/kit'] },
});
`,
  ],
  [
    'tsconfig.json',
    `{
  // SvelteKit generates the parent config into node_modules/$app on every sync; it sets the module
  // options and \`types: ["$app/types"]\`, which turns off the automatic @types lookup, so the Node
  // types the config files and the dev gate read are named here.
  "extends": "$app/tsconfig",
  "compilerOptions": {
    "strict": true,
    "types": ["$app/types", "node"],
    // Skips type-checking declaration files from dependencies; your own source is still fully checked.
    "skipLibCheck": true
  },
  "include": ["src", "test", "*"],
  "exclude": ["src/service-worker"]
}
`,
  ],
  [
    '.gitignore',
    `node_modules
.svelte-kit
build
.wrangler
.cloudflare/
/.cairn/
.dev.vars
.dev.vars.*
.env
.env.*
!.env.example
*.pem
*.b64
test-results
playwright-report
blob-report
.claude/agent-memory/
`,
  ],
  [
    '.gitattributes',
    `# Normalize markdown content to LF on commit, defense-in-depth for the frontmatter
# reference rewriter's CRLF handling.
*.md text eol=lf
`,
  ],
  [
    '.prettierrc',
    `{
  "printWidth": 100,
  "singleQuote": true,
  "useTabs": false,
  "trailingComma": "all",
  "plugins": ["prettier-plugin-svelte"],
  "overrides": [
    {
      "files": "*.svelte",
      "options": { "parser": "svelte" }
    },
    {
      "files": "*.css",
      "options": { "singleQuote": false }
    }
  ]
}
`,
  ],
  [
    '.prettierignore',
    `# Editor format-on-save reads this file, and the npm format scripts glob CSS too, so its rules stay
# in step with package.json's target set.

# Files cairn's setup writes, which keep the form it wrote them in.
README.md
package.json
LICENSE
.gitignore
`,
  ],
  [
    'cairn-audit.config.json',
    `{
  "sheet": ["node_modules/@glw907/cairn-cms/dist/admin/cairn-admin.css", ".cairn/admin.css"]
}
`,
  ],
  [
    '.github/workflows/check.yml',
    `name: check

# Pull requests only: a push to the default branch runs deploy.yml, which runs the same
# type-check before it ships.
on:
  pull_request:

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          # The scaffold ships neither .nvmrc nor an engines field, so this pins the version
          # directly rather than reading it from the tree it checks out.
          node-version: 24
      # Installs exactly what the committed package-lock.json lists, and fails when that file is
      # missing or doesn't match package.json. No package's install script runs.
      - run: npm ci --ignore-scripts
      # The site's Vite build compiles the admin stylesheet, so type-checking needs no prebuilt sheet.
      - run: npm run check
      - run: npm run check:cairn
      - run: npx --no-install cairn doctor
      # cairn guidance check exits 0 on a stale or missing tree without --strict, so
      # continue-on-error here only covers a crash or a resolution failure.
      - run: npx --no-install cairn guidance check
        continue-on-error: true
      # The site's own unit tests, including its content record test.
      - run: npm run test:unit
`,
  ],
  [
    '.github/workflows/deploy.yml',
    `name: deploy

on:
  push:
    branches: [main]

concurrency:
  group: deploy
  cancel-in-progress: true

permissions:
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    env:
      CF_SEND_TELEMETRY: 'false'
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
      # Installs exactly what the committed package-lock.json lists, and fails when that file is
      # missing or doesn't match package.json. No package's install script runs.
      - run: npm ci --ignore-scripts
      - run: npm run check
      - run: npm run build
      # Only the two cf steps carry the token in their environment, so no install, check, or
      # build step holds it. No install script can replace the cf they call, but the check and
      # build steps run code from node_modules, and that code still can.
      - run: npm run migrate:remote
        env:
          CLOUDFLARE_API_TOKEN: \${{ secrets.CLOUDFLARE_API_TOKEN }}
      - run: npx cf deploy --prebuilt
        env:
          CLOUDFLARE_API_TOKEN: \${{ secrets.CLOUDFLARE_API_TOKEN }}
`,
  ],
]);
