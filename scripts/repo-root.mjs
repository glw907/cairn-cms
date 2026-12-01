// cairn-cms: the scripts/ tree's repo-root resolver. It walks up from the calling module to the
// package.json named @glw907/cairn-cms, so a script at any depth under the repo gets the same root
// and no caller counts its own levels. Every check script under scripts/checks takes its root
// through scripts/checks/shared.mjs.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE_NAME = '@glw907/cairn-cms';

/**
 * The repo root above a module, found from its `import.meta.url` by the engine's package.json.
 * Throws when no ancestor directory holds that package.json.
 * @param {string} moduleUrl
 * @returns {string}
 */
export function repoRoot(moduleUrl) {
  let dir = dirname(fileURLToPath(moduleUrl));
  for (;;) {
    if (packageName(join(dir, 'package.json')) === PACKAGE_NAME) return dir;
    const parent = dirname(dir);
    if (parent === dir) throw new Error(`no ${PACKAGE_NAME} package.json above ${fileURLToPath(moduleUrl)}`);
    dir = parent;
  }
}

/**
 * The `name` field of the package.json at `file`, or undefined when the file is missing or unreadable.
 * @param {string} file
 * @returns {string | undefined}
 */
function packageName(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8')).name;
  } catch {
    return undefined;
  }
}
