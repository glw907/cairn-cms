import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { shellFor, shellPaths } from '../../lib/scaffold/shell.js';
import { readSiteRecord } from '../../lib/site/record.js';
import { walk } from '../../../scripts/walk-files.mjs';
import { setRecordTheme, writeShells } from '../../../scripts/build/write-shells.mjs';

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
const ROUTE_PATHS = WAYMARK_PATHS.filter((path) => path.startsWith('src/routes/'));

const made: string[] = [];

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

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
    for (const theme of ['waymark', 'pennant']) {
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
    for (const theme of ['waymark', 'pennant']) {
      const text = shellFor(PREVIEW, { theme });
      expect(text).toContain(`import ArticleView from '@glw907/cairn-cms/themes/${theme}/ArticleView.svelte';`);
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
    for (const theme of ['waymark', 'pennant']) {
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
    }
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

describe('writeShells: writes or checks a site against shellFor', () => {
  const text = (path: string) => shellFor(path, { theme: 'waymark' });

  it('writes src/theme shells for a packaged theme, and none for a theme the package lacks', () => {
    const site = mkdtempSync(join(tmpdir(), 'write-shells-'));
    made.push(site);
    writeShells({ site, check: false, paths: WAYMARK_PATHS, text });
    const written = walk(site, () => true).map((file: string) => relative(site, file));
    expect(written.sort()).toEqual([...WAYMARK_PATHS].sort());
    expect(written.filter((path) => path.startsWith('src/theme/')).length).toBeGreaterThanOrEqual(5);
    expect(shellPaths({ theme: 'pennant' })).toEqual(WAYMARK_PATHS);
    expect(shellPaths({ theme: 'nope' }).every((path) => path.startsWith('src/routes/'))).toBe(true);
  });

  it('names a hand-edited shell when checking, and writes nothing', () => {
    const site = mkdtempSync(join(tmpdir(), 'write-shells-'));
    made.push(site);
    writeShells({ site, check: false, paths: WAYMARK_PATHS, text });
    writeFileSync(join(site, HOME), `${text(HOME)}\n`);
    expect(writeShells({ site, check: true, paths: WAYMARK_PATHS, text })).toEqual([HOME]);
    expect(readFileSync(join(site, HOME), 'utf8')).toBe(`${text(HOME)}\n`);
    expect(writeShells({ site, check: false, paths: WAYMARK_PATHS, text })).toEqual([HOME]);
    expect(writeShells({ site, check: true, paths: WAYMARK_PATHS, text })).toEqual([]);
  });
});

describe('setRecordTheme: names a theme in a site record', () => {
  it('writes the theme key and keeps every other field', () => {
    const site = mkdtempSync(join(tmpdir(), 'write-shells-'));
    made.push(site);
    writeFileSync(join(site, 'cairn-site.json'), '{\n  "format": "1",\n  "theme": "waymark"\n}\n');
    setRecordTheme(site, 'pennant');
    expect(JSON.parse(readFileSync(join(site, 'cairn-site.json'), 'utf8'))).toEqual({ format: '1', theme: 'pennant' });
  });

  it('leaves a record that already names the theme byte for byte alone', () => {
    const site = mkdtempSync(join(tmpdir(), 'write-shells-'));
    made.push(site);
    const text = '{"format":"1","theme":"pennant"}';
    writeFileSync(join(site, 'cairn-site.json'), text);
    setRecordTheme(site, 'pennant');
    expect(readFileSync(join(site, 'cairn-site.json'), 'utf8')).toBe(text);
  });

  it('throws for a site with no record', () => {
    const site = mkdtempSync(join(tmpdir(), 'write-shells-'));
    made.push(site);
    expect(() => setRecordTheme(site, 'pennant')).toThrow(/no cairn-site.json/);
  });
});
