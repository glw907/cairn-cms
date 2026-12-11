// cairn-cms: the view import check. A theme's views under `src/lib/themes` ship in the package, and a
// site that copies one to change it rewrites each relative import to the package path that publishes
// the same file. So every relative import in a view must resolve to a library file that some
// `exports` target publishes; the list of those paths is the theme contract. The check fails on a
// relative import that names no library file, and on one whose file no export publishes.
// Wired as `npm run check:view-imports`.
//
// Interface:
//   node scripts/checks/check-view-imports.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, runCheck } from './shared.mjs';
import { exportLeaves, matchPattern } from './export-patterns.mjs';
import { importPaths, resolveImport, scriptText } from './check-layers.mjs';

/** The library the views import from, relative to the repo root. */
const LIBRARY = 'src/lib';

/** The views' folder, relative to the library. */
const VIEWS = 'themes';

/** The extensions of a file the check reads as a script. */
const SCRIPT = /\.(ts|js|svelte)$/;

/**
 * The parts of `package.json` the check reads.
 * @typedef {{ name: string, exports?: Record<string, unknown> }} PackageJson
 */

/**
 * List every file under a directory, as paths relative to it with `/` separators.
 * @param {string} dir - The directory to walk.
 * @returns {string[]} The files, sorted.
 */
function listFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
}

/**
 * Whether an `exports` target publishes a library file. The package step writes a `.ts` file to
 * `dist` as `.js` and copies every other file as it is, so the file's built path is matched against
 * each target, a wildcard target included.
 * @param {PackageJson} pkg - The package manifest.
 * @param {string} file - The library file, relative to the library.
 * @returns {boolean}
 */
export function isPublished(pkg, file) {
  const built = `./dist/${file.replace(/\.ts$/, '.js')}`;
  return Object.values(pkg.exports ?? {})
    .flatMap(exportLeaves)
    .some((target) => matchPattern(target, built) !== null);
}

/**
 * Check every view's relative imports against the published paths.
 * @param {object} options - What the check reads.
 * @param {string} options.libDir - The library's absolute path.
 * @param {PackageJson} options.pkg - The package manifest.
 * @returns {string[]} One line per problem; none is a pass.
 */
export function checkViewImports({ libDir, pkg }) {
  /** @type {string[]} */
  const problems = [];
  const views = listFiles(join(libDir, VIEWS))
    .filter((path) => SCRIPT.test(path))
    .map((path) => `${VIEWS}/${path}`);
  for (const from of views) {
    const specs = importPaths(scriptText(from, readFileSync(join(libDir, from), 'utf8')));
    for (const spec of specs.filter((s) => s.startsWith('./') || s.startsWith('../'))) {
      const to = resolveImport({ libDir, from, spec, pkg });
      if (to === null) problems.push(`${from} imports ${spec}, which names no library file`);
      else if (!isPublished(pkg, to)) problems.push(`${from} imports ${spec}, and no export publishes ${to}`);
    }
  }
  return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCheck('check-view-imports', () =>
    checkViewImports({
      libDir: join(ROOT, LIBRARY),
      pkg: JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')),
    }),
  );
}
