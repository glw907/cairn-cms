import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkViewImports } from '../../../scripts/checks/check-view-imports.mjs';

const PKG = {
  name: '@acme/lib',
  exports: {
    './public': { types: './dist/public/index.d.ts', svelte: './dist/public/index.js', default: './dist/public/index.js' },
    './stock/*': { types: './dist/stock/*.d.ts', svelte: './dist/stock/*.js', default: './dist/stock/*.js' },
    './themes/*': { types: './dist/themes/*.d.ts', svelte: './dist/themes/*', default: './dist/themes/*' },
    './package.json': './package.json',
  },
};

// The library every case starts from: a published barrel and stock module, and a file no export reaches.
const LIBRARY: Record<string, string> = {
  'public/index.ts': "export { default as Head } from './Head.svelte';\n",
  'public/Head.svelte': '<p>head</p>\n',
  'stock/date.ts': 'export const format = (iso: string) => iso;\n',
  'delivery/content-index.ts': 'export type Summary = { title: string };\n',
  'themes/plain/Row.svelte': '<p>row</p>\n',
};

const made: string[] = [];

/** Write the library plus each extra file to a temp directory, and return the library's path. */
function library(extra: Record<string, string>): string {
  const lib = join(mkdtempSync(join(tmpdir(), 'check-view-imports-')), 'lib');
  made.push(dirname(lib));
  for (const [path, text] of Object.entries({ ...LIBRARY, ...extra })) {
    mkdirSync(dirname(join(lib, path)), { recursive: true });
    writeFileSync(join(lib, path), text);
  }
  return lib;
}

const view = (imports: string) => `<script lang="ts">\n${imports}\n</script>\n\n<p>view</p>\n`;

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('check-view-imports', () => {
  it('passes a view whose relative imports each resolve to a published file', () => {
    const lib = library({
      'themes/plain/Home.svelte': view(
        [
          "  import { Head } from '../../public/index.js';",
          "  import { format } from '../../stock/date.js';",
          "  import Row from './Row.svelte';",
        ].join('\n'),
      ),
    });
    expect(checkViewImports({ libDir: lib, pkg: PKG })).toEqual([]);
  });

  it('fails when a view imports a file the package does not publish', () => {
    const lib = library({
      'themes/plain/Home.svelte': view("  import type { Summary } from '../../delivery/content-index.js';"),
    });
    expect(checkViewImports({ libDir: lib, pkg: PKG })).toEqual([
      'themes/plain/Home.svelte imports ../../delivery/content-index.js, and no export publishes delivery/content-index.ts',
    ]);
  });

  it('fails when a part imports a file the package does not publish', () => {
    const lib = library({
      'themes/plain/Layout.svelte': view("  import SiteHeader from './SiteHeader.svelte';"),
      'themes/plain/SiteHeader.svelte': view("  import type { Summary } from '../../delivery/content-index.js';"),
    });
    expect(checkViewImports({ libDir: lib, pkg: PKG })).toEqual([
      'themes/plain/SiteHeader.svelte imports ../../delivery/content-index.js, and no export publishes delivery/content-index.ts',
    ]);
  });

  it('fails on a file behind a barrel, which an exact target never names', () => {
    const lib = library({ 'themes/plain/Home.svelte': view("  import Head from '../../public/Head.svelte';") });
    expect(checkViewImports({ libDir: lib, pkg: PKG })).toEqual([
      'themes/plain/Home.svelte imports ../../public/Head.svelte, and no export publishes public/Head.svelte',
    ]);
  });

  it('fails when a view imports a file the library lacks', () => {
    const lib = library({ 'themes/plain/helper.ts': "export { x } from './missing.js';\n" });
    expect(checkViewImports({ libDir: lib, pkg: PKG })).toEqual([
      'themes/plain/helper.ts imports ./missing.js, which names no library file',
    ]);
  });

  it('reads a package-name or third-party import as outside its scope', () => {
    const lib = library({
      'themes/plain/Home.svelte': view("  import { mount } from 'svelte';\n  import { x } from '@acme/lib/internal';"),
    });
    expect(checkViewImports({ libDir: lib, pkg: PKG })).toEqual([]);
  });
});
