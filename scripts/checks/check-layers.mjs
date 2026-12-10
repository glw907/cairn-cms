// cairn-cms: the layer order check. `layers.json` lists the folders and root scripts of the library
// in dependency order under `rows`, and the files that may import from anywhere under `entries`. A
// file imports only from its own row and the rows above it, and nothing imports an entry. The check
// reads every import form (static, re-export, `import()` call or type, JSDoc `import()` type) in each
// `.ts`, `.js`, and `.svelte` script, resolves relative, `$lib`, and package-name paths
// to a library file, and fails on each upward import or entry import that `exceptions` doesn't list.
// It also fails on an exception no import needs, so the list only shrinks, and on a folder or root
// script with no row. A missing `exceptions` key means none. The `virtual` map names, for each virtual
// module id, the one library file that may import it, and the check fails on any other importer.
// Wired as `npm run check:layers`.
//
// Interface:
//   node scripts/checks/check-layers.mjs
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { ROOT, runCheck } from './shared.mjs';

/** The order file, relative to the repo root. */
const LAYERS_PATH = 'scripts/checks/layers.json';

/** The library the check reads, relative to the repo root. */
const LIBRARY = 'src/lib';

/** The extensions of a file the check reads as a script. */
const SCRIPT = /\.(ts|js|svelte)$/;

/**
 * One allowed upward import, as two paths relative to the library.
 * @typedef {{ from: string, to: string }} LayerException
 */

/**
 * The order file.
 * @typedef {object} Layers
 * @property {Record<string, LayerException[]>} [exceptions] - The upward imports allowed today, grouped by the task that clears them.
 * @property {string[]} rows - Folders and root scripts, top row first; a row imports only from itself and the rows above it.
 * @property {string[]} entries - Folders and root scripts that import from anywhere and that nothing imports.
 * @property {Record<string, string>} [virtual] - Each virtual module id, and the one file, relative to the library, that may import it.
 */

/**
 * The parts of `package.json` the check reads to resolve a package-name import.
 * @typedef {{ name: string, exports?: Record<string, unknown> }} PackageJson
 */

/**
 * List every file under a directory, as paths relative to it with `/` separators.
 * @param {string} dir - The directory to walk.
 * @returns {string[]} The files, sorted.
 */
function listFiles(dir) {
  /** @type {string[]} */
  const out = [];
  const walk = (/** @type {string} */ at) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const path = join(at, entry.name);
      if (entry.isDirectory()) walk(path);
      else out.push(relative(dir, path).split(sep).join('/'));
    }
  };
  walk(dir);
  return out.sort();
}

/**
 * The script text of a file: the whole file, or each `<script>` block of a component.
 * @param {string} path - The file's path.
 * @param {string} text - Its contents.
 * @returns {string} The text the preprocessor reads.
 */
export function scriptText(path, text) {
  if (!path.endsWith('.svelte')) return text;
  return [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
}

/**
 * Every module path a script names in an import, a re-export, or an `import()` call or type,
 * including an `import()` type in a JSDoc comment. A path inside a string or a plain comment is no
 * import. The preprocessor skips `export * as ns from` and JSDoc, so a syntax-tree pass adds each
 * export declaration's path and each `import()` type's path.
 * @param {string} text - The script text.
 * @returns {string[]} The paths, each once, in the order first found.
 */
export function importPaths(text) {
  const paths = new Set(ts.preProcessFile(text, true, true).importedFiles.map((file) => file.fileName));
  const source = ts.createSourceFile('script.ts', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const visit = (/** @type {ts.Node} */ node) => {
    if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      paths.add(node.moduleSpecifier.text);
    }
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
      paths.add(node.argument.literal.text);
    }
    for (const doc of /** @type {{ jsDoc?: ts.Node[] }} */ (node).jsDoc ?? []) visit(doc);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return [...paths];
}

/**
 * The layer a library path sits in: its top folder, or the file itself at the root.
 * @param {string} path - A path relative to the library.
 * @returns {string} The folder or root file name.
 */
export function layerOf(path) {
  const slash = path.indexOf('/');
  return slash === -1 ? path : path.slice(0, slash);
}

/**
 * The built file a package subpath points at, read from `exports`.
 * @param {PackageJson} pkg - The package manifest.
 * @param {string} subpath - `.` or `./<name>`.
 * @returns {string | null} The target path, or null when the subpath has none.
 */
function exportTarget(pkg, subpath) {
  const exportsMap = pkg.exports ?? {};
  let target = exportsMap[subpath];
  let tail = '';
  if (target === undefined) {
    // A wildcard key such as `./stock/*` matches a subpath under its prefix, and the `*` in its
    // target takes the matched tail.
    const key = Object.keys(exportsMap).find((k) => {
      const [before, after] = k.split('*');
      return after !== undefined && subpath.length > before.length + after.length && subpath.startsWith(before) && subpath.endsWith(after);
    });
    if (key === undefined) return null;
    const [before, after] = key.split('*');
    tail = subpath.slice(before.length, subpath.length - after.length);
    target = exportsMap[key];
  }
  let pick = target;
  if (target && typeof target === 'object') {
    const conditions = /** @type {Record<string, unknown>} */ (target);
    pick = conditions.default ?? conditions.svelte ?? Object.values(conditions).find((v) => typeof v === 'string');
  }
  return typeof pick === 'string' ? pick.replace('*', tail) : null;
}

/**
 * Resolve an import path to a file under the library.
 * @param {object} options - What the resolution needs.
 * @param {string} options.libDir - The library's absolute path.
 * @param {string} options.from - The importing file, relative to the library.
 * @param {string} options.spec - The module path as written.
 * @param {PackageJson} options.pkg - The package manifest, for a package-name path.
 * @returns {string | null} The file relative to the library, or null for a path that names no library file.
 */
export function resolveImport({ libDir, from, spec, pkg }) {
  /** @type {string | null} */
  let base = null;
  if (spec.startsWith('./') || spec.startsWith('../')) {
    base = resolve(libDir, dirname(from), spec);
  } else if (spec === '$lib' || spec.startsWith('$lib/')) {
    base = join(libDir, spec.slice('$lib'.length));
  } else if (spec === pkg.name || spec.startsWith(`${pkg.name}/`)) {
    const target = exportTarget(pkg, `.${spec.slice(pkg.name.length)}`);
    if (!target?.startsWith('./dist/')) return null;
    base = join(libDir, target.slice('./dist/'.length));
  }
  if (base === null) return null;
  const stem = base.replace(/\.js$/, '');
  const candidates = [base, `${stem}.ts`, `${stem}.svelte`, join(base, 'index.ts'), join(base, 'index.js')];
  const found = candidates.find((path) => existsSync(path) && statSync(path).isFile());
  if (!found) return null;
  const rel = relative(libDir, found);
  if (rel.startsWith('..')) return null;
  return rel.split(sep).join('/');
}

/**
 * Check the library against the order file.
 * @param {object} options - What the check reads.
 * @param {string} options.libDir - The library's absolute path.
 * @param {Layers} options.layers - The order file's contents.
 * @param {PackageJson} options.pkg - The package manifest.
 * @returns {string[]} One line per problem; none is a pass.
 */
export function checkLayers({ libDir, layers, pkg }) {
  const rank = new Map(layers.rows.map((row, index) => [row, index]));
  const entries = new Set(layers.entries);
  const virtualReaders = new Map(Object.entries(layers.virtual ?? {}));
  const allowed = new Map(
    Object.values(layers.exceptions ?? {})
      .flat()
      .map((pair) => [`${pair.from} -> ${pair.to}`, false]),
  );
  /** @type {string[]} */
  const problems = [];
  const unplaced = new Set();
  const seen = new Set();

  for (const from of listFiles(libDir).filter((path) => SCRIPT.test(path))) {
    const layer = layerOf(from);
    const specs = importPaths(scriptText(from, readFileSync(join(libDir, from), 'utf8')));
    // The virtual-module rule holds for every file, an entry or an unplaced one included.
    for (const spec of specs) {
      const reader = virtualReaders.get(spec);
      if (reader !== undefined && from !== reader) problems.push(`${from} imports ${spec}; only ${reader} may`);
    }
    if (entries.has(layer)) continue;
    if (!rank.has(layer)) {
      unplaced.add(layer);
      continue;
    }
    for (const spec of specs) {
      if (virtualReaders.has(spec)) continue;
      const to = resolveImport({ libDir, from, spec, pkg });
      if (to === null) continue;
      const target = layerOf(to);
      if (target === layer) continue;
      const isEntry = entries.has(target);
      const targetRank = rank.get(target);
      if (!isEntry && (targetRank === undefined || targetRank < /** @type {number} */ (rank.get(layer)))) continue;
      const pair = `${from} -> ${to}`;
      if (allowed.has(pair)) {
        allowed.set(pair, true);
        continue;
      }
      if (seen.has(pair)) continue;
      seen.add(pair);
      problems.push(`upward import ${pair}`);
    }
  }
  for (const layer of [...unplaced].sort()) problems.push(`no row for ${layer}`);
  for (const [pair, used] of allowed) if (!used) problems.push(`exception no import needs: ${pair}`);
  return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCheck('check-layers', () =>
    checkLayers({
      libDir: join(ROOT, LIBRARY),
      layers: JSON.parse(readFileSync(join(ROOT, LAYERS_PATH), 'utf8')),
      pkg: JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')),
    }),
  );
}
