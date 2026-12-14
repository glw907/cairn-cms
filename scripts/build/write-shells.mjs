// Writes a site's shells, the route and theme files `shellFor` owns, from the site's `cairn-site.json`. It
// imports the built package, so run `npm run package` first. With `--check` it writes nothing and
// exits 1 when any shell differs from what `shellFor` writes, naming each one, so a hand edit to a
// shell fails. With `--theme <id>` it first sets the record's `theme` key, so a site changes theme
// by this one command.
//
// Interface:
//   node scripts/build/write-shells.mjs <site> [--check] [--theme <id>]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { repoRoot } from '../repo-root.mjs';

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
    if (existsSync(file) && readFileSync(file, 'utf8') === want) continue;
    differing.push(path);
    if (!check) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, want);
    }
  }
  return differing;
}

/**
 * Set a site's `theme` key in its `cairn-site.json`, leaving the file alone when it already names
 * the theme. The record check refuses a theme the package lacks when the shells are written next.
 * @param {string} site - The site's root folder.
 * @param {string} id - The theme's id.
 */
export function setRecordTheme(site, id) {
  const path = join(site, 'cairn-site.json');
  if (!existsSync(path)) throw new Error(`write-shells: ${site} has no cairn-site.json to name the theme in`);
  const record = JSON.parse(readFileSync(path, 'utf8'));
  if (record.theme !== id) writeFileSync(path, `${JSON.stringify({ ...record, theme: id }, null, 2)}\n`);
}

/** Read the arguments, the site's record, and the built package, then write or check the shells. */
async function main() {
  /** @type {{ values: { check?: boolean, theme?: string }, positionals: string[] }} */
  let parsed;
  try {
    parsed = parseArgs({ allowPositionals: true, options: { check: { type: 'boolean' }, theme: { type: 'string' } } });
  } catch {
    parsed = { values: {}, positionals: [] };
  }
  const { values: { check = false, theme }, positionals: sites } = parsed;
  if (sites.length !== 1 || (check && theme !== undefined)) {
    console.error('usage: node scripts/build/write-shells.mjs <site> [--check] [--theme <id>]');
    process.exit(2);
  }
  const site = resolve(sites[0]);
  const dist = join(repoRoot(import.meta.url), 'dist');
  if (theme !== undefined && !existsSync(join(dist, 'themes', theme, 'cairn-theme.json'))) {
    console.error(`write-shells: the built package holds no theme "${theme}"`);
    process.exit(2);
  }
  if (theme !== undefined) {
    try {
      setRecordTheme(site, theme);
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      process.exit(2);
    }
  }
  const { readSiteRecord } = await import(pathToFileURL(join(dist, 'site/record.js')).href);
  const { shellPaths, shellFor } = await import(pathToFileURL(join(dist, 'scaffold/shell.js')).href);
  const read = readSiteRecord(site);
  if (read === undefined || 'problem' in read) {
    console.error(`write-shells: ${read === undefined ? `no cairn-site.json in ${site}` : read.problem}`);
    process.exit(2);
  }
  const paths = shellPaths(read.record);
  const differing = writeShells({
    site,
    check,
    paths,
    text: (/** @type {string} */ path) => shellFor(path, read.record),
  });
  for (const path of differing) console.log(`${check ? 'differs' : 'wrote'}: ${path}`);
  if (!check) console.log(`write-shells: ${differing.length} of ${paths.length} shells written`);
  else if (differing.length > 0) process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
