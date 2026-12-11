// The shipped-source trace: an export's declaration map must lead to source the tarball ships. A
// map that names another declaration file, or a file the tarball left out, fails the trace.
import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import {
  parseExportRef,
  traceExports,
  traceModules,
  wildcardModules,
} from '../../../scripts/build/shipped-source.mjs';

const PACKAGE = '@fixture/pkg';
const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/**
 * Writes a site with one installed package whose `./tools` export re-exports `makeThing` from
 * `dist/tools/thing.d.ts`, and whose map for that file names `source`.
 */
function site(source: string, files: Record<string, string> = {}): { siteDir: string; packageDir: string } {
  const siteDir = mkdtempSync(join(tmpdir(), 'shipped-source-'));
  dirs.push(siteDir);
  const packageDir = join(siteDir, 'node_modules', '@fixture', 'pkg');
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(packageDir, path)), { recursive: true });
    writeFileSync(join(packageDir, path), text);
  };
  write(
    'package.json',
    JSON.stringify({ name: PACKAGE, type: 'module', exports: { './tools': { types: './dist/tools/index.d.ts' } } }),
  );
  write('dist/tools/index.d.ts', "export { makeThing } from './thing.js';\n");
  write('dist/tools/thing.d.ts', 'export declare function makeThing(): string;\n//# sourceMappingURL=thing.d.ts.map\n');
  write('dist/tools/thing.d.ts.map', JSON.stringify({ version: 3, file: 'thing.d.ts', sources: [source], mappings: 'AAAA' }));
  for (const [path, text] of Object.entries(files)) write(path, text);
  return { siteDir, packageDir };
}

describe('traceExports', () => {
  it('follows a map to source the tarball ships', () => {
    const { siteDir, packageDir } = site('../../src/lib/tools/thing.ts', { 'src/lib/tools/thing.ts': 'export {};\n' });
    const [trace] = traceExports(siteDir, PACKAGE, [{ subpath: './tools', name: 'makeThing' }]);
    expect(trace.faults).toEqual([]);
    expect(trace.declarations).toEqual([join(packageDir, 'dist/tools/thing.d.ts')]);
    expect(trace.targets).toEqual([join(packageDir, 'src/lib/tools/thing.ts')]);
  });

  it('fails when a map names a .d.ts file', () => {
    const { siteDir } = site('../../src/lib/tools/thing.d.ts', { 'src/lib/tools/thing.d.ts': 'export {};\n' });
    const [trace] = traceExports(siteDir, PACKAGE, [{ subpath: './tools', name: 'makeThing' }]);
    expect(trace.faults).toHaveLength(1);
    expect(trace.faults[0]).toMatch(/names src\/lib\/tools\/thing\.d\.ts, a declaration file, not source$/);
  });

  it('fails when a map names a file the tarball lacks', () => {
    const { siteDir } = site('../../src/lib/tools/thing.ts');
    const [trace] = traceExports(siteDir, PACKAGE, [{ subpath: './tools', name: 'makeThing' }]);
    expect(trace.faults).toHaveLength(1);
    expect(trace.faults[0]).toMatch(/names src\/lib\/tools\/thing\.ts, which the tarball lacks$/);
  });

  it('fails when a map names a file outside the installed package', () => {
    const { siteDir } = site('../../../../../../src/lib/tools/thing.ts');
    const [trace] = traceExports(siteDir, PACKAGE, [{ subpath: './tools', name: 'makeThing' }]);
    expect(trace.faults).toHaveLength(1);
    expect(trace.faults[0]).toMatch(/outside the installed package$/);
  });

  it('fails when the export path does not export the name', () => {
    const { siteDir } = site('../../src/lib/tools/thing.ts', { 'src/lib/tools/thing.ts': 'export {};\n' });
    const [trace] = traceExports(siteDir, PACKAGE, [{ subpath: './tools', name: 'makeOther' }]);
    expect(trace.faults).toEqual([`${PACKAGE}/tools does not export makeOther`]);
  });
});

describe('wildcardModules and traceModules', () => {
  /** A package that publishes `./stock/*` with two modules, `home` shipping its source and `site` not. */
  function stockPackage(): string {
    const { packageDir } = site('../../src/lib/tools/thing.ts');
    const write = (path: string, text: string) => {
      mkdirSync(dirname(join(packageDir, path)), { recursive: true });
      writeFileSync(join(packageDir, path), text);
    };
    write(
      'package.json',
      JSON.stringify({
        name: PACKAGE,
        exports: { './stock/*': { types: './dist/stock/*.d.ts', default: './dist/stock/*.js' } },
      }),
    );
    for (const name of ['home', 'site']) {
      write(`dist/stock/${name}.js`, 'export {};\n');
      write(`dist/stock/${name}.d.ts`, `export {};\n//# sourceMappingURL=${name}.d.ts.map\n`);
      write(
        `dist/stock/${name}.d.ts.map`,
        JSON.stringify({ version: 3, file: `${name}.d.ts`, sources: [`../../src/lib/stock/${name}.ts`], mappings: '' }),
      );
    }
    write('src/lib/stock/home.ts', 'export {};\n');
    return packageDir;
  }

  it('expands a wildcard key over the declarations the package holds', () => {
    const packageDir = stockPackage();
    expect(wildcardModules(packageDir).map((m) => m.subpath)).toEqual(['./stock/home', './stock/site']);
  });

  it('traces each module to its source and fails a module whose source the tarball lacks', () => {
    const packageDir = stockPackage();
    const [home, siteModule] = traceModules(packageDir, wildcardModules(packageDir));
    expect(home).toEqual({ subpath: './stock/home', targets: [join(packageDir, 'src/lib/stock/home.ts')], faults: [] });
    expect(siteModule.faults).toHaveLength(1);
    expect(siteModule.faults[0]).toMatch(/names src\/lib\/stock\/site\.ts, which the tarball lacks$/);
  });
});

describe('parseExportRef', () => {
  it('splits a subpath and an export name', () => {
    expect(parseExportRef('./public:CairnHead')).toEqual({ subpath: './public', name: 'CairnHead' });
  });

  it('refuses a value with no subpath', () => {
    expect(() => parseExportRef('CairnHead')).toThrow(/<subpath>:<name>/);
  });
});
