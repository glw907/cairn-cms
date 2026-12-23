import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { shellFor, shellPaths } from '../../lib/scaffold/shell.js';
import { readSiteRecord } from '../../lib/site/record.js';

const ROOT = process.cwd();
const SHOWCASE = resolve(ROOT, 'examples/showcase');
const HOME = 'src/routes/(site)/+page.svelte';
const LAYOUT = 'src/routes/(site)/+layout.svelte';
const ERROR = 'src/routes/+error.svelte';
const ENTRY = 'src/routes/(site)/[...path]/+page.svelte';
const ARCHIVE = 'src/routes/(site)/archive/[page]/+page.svelte';
const PREVIEW = 'src/routes/(site)/preview/[token]/+page.svelte';
const PAGE_SHELLS = [HOME, LAYOUT, ERROR, ENTRY, ARCHIVE, PREVIEW];
const WAYMARK_PATHS = shellPaths({ theme: 'waymark' });
const THEMES = ['waymark', 'pennant', 'survey'];
const THEME_SHEET = 'src/theme/theme.css';

/** Each shell's text as the writer wrote it before a site could take a view over, by theme and path. */
const BEFORE = JSON.parse(
  readFileSync(resolve(ROOT, 'src/tests/fixtures/scaffold/shells-without-take-overs.json'), 'utf8'),
) as Record<string, Record<string, string>>;

/**
 * The `BEFORE` shells of a theme. One newer than the file gets Waymark's, with its own folder in the
 * imports, since a shell names its theme nowhere else.
 */
function shellsBefore(theme: string): Record<string, string> {
  return (
    BEFORE[theme] ??
    Object.fromEntries(
      Object.entries(BEFORE.waymark).map(([path, text]) => [path, text.replaceAll('/themes/waymark/', `/themes/${theme}/`)]),
    )
  );
}

/** The views a site can take over, each by its file's stem. */
const VIEWS = ['Home', 'ArticleView', 'Archive', 'Layout', 'Error'];

/** The parts a site can take over, in the order a shell passes them. */
const PARTS = ['EntryRow', 'SiteHeader', 'SiteFooter'];

/** The page shells that draw `view`, read from the shells `shellFor` writes with it taken over. */
function routesDrawing(theme: string, view: string): string[] {
  return PAGE_SHELLS.filter((path) => shellFor(path, { theme }, { takenOver: [view] }).includes(`'#theme/${view}.svelte'`));
}

/** The page shells that pass `part` to their view, read from the shells `shellFor` writes with it taken over. */
function routesTaking(theme: string, part: string): string[] {
  return PAGE_SHELLS.filter((path) => shellFor(path, { theme }, { takenOver: [part] }).includes(` parts={{ ${part} }}`));
}

/** The keys of the `parts` prop a theme's view file declares, in source order. */
function partsProp(theme: string, view: string): string[] {
  const source = readFileSync(resolve(ROOT, 'src/lib/themes', theme, `${view}.svelte`), 'utf8');
  const body = /\bparts\?: \{([^}]*)\}/.exec(source)?.[1];
  if (body === undefined) return [];
  return [...body.matchAll(/(\w+)\?:/g)].map((match) => match[1]);
}
const ROUTE_PATHS = WAYMARK_PATHS.filter((path) => path.startsWith('src/routes/'));

/** The package file a home shell's view import names. */
function homeView(text: string): string {
  const match = /import Home from '@glw907\/cairn-cms\/themes\/([^']+)';/.exec(text);
  if (match === null) throw new Error('the home shell imports no theme view');
  return match[1];
}

describe('shellFor: the text of each route file a site keeps as a shell', () => {
  it('writes the view the theme table names into the home shell', () => {
    const view = homeView(shellFor(HOME, { theme: 'waymark' }));
    expect(view).toBe('waymark/Home.svelte');
    expect(existsSync(resolve(ROOT, 'src/lib/themes', view))).toBe(true);
  });

  it("draws each theme's own views into the page shells", () => {
    for (const theme of THEMES) {
      for (const [path, view] of [
        [HOME, 'Home'],
        [ENTRY, 'ArticleView'],
        [ARCHIVE, 'Archive'],
        [LAYOUT, 'Layout'],
        [ERROR, 'Error'],
        [PREVIEW, 'ArticleView'],
      ]) {
        const target = /from '@glw907\/cairn-cms\/themes\/([^']+)';/.exec(shellFor(path, { theme }))?.[1];
        expect(target, `${theme} ${path}`).toBe(`${theme}/${view}.svelte`);
        expect(existsSync(resolve(ROOT, 'src/lib/themes', target!))).toBe(true);
      }
    }
  });

  it("draws the preview page as the theme's article view in preview mode, under the preview banner", () => {
    for (const theme of THEMES) {
      const text = shellFor(PREVIEW, { theme });
      expect(text).toContain('<PreviewBanner preview={data.preview} />');
      expect(text).toContain('<ArticleView {data} home={data.home} preview />');
      expect(text).not.toContain('titleTemplate');
    }
  });

  it('writes the server shells whatever the theme, even one with no views', () => {
    for (const path of ROUTE_PATHS.filter((p) => !PAGE_SHELLS.includes(p))) {
      expect(shellFor(path, { theme: 'nope' })).toBe(shellFor(path, { theme: 'waymark' }));
    }
  });

  it('matches every shell the showcase holds', () => {
    const read = readSiteRecord(SHOWCASE);
    if (read === undefined || 'problem' in read) throw new Error('the showcase has no valid record');
    for (const path of shellPaths(read.record)) {
      expect(readFileSync(join(SHOWCASE, path), 'utf8'), path).toBe(shellFor(path, read.record));
    }
  });

  it("draws each of a packaged theme's src/theme files from the theme's package folder", () => {
    for (const theme of THEMES) {
      const files = shellPaths({ theme }).filter((path) => path.startsWith('src/theme/'));
      expect(files).toContain('src/theme/theme.css');
      expect(files.filter((path) => path.startsWith('src/theme/components/'))).toEqual([]);
      for (const path of files) {
        const text = shellFor(path, { theme });
        const target = new RegExp(`@glw907/cairn-cms/themes/(${theme}/[^'"]+)`).exec(text)?.[1];
        expect(target, `${theme} ${path}`).toBeDefined();
        const source = resolve(ROOT, 'src/lib/themes', target!.replace(/\.js$/, '.ts'));
        expect(existsSync(source), source).toBe(true);
      }
      expect(shellFor('src/theme/theme.css', { theme })).toContain('@source not "../../.claude";');
      expect(shellFor('src/theme/theme.css', { theme })).toContain('@source not "../../.cairn-stock";');
    }
  });

  it('writes every shell as before when nothing is taken over', () => {
    for (const theme of THEMES) {
      const before = shellsBefore(theme);
      const paths = shellPaths({ theme }).filter((path) => path !== THEME_SHEET);
      expect(paths).toEqual(Object.keys(before).filter((path) => path !== THEME_SHEET));
      for (const path of paths) {
        expect(shellFor(path, { theme }), `${theme} ${path}`).toBe(before[path]);
        expect(shellFor(path, { theme }, {}), `${theme} ${path}`).toBe(before[path]);
        expect(shellFor(path, { theme }, { takenOver: [] }), `${theme} ${path}`).toBe(before[path]);
      }
    }
  });

  it('points each route that draws a taken-over view at #theme', () => {
    for (const theme of THEMES) {
      for (const name of VIEWS) {
        const routes = routesDrawing(theme, name);
        expect(routes.length, `${theme} ${name}`).toBeGreaterThan(0);
        for (const path of shellPaths({ theme })) {
          const text = shellFor(path, { theme }, { takenOver: [name] });
          if (routes.includes(path)) {
            expect(text, `${theme} ${name} ${path}`).toContain(` from '#theme/${name}.svelte';`);
            expect(text, `${theme} ${name} ${path}`).not.toContain('@glw907/cairn-cms/themes/');
            expect(text.replace(`#theme/${name}.svelte`, `@glw907/cairn-cms/themes/${theme}/${name}.svelte`)).toBe(
              shellFor(path, { theme }),
            );
          } else {
            expect(text, `${theme} ${name} ${path}`).toBe(shellFor(path, { theme }));
          }
        }
      }
      expect(shellFor(PREVIEW, { theme }, { takenOver: ['ArticleView'] })).toContain(
        "import ArticleView from '#theme/ArticleView.svelte';",
      );
    }
  });

  it('passes a taken-over part to each view that takes it', () => {
    for (const theme of THEMES) {
      for (const part of PARTS) {
        const routes = routesTaking(theme, part);
        expect(routes.length, `${theme} ${part}`).toBeGreaterThan(0);
        for (const path of shellPaths({ theme })) {
          const text = shellFor(path, { theme }, { takenOver: [part] });
          if (routes.includes(path)) {
            expect(text, `${theme} ${part} ${path}`).toContain(`  import ${part} from '#theme/${part}.svelte';\n`);
            expect(text, `${theme} ${part} ${path}`).toContain(` parts={{ ${part} }}`);
          } else {
            expect(text, `${theme} ${part} ${path}`).toBe(shellFor(path, { theme }));
          }
        }
      }
    }
    expect(routesDrawing('waymark', 'ArticleView')).toEqual([ENTRY, PREVIEW]);
    expect(routesTaking('waymark', 'EntryRow')).toEqual([HOME, ENTRY, ARCHIVE, PREVIEW]);
    expect(routesTaking('waymark', 'SiteHeader')).toEqual([LAYOUT, ERROR]);
    expect(shellFor(HOME, { theme: 'waymark' }, { takenOver: ['EntryRow'] })).toContain('<Home {data} parts={{ EntryRow }} />');
    const chrome = shellFor(LAYOUT, { theme: 'waymark' }, { takenOver: ['SiteFooter', 'SiteHeader', 'Layout'] });
    expect(chrome).toContain("import Layout from '#theme/Layout.svelte';");
    expect(chrome).toContain('<Layout sheets={[themeCss, siteCss, themeOptionsCss, overridesCss]} parts={{ SiteHeader, SiteFooter }}>');
    expect(shellFor(PREVIEW, { theme: 'pennant' }, { takenOver: ['EntryRow'] })).toContain(
      '<ArticleView {data} home={data.home} preview parts={{ EntryRow }} />',
    );
  });

  it('throws for a name the theme has no view or part for', () => {
    for (const name of ['Crest', 'Nope', 'theme.css', 'home']) {
      expect(() => shellFor(HOME, { theme: 'pennant' }, { takenOver: [name] }), name).toThrow(
        new RegExp(`no view or part ${name.replace('.', '\\.')} for theme pennant`),
      );
    }
    expect(() => shellFor('src/hooks.server.ts', { theme: 'waymark' }, { takenOver: ['Nope'] })).toThrow(
      /no view or part Nope for theme waymark/,
    );
    expect(() => shellFor(HOME, { theme: 'nope' }, { takenOver: ['Home'] })).toThrow(/no view or part Home for theme nope/);
  });

  it("the parts table equals each theme view's parts prop", () => {
    for (const theme of THEMES) {
      for (const view of VIEWS) {
        expect(existsSync(resolve(ROOT, 'src/lib/themes', theme, `${view}.svelte`)), `${theme} ${view}`).toBe(true);
        const routes = routesDrawing(theme, view);
        const passed = PARTS.filter((part) => routes.every((path) => routesTaking(theme, part).includes(path)));
        for (const part of PARTS.filter((p) => !passed.includes(p))) {
          expect(routes.some((path) => routesTaking(theme, part).includes(path)), `${theme} ${view} ${part}`).toBe(false);
        }
        expect(passed, `${theme} ${view}`).toEqual(partsProp(theme, view));
      }
      for (const part of PARTS) {
        expect(existsSync(resolve(ROOT, 'src/lib/themes', theme, `${part}.svelte`)), `${theme} ${part}`).toBe(true);
      }
    }
    expect([...new Set(VIEWS.flatMap((view) => routesDrawing('waymark', view)))].sort()).toEqual([...PAGE_SHELLS].sort());
  });

  it('throws on a route with no shell, and on a theme with no views', () => {
    expect(() => shellFor('src/routes/nope/+page.svelte', { theme: 'waymark' })).toThrow(/no shell for/);
    expect(() => shellFor('toString', { theme: 'waymark' })).toThrow(/no shell for/);
    expect(() => shellFor(HOME, { theme: 'nope' })).toThrow(/no views for theme nope/);
    expect(() => shellFor('src/theme/theme.css', { theme: 'nope' })).toThrow(/no theme.css for theme nope/);
    expect(() => shellFor('src/theme/components/ArticleView.svelte', { theme: 'waymark' })).toThrow(
      /no components\/ArticleView.svelte for theme waymark/,
    );
  });
});
