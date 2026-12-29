// cairn-cms: the owner's files of a made site, the ones cairn writes once and never again. The
// fixed ones are string constants; the record, the package manifest, the site config, and the
// readme take a value from the site's record. The module is pure: it reads no file and runs no
// command.
import type { SiteRecord } from '../site/record.js';
import { checkedDatabaseId, type CloudflareResources } from './cloudflare.js';

/** The owner's files whose text is the same for every site, keyed by path from the site's root. */
const FIXED_OWNER_FILES: ReadonlyMap<string, string> = new Map([
  [
    'src/site/cairn.config.ts',
    `// This site's adapter, the one seam the engine reads. It declares the posts, pages, and fragments
// concepts, the media wiring, the admin's sidebar, and the preview frame. The icon set and the
// directive renderers come from the theme, through \`#theme/icons.js\` and
// \`#theme/directives/renderers.js\`.
import {
  createRenderer,
  fields,
  defineAdapter,
  defineConcept,
  createGithubApp,
  type MediaConfig,
} from '@glw907/cairn-cms';
import { createMediaResolver, readCommittedManifest } from '@glw907/cairn-cms/media';
import { siteIslands } from '#theme/directives/islands/registry.js';
import { proseTypography } from '@glw907/cairn-cms/stock/render';
import { icons } from '#theme/icons.js';
import { composeBlocks } from '@glw907/cairn-cms/stock/directives/compose';
import { renderers } from '#theme/directives/renderers.js';
// The ?url import resolves the public chrome's stylesheet to its served URL (the hashed asset in
// a build), so the editor's preview frame can link the same sheet the (site) layout loads. The
// sheet must stay ?url-only; see the header comment in site.css.
import themeCss from '#theme/theme.css?url';
import siteCss from '#theme/site.css?url';
import themeOptionsCss from '#site/theme-options.css?url';
import overridesCss from '#site/overrides.css?url';
import siteRecordJson from '../../cairn-site.json';

/**
 * The deploy values and the AI posture this module reads from \`cairn-site.json\`. The tool writes
 * the record once and you may edit it. JSON widens its strings, so this declares the shape and
 * the build-time check in \`vite.config.ts\` is what makes the cast true.
 */
interface SiteRecord {
  aiPosture?: 'invite' | 'decline';
  deploy: {
    publicOrigin: string;
    emailFrom: string;
    github: { owner: string; repo: string; branch: string; appId: string; installationId: string };
  };
}
const siteRecord = siteRecordJson as SiteRecord;

/**
 * The site's public origin: the feed, sitemap, robots.txt, and canonical links read it at build
 * time. \`PUBLIC_ORIGIN\` in \`cloudflare.config.ts\` is the Worker's runtime value for the same host, so a
 * hand change to the domain edits both.
 */
export const publicOrigin = siteRecord.deploy.publicOrigin;

// The real render path: parse markdown through the engine so registered blocks render. The
// engine's proseTypography remark plugin smartens quotes, dashes, and ellipses in body prose;
// wiring it here, at the one createRenderer call, means both the public render and the editor's
// live preview inherit it, since both read the render this composes.

// The committed media manifest the public render resolver reads. A bare {} until an editor uploads.
// Read through import.meta.glob so a fresh site with no committed media.json degrades to {} rather
// than failing the build: a static import of a missing file is a build-time module-not-found, but a
// glob with no match returns {}, and readCommittedManifest parses that to an empty manifest.
const mediaManifest = readCommittedManifest(
  import.meta.glob('../content/.cairn/media.json', { eager: true, import: 'default' }),
);

// The media R2 binding, hoisted once and fed to both createMediaResolver below and the adapter's
// media: member, so the binding name lives in exactly one place rather than two literals that
// could drift apart.
const media: MediaConfig = { bucketBinding: 'MEDIA_BUCKET' };

// The site's one media resolver, backing the public build over the committed manifest. The preview
// path injects its resolveMedia from the edit page's mediaTargets; this default keeps a published
// \`media:\` reference from throwing when no per-call resolver is supplied. The stock public routes
// build the same resolver from the adapter's \`media\`; the export serves a route of the site's own.
export const resolveMedia = createMediaResolver(media, mediaManifest);

// The registered directive blocks: the stock vocabulary over this theme's icon set, with the
// theme's renderer overrides, if it has any.
const blocks = composeBlocks(icons, renderers);

const renderer = createRenderer({
  blocks,
  remarkPlugins: proseTypography,
  resolveMedia,
});

export const cairn = defineAdapter({
  content: {
    posts: defineConcept({
      dir: 'src/content/posts',
      label: 'Posts',
      // The create buttons read in the singular ("New post"); without \`singular\` they would fall
      // back to \`label\` and read "New Posts".
      singular: 'post',
      summaryFields: ['description'],
      routing: 'dated',
      fields: {
        title: fields.text({ label: 'Title', required: true }),
        date: fields.date({ label: 'Date' }),
        // The post files carry a description the SEO head reads; declare it so it survives the
        // validate-once read. Every frontmatter key a site reads must be in its schema.
        description: fields.textarea({ label: 'Description' }),
        image: fields.image({ label: 'Hero image', seo: true }),
        // A single reference to a pages entry: the typed frontmatter author edge. The editor picks
        // it from the pages concept, the build verifies it resolves, and the public route renders the
        // resolved page title linked to its permalink.
        author: fields.reference({ concept: 'pages', label: 'Author' }),
        // A many reference to other posts: an array of references, edited as a chip list and
        // delivered as a list of resolved targets.
        related: fields.array({
          item: fields.reference({ concept: 'posts', label: 'Related post' }),
          label: 'Related posts',
        }),
        // The taxonomy marker: one creatable multiselect per concept whose validated values surface on
        // ContentSummary.tags and feed categories. cairn ships no public tag pages; a site filters its
        // archive over this data (the size-gated template filter), so the marker carries no routing.
        topics: fields.multiselect({ label: 'Topics', creatable: true, taxonomy: true }),
        // A closed select: the editor renders a <select> over a fixed set of options.
        status: fields.select({
          label: 'Status',
          options: ['draft', 'published'],
          default: 'draft',
        }),
        // A repeatable flat object: the editor adds, reorders, and removes rows. The object carries
        // no label (the array labels the group, and itemLabel summarizes a row).
        faq: fields.array({
          item: fields.object({
            fields: {
              question: fields.text({ label: 'Question', required: true }),
              answer: fields.textarea({ label: 'Answer', required: true }),
            },
          }),
          label: 'FAQ',
          itemLabel: 'question',
        }),
        // A repeatable image: each row is a hero-style image field.
        gallery: fields.array({ item: fields.image({ label: 'Image' }), label: 'Gallery' }),
      },
    }),
    pages: defineConcept({
      dir: 'src/content/pages',
      label: 'Pages',
      // The create affordances read in the singular ("New page"); an omitted \`singular\` would fall
      // back to \`label\` and read "New Pages" instead (the same fallback \`posts\` names above).
      singular: 'page',
      routing: 'page',
      fields: {
        title: fields.text({ label: 'Title', required: true }),
        // The same SEO pair the posts declare, so a page (the home page among them) carries its
        // own meta description and hero image.
        description: fields.textarea({ label: 'Description' }),
        image: fields.image({ label: 'Hero image', seo: true }),
        robots: fields.text({ label: 'Robots' }),
      },
    }),
    // The Fragments concept (the reusable-content design): keyed right after pages, per the
    // documented convention, so the flat zero-config nav places it beside the other authored
    // concepts. routing: 'embedded' is required for this key; the engine's concept
    // normalization enforces it, since the include directive resolves a fragment body through
    // this concept staying non-routable. The fieldset stays minimal: a fragment is a body plus a
    // name for the picker to show, not a full entry.
    fragments: defineConcept({
      dir: 'src/content/fragments',
      label: 'Fragments',
      singular: 'fragment',
      routing: 'embedded',
      fields: {
        title: fields.text({ label: 'Title', required: true }),
      },
    }),
  },
  backend: createGithubApp(siteRecord.deploy.github),
  // A verified sender, not derived from publicOrigin or any other URL host: Cloudflare Email
  // Routing verifies a sender address, not a domain owned by inference, so deriving one from a
  // URL host is exactly what E_SENDER_NOT_VERIFIED punishes on send.
  email: { from: siteRecord.deploy.emailFrom },
  // The media R2 binding (hoisted above so this and createMediaResolver share one literal). The fake
  // R2 double rides the Worker env in dev; a real site binds it in cloudflare.config.ts and mounts the
  // /media delivery route.
  media,
  aiPosture: siteRecord.aiPosture,
  rendering: {
    // Render through the engine so registered blocks (the callout) produce their markup; the
    // engine's pipeline already wraps every table in a scrollable, labeled region by default
    // (RendererConfig.tableScroll). The renderer's resolveMedia default backs the public build; the
    // preview path injects its own per call. renderer.render forwards resolveFragment too: the build
    // passes a site-resolver-backed resolver (createPublicRoutes), the preview a manifest-backed
    // one (EditPage).
    render: renderer.render,
    blocks,
    icons,
    islands: siteIslands,
  },
  editor: {
    // The admin edits each menu listed here. A theme reads \`actions\` when it renders
    // call-to-action links (Pennant's header button); Waymark doesn't, so with Waymark the
    // sidebar lists a menu the theme ignores. Drop the entry if your theme never reads it.
    nav: [
      { menuName: 'primary', label: 'Navigation', maxDepth: 2 },
      { menuName: 'actions', label: 'Action links', maxDepth: 1 },
    ],
    // The site's whole declared sidebar, the organize-your-admin-nav guide's worked shape: a
    // Content group for what an editor authors and owns, then a trailing Site group for site
    // management, inbound data, configuration, and roster. The custom and engine doors both place
    // by the same razor, what an editor authors versus what the site operates: Library joins
    // Content, since uploaded, described media is
    // the editor's material the same way posts and pages are (the WordPress-era convention of
    // Media beside Posts/Pages also matches a volunteer editor's muscle memory).
    // Tags stays in Site: vocabulary management is
    // configuration, not authoring. Settings and Editors stay trailing as admin config. Help
    // stays unreferenced, so it falls back to the shell's foot slot exactly where the default
    // arrangement already leaves it.
    navLayout: [
      {
        label: 'Content',
        children: [
          { screen: 'posts' },
          { screen: 'pages' },
          { screen: 'fragments' },
          { screen: 'media' },
        ],
      },
      {
        label: 'Site',
        children: [
          { screen: 'vocabulary' },
          { screen: 'nav' },
          { screen: 'settings', label: 'Site settings' },
          { screen: 'editors' },
        ],
      },
    ],
    // The preview knob: the (site) layout renders an entry inside
    // <main class="site-main"><article class="prose">, and every typography rule in prose.css is
    // scoped to .prose, so the frame needs both classes on its one wrapper div (buildPreviewDoc
    // renders a single element, not the nested main/article pair). Neither sheet declares a
    // descendant rule between the two classes (site.css's figure-placement rules key off .site-main
    // alone; prose.css's typography keys off .prose alone), so naming both on one element reproduces
    // the real page's rendering exactly.
    preview: {
      stylesheets: [themeCss, siteCss, themeOptionsCss, overridesCss],
      containerClass: 'site-main prose',
    },
  },
});

// Re-exported rather than parsed here: site-config.ts owns the one parseSiteConfig call, so a
// lean reader (the root layout server load) can pull just the parsed config and its primary menu
// without importing this whole adapter (the renderer, the icon set, the registered blocks).
export { siteConfig } from './site-config.js';
`,
  ],
  [
    'src/site/site-config.ts',
    `// The lean site-config reader: the one parseSiteConfig call site. Kept separate from
// cairn.config.ts so the config parses once, and cairn.config.ts re-exports \`siteConfig\` from here
// rather than parsing it again. The Vite plugin serves the same value to the engine's stock
// modules, which read the menus and the site's name from it.
import { parseSiteConfig } from '@glw907/cairn-cms';
import siteYaml from './site.config.yaml?raw';

/** The parsed site.config.yaml, the single source every reader (feeds, routes, nav) shares. */
export const siteConfig = parseSiteConfig(siteYaml);
`,
  ],
  [
    'src/site/overrides.css',
    `/* The site's rules, linked last so they win over the theme. Edit this file to change the
   theme's look without touching the theme's directory. */
`,
  ],
  [
    'src/site/theme-options.css',
    `/* The site's theme options. Setup writes the chosen option sheets and the color-mode default here
   by concatenation; an empty file means the theme's defaults. Linked after the theme's sheets and
   before overrides.css. */
`,
  ],
  [
    'src/site/record.test.ts',
    `// Two values live in more than one file. The site's public origin is in the record \`cairn-site.json\`,
// which the build reads for the feed, sitemap, and canonical links, and in \`cloudflare.config.ts\`,
// whose \`PUBLIC_ORIGIN\` is the Worker's value at run time. The auth database's id is in
// \`cloudflare.config.ts\` and in the \`migrate\` and \`migrate:remote\` scripts of \`package.json\`;
// the deploy runs \`migrate:remote\`. This test fails when any of them disagree, so a change made in one
// file cannot ship without the others.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import config from '../../cloudflare.config.ts';

/** The bindings this test reads. \`defineConfig\` returns the object it is given. */
const env = (config as { worker: { env: Record<string, { value?: string; id?: string } | undefined> } }).worker
  .env;

/**
 * Read a JSON file from the site's root.
 * @param name - the file's name
 * @returns the parsed file
 */
function rootJson(name: string): unknown {
  return JSON.parse(readFileSync(new URL(\`../../\${name}\`, import.meta.url), 'utf8'));
}

test('deploy.publicOrigin in cairn-site.json equals PUBLIC_ORIGIN in cloudflare.config.ts', () => {
  const recorded = (rootJson('cairn-site.json') as { deploy: { publicOrigin: string } }).deploy.publicOrigin;
  const running = env.PUBLIC_ORIGIN?.value;
  expect(
    running,
    \`deploy.publicOrigin in cairn-site.json is \${recorded}, but PUBLIC_ORIGIN in cloudflare.config.ts is \${running}\`,
  ).toBe(recorded);
});

test('each migrate script applies the migrations to the AUTH_DB of cloudflare.config.ts', () => {
  const scripts = (rootJson('package.json') as { scripts: Record<string, string | undefined> }).scripts;
  const declared = env.AUTH_DB?.id;
  for (const name of ['migrate', 'migrate:remote']) {
    const migrated = /\\bcf d1 migrations apply (\\S+)/.exec(scripts[name] ?? '')?.[1];
    expect(
      migrated,
      \`the \${name} script in package.json applies to \${migrated}, but AUTH_DB in cloudflare.config.ts is \${declared}\`,
    ).toBe(declared);
  }
});
`,
  ],
  [
    'vitest.config.ts',
    `// The site's unit run: the tests beside the modules they test under src/, such as
// src/site/record.test.ts. Kept standalone, so the site's own config is the whole of it.
import { defineConfig } from 'vitest/config';

// The #site, #theme, and #lib specifiers resolve through the subpath imports in package.json, so
// a test needs no alias here.
//
// The engine is inlined so vitest transforms it and a test's \`vi.mock('cloudflare:workers')\` applies
// to the engine's import of that specifier. Left external, which an engine installed from the
// registry into node_modules is, Node's loader meets the \`cloudflare:\` scheme directly and rejects it.
const include = ['src/**/*.test.ts'];

export default defineConfig({
  test: {
    environment: 'node',
    include,
    server: { deps: { inline: ['@glw907/cairn-cms'] } },
  },
});
`,
  ],
  [
    '.mcp.json',
    `{
  "mcpServers": {
    "svelte": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@sveltejs/mcp"]
    }
  }
}
`,
  ],
  [
    '.claude/settings.json',
    `{
  "extraKnownMarketplaces": {
    "svelte": {
      "source": { "source": "github", "repo": "sveltejs/ai-tools" }
    },
    "cloudflare": {
      "source": { "source": "github", "repo": "cloudflare/skills" }
    },
    "daisyui": {
      "source": { "source": "github", "repo": "saadeghi/daisyui" }
    }
  },
  "enabledPlugins": {
    "svelte@svelte": true,
    "cloudflare@cloudflare": true,
    "daisyui@daisyui": true
  }
}
`,
  ],
]);

/** The scripts a made site's `package.json` starts with. */
const SCRIPTS = {
  dev: 'vite dev',
  build: 'vite build --logLevel warn',
  preview: 'vite preview',
  'cairn:manifest': 'cairn manifest',
  'build:admin-css': 'npx --no-install @tailwindcss/cli -i src/admin.css -o .cairn/admin.css',
  check: 'svelte-kit sync && svelte-check --tsconfig ./tsconfig.json',
  'check:cairn': 'npm run build:admin-css && cairn audit',
  format: "prettier --write --no-error-on-unmatched-pattern 'src/**/*.{ts,js,svelte,css}' '*.ts' '*.js'",
  'format:check': "prettier --check --no-error-on-unmatched-pattern 'src/**/*.{ts,js,svelte,css}' '*.ts' '*.js'",
  'pretest:unit': 'svelte-kit sync',
  'test:unit': 'vitest run',
};

/** Where the installed package keeps the auth migrations the database applies, from the site's root. */
export const MIGRATIONS_DIR = 'node_modules/@glw907/cairn-cms/migrations';

/** The packages a made site builds with, apart from the two cairn packages. */
const DEV_DEPENDENCIES = {
  '@cloudflare/workers-types': '5.20261202.1',
  '@sveltejs/adapter-cloudflare': '^10.0.1',
  '@sveltejs/kit': '^3.4.1',
  '@sveltejs/vite-plugin-svelte': '^7.3.2',
  '@tailwindcss/cli': '4.3.5',
  '@tailwindcss/vite': '4.3.5',
  '@types/hast': '^3.0.5',
  '@types/node': '^24.19.4',
  cf: '1.4.0',
  daisyui: '^5.8.3',
  devalue: '^5.9.4',
  prettier: '^3.10.1',
  'prettier-plugin-svelte': '4.1.1',
  svelte: '^5.59.2',
  'svelte-check': '^4.7.8',
  tailwindcss: '4.3.5',
  typescript: '^6.0.3',
  vite: '^8.4.0',
  vitest: '^5.1.2',
};

/**
 * A made site's first `package.json`. Both cairn packages are pinned to the engine version that
 * wrote the site, and the `#` imports name the site's helpers, its files, and its theme's shells.
 * With the Cloudflare resources, the `migrate` script applies the package's migrations to the local
 * auth database, and `migrate:remote`, which the deploy runs, applies them to the live one, each by id.
 */
function packageJson(record: SiteRecord, resources: CloudflareResources | undefined): string {
  const engine = record.scaffold.engine;
  const apply = resources === undefined ? undefined : `cf d1 migrations apply ${checkedDatabaseId(resources.authDatabase.id)}`;
  const migrate =
    apply === undefined
      ? {}
      : { migrate: `${apply} --local --dir ${MIGRATIONS_DIR}`, 'migrate:remote': `${apply} --dir ${MIGRATIONS_DIR}` };
  const manifest = {
    name: 'cairn-site',
    private: true,
    type: 'module',
    imports: { '#lib/*': './src/lib/*', '#site/*': './src/site/*', '#theme/*': './src/theme/*' },
    scripts: { ...SCRIPTS, ...migrate },
    dependencies: {
      '@glw907/cairn-cms': engine,
      hastscript: '^9.0.3',
      'remark-smartypants': '^3.0.3',
    },
    devDependencies: { ...DEV_DEPENDENCIES, '@glw907/cairn-cms-dev': engine },
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

/**
 * A made site's first `site.config.yaml`. It names the site after its repository and carries no
 * tag vocabulary: an editor adds the tags the site's posts use at `/admin`. A JSON string is a YAML
 * string, so the name needs no escaping of its own.
 */
function siteConfigYaml(record: SiteRecord): string {
  return `siteName: ${JSON.stringify(record.deploy.github.repo)}
menus:
  primary:
    - label: Home
      url: /
    - label: Admin
      url: /admin
  # Editors change the primary menu in the admin, at /admin/nav. The footer isn't in editor.nav
  # (src/site/cairn.config.ts), so the admin has no screen for it: edit it here.
  footer:
    - label: Home
      url: /
    - label: Feed
      url: /feed.xml
tidy:
  enabled: true
  conventions:
    oxfordComma: always
    smartQuotes: true
`;
}

/** A made site's first `README.md`. */
function readme(record: SiteRecord): string {
  return `# ${record.deploy.github.repo}

This site runs on [cairn](https://cairn.pub), a content manager for SvelteKit sites on Cloudflare.
On the deployed site, editors write at \`/admin\`. A save keeps an edit on a draft branch, and
publishing moves it to the default branch. Each commit there deploys the site.

## Run the site locally

Install the dependencies and start the development server:

\`\`\`sh
npm ci --ignore-scripts
npm run dev
\`\`\`

The server prints the local address to open.

## Project layout

- \`src/content/\` holds the pages and posts.
- \`src/site/site.config.yaml\` holds the site's name and menus.
- \`src/site/cairn.config.ts\` declares the kinds of content and what the admin shows.
- \`src/site/overrides.css\` holds your overrides to the theme's styles.
- \`cairn-site.json\` records the site's kind, features, and theme, and the deploy values the setup
  command wrote.
- \`cloudflare.config.ts\` configures the Worker the site runs on. Its \`PUBLIC_ORIGIN\` must match
  \`deploy.publicOrigin\` in \`cairn-site.json\`.
`;
}

/**
 * The owner's files every made site starts with, apart from `cloudflare.config.ts`, which needs
 * the Cloudflare resources.
 * @param record - the site's record
 * @param resources - the Cloudflare resources, whose auth database the `migrate` script names; no script without them
 * @returns each file's path from the site's root and its text, in a fixed order
 */
export function ownerTexts(record: SiteRecord, resources?: CloudflareResources): Array<[path: string, text: string]> {
  return [
    ['package.json', packageJson(record, resources)],
    ['cairn-site.json', `${JSON.stringify(record, null, 2)}\n`],
    ['README.md', readme(record)],
    ['src/site/site.config.yaml', siteConfigYaml(record)],
    ...FIXED_OWNER_FILES,
  ];
}
