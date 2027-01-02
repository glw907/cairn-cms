// cairn-cms: the shells a site's route files are. A shell is a route file a site never edits: a
// server route re-exports a stock loader, and a page route draws a view from the theme its record
// names. `shellFor` writes every shell from one table, so a site switches theme by changing its
// record's `theme` key and rewriting its shells, and no file an owner edits names a theme. The repo's
// site writer writes the table into the showcase. A theme the package holds also gets one
// shell per file a site imports through `#theme/*`, under `src/theme/`; a theme outside the package
// is still laid in there. A site that takes over a view or a part keeps its copy beside these, under
// `src/theme/`, and each shell that draws it imports the copy in place of the package's file. A shell
// or a view can belong to a feature, and then only a site whose record turns that feature on gets it.
import type { SiteRecord } from '../site/record.js';
import { FEATURE_SHELLS, FEATURE_VIEWS, type Drawn, type PageShell } from './feature-shells.js';
import { isRouteFile, routeAddress } from './route-files.js';

/** The paths of the page shells that draw a theme's views, from the site's root. */
const LAYOUT = 'src/routes/(site)/+layout.svelte';
const HOME = 'src/routes/(site)/+page.svelte';
const ENTRY = 'src/routes/(site)/[...path]/+page.svelte';
const ARCHIVE = 'src/routes/(site)/archive/[page]/+page.svelte';
const PREVIEW = 'src/routes/(site)/preview/[token]/+page.svelte';
const ERROR = 'src/routes/+error.svelte';

/** One view every theme the package holds ships: the page shells that draw it, and the parts its `parts` prop takes. */
interface ShellView {
  readonly routes: readonly string[];
  readonly parts: readonly string[];
}

/**
 * Each view a theme ships, keyed by its file's stem, which is also the name a site takes it over by.
 * A part is a smaller component a view draws, which a site takes over by the same kind of name.
 */
const SHELL_VIEWS: ReadonlyMap<string, ShellView> = new Map([
  ['Home', { routes: [HOME], parts: ['EntryRow'] }],
  ['ArticleView', { routes: [ENTRY, PREVIEW], parts: ['EntryRow'] }],
  ['Archive', { routes: [ARCHIVE], parts: ['EntryRow'] }],
  ['Layout', { routes: [LAYOUT], parts: ['SiteHeader', 'SiteFooter'] }],
  ['Error', { routes: [ERROR], parts: ['SiteHeader', 'SiteFooter'] }],
]);

/** Each part a view takes, in the order a shell passes them. */
const SHELL_PARTS: readonly string[] = ['EntryRow', 'SiteHeader', 'SiteFooter'];

/** The id of each theme the package holds, each with every view {@link SHELL_VIEWS} names. */
const THEMES: ReadonlySet<string> = new Set(['waymark', 'pennant', 'survey']);

/** The keys of a site's record its shells are written from. A record with no `features` turns none on. */
type ShellRecord = Pick<SiteRecord, 'theme'> & Partial<Pick<SiteRecord, 'features'>>;

/** Whether a site has a shell or a view: one that belongs to no feature, or to one the record turns on. */
function isOn(feature: string | undefined, record: ShellRecord): boolean {
  return feature === undefined || (record.features ?? []).includes(feature);
}

/** One view or part a site can take over, with the page shells that draw it. */
export interface ThemePage {
  /** The file's stem, which is the name a site takes it over by. */
  readonly name: string;
  /** A view is drawn by a page shell; a part is drawn by the views that take it. */
  readonly kind: 'view' | 'part';
  /** The page shells that draw it, from the site's root, each once. */
  readonly routes: readonly string[];
}

/** A view or part of a theme, and the features it is offered with. */
interface OwnedPage extends ThemePage {
  /** The feature a view belongs to, or `undefined` for a part and for a view every site has. */
  readonly feature: string | undefined;
}

/** Every view, then every part, of a theme the package holds, each with only the routes the site has. */
function everyPage(record: ShellRecord): OwnedPage[] {
  if (!THEMES.has(record.theme)) return [];
  const added = [...FEATURE_VIEWS].map(([name, { feature, parts }]) => {
    const routes = [...FEATURE_SHELLS].flatMap(([path, shell]) => ('view' in shell && shell.view === name && isOn(shell.feature, record) ? [path] : []));
    return { name, feature, parts, routes };
  });
  const views = [...[...SHELL_VIEWS].map(([name, view]) => ({ name, feature: undefined, ...view })), ...added];
  const parts = SHELL_PARTS.map((name): OwnedPage => {
    const routes = views.filter((view) => view.parts.includes(name)).flatMap((view) => view.routes);
    return { name, kind: 'part', routes: [...new Set(routes)], feature: undefined };
  });
  return [...views.map(({ name, routes, feature }): OwnedPage => ({ name, kind: 'view', routes, feature })), ...parts];
}

/**
 * Every view, then every part, the site can take over, or none for a theme the package doesn't
 * hold. A view of a feature that is off is left out, and so is a part only such a view takes. A
 * part's routes are the routes of each view that takes it.
 * @param record - the site's record, whose `theme` and `features` pick the views
 * @returns the views and parts, in a fixed order
 */
export function themePages(record: ShellRecord): ThemePage[] {
  return everyPage(record).flatMap(({ name, kind, routes }) => (routes.length === 0 ? [] : [{ name, kind, routes }]));
}

/**
 * A view or part by name, whether or not its feature is on. A site can hold a copy of a view whose
 * feature it turned off, and then no route draws it.
 * @param record - the site's record
 * @param name - the view or part, by its file's stem
 * @returns the view or part with the feature it belongs to, or `undefined` when the theme has none by that name
 */
export function findThemePage(record: ShellRecord, name: string): OwnedPage | undefined {
  return everyPage(record).find((page) => page.name === name);
}

/**
 * The feature that keeps a shell or a view off a site.
 * @param feature - the feature the shell or view belongs to, or `undefined` for one every site has
 * @param record - the site's record
 * @returns the feature's id, or `undefined` when the site has the shell or view
 */
export function whenOff(feature: string | undefined, record: ShellRecord): string | undefined {
  return isOn(feature, record) ? undefined : feature;
}

/**
 * What a shell is written with beyond the site's record.
 * @beta
 */
export interface ShellOptions {
  /**
   * The views and parts the site took over, each by its file's stem, such as `Home` or `EntryRow`.
   * A taken-over view's shell imports the site's copy from `#theme/<Name>.svelte`, and each shell
   * whose view takes a taken-over part imports the copy and passes it in `parts`. With none, every
   * shell draws the theme's own views.
   */
  readonly takenOver?: readonly string[];
}

/** How a theme's view is drawn on a site that took over `takenOver`. */
function drawn(theme: string, name: string, takenOver: readonly string[]): Drawn {
  const view = takenOver.includes(name) ? `#theme/${name}.svelte` : `@glw907/cairn-cms/themes/${theme}/${name}.svelte`;
  const takes = (SHELL_VIEWS.get(name) ?? FEATURE_VIEWS.get(name))?.parts ?? [];
  const parts = SHELL_PARTS.filter((part) => takes.includes(part) && takenOver.includes(part));
  return {
    view,
    partImports: parts.map((part) => `  import ${part} from '#theme/${part}.svelte';\n`).join(''),
    partsProp: parts.length === 0 ? '' : ` parts={{ ${parts.join(', ')} }}`,
  };
}

/** The four sheets a chrome view links, in cascade order: the theme's two, then the site's two. */
const SHEET_IMPORTS = `  import themeCss from '#theme/theme.css?url';
  import siteCss from '#theme/site.css?url';
  import themeOptionsCss from '#site/theme-options.css?url';
  import overridesCss from '#site/overrides.css?url';`;

const SHEETS = '[themeCss, siteCss, themeOptionsCss, overridesCss]';

/** The home page shell: the theme's home view over the stock home loader's data. */
function buildHome({ view, partImports, partsProp }: Drawn): string {
  return `<!-- @component The home page: the site theme's home view over the stock home loader's data. -->
<script lang="ts">
  import Home from '${view}';
${partImports}  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<Home {data}${partsProp} />
`;
}

/** The entry page shell: the theme's article view over the stock entry loader's data. */
function buildEntry({ view, partImports, partsProp }: Drawn): string {
  return `<!-- @component An entry page: the site theme's article view over the stock entry loader's data. -->
<script lang="ts">
  import { page } from '$app/state';
  import ArticleView from '${view}';
${partImports}  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<ArticleView {data} titleTemplate={(title) => \`\${title} · \${page.data.siteName}\`}${partsProp} />
`;
}

/** The archive page shell: the theme's archive view over the stock archive loader's data. */
function buildArchive({ view, partImports, partsProp }: Drawn): string {
  return `<!-- @component A deeper archive page: the site theme's archive view over the stock archive loader's data. -->
<script lang="ts">
  import Archive from '${view}';
${partImports}  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<Archive {data}${partsProp} />
`;
}

/**
 * The preview page shell: the theme's article view over the stock preview loader's data, under the
 * engine's preview banner. `preview` drops the public page's canonical and twin links, and a preview
 * of the home page gets the news list its load attaches, so it reads as `/` does.
 */
function buildPreview({ view, partImports, partsProp }: Drawn): string {
  return `<!-- @component A preview page: the engine's preview banner over the site theme's article view, with the public page's canonical and twin links dropped. -->
<script lang="ts">
  import { PreviewBanner } from '@glw907/cairn-cms/public';
  import ArticleView from '${view}';
${partImports}  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<PreviewBanner preview={data.preview} />
<ArticleView {data} home={data.home} preview${partsProp} />
`;
}

/**
 * The (site) group's layout shell: the theme's chrome around every public page. The sheets link by
 * their `?url` hrefs, so the editor's preview frame can link the same assets.
 */
function buildLayout({ view, partImports, partsProp }: Drawn): string {
  return `<!-- @component The public pages' layout: the site theme's chrome, linking the theme's sheets, then the site's. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Layout from '${view}';
${partImports}${SHEET_IMPORTS}

  let { children }: { children: Snippet } = $props();
</script>

<Layout sheets={${SHEETS}}${partsProp}>
  {@render children()}
</Layout>
`;
}

/**
 * The root error page shell. An unmatched path matches no prerendered route, so the (site) layout
 * never runs for it, and the theme's error view draws the chrome itself.
 */
function buildError({ view, partImports, partsProp }: Drawn): string {
  return `<!-- @component The error page, a 404 above all: the site theme's error view, linking the theme's sheets, then the site's. -->
<script lang="ts">
  import ErrorPage from '${view}';
${partImports}${SHEET_IMPORTS}
</script>

<ErrorPage sheets={${SHEETS}}${partsProp} />
`;
}

/** Each page shell every site has, keyed by its path from the site's root. */
const PAGE_SHELLS = new Map<string, PageShell>([
  [LAYOUT, { view: 'Layout', build: buildLayout }],
  [HOME, { view: 'Home', build: buildHome }],
  [ENTRY, { view: 'ArticleView', build: buildEntry }],
  [ARCHIVE, { view: 'Archive', build: buildArchive }],
  [PREVIEW, { view: 'ArticleView', build: buildPreview }],
  [ERROR, { view: 'Error', build: buildError }],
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

/**
 * The admin layout shell: every `/admin/**` route renders inside the admin shell, which the admin
 * stylesheet the site's Vite build compiles from `src/admin.css` dresses.
 */
const ADMIN_LAYOUT = `<!-- @component The admin layout: every /admin route renders inside the admin shell. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { CairnAdminShell } from '@glw907/cairn-cms/admin';
  import type { AdminShellData } from '@glw907/cairn-cms/sveltekit';
  import '../../admin.css';

  let { data, children }: { data: { shell: AdminShellData }; children: Snippet } = $props();
</script>

<CairnAdminShell data={data.shell}>{@render children()}</CairnAdminShell>
`;

/**
 * The admin catch-all page shell: one component renders every built-in view, with the site's
 * rendering threaded through for the editor's preview pane, insert palette, and guided fields.
 */
const ADMIN_PAGE = `<!-- @component Every built-in admin view, picked by the catch-all load's data. -->
<script lang="ts">
  import { CairnAdmin } from '@glw907/cairn-cms/admin';
  import type { AdminData } from '@glw907/cairn-cms/sveltekit';
  import { cairn } from '#site/cairn.config.js';
  import type { ActionData } from './$types';

  let { data, form }: { data: AdminData; form: ActionData } = $props();
</script>

<CairnAdmin {data} {form} rendering={cairn.rendering} />
`;

/** The admin error page shell: a failure under `/admin` renders inside the admin shell. */
const ADMIN_ERROR = `<!-- @component The admin's error page, inside the admin shell. -->
<script lang="ts">
  import { CairnAdminError } from '@glw907/cairn-cms/admin';
</script>

<CairnAdminError />
`;

/** Each shell every site has that reads no theme, keyed by its path from the site's root, in the site's format. */
const STOCK_SHELLS = new Map([
  ['src/hooks.server.ts', "export { handle } from '@glw907/cairn-cms/stock/hooks';\n"],
  ['src/params.ts', "export { paramMatchers as params } from '@glw907/cairn-cms/stock/params';\n"],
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
    'src/routes/admin/+layout.server.ts',
    "export { shellLoad as load } from '@glw907/cairn-cms/stock/admin';\n\nexport const prerender = false;\n",
  ],
  ['src/routes/admin/+layout.svelte', ADMIN_LAYOUT],
  ['src/routes/admin/+error.svelte', ADMIN_ERROR],
  [
    'src/routes/admin/[...path]/+page.server.ts',
    "export { adminLoad as load, adminActions as actions } from '@glw907/cairn-cms/stock/admin';\n\nexport const prerender = false;\n",
  ],
  ['src/routes/admin/[...path]/+page.svelte', ADMIN_PAGE],
  [
    'src/routes/(site)/archive/[page]/+page.server.ts',
    "export {\n  archivePageLoad as load,\n  archivePageEntries as entries,\n} from '@glw907/cairn-cms/stock/archive-page';\n\nexport const prerender = true;\n",
  ],
  [
    'src/routes/(site)/preview/[token]/+page.server.ts',
    "// A preview link is a bearer credential, so this route never prerenders: a prerendered copy would\n// ship the token in a static file.\nexport { previewPageLoad as load } from '@glw907/cairn-cms/stock/preview';\n\nexport const prerender = false;\n",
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
];

const THEME_DIR = 'src/theme/';

/**
 * A shell under `src/theme/` for one of a theme's files. The Tailwind entry also leaves the site's
 * `.claude` and `.cairn-stock` out of the scan, paths only the site can name. The second holds the
 * saved stock copy of each view or part the site took over, so a class the site's copy dropped
 * never reaches its sheet.
 */
function buildThemeFile(id: string, file: string): string {
  if (file === 'theme.css') {
    return `/* The site's Tailwind entry: the theme's packaged sheet, with the site's agent guidance and saved stock copies left out of the scan. */
@import "@glw907/cairn-cms/themes/${id}/theme.css";
@source not "../../.claude";
@source not "../../.cairn-stock";
`;
  }
  if (file.endsWith('.css')) {
    return `/* The theme's packaged ${file}. */
@import "@glw907/cairn-cms/themes/${id}/${file}";
`;
  }
  return `// The theme's packaged ${file}.
export * from '@glw907/cairn-cms/themes/${id}/${file.replace(/\.ts$/, '.js')}';
`;
}

/**
 * The feature a shell belongs to.
 * @param path - the shell's path from the site's root
 * @returns the feature's id, or `undefined` for a shell every site has and for any other path
 */
export function shellFeature(path: string): string | undefined {
  return FEATURE_SHELLS.get(path)?.feature;
}

/**
 * Each address a feature answers, such as `/tags`.
 * @param feature - the feature's id
 * @returns the addresses, each once; none for a feature that adds no route
 */
export function featureAddresses(feature: string): string[] {
  const paths = [...FEATURE_SHELLS.keys()].filter((path) => shellFeature(path) === feature && isRouteFile(path));
  return [...new Set(paths.map(routeAddress))];
}

/**
 * Every path `shellFor` writes for a site, from the site's root: the route shells every site has,
 * those of each feature the record turns on, then the theme's files under `src/theme/` when the
 * package holds the theme.
 * @param record - the site's record, whose `theme` key picks the theme's files
 * @returns the paths, in a fixed order
 */
export function shellPaths(record: ShellRecord): string[] {
  const files = THEMES.has(record.theme) ? THEME_FILES : [];
  const added = [...FEATURE_SHELLS.keys()].filter((path) => isOn(shellFeature(path), record));
  return [...STOCK_SHELLS.keys(), ...PAGE_SHELLS.keys(), ...added, ...files.map((file) => `${THEME_DIR}${file}`)];
}

/**
 * The text of one shell for a site.
 * @param route - the shell's path from the site's root, one of {@link shellPaths}
 * @param record - the site's record, whose `theme` key picks the view a page shell draws
 * @param options - the views and parts the site took over, a view whose feature is off included
 * @returns the file's whole text
 * @beta
 */
export function shellFor(route: string, record: Pick<SiteRecord, 'theme'>, options: ShellOptions = {}): string {
  const takenOver = options.takenOver ?? [];
  for (const name of takenOver) {
    if (findThemePage(record, name) === undefined) {
      throw new Error(`cairn: shellFor has no view or part ${name} for theme ${record.theme}`);
    }
  }
  if (route.startsWith(THEME_DIR)) {
    const file = route.slice(THEME_DIR.length);
    if (!THEMES.has(record.theme) || !THEME_FILES.includes(file)) {
      throw new Error(`cairn: shellFor has no ${file} for theme ${record.theme}`);
    }
    return buildThemeFile(record.theme, file);
  }
  const stock = STOCK_SHELLS.get(route);
  if (stock !== undefined) return stock;
  const shell = PAGE_SHELLS.get(route) ?? FEATURE_SHELLS.get(route);
  if (shell === undefined) throw new Error(`cairn: shellFor has no shell for ${route}`);
  if ('text' in shell) return shell.text;
  if (!THEMES.has(record.theme)) throw new Error(`cairn: shellFor has no views for theme ${record.theme}`);
  return shell.build(drawn(record.theme, shell.view, takenOver));
}
