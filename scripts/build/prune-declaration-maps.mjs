// Keeps the declaration maps only under the folders whose source the package ships.
//
// `tsconfig.json` sets `declarationMap`, so svelte-package writes a `.d.ts.map` beside every
// declaration. A map is useful only when the source it names ships too, and the tarball carries the
// source of `src/lib/{stock,features,themes}` alone: those are the modules a site's route file
// re-exports, and a developer's go-to-definition should land on their source. Every other map would
// point at a file the tarball lacks, so this step deletes it and the `sourceMappingURL` line of its
// declaration. `check:package` refuses a packed map outside the kept folders.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { repoRoot } from '../repo-root.mjs';

/** The `dist` folders whose maps stay, because the package ships their source. */
export const KEPT_MAP_FOLDERS = ['stock', 'features', 'themes'];

/** The trailing comment that links a declaration to its map. */
const MAP_COMMENT = /\n?\/\/# sourceMappingURL=[^\n]*\.d\.ts\.map\s*$/;

/**
 * Whether a map at this `dist`-relative path stays.
 * @param {string} distPath - A path relative to `dist`, with `/` separators.
 * @returns {boolean}
 */
export function keepsMap(distPath) {
  return KEPT_MAP_FOLDERS.some((folder) => distPath.startsWith(`${folder}/`));
}

/**
 * Every file under a directory, as absolute paths.
 * @param {string} dir
 * @returns {string[]}
 */
function filesUnder(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

/**
 * Delete each declaration map outside the kept folders, and its declaration's map comment.
 * @param {string} distDir - The built package folder.
 * @returns {{ kept: number, pruned: number }}
 */
export function pruneDeclarationMaps(distDir) {
  let kept = 0;
  let pruned = 0;
  for (const file of filesUnder(distDir).filter((path) => path.endsWith('.d.ts.map'))) {
    if (keepsMap(relative(distDir, file).split(sep).join('/'))) {
      kept += 1;
      continue;
    }
    rmSync(file);
    pruned += 1;
    const declaration = file.slice(0, -'.map'.length);
    if (existsSync(declaration)) {
      const text = readFileSync(declaration, 'utf8');
      const stripped = text.replace(MAP_COMMENT, '\n');
      if (stripped !== text) writeFileSync(declaration, stripped);
    }
  }
  return { kept, pruned };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { kept, pruned } = pruneDeclarationMaps(join(repoRoot(import.meta.url), 'dist'));
  console.log(`prune-declaration-maps: kept ${kept}, pruned ${pruned}`);
}
