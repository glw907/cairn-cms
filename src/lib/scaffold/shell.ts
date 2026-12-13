// cairn-cms: the shells a site's route files are. A shell is a route file a site never edits: a
// server route re-exports a stock loader, and a page route draws a view from the theme its record
// names. `shellFor` writes every shell from one table, so a site switches theme by changing its
// record's `theme` key and rewriting its shells, and no file an owner edits names a theme. The repo's
// `write-shells` script writes the table into the showcase, and the table grows one row each time a
// route becomes a shell. A theme the package holds also gets one shell per file a site imports
// through `#theme/*`, under `src/theme/`; a theme outside the package is still laid in there.
import type { SiteRecord } from '../site/record.js';

/** The home page shell's path, the one shell whose text depends on the theme. */
const HOME = 'src/routes/(site)/+page.svelte';

/** Each theme's home view, as a path under the package's `themes/` export, keyed by theme id. */
const HOME_VIEW = new Map([
  ['waymark', 'waymark/Home.svelte'],
  // Pennant has no home view of its own yet, so a Pennant site draws Waymark's front page inside
  // Pennant's chrome, as the showcase did before its home route was a shell.
  ['pennant', 'waymark/Home.svelte'],
]);

/** Each shell that reads no theme, keyed by its path from the site's root, in the site's format. */
const STOCK_SHELLS = new Map([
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
 * The files a site imports through `#theme/*`, from its `src/theme/`, each a shell over the file the
 * package ships for the theme. Pennant is still laid in, so only Waymark has them.
 */
const THEME_FILES = new Map<string, readonly string[]>([
  [
    'waymark',
    [
      'theme.css',
      'site.css',
      'icons.ts',
      'directives/renderers.ts',
      'directives/islands/registry.ts',
      'components/SiteHeader.svelte',
      'components/SiteFooter.svelte',
      'components/ArticleView.svelte',
      'components/EntryRow.svelte',
    ],
  ],
]);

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
  const files = THEME_FILES.get(record.theme) ?? [];
  return [...STOCK_SHELLS.keys(), HOME, ...files.map((file) => `${THEME_DIR}${file}`)];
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
    if (!THEME_FILES.get(record.theme)?.includes(file)) {
      throw new Error(`cairn: shellFor has no ${file} for theme ${record.theme}`);
    }
    return buildThemeFile(record.theme, file);
  }
  if (route === HOME) {
    const view = HOME_VIEW.get(record.theme);
    if (view === undefined) throw new Error(`cairn: shellFor has no views for theme ${record.theme}`);
    return buildHome(view);
  }
  const text = STOCK_SHELLS.get(route);
  if (text === undefined) throw new Error(`cairn: shellFor has no shell for ${route}`);
  return text;
}
