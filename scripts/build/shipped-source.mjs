// cairn-cms: proves that a named export's declaration map leads a reader from the installed package
// to readable source that the tarball ships. It builds `dist` the way the package step does, with
// declaration maps turned on, packs a tarball that also ships the named source folders, extracts it
// into a temporary site, and follows each export from its installed `.d.ts` through the `.d.ts.map`
// beside it. It prints each target and exits 1 when a map names a `.d.ts` file or a file the
// tarball lacks.
//
//   node scripts/build/shipped-source.mjs --ship src/lib/delivery --ship src/lib/public \
//     --export ./delivery:createSiteResolver --export ./public:CairnHead
//
// The build runs in a staged copy of the package root so the repo's tsconfig.json, package.json,
// and dist stay as they are. A map's `sources` are relative to where the source sat at build time,
// so the stage keeps `dist` beside `src` as a real build does.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { repoRoot } from '../repo-root.mjs';

const PACKAGE_NAME = '@glw907/cairn-cms';

/** A declaration file whose map points here has led the reader to more types, not to source. */
const DECLARATION_FILE = /\.d\.[cm]?ts$/;

/**
 * @typedef {{ subpath: string, name: string }} ExportRef
 * @typedef {{ subpath: string, name: string, declarations: string[], targets: string[], faults: string[] }} ExportTrace
 */

/**
 * Parses one `--export` value, a package subpath and an export name joined by a colon.
 * @param {string} value For example `./delivery:createSiteResolver`.
 * @returns {ExportRef}
 */
export function parseExportRef(value) {
  const at = value.lastIndexOf(':');
  const subpath = value.slice(0, at);
  const name = value.slice(at + 1);
  if (at < 1 || !name || !(subpath === '.' || subpath.startsWith('./'))) {
    throw new Error(`--export takes <subpath>:<name>, such as ./delivery:createSiteResolver; got "${value}"`);
  }
  return { subpath, name };
}

/**
 * Lists the source files a declaration file's map names, resolved to absolute paths. Throws when
 * the declaration file carries no `sourceMappingURL` comment or its map can't be read.
 * @param {string} declarationFile An absolute path to a `.d.ts` file.
 * @returns {string[]}
 */
export function mapSources(declarationFile) {
  const text = readFileSync(declarationFile, 'utf8');
  const comments = [...text.matchAll(/^\/\/# sourceMappingURL=(\S+)\s*$/gm)];
  if (comments.length === 0) throw new Error(`${declarationFile} names no declaration map`);
  const mapFile = resolve(dirname(declarationFile), comments[comments.length - 1][1]);
  if (!existsSync(mapFile)) throw new Error(`${declarationFile} names ${mapFile}, which is missing`);
  /** @type {{ sources?: string[], sourceRoot?: string }} */
  const map = JSON.parse(readFileSync(mapFile, 'utf8'));
  const root = resolve(dirname(mapFile), map.sourceRoot ?? '');
  return (map.sources ?? []).map((source) => resolve(root, source));
}

/**
 * Follows each export from the installed package to the declaration files that declare it, then
 * through each declaration file's map to the source it names. A fault is a source the map names
 * that is itself a declaration file, or one outside the installed package or missing from it.
 * @param {string} siteDir A directory whose `node_modules` holds the installed package.
 * @param {string} packageName The installed package's name.
 * @param {ExportRef[]} refs
 * @returns {ExportTrace[]}
 */
export function traceExports(siteDir, packageName, refs) {
  const packageDir = join(siteDir, 'node_modules', ...packageName.split('/'));
  const probeFile = join(siteDir, 'shipped-source-probe.ts');
  const specifier = (/** @type {string} */ subpath) => (subpath === '.' ? packageName : `${packageName}/${subpath.slice(2)}`);
  writeFileSync(
    probeFile,
    refs.map((ref, i) => `import { ${ref.name} as export${i} } from '${specifier(ref.subpath)}';\n`).join(''),
  );
  const program = ts.createProgram([probeFile], {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ES2022,
    noEmit: true,
    skipLibCheck: true,
  });
  const checker = program.getTypeChecker();
  const probe = program.getSourceFile(probeFile);
  if (!probe) throw new Error(`TypeScript could not read ${probeFile}`);
  const imports = probe.statements.filter(ts.isImportDeclaration);

  return refs.map((ref, i) => {
    /** @type {ExportTrace} */
    const trace = { ...ref, declarations: [], targets: [], faults: [] };
    const bindings = imports[i].importClause?.namedBindings;
    const local = bindings && ts.isNamedImports(bindings) ? bindings.elements[0]?.name : undefined;
    const alias = local && checker.getSymbolAtLocation(local);
    const symbol = alias && alias.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(alias) : alias;
    const files = [...new Set((symbol?.declarations ?? []).map((d) => d.getSourceFile().fileName))];
    // An import TypeScript can't resolve aliases the unknown symbol, which has no declarations.
    if (files.length === 0) {
      trace.faults.push(`${specifier(ref.subpath)} does not export ${ref.name}`);
      return trace;
    }
    for (const file of files) {
      const declaration = resolve(file);
      trace.declarations.push(declaration);
      let sources;
      try {
        sources = mapSources(declaration);
      } catch (error) {
        trace.faults.push(/** @type {Error} */ (error).message);
        continue;
      }
      if (sources.length === 0) trace.faults.push(`the map for ${declaration} names no source`);
      for (const source of sources) {
        trace.targets.push(source);
        const inside = relative(packageDir, source);
        if (inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
          trace.faults.push(`the map for ${declaration} names ${source}, outside the installed package`);
        } else if (DECLARATION_FILE.test(source)) {
          trace.faults.push(`the map for ${declaration} names ${inside}, a declaration file, not source`);
        } else if (!existsSync(source)) {
          trace.faults.push(`the map for ${declaration} names ${inside}, which the tarball lacks`);
        }
      }
    }
    return trace;
  });
}

/**
 * Builds `dist` in a staged copy of the package root, with the package step's `svelte-package` and
 * `transpile-dist-svelte.mjs` and a tsconfig that extends the root's with `declarationMap: true`.
 * The rest of the package step (the admin sheet, the bin modes, the dev package) adds no map.
 * @param {string} root The repo root.
 * @param {string} stage An empty directory to stage the package root in.
 * @param {string[]} ship Source folders, relative to the root, for the tarball to ship.
 */
function buildStage(root, stage, ship) {
  for (const path of ['src/lib', 'src/types', 'svelte.config.js', 'tsconfig.json']) {
    cpSync(join(root, path), join(stage, path), { recursive: true });
  }
  for (const path of ['scripts/repo-root.mjs', 'scripts/build/transpile-dist-svelte.mjs']) {
    mkdirSync(dirname(join(stage, path)), { recursive: true });
    cpSync(join(root, path), join(stage, path));
  }
  symlinkSync(join(root, 'node_modules'), join(stage, 'node_modules'), 'dir');
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  delete manifest.scripts;
  manifest.files = ['dist', ...ship];
  writeFileSync(join(stage, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(
    join(stage, 'tsconfig.declaration-map.json'),
    `${JSON.stringify({ extends: './tsconfig.json', compilerOptions: { declarationMap: true } }, null, 2)}\n`,
  );
  const run = (/** @type {string} */ file, /** @type {string[]} */ args) => execFileSync(file, args, { cwd: stage, stdio: ['ignore', 'inherit', 'inherit'] });
  run(join(stage, 'node_modules', '.bin', 'svelte-package'), ['--tsconfig', 'tsconfig.declaration-map.json']);
  run(process.execPath, ['scripts/build/transpile-dist-svelte.mjs']);
}

/**
 * Packs the stage with `npm pack` and extracts the tarball as an installed package of a new site.
 * @param {string} stage
 * @param {string} site An empty directory for the temporary site.
 * @returns {string} The installed package's directory.
 */
function installTarball(stage, site) {
  const packed = execFileSync('npm', ['pack', '--ignore-scripts', '--silent', '--pack-destination', site], {
    cwd: stage,
    encoding: 'utf8',
  });
  const tarball = join(site, packed.trim().split('\n').pop() ?? '');
  const packageDir = join(site, 'node_modules', ...PACKAGE_NAME.split('/'));
  mkdirSync(packageDir, { recursive: true });
  execFileSync('tar', ['-xzf', tarball, '-C', packageDir, '--strip-components=1']);
  return packageDir;
}

/**
 * Reads the arguments, runs the build, pack, and trace, and prints one line per target.
 * @param {string[]} argv The arguments after the script path.
 * @returns {number} The exit code: 0 when every target is shipped source, 1 otherwise.
 */
export function main(argv) {
  /** @type {string[]} */
  const ship = [];
  /** @type {ExportRef[]} */
  const refs = [];
  for (let i = 0; i < argv.length; i += 2) {
    const [flag, value] = [argv[i], argv[i + 1]];
    if (flag === '--ship' && value) ship.push(value.replace(/\/+$/, ''));
    else if (flag === '--export' && value) refs.push(parseExportRef(value));
    else throw new Error(`unknown argument "${flag}"; pass --ship <folder> and --export <subpath>:<name>`);
  }
  if (refs.length === 0) throw new Error('pass at least one --export <subpath>:<name>');

  const root = repoRoot(import.meta.url);
  for (const folder of ship) {
    if (!folder.startsWith('src/lib/') || !existsSync(join(root, folder))) {
      throw new Error(`--ship takes a folder under src/lib; ${folder} is not one`);
    }
  }
  const work = mkdtempSync(join(tmpdir(), 'cairn-shipped-source-'));
  try {
    const stage = join(work, 'stage');
    const site = join(work, 'site');
    mkdirSync(stage);
    mkdirSync(site);
    buildStage(root, stage, ship);
    const packageDir = installTarball(stage, site);
    const maps = readdirSync(join(packageDir, 'dist'), { recursive: true }).filter((f) => String(f).endsWith('.d.ts.map'));
    console.log(`installed ${PACKAGE_NAME} with ${maps.length} declaration maps in ${packageDir}`);
    let faults = 0;
    for (const trace of traceExports(site, PACKAGE_NAME, refs)) {
      for (const target of trace.targets) {
        console.log(`${trace.subpath} ${trace.name} -> ${relative(packageDir, target)}`);
      }
      for (const fault of trace.faults) console.error(`${trace.subpath} ${trace.name}: ${fault}`);
      faults += trace.faults.length;
    }
    return faults === 0 ? 0 : 1;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(/** @type {Error} */ (error).message);
    process.exitCode = 1;
  }
}
