// cairn-cms: proves that a declaration map leads a reader from the installed package to readable
// source that the tarball ships. It has two modes.
//
// The check, which `npm run check:shipped-source` runs over a built `dist`, packs the real tarball
// and installs it into a copy of the showcase. It follows every `./stock/*` and `./themes/*` module
// from its installed `.d.ts` through the `.d.ts.map` beside it, then builds and prerenders the copy
// against the installed package and prints how many pages it wrote. It exits 1 when a map names a
// `.d.ts` file or a file the tarball lacks, or when the build fails.
//
//   node scripts/build/shipped-source.mjs --check
//
// The probe traces named exports of folders the package doesn't ship yet. It builds `dist` the way
// the package step does, with declaration maps on, packs a tarball that also ships the named source
// folders, and extracts it into a temporary site.
//
//   node scripts/build/shipped-source.mjs --ship src/lib/delivery --ship src/lib/public \
//     --export ./delivery:createSiteResolver --export ./public:CairnHead
//
// The probe builds in a staged copy of the package root so the repo's tsconfig.json, package.json,
// and dist stay as they are. A map's `sources` are relative to where the source sat at build time,
// so the stage keeps `dist` beside `src` as a real build does.
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import ts from 'typescript';
import { loadDts } from '../checks/dts-exports.mjs';
import { exportLeaves, matchPattern } from '../checks/export-patterns.mjs';
import { makeShowcaseCopy } from '../lab/theme-fixture-copy.mjs';
import { repoRoot } from '../repo-root.mjs';

const PACKAGE_NAME = '@glw907/cairn-cms';

/** The `exports` keys whose modules a site's route files re-export, so their maps must reach source. */
export const SOURCE_KEYS = ['./stock/*', './themes/*'];

/** A declaration file whose map points here has led the reader to more types, not to source. */
const DECLARATION_FILE = /\.d\.[cm]?ts$/;

/**
 * @typedef {{ subpath: string, name: string }} ExportRef
 * @typedef {{ subpath: string, name: string, declarations: string[], targets: string[], faults: string[] }} ExportTrace
 * @typedef {{ subpath: string, declaration: string }} ShippedModule
 * @typedef {{ subpath: string, targets: string[], faults: string[] }} ModuleTrace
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
function mapSources(declarationFile) {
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
 * The directory a package installs to under a site.
 * @param {string} siteDir
 * @param {string} packageName
 * @returns {string}
 */
function installedDir(siteDir, packageName) {
  return join(siteDir, 'node_modules', ...packageName.split('/'));
}

/**
 * Says what is wrong with one source a declaration map names, or returns undefined for shipped
 * source.
 * @param {string} declaration The declaration file whose map names the source.
 * @param {string} source The absolute path the map names.
 * @param {string} packageDir The installed package's directory.
 * @returns {string | undefined}
 */
function faultFor(declaration, source, packageDir) {
  const inside = relative(packageDir, source);
  if (inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
    return `the map for ${declaration} names ${source}, outside the installed package`;
  }
  if (DECLARATION_FILE.test(source))
    return `the map for ${declaration} names ${inside}, a declaration file, not source`;
  if (!existsSync(source)) return `the map for ${declaration} names ${inside}, which the tarball lacks`;
  return undefined;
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
  const packageDir = installedDir(siteDir, packageName);
  const probeFile = join(siteDir, 'shipped-source-probe.ts');
  const specifier = (/** @type {string} */ subpath) =>
    subpath === '.' ? packageName : `${packageName}/${subpath.slice(2)}`;
  writeFileSync(
    probeFile,
    refs.map((ref, i) => `import { ${ref.name} as export${i} } from '${specifier(ref.subpath)}';\n`).join(''),
  );
  const { checker, source: probe } = loadDts(probeFile);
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
        const fault = faultFor(declaration, source, packageDir);
        if (fault) trace.faults.push(fault);
      }
    }
    return trace;
  });
}

/**
 * Lists the modules an installed package publishes under each wildcard key in `keys`, by matching
 * the key's `types` target against the files the package holds. A key the package doesn't publish
 * lists nothing, so a package with no `./themes/*` yet passes.
 * @param {string} packageDir The installed package's directory.
 * @param {string[]} [keys] The `exports` keys to expand.
 * @returns {ShippedModule[]} One entry per module, sorted by subpath.
 */
export function wildcardModules(packageDir, keys = SOURCE_KEYS) {
  const manifest = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'));
  /** @type {ShippedModule[]} */
  const modules = [];
  for (const key of keys) {
    const value = manifest.exports?.[key];
    if (value === undefined) continue;
    const types = typeof value === 'object' && value !== null ? exportLeaves(value.types) : [];
    if (types.length !== 1) throw new Error(`exports["${key}"] needs one \`types\` target`);
    // Only the folder above the `*` is listed: the package root also holds a `node_modules`, which
    // in an installed copy can be a link to a whole dependency tree.
    const folder = dirname(types[0].split('*')[0] + 'x');
    if (!existsSync(join(packageDir, folder))) continue;
    const files = readdirSync(join(packageDir, folder), { recursive: true }).map(
      (file) => `${folder}/${String(file).split(sep).join('/')}`,
    );
    for (const file of files) {
      const tail = matchPattern(types[0], file);
      if (tail === null) continue;
      modules.push({ subpath: key.replace('*', tail), declaration: join(packageDir, file) });
    }
  }
  return modules.sort((a, b) => a.subpath.localeCompare(b.subpath));
}

/**
 * Follows each module's declaration map to the source it names, and says what is wrong with each
 * source that isn't shipped source.
 * @param {string} packageDir The installed package's directory.
 * @param {ShippedModule[]} modules
 * @returns {ModuleTrace[]}
 */
export function traceModules(packageDir, modules) {
  return modules.map(({ subpath, declaration }) => {
    /** @type {ModuleTrace} */
    const trace = { subpath, targets: [], faults: [] };
    let sources;
    try {
      sources = mapSources(declaration);
    } catch (error) {
      trace.faults.push(/** @type {Error} */ (error).message);
      return trace;
    }
    if (sources.length === 0) trace.faults.push(`the map for ${declaration} names no source`);
    for (const source of sources) {
      trace.targets.push(source);
      const fault = faultFor(declaration, source, packageDir);
      if (fault) trace.faults.push(fault);
    }
    return trace;
  });
}

/**
 * Counts the pages a SvelteKit build prerendered, the `.html` files under its prerendered output.
 * @param {string} siteDir The built site.
 * @returns {number}
 */
function prerenderedPages(siteDir) {
  const pages = join(siteDir, '.svelte-kit', 'output', 'prerendered', 'pages');
  if (!existsSync(pages)) return 0;
  return readdirSync(pages, { recursive: true }).filter((file) => String(file).endsWith('.html')).length;
}

/**
 * Gives a showcase copy a `node_modules` of its own: a link to each of the showcase's installed
 * packages, apart from the engine, which comes from the tarball. The extracted engine resolves its
 * dependencies through a link to the repo's `node_modules`, as a `file:` install of the repo does.
 * @param {string} root The repo root.
 * @param {string} siteDir The showcase copy.
 * @param {string} tarball The packed engine.
 * @returns {string} The installed engine's directory.
 */
function installIntoCopy(root, siteDir, tarball) {
  const showcaseModules = join(root, 'examples', 'showcase', 'node_modules');
  const modules = join(siteDir, 'node_modules');
  rmSync(modules, { recursive: true, force: true });
  mkdirSync(join(modules, '@glw907'), { recursive: true });
  for (const name of readdirSync(showcaseModules)) {
    if (name !== '@glw907') symlinkSync(join(showcaseModules, name), join(modules, name));
  }
  for (const name of readdirSync(join(showcaseModules, '@glw907'))) {
    if (name !== 'cairn-cms') symlinkSync(join(showcaseModules, '@glw907', name), join(modules, '@glw907', name));
  }
  const packageDir = installedDir(siteDir, PACKAGE_NAME);
  mkdirSync(packageDir);
  execFileSync('tar', ['-xzf', tarball, '-C', packageDir, '--strip-components=1']);
  symlinkSync(join(root, 'node_modules'), join(packageDir, 'node_modules'), 'dir');
  return packageDir;
}

/**
 * Packs the repo's built package, installs the tarball into a copy of the showcase, traces every
 * stock and theme module's map, and builds and prerenders the copy.
 * @param {string} root The repo root.
 * @returns {number} The exit code: 0 when every target is shipped source and the build prerendered
 *   at least one page, 1 otherwise.
 */
function check(root) {
  if (!existsSync(join(root, 'dist', 'index.js'))) throw new Error('no dist: run `npm run package` first');
  const work = mkdtempSync(join(tmpdir(), 'cairn-shipped-source-'));
  const copy = makeShowcaseCopy({ root });
  try {
    const packed = execFileSync('npm', ['pack', '--ignore-scripts', '--silent', '--pack-destination', work], {
      cwd: root,
      encoding: 'utf8',
    });
    const tarball = join(work, packed.trim().split('\n').pop() ?? '');
    const packageDir = installIntoCopy(root, copy.dir, tarball);

    let faults = 0;
    const modules = wildcardModules(packageDir);
    if (modules.length === 0) {
      console.error(`shipped-source: the tarball publishes no module under ${SOURCE_KEYS.join(' or ')}`);
      faults += 1;
    }
    for (const trace of traceModules(packageDir, modules)) {
      for (const target of trace.targets) console.log(`${trace.subpath} -> ${relative(packageDir, target)}`);
      for (const fault of trace.faults) console.error(`${trace.subpath}: ${fault}`);
      faults += trace.faults.length;
    }

    // A copy whose engine resolved to the repo would prove nothing about the tarball.
    const resolved = realpathSync(installedDir(copy.dir, PACKAGE_NAME));
    if (resolved !== realpathSync(packageDir)) throw new Error(`the copy's engine resolves to ${resolved}`);
    const env = { ...process.env, WRANGLER_SEND_METRICS: 'false' };
    const node = (/** @type {string} */ script, /** @type {string[]} */ args) =>
      execFileSync(process.execPath, [join(copy.dir, 'node_modules', script), ...args], {
        cwd: copy.dir,
        env,
        stdio: ['ignore', 'inherit', 'inherit'],
      });
    node('@tailwindcss/cli/dist/index.mjs', ['-i', 'src/admin.css', '-o', '.cairn/admin.css']);
    node('vite/bin/vite.js', ['build', '--logLevel', 'warn']);
    const pages = prerenderedPages(copy.dir);
    console.log(`shipped-source: prerendered ${pages} pages from the installed tarball`);
    if (pages === 0) faults += 1;
    return faults === 0 ? 0 : 1;
  } finally {
    copy.remove();
    rmSync(work, { recursive: true, force: true });
  }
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
  const copies = [
    'src/lib',
    'src/types',
    'svelte.config.js',
    'tsconfig.json',
    'scripts/repo-root.mjs',
    'scripts/build/transpile-dist-svelte.mjs',
  ];
  for (const path of copies) cpSync(join(root, path), join(stage, path), { recursive: true });
  symlinkSync(join(root, 'node_modules'), join(stage, 'node_modules'), 'dir');
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  delete manifest.scripts;
  manifest.files = ['dist', ...ship];
  writeFileSync(join(stage, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(
    join(stage, 'tsconfig.declaration-map.json'),
    `${JSON.stringify({ extends: './tsconfig.json', compilerOptions: { declarationMap: true } }, null, 2)}\n`,
  );
  const run = (/** @type {string} */ file, /** @type {string[]} */ args) =>
    execFileSync(file, args, {
      cwd: stage,
      stdio: ['ignore', 'inherit', 'inherit'],
    });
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
  const packageDir = installedDir(site, PACKAGE_NAME);
  mkdirSync(packageDir, { recursive: true });
  execFileSync('tar', ['-xzf', tarball, '-C', packageDir, '--strip-components=1']);
  return packageDir;
}

/**
 * Reads the arguments and runs the check, or the probe's build, pack, and trace, printing one line
 * per target.
 * @param {string[]} argv The arguments after the script path.
 * @returns {number} The exit code: 0 when every target is shipped source, 1 otherwise.
 */
function main(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      check: { type: 'boolean' },
      ship: { type: 'string', multiple: true },
      export: { type: 'string', multiple: true },
    },
  });
  if (values.check) return check(repoRoot(import.meta.url));
  const ship = (values.ship ?? []).map((folder) => folder.replace(/\/+$/, ''));
  const refs = (values.export ?? []).map(parseExportRef);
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
    const maps = readdirSync(join(packageDir, 'dist'), {
      recursive: true,
    }).filter((f) => String(f).endsWith('.d.ts.map'));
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
