// cairn-cms: the files cairn once wrote into a site that the installed version no longer writes.
// `cairn update` deletes them, except where a page still draws a copy the site took over, and
// `cairn give-back` deletes those when the copy goes. Both read the same three facts here.
import { readFile } from 'node:fs/promises';
import { join, posix } from 'node:path';
import type { StockIndex } from './stock-index.js';

/**
 * The indexed paths that a version no longer writes, whether or not each file is still there.
 * @param index - the index the command works from
 * @param written - every file the version writes for the site
 */
export function droppedPaths(index: StockIndex, written: readonly { readonly path: string }[]): string[] {
  const listed = new Set(written.map((file) => file.path));
  // A path that climbs out of the site can only come from a hand-edited index.
  return Object.keys(index.files).filter((path) => !listed.has(path) && !posix.normalize(path).startsWith('..'));
}

/**
 * The taken-over views and parts whose copy a file imports. The file's own text says so, since the
 * running version may no longer write the route itself.
 */
export async function importedPages(root: string, index: StockIndex, path: string): Promise<string[]> {
  const names = Object.keys(index.takenOver);
  if (names.length === 0) return [];
  const text = await readFile(join(root, path), 'utf8').catch(() => '');
  return names.filter((name) => text.includes(`#theme/${name}.svelte`));
}

/**
 * Whether two files belong to one route. A page and its load type-check only as a pair, so a
 * dropped route's files stay or go together.
 */
export function isSameRoute(path: string, other: string): boolean {
  return path.startsWith('src/routes/') && posix.dirname(path) === posix.dirname(other);
}
