// cairn-cms: the throwaway showcase copy the theme-fixture harness builds and the public-scope gate
// audits, and the throwaway made site the theme viewer and the catalog demo build. The copy sits at the repository root, in a gitignored `.cairn-theme-fixture-<pid>/`
// directory, so a `../src/lib/public` path from it reaches the engine's public component root the
// way the showcase's `../../src/lib/public` does. Its node_modules is a symlink to the showcase's
// own, so the engine and daisyUI resolve to the working build without a second install.
//
// A copy is removed when its process exits, failure and signals included, and any copy left by a
// process that no longer runs is deleted before a new one is made.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { writeMadeSite } from './made-site.mjs';

/** The directory-name prefix every copy carries, matched by `.gitignore`. */
export const COPY_PREFIX = '.cairn-theme-fixture-';

/** The showcase's top-level entries a copy leaves behind: installs, build outputs, and its e2e tree. */
const SKIPPED = new Set(['node_modules', '.svelte-kit', '.cairn', '.cloudflare', '.wrangler', '.claude', 'e2e', 'test-results']);

/** Copies made by this process, removed on exit. @type {string[]} */
const made = [];
let hooked = false;

/**
 * Whether a process with this id is running.
 * @param {number} pid
 * @returns {boolean}
 */
function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return /** @type {NodeJS.ErrnoException} */ (err).code === 'EPERM';
  }
}

/**
 * Delete every copy under `root` whose owning process no longer runs, and this process's own.
 * @param {string} root
 * @returns {string[]} the directories removed
 */
export function removeStaleCopies(root) {
  const removed = [];
  for (const name of readdirSync(root)) {
    if (!name.startsWith(COPY_PREFIX)) continue;
    const pid = Number(name.slice(COPY_PREFIX.length));
    if (pid !== process.pid && Number.isInteger(pid) && isAlive(pid)) continue;
    rmSync(join(root, name), { recursive: true, force: true });
    removed.push(name);
  }
  return removed;
}

/** Remove every copy this process made. */
function removeMade() {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
}

/** Register the exit and signal hooks once. */
function hook() {
  if (hooked) return;
  hooked = true;
  process.on('exit', removeMade);
  for (const signal of /** @type {const} */ (['SIGINT', 'SIGTERM', 'SIGHUP'])) {
    process.on(signal, () => process.exit(1));
  }
}

/**
 * Claim this process's copy directory, after clearing stale copies, and register it for removal
 * on exit.
 * @param {string} root the repository root
 * @returns {{ dir: string, remove: () => void }} the directory, not yet created, and its remover
 */
function registerCopy(root) {
  hook();
  removeStaleCopies(root);
  const dir = join(root, `${COPY_PREFIX}${process.pid}`);
  made.push(dir);
  return {
    dir,
    remove: () => {
      rmSync(dir, { recursive: true, force: true });
      made.splice(made.indexOf(dir), 1);
    },
  };
}

/**
 * Make a copy of the showcase, its shells drawing Waymark from the package, with a stylesheet in
 * place of its entry sheet when one is given.
 * @param {object} options
 * @param {string} options.root the repository root
 * @param {string} [options.themeFile] a stylesheet copied over `src/theme/theme.css`
 * @returns {{ dir: string, remove: () => void }} the copy's directory, and a function that removes it
 */
export function makeShowcaseCopy({ root, themeFile }) {
  const copy = registerCopy(root);
  const showcase = resolve(root, 'examples/showcase');
  const { dir } = copy;
  mkdirSync(dir, { recursive: true });
  cpSync(showcase, dir, {
    recursive: true,
    filter: (source) => {
      const rel = source.slice(showcase.length + 1);
      return rel === '' || !SKIPPED.has(rel.split('/')[0]);
    },
  });
  symlinkSync(join(showcase, 'node_modules'), join(dir, 'node_modules'), 'dir');
  if (themeFile) {
    if (!existsSync(themeFile)) throw new Error(`theme stylesheet not found: ${themeFile}`);
    cpSync(resolve(themeFile), join(dir, 'src/theme/theme.css'));
  }
  return copy;
}

/**
 * Make a site as `write-site --new` writes it, with the given content, in a copy directory at the
 * repository root that shares the showcase copy's cleanup. Its node_modules is a symlink to the
 * showcase's, so the engine resolves to the working build.
 * @param {object} options
 * @param {string} options.root the repository root
 * @param {string[]} [options.contentDirs] folders each holding `src/content` and `static`, copied
 *   in order; the demo content when omitted
 * @returns {{ dir: string, remove: () => void }} the site's directory, and a function that removes it
 */
export function makeMadeSiteCopy({ root, contentDirs }) {
  const copy = registerCopy(root);
  writeMadeSite({ site: copy.dir, root, contentDirs });
  symlinkSync(join(root, 'examples/showcase/node_modules'), join(copy.dir, 'node_modules'), 'dir');
  return copy;
}
