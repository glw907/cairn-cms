// Writes a site's shells, the route files `shellFor` owns, from the site's `cairn-site.json`. It
// imports the built package, so run `npm run package` first. With `--check` it writes nothing and
// exits 1 when any shell differs from what `shellFor` writes, naming each one, so a hand edit to a
// shell fails.
//
// Interface:
//   node scripts/build/write-shells.mjs <site> [--check]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/**
 * The shells that differ from what `shellFor` writes, writing each one unless asked only to check.
 * @param {object} options - What the run reads.
 * @param {string} options.site - The site's root folder.
 * @param {boolean} options.check - Whether to compare only, writing nothing.
 * @param {readonly string[]} options.paths - Every shell's path from the site's root.
 * @param {(path: string) => string} options.text - The text `shellFor` writes for a path.
 * @returns {string[]} The paths that differed before the run, missing files included.
 */
export function writeShells({ site, check, paths, text }) {
  /** @type {string[]} */
  const differing = [];
  for (const path of paths) {
    const file = join(site, path);
    const want = text(path);
    let have;
    try {
      have = readFileSync(file, 'utf8');
    } catch {
      have = undefined;
    }
    if (have === want) continue;
    differing.push(path);
    if (!check) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, want);
    }
  }
  return differing;
}

/** Read the arguments, the site's record, and the built package, then write or check the shells. */
async function main() {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const sites = args.filter((arg) => arg !== '--check');
  if (sites.length !== 1) {
    console.error('usage: node scripts/build/write-shells.mjs <site> [--check]');
    process.exit(2);
  }
  const site = resolve(sites[0]);
  const dist = resolve(dirname(fileURLToPath(import.meta.url)), '../../dist');
  const { readSiteRecord } = await import(pathToFileURL(join(dist, 'site/record.js')).href);
  const { SHELL_PATHS, shellFor } = await import(pathToFileURL(join(dist, 'scaffold/shell.js')).href);
  const read = readSiteRecord(site);
  if (read === undefined || 'problem' in read) {
    console.error(`write-shells: ${read === undefined ? `no cairn-site.json in ${site}` : read.problem}`);
    process.exit(2);
  }
  const differing = writeShells({
    site,
    check,
    paths: SHELL_PATHS,
    text: (/** @type {string} */ path) => shellFor(path, read.record),
  });
  for (const path of differing) console.log(`${check ? 'differs' : 'wrote'}: ${path}`);
  if (check && differing.length > 0) process.exit(1);
  if (!check) console.log(`write-shells: ${differing.length} of ${SHELL_PATHS.length} shells written`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
