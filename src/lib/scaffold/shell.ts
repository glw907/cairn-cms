// cairn-cms: the shells a site's route files are. A shell is a route file a site never edits: a
// server route re-exports a stock loader, and a page route draws a view from the theme its record
// names. `shellFor` writes every shell from one table, so a site switches theme by changing its
// record's `theme` key and rewriting its shells, and no file an owner edits names a theme. The repo's
// `write-shells` script writes the table into the showcase, and the table grows one row each time a
// route becomes a shell. A theme the package holds also gets one shell per file a site imports
// through `#theme/*`, under `src/theme/`; a theme outside the package is still laid in there.
import type { SiteRecord } from '../site/record.js';

/** The page shells, each drawing one of the theme's views: the home page, the layout, and the error page. */
const HOME = 'src/routes/(site)/+page.svelte';
const LAYOUT = 'src/routes/(site)/+layout.svelte';
const ERROR = 'src/routes/+error.svelte';

/** A view a page shell draws. */
type View = 'home' | 'layout' | 'error';

/** Each theme's views, as paths under the package's `themes/` export, keyed by theme id. */
const VIEWS = new Map<string, Readonly<Record<View, string>>>([
  ['waymark', { home: 'waymark/Home.svelte', layout: 'waymark/Layout.svelte', error: 'waymark/Error.svelte' }],
  // Pennant has no home view of its own yet, so a Pennant site draws Waymark's front page inside
  // Pennant's chrome, as the showcase did before its home route was a shell.
  ['pennant', { home: 'waymark/Home.svelte', layout: 'pennant/Layout.svelte', error: 'pennant/Error.svelte' }],
]);

/** The four sheets a chrome view links, in cascade order: the theme's two, then the site's two. */
const SHEET_IMPORTS = `  import themeCss from '#theme/theme.css?url';
  import siteCss from '#theme/site.css?url';
  import themeOptionsCss from '#site/theme-options.css?url';
  import overridesCss from '#site/overrides.css?url';`;

const SHEETS = '[themeCss, siteCss, themeOptionsCss, overridesCss]';

/** The home page shell: the theme's home view over the stock home loader's data. */
function buildHome(view: string): string {
  return `<!-- @component The home page: the site theme's home view over the stock home loader's data. -->
<script lang="ts">
  import Home from '@glw907/cairn-cms/themes/${view}';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<Home {data} />
`;
}

/**
 * The (site) group's layout shell: the theme's chrome around every public page. The sheets link by
 * their `?url` hrefs, so the editor's preview frame can link the same assets.
 */
function buildLayout(view: string): string {
  return `<!-- @component The public pages' layout: the site theme's chrome, linking the theme's sheets, then the site's. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Layout from '@glw907/cairn-cms/themes/${view}';
${SHEET_IMPORTS}

  let { children }: { children: Snippet } = $props();
</script>

<Layout sheets={${SHEETS}}>
  {@render children()}
</Layout>
`;
}

/**
 * The root error page shell. An unmatched path matches no prerendered route, so the (site) layout
 * never runs for it, and the theme's error view draws the chrome itself.
 */
function buildError(view: string): string {
  return `<!-- @component The error page, a 404 above all: the site theme's error view, linking the theme's sheets, then the site's. -->
<script lang="ts">
  import ErrorPage from '@glw907/cairn-cms/themes/${view}';
${SHEET_IMPORTS}
</script>

<ErrorPage sheets={${SHEETS}} />
`;
}

/** Each page shell, keyed by its path from the site's root: the view it draws, and its text. */
const PAGE_SHELLS = new Map<string, { view: View; build: (view: string) => string }>([
  [LAYOUT, { view: 'layout', build: buildLayout }],
  [HOME, { view: 'home', build: buildHome }],
  [ERROR, { view: 'error', build: buildError }],
]);

/**
 * The root layout shell, around every route with `/admin` included: it mounts the theme's content
 * islands after each navigation.
 */
const ROOT_LAYOUT = `<!-- @component The root layout, around every route: it mounts the theme's content islands after each navigation. -->
<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import type { Snippet } from 'svelte';
  import type { LayoutData } from './$types';

  let { data, children }: { data: LayoutData; children: Snippet } = $props();

  // The root server load sets hasIslands from the theme's island registry, so a site with no islands
  // never requests the hydration runtime. Both imports name the lean registry, never the site's
  // adapter, which would ship the renderer and the media manifest to every public page.
  afterNavigate(async () => {
    if (!data.hasIslands) return;
    const [{ hydrateIslands }, { siteIslands }] = await Promise.all([
      import('@glw907/cairn-cms/islands'),
      import('#theme/directives/islands/registry.js'),
    ]);
    hydrateIslands(siteIslands);
  });
</script>

{@render children()}
`;

/** Each shell that reads no theme, keyed by its path from the site's root, in the site's format. */
const STOCK_SHELLS = new Map([
  ['src/routes/+layout.svelte', ROOT_LAYOUT],
  ['src/routes/+layout.server.ts', "export { layoutLoad as load } from '@glw907/cairn-cms/stock/layout';\n"],
  [
    'src/routes/feed.json/+server.ts',
    "export { jsonFeed as GET } from '@glw907/cairn-cms/stock/feed';\n\nexport const prerender = true;\n",
  ],
  [
    'src/routes/feed.xml/+server.ts',
    "export { rssFeed as GET } from '@glw907/cairn-cms/stock/feed';\n\nexport const prerender = true;\n",
  ],
  [
    'src/routes/healthz/+server.ts',
    "export { healthCheck as GET } from '@glw907/cairn-cms/stock/health';\n\nexport const prerender = false;\n",
  ],
  ['src/routes/media/[...path]/+server.ts', "export { mediaFile as GET } from '@glw907/cairn-cms/stock/media';\n"],
  [
    'src/routes/robots.txt/+server.ts',
    "export { robotsTxt as GET } from '@glw907/cairn-cms/stock/robots';\n\nexport const prerender = true;\n",
  ],
  [
    'src/routes/sitemap.xml/+server.ts',
    "export { sitemapXml as GET } from '@glw907/cairn-cms/stock/sitemap';\n\nexport const prerender = true;\n",
  ],
  [
    'src/routes/(site)/+page.server.ts',
    "export { load } from '@glw907/cairn-cms/stock/home';\n\nexport const prerender = true;\n",
  ],
  [
    'src/routes/(site)/[...path]/+page.server.ts',
    "export { entryPageLoad as load, entryPageEntries as entries } from '@glw907/cairn-cms/stock/entry';\n\nexport const prerender = true;\n",
  ],
  [
    'src/routes/(site)/[...path=md]/+server.ts',
    "export {\n  markdownTwin as GET,\n  markdownTwinEntries as entries,\n} from '@glw907/cairn-cms/stock/markdown';\n\nexport const prerender = true;\n",
  ],
  [
    'src/routes/(site)/archive/[page]/+page.server.ts',
    "export {\n  archivePageLoad as load,\n  archivePageEntries as entries,\n} from '@glw907/cairn-cms/stock/archive-page';\n\nexport const prerender = true;\n",
  ],
]);

/**
 * The files a site imports through `#theme/*`, from its `src/theme/`, each a shell over the file the
 * package ships for the theme. Every theme the package holds ships each of them.
 */
const THEME_FILES: readonly string[] = [
  'theme.css',
  'site.css',
  'icons.ts',
  'directives/renderers.ts',
  'directives/islands/registry.ts',
  'components/ArticleView.svelte',
  'components/EntryRow.svelte',
];

const THEME_DIR = 'src/theme/';

/**
 * A shell under `src/theme/` for one of a theme's files. The Tailwind entry also leaves the site's
 * `.claude` out of the scan, a path only the site can name.
 */
function buildThemeFile(id: string, file: string): string {
  const name = file.slice(file.lastIndexOf('/') + 1);
  if (file === 'theme.css') {
    return `/* The site's Tailwind entry: the theme's packaged sheet, with the site's agent guidance left out of the scan. */
@import "@glw907/cairn-cms/themes/${id}/theme.css";
@source not "../../.claude";
`;
  }
  if (file.endsWith('.css')) {
    return `/* The theme's packaged ${name}. */
@import "@glw907/cairn-cms/themes/${id}/${name}";
`;
  }
  if (file.endsWith('.ts')) {
    return `// The theme's packaged ${file}.
export * from '@glw907/cairn-cms/themes/${id}/${file.replace(/\.ts$/, '.js')}';
`;
  }
  return `<!-- @component The theme's packaged ${name}, under the name the site's routes import. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import View from '@glw907/cairn-cms/themes/${id}/${name}';

  let props: ComponentProps<typeof View> = $props();
</script>

<View {...props} />
`;
}

/**
 * Every path `shellFor` writes for a site, from the site's root: the route shells, then the theme's
 * files under `src/theme/` when the package holds the theme.
 * @param record - the site's record, whose `theme` key picks the theme's files
 * @returns the paths, in a fixed order
 */
export function shellPaths(record: Pick<SiteRecord, 'theme'>): string[] {
  const files = VIEWS.has(record.theme) ? THEME_FILES : [];
  return [...STOCK_SHELLS.keys(), ...PAGE_SHELLS.keys(), ...files.map((file) => `${THEME_DIR}${file}`)];
}

/**
 * The text of one shell for a site.
 * @param route - the shell's path from the site's root, one of {@link shellPaths}
 * @param record - the site's record, whose `theme` key picks the view a page shell draws
 * @returns the file's whole text
 */
export function shellFor(route: string, record: Pick<SiteRecord, 'theme'>): string {
  if (route.startsWith(THEME_DIR)) {
    const file = route.slice(THEME_DIR.length);
    if (!VIEWS.has(record.theme) || !THEME_FILES.includes(file)) {
      throw new Error(`cairn: shellFor has no ${file} for theme ${record.theme}`);
    }
    return buildThemeFile(record.theme, file);
  }
  const page = PAGE_SHELLS.get(route);
  if (page !== undefined) {
    const views = VIEWS.get(record.theme);
    if (views === undefined) throw new Error(`cairn: shellFor has no views for theme ${record.theme}`);
    return page.build(views[page.view]);
  }
  const text = STOCK_SHELLS.get(route);
  if (text === undefined) throw new Error(`cairn: shellFor has no shell for ${route}`);
  return text;
}
