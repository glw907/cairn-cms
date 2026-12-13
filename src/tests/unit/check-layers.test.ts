import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkLayers, importPaths } from '../../../scripts/checks/check-layers.mjs';

const ROOT = process.cwd();
const FIXTURE = resolve(ROOT, 'scripts/checks/fixtures/layers');
const CHECK = resolve(ROOT, 'scripts/checks/check-layers.mjs');

type Layers = Parameters<typeof checkLayers>[0]['layers'];

const PKG = {
  name: '@acme/lib',
  exports: {
    '.': { types: './dist/index.d.ts', default: './dist/index.js' },
    './high': { types: './dist/high/index.d.ts', svelte: './dist/high/index.js', default: './dist/high/index.js' },
    './styles.css': './dist/styles.css',
    './package.json': './package.json',
  },
};

const BASE: Layers = JSON.parse(readFileSync(join(FIXTURE, 'layers.json'), 'utf8'));

const made: string[] = [];

/** Copy the clean fixture library to a temp directory, then write each extra file into it. */
function library(extra: Record<string, string> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'check-layers-'));
  made.push(dir);
  const lib = join(dir, 'lib');
  cpSync(join(FIXTURE, 'lib'), lib, { recursive: true });
  for (const [path, text] of Object.entries(extra)) {
    mkdirSync(dirname(join(lib, path)), { recursive: true });
    writeFileSync(join(lib, path), text);
  }
  return lib;
}

const run = (extra: Record<string, string> = {}, layers: Layers = BASE) =>
  checkLayers({ libDir: library(extra), layers, pkg: PKG });

const HIGH_INDEX = "export * from './b.js';\n";

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('check-layers', () => {
  it('passes the clean fixture, where each row imports down and the entry imports both', () => {
    expect(run()).toEqual([]);
  });

  it('fails a relative upward import', () => {
    const problems = run({ 'low/up.ts': "import { b } from '../high/b.js';\nexport const c = b;\n" });
    expect(problems).toContain('upward import low/up.ts -> high/b.ts');
  });

  it('fails a package-name upward import, resolved through exports', () => {
    const problems = run({
      'high/index.ts': HIGH_INDEX,
      'low/up.ts': "import { b } from '@acme/lib/high';\nexport const c = b;\n",
    });
    expect(problems).toContain('upward import low/up.ts -> high/index.ts');
  });

  it('fails a $lib upward import', () => {
    const problems = run({ 'low/up.ts': "import { b } from '$lib/high/b.js';\nexport const c = b;\n" });
    expect(problems).toContain('upward import low/up.ts -> high/b.ts');
  });

  it('fails an upward import() type', () => {
    const problems = run({ 'low/up.ts': "export type C = typeof import('../high/b.js').b;\n" });
    expect(problems).toContain('upward import low/up.ts -> high/b.ts');
  });

  it('fails an upward re-export', () => {
    const problems = run({ 'low/up.ts': "export { b } from '../high/b.js';\n" });
    expect(problems).toContain('upward import low/up.ts -> high/b.ts');
  });

  it('fails an upward namespace re-export', () => {
    const problems = run({ 'low/up.ts': "export * as ns from '../high/b.js';\n" });
    expect(problems).toContain('upward import low/up.ts -> high/b.ts');
  });

  it('fails an upward import() type in a JSDoc comment', () => {
    const problems = run({ 'low/up.js': "/** @typedef {import('../high/b.js').b} B */\nexport const c = 1;\n" });
    expect(problems).toContain('upward import low/up.js -> high/b.ts');
  });

  it('fails an upward import in a module script, and reaches a .svelte.ts module through a directory', () => {
    const problems = run({
      'high/state.svelte.ts': 'export const s = 1;\n',
      'high/nested/index.ts': 'export const n = 1;\n',
      'low/Up.svelte': "<script module lang=\"ts\">\n  import { s } from '../high/state.svelte.js';\n  import { n } from '../high/nested';\n</script>\n\n<p>{s} {n}</p>\n",
    });
    expect(problems).toContain('upward import low/Up.svelte -> high/state.svelte.ts');
    expect(problems).toContain('upward import low/Up.svelte -> high/nested/index.ts');
  });

  it('fails an upward import in a .svelte script', () => {
    const problems = run({
      'low/Up.svelte': "<script lang=\"ts\">\n  import { b } from '../high/b.js';\n</script>\n\n<p>{b}</p>\n",
    });
    expect(problems).toContain('upward import low/Up.svelte -> high/b.ts');
  });

  it('fails an import of an entry file', () => {
    const problems = run({ 'high/entry.ts': "import { a } from '../index.js';\nexport const c = a;\n" });
    expect(problems).toContain('upward import high/entry.ts -> index.ts');
  });

  it('names an upward pair once when a file imports it twice', () => {
    const problems = run({
      'low/up.ts': "import { b } from '../high/b.js';\nexport type C = typeof import('../high/b.js').b;\nexport const c = b;\n",
    });
    expect(problems).toEqual(['upward import low/up.ts -> high/b.ts']);
  });

  it('ignores an import path inside a string', () => {
    const text = "export const s = \"import { b } from '../high/b.js'\";\n// import { b } from '../high/b.js';\n";
    expect(importPaths(text)).toEqual([]);
    expect(run({ 'low/quoted.ts': text })).toEqual([]);
  });

  it('ignores a package path that names no library file, and a bare package', () => {
    const problems = run({
      'low/meta.ts': "import pkg from '@acme/lib/package.json';\nimport ts from 'typescript';\nexport const m = [pkg, ts];\n",
    });
    expect(problems).toEqual([]);
  });

  it('passes a listed exception', () => {
    const layers = { ...BASE, exceptions: { later: [{ from: 'low/up.ts', to: 'high/b.ts' }] } };
    const problems = run({ 'low/up.ts': "import { b } from '../high/b.js';\nexport const c = b;\n" }, layers);
    expect(problems).toEqual([]);
  });

  it('fails a folder with no row', () => {
    const problems = run({ 'stray/c.ts': "import { a } from '../low/a.js';\nexport const c = a;\n" });
    expect(problems).toEqual(['no row for stray']);
  });

  it('fails a root script with no row, and passes a root file that is no script', () => {
    expect(run({ 'loose.ts': 'export const c = 1;\n' })).toEqual(['no row for loose.ts']);
    expect(run({ 'more.css': '.c {\n  color: inherit;\n}\n' })).toEqual([]);
  });

  it('passes a row that names a folder not yet made', () => {
    expect(run({}, { ...BASE, rows: ['low', 'later', 'high'] })).toEqual([]);
  });

  it('fails an exception no import needs', () => {
    const layers = { ...BASE, exceptions: { later: [{ from: 'high/b.ts', to: 'low/a.ts' }] } };
    expect(run({}, layers)).toEqual(['exception no import needs: high/b.ts -> low/a.ts']);
  });

  it('passes a file with no exceptions key', () => {
    expect(Object.hasOwn(BASE, 'exceptions')).toBe(false);
    expect(run({}, BASE)).toEqual([]);
  });

  it('resolves a package-name import through a wildcard export', () => {
    const pkg = { ...PKG, exports: { ...PKG.exports, './high/*': { types: './dist/high/*.d.ts', default: './dist/high/*.js' } } };
    const problems = checkLayers({
      libDir: library({ 'low/up.ts': "import { b } from '@acme/lib/high/b';\nexport const c = b;\n" }),
      layers: BASE,
      pkg,
    });
    expect(problems).toContain('upward import low/up.ts -> high/b.ts');
  });

  describe('a virtual module with one reader', () => {
    const layers: Layers = { ...BASE, virtual: { 'virtual:site-config': 'high/site.ts' } };
    const READ = "import { cairn } from 'virtual:site-config';\nexport const c = cairn;\n";

    it('passes the named reader', () => {
      expect(run({ 'high/site.ts': READ }, layers)).toEqual([]);
    });

    it('fails when a file other than stock/site.ts names virtual:site-config', () => {
      expect(run({ 'high/site.ts': READ, 'high/other.ts': READ }, layers)).toEqual([
        'high/other.ts imports virtual:site-config; only high/site.ts may',
      ]);
    });

    it('fails an entry file that names it', () => {
      expect(run({ 'high/site.ts': READ, 'index.ts': READ }, layers)).toEqual([
        'index.ts imports virtual:site-config; only high/site.ts may',
      ]);
    });
  });

  it('names no source path in the check script', () => {
    const text = readFileSync(CHECK, 'utf8');
    expect(text).not.toMatch(/src\/lib\/[\w$]/);
    expect(text).not.toMatch(/['"`][\w$.-]+\/[\w.-]+\.(ts|js|svelte)['"`]/);
  });

  it('fails when a lower layer imports scaffold', () => {
    const layers = JSON.parse(readFileSync(resolve(ROOT, 'scripts/checks/layers.json'), 'utf8'));
    const problems = run(
      {
        'scaffold/shell.ts': 'export const shell = 1;\n',
        'themes/view.ts': "import { shell } from '../scaffold/shell.js';\nexport const view = shell;\n",
      },
      layers,
    );
    expect(problems).toContain('upward import themes/view.ts -> scaffold/shell.ts');
  });

  it('passes the repository, whose upward imports all sit in layers.json', () => {
    const layers = JSON.parse(readFileSync(resolve(ROOT, 'scripts/checks/layers.json'), 'utf8'));
    const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'));
    expect(checkLayers({ libDir: resolve(ROOT, 'src/lib'), layers, pkg })).toEqual([]);
  });
});
