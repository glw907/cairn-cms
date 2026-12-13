// cairn-cms: the shells a site's route files are. A shell is a route file a site never edits: a
// server route re-exports a stock loader, and a page route draws a view from the theme its record
// names. `shellFor` writes every shell from one table, so a site switches theme by changing its
// record's `theme` key and rewriting its shells, and no file an owner edits names a theme. The repo's
// `write-shells` script writes the table into the showcase, and the table grows one row each time a
// route becomes a shell. No row writes under `src/theme/`: those files still come from the lay-in.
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

/** Every path `shellFor` writes, from the site's root. */
export const SHELL_PATHS: readonly string[] = [...STOCK_SHELLS.keys(), HOME];

/**
 * The text of one shell for a site.
 * @param route - the shell's path from the site's root, one of {@link SHELL_PATHS}
 * @param record - the site's record, whose `theme` key picks the view a page shell draws
 * @returns the file's whole text
 */
export function shellFor(route: string, record: Pick<SiteRecord, 'theme'>): string {
  if (route === HOME) {
    const view = HOME_VIEW.get(record.theme);
    if (view === undefined) throw new Error(`cairn: shellFor has no views for theme ${record.theme}`);
    return buildHome(view);
  }
  const text = STOCK_SHELLS.get(route);
  if (text === undefined) throw new Error(`cairn: shellFor has no shell for ${route}`);
  return text;
}
