import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { SHELL_PATHS, shellFor } from '../../lib/scaffold/shell.js';
import { writeShells } from '../../../scripts/build/write-shells.mjs';

const ROOT = process.cwd();
const SHOWCASE = resolve(ROOT, 'examples/showcase');
const HOME = 'src/routes/(site)/+page.svelte';

const made: string[] = [];

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** Every file under a folder, as paths relative to it. */
function filesUnder(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)));
}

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

  it("names Waymark's home view for Pennant until Pennant has one", () => {
    expect(existsSync(resolve(ROOT, 'src/lib/themes/pennant/Home.svelte'))).toBe(false);
    expect(homeView(shellFor(HOME, { theme: 'pennant' }))).toBe('waymark/Home.svelte');
  });

  it('writes the same server shells whatever the theme', () => {
    for (const path of SHELL_PATHS.filter((p) => p !== HOME)) {
      expect(shellFor(path, { theme: 'pennant' })).toBe(shellFor(path, { theme: 'waymark' }));
    }
  });

  it('matches every shell the showcase holds', () => {
    const record = JSON.parse(readFileSync(join(SHOWCASE, 'cairn-site.json'), 'utf8')) as { theme: string };
    for (const path of SHELL_PATHS) {
      expect(readFileSync(join(SHOWCASE, path), 'utf8'), path).toBe(shellFor(path, record));
    }
  });

  it('throws on a route with no shell, and on a theme with no views', () => {
    expect(() => shellFor('src/routes/nope/+page.svelte', { theme: 'waymark' })).toThrow(/no shell for/);
    expect(() => shellFor('toString', { theme: 'waymark' })).toThrow(/no shell for/);
    expect(() => shellFor(HOME, { theme: 'nope' })).toThrow(/no views for theme nope/);
  });
});

describe('writeShells: writes or checks a site against shellFor', () => {
  const text = (path: string) => shellFor(path, { theme: 'waymark' });

  it('writes no file under src/theme', () => {
    const site = mkdtempSync(join(tmpdir(), 'write-shells-'));
    made.push(site);
    writeShells({ site, check: false, paths: SHELL_PATHS, text });
    const written = filesUnder(site);
    expect(written.sort()).toEqual([...SHELL_PATHS].sort());
    expect(written.filter((path) => path.startsWith('src/theme/'))).toEqual([]);
    expect(SHELL_PATHS.every((path) => path.startsWith('src/routes/'))).toBe(true);
  });

  it('names a hand-edited shell when checking, and writes nothing', () => {
    const site = mkdtempSync(join(tmpdir(), 'write-shells-'));
    made.push(site);
    writeShells({ site, check: false, paths: SHELL_PATHS, text });
    writeFileSync(join(site, HOME), `${text(HOME)}\n`);
    expect(writeShells({ site, check: true, paths: SHELL_PATHS, text })).toEqual([HOME]);
    expect(readFileSync(join(site, HOME), 'utf8')).toBe(`${text(HOME)}\n`);
    expect(writeShells({ site, check: false, paths: SHELL_PATHS, text })).toEqual([HOME]);
    expect(writeShells({ site, check: true, paths: SHELL_PATHS, text })).toEqual([]);
  });
});
