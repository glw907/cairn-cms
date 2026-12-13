// cairn-cms: the shells a site's route files are. A shell is a route file a site never edits: a
// server route re-exports a stock loader, and a page route draws a view from the theme its record
// names. `shellFor` writes every shell from one table, so a site switches theme by changing its
// record's `theme` key and rewriting its shells, and no file an owner edits names a theme. The repo's
// `write-shells` script writes the table into the showcase, and the table grows one row each time a
// route becomes a shell. No row writes under `src/theme/`: those files still come from the lay-in.
import type { SiteRecord } from '../site/record.js';

/** The page views each theme ships, as paths under the package's `themes/` export. */
interface ThemeViews {
  /** The view the home page draws. */
  home: string;
}

/** Each theme's views, keyed by the id a site record's `theme` key names. */
const THEME_VIEWS = new Map<string, ThemeViews>([
  ['waymark', { home: 'waymark/Home.svelte' }],
  // Pennant has no home view of its own yet, so a Pennant site draws Waymark's front page inside
  // Pennant's chrome, as the showcase did before its home route was a shell.
  ['pennant', { home: 'waymark/Home.svelte' }],
]);

/** The line width the showcase's Prettier config sets, so a written shell is already formatted. */
const PRINT_WIDTH = 100;

/**
 * A server route that re-exports a stock module's names, with a literal `prerender` when the route
 * sets one.
 * @param module - the stock module's name under the package's `stock/` export
 * @param names - each exported name, and the name the route gives it (the same when equal)
 * @param prerender - the route's `prerender` option, or `undefined` for none
 */
function buildReexport(module: string, names: [string, string][], prerender?: boolean): string {
  const specifiers = names.map(([name, as]) => (name === as ? name : `${name} as ${as}`));
  const from = `from '@glw907/cairn-cms/stock/${module}';`;
  const oneLine = `export { ${specifiers.join(', ')} } ${from}`;
  const exportLine =
    oneLine.length <= PRINT_WIDTH ? oneLine : `export {\n${specifiers.map((s) => `  ${s},\n`).join('')}} ${from}`;
  return prerender === undefined ? `${exportLine}\n` : `${exportLine}\n\nexport const prerender = ${prerender};\n`;
}

/** The home page shell: the theme's home view over the stock home loader's data. */
function buildHome(views: ThemeViews): string {
  return `<!-- @component The home page: the site theme's home view over the stock home loader's data. -->
<script lang="ts">
  import Home from '@glw907/cairn-cms/themes/${views.home}';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<Home {data} />
`;
}

/** Each shell's writer, keyed by its path from the site's root. */
const SHELLS = new Map<string, (views: ThemeViews) => string>([
  ['src/routes/+layout.server.ts', () => buildReexport('layout', [['layoutLoad', 'load']])],
  ['src/routes/feed.json/+server.ts', () => buildReexport('feed', [['jsonFeed', 'GET']], true)],
  ['src/routes/feed.xml/+server.ts', () => buildReexport('feed', [['rssFeed', 'GET']], true)],
  ['src/routes/healthz/+server.ts', () => buildReexport('health', [['healthCheck', 'GET']], false)],
  ['src/routes/media/[...path]/+server.ts', () => buildReexport('media', [['mediaFile', 'GET']])],
  ['src/routes/robots.txt/+server.ts', () => buildReexport('robots', [['robotsTxt', 'GET']], true)],
  ['src/routes/sitemap.xml/+server.ts', () => buildReexport('sitemap', [['sitemapXml', 'GET']], true)],
  ['src/routes/(site)/+page.server.ts', () => buildReexport('home', [['load', 'load']], true)],
  ['src/routes/(site)/+page.svelte', buildHome],
  ['src/routes/(site)/[...path]/+page.server.ts', () =>
    buildReexport(
      'entry',
      [
        ['entryPageLoad', 'load'],
        ['entryPageEntries', 'entries'],
      ],
      true,
    ),
  ],
  ['src/routes/(site)/[...path=md]/+server.ts', () =>
    buildReexport(
      'markdown',
      [
        ['markdownTwin', 'GET'],
        ['markdownTwinEntries', 'entries'],
      ],
      true,
    ),
  ],
  ['src/routes/(site)/archive/[page]/+page.server.ts', () =>
    buildReexport(
      'archive-page',
      [
        ['archivePageLoad', 'load'],
        ['archivePageEntries', 'entries'],
      ],
      true,
    ),
  ],
]);

/** Every path `shellFor` writes, from the site's root, in the table's order. */
export const SHELL_PATHS: readonly string[] = [...SHELLS.keys()];

/**
 * The text of one shell for a site.
 * @param route - the shell's path from the site's root, one of {@link SHELL_PATHS}
 * @param record - the site's record, whose `theme` key picks the views a page shell draws
 * @returns the file's whole text
 */
export function shellFor(route: string, record: Pick<SiteRecord, 'theme'>): string {
  const write = SHELLS.get(route);
  if (write === undefined) throw new Error(`cairn: shellFor has no shell for ${route}`);
  const views = THEME_VIEWS.get(record.theme);
  if (views === undefined) throw new Error(`cairn: shellFor has no views for theme ${record.theme}`);
  return write(views);
}
