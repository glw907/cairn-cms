// cairn-cms: the starter sets the installed package holds, one folder per kind of site under `sets/`.
// `siteFiles` reads no file, so its caller lists a set's paths with this module.
import { readdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { resolveSourceRoot } from '../../guidance/install.js';

/**
 * Lists the files of a kind's starter set.
 * @param kind - the site record's kind
 * @returns each file's path inside the package, sorted, or none when the kind has no set
 */
export async function readSetPaths(kind: string): Promise<string[]> {
  const root = resolveSourceRoot('.');
  try {
    const entries = await readdir(join(root, 'sets', kind), { recursive: true, withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile())
      .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
      .sort();
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }
}
