// Writes a made site's files from the built package's `siteFiles` table: every shell and generated
// file, from the site's `cairn-site.json`. It imports the built package, so run `npm run package`
// first.
//
// With `--new` the run makes a whole site from the showcase's record, through the package's setup
// step: the owner's files, the record's kind's starter set, and the stock index too. It exits 2,
// naming each one, when the folder holds files that step didn't write. With `--check` it writes
// nothing and exits 1 when any shell or generated file differs, naming each one, so a hand edit
// fails. With `--theme <id>` it sets the record's `theme` key and rewrites only the shells, the
// files a theme picks, so a site changes theme by this one command.
//
// A site that holds `scaffold-exceptions.json` keeps every path that list names: no mode writes
// one or compares it.
//
// Interface:
//   node scripts/build/write-site.mjs <site> [--new | --check | --theme <id>]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { repoRoot } from '../repo-root.mjs';

/** The list of paths a site keeps out of every write and check. */
const EXCEPTIONS_FILE = 'scaffold-exceptions.json';

/** The site whose record `--new` makes a site from. */
const SHOWCASE = 'examples/showcase';

const USAGE = 'usage: node scripts/build/write-site.mjs <site> [--new | --check | --theme <id>]';

/**
 * @typedef {object} SiteFile
 * @property {string} path - The file's path from the site's root.
 * @property {'owner' | 'shell' | 'generated'} kind - How cairn treats the file once the site exists.
 * @property {string} text - The file's whole text.
 */

/**
 * The paths a site's exceptions list names, or none when the site holds no list.
 * @param {string} site - The site's root folder.
 * @returns {Set<string>} The listed paths, from the site's root.
 */
export function listedPaths(site) {
  const file = join(site, EXCEPTIONS_FILE);
  if (!existsSync(file)) return new Set();
  /** @type {{ path: string }[]} */
  const entries = JSON.parse(readFileSync(file, 'utf8'));
  return new Set(entries.map((entry) => entry.path));
}

/**
 * The files that differ from what the site holds, writing each one unless asked only to check. A
 * path in `keep` is never read, written, or named.
 * @param {object} options - What the run reads.
 * @param {string} options.site - The site's root folder.
 * @param {readonly SiteFile[]} options.files - The files to write or compare.
 * @param {boolean} options.check - Whether to compare only, writing nothing.
 * @param {ReadonlySet<string>} options.keep - The paths the site keeps as they are.
 * @returns {string[]} The paths that differed before the run, missing files included.
 */
export function writeSite({ site, files, check, keep }) {
  /** @type {string[]} */
  const differing = [];
  for (const file of files) {
    if (keep.has(file.path)) continue;
    const target = join(site, file.path);
    const want = Buffer.from(file.text);
    if (existsSync(target) && readFileSync(target).equals(want)) continue;
    differing.push(file.path);
    if (!check) {
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, want);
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
  if (!existsSync(path)) throw new Error(`write-site: ${site} has no cairn-site.json to name the theme in`);
  const record = JSON.parse(readFileSync(path, 'utf8'));
  if (record.theme !== id) writeFileSync(path, `${JSON.stringify({ ...record, theme: id }, null, 2)}\n`);
}

/**
 * Make a whole site from the showcase's record, and print each path written.
 * @param {string} site - The site's root folder.
 * @param {import('../../src/lib/site/record.js').SiteRecord} record - The showcase's record.
 * @param {string} dist - The built package's folder.
 */
async function writeNewSite(site, record, dist) {
  const { writeSiteFiles } = await import(pathToFileURL(join(dist, 'cli/setup/index.js')).href);
  try {
    /** @type {string[]} */
    const written = await writeSiteFiles(site, { record, siteName: record.deploy.github.repo });
    for (const path of written) console.log(`wrote: ${path}`);
    console.log(`write-site: ${written.length} files written`);
  } catch (error) {
    if (!(error instanceof Error && 'conditionId' in error)) throw error;
    refuse(`write-site: ${error.message}`);
  }
}

/**
 * Print a problem and exit 2.
 * @param {string} message - The problem.
 * @returns {never}
 */
function refuse(message) {
  console.error(message);
  process.exit(2);
}

/** Read the arguments, the site's record, and the built package, then write or check the site. */
async function main() {
  /** @type {{ values: { check?: boolean, new?: boolean, theme?: string }, positionals: string[] }} */
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: { check: { type: 'boolean' }, new: { type: 'boolean' }, theme: { type: 'string' } },
    });
  } catch {
    parsed = { values: {}, positionals: [] };
  }
  const { values: { check = false, new: fresh = false, theme }, positionals: sites } = parsed;
  if (sites.length !== 1 || [check, fresh, theme !== undefined].filter(Boolean).length > 1) refuse(USAGE);
  const site = resolve(sites[0]);
  const root = repoRoot(import.meta.url);
  const dist = join(root, 'dist');
  if (theme !== undefined && !existsSync(join(dist, 'themes', theme, 'cairn-theme.json'))) {
    refuse(`write-site: the built package holds no theme "${theme}"`);
  }
  if (theme !== undefined) {
    try {
      setRecordTheme(site, theme);
    } catch (error) {
      refuse(error instanceof Error ? error.message : String(error));
    }
  }
  const { readSiteRecord } = await import(pathToFileURL(join(dist, 'site/record.js')).href);
  const recordSite = fresh ? join(root, SHOWCASE) : site;
  const read = readSiteRecord(recordSite);
  if (read === undefined) refuse(`write-site: no cairn-site.json in ${recordSite}`);
  if ('problem' in read) refuse(`write-site: ${read.problem}`);
  if (fresh) return writeNewSite(site, read.record, dist);
  const { siteFiles } = await import(pathToFileURL(join(dist, 'scaffold/index.js')).href);
  /** @type {SiteFile[]} */
  const all = siteFiles(read.record);
  // A theme change rewrites only the shells, and a plain run or a check leaves the owner's files alone.
  const files = all.filter((file) => (theme !== undefined ? file.kind === 'shell' : file.kind !== 'owner'));
  const differing = writeSite({ site, files, check, keep: listedPaths(site) });
  for (const path of differing) console.log(`${check ? 'differs' : 'wrote'}: ${path}`);
  if (!check) console.log(`write-site: ${differing.length} of ${files.length} files written`);
  else if (differing.length > 0) process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
