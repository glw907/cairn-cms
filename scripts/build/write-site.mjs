// Writes a made site's files from the built package's `siteFiles` table: every shell and generated
// file, from the site's `cairn-site.json`. It imports the built package, so run `npm run package`
// first.
//
// With `--new` the folder must be empty or absent, and the run also writes the owner's files and
// the record's kind's starter set, from the showcase's record. With `--check` it writes nothing and
// exits 1 when any shell or generated file differs, naming each one, so a hand edit fails. With
// `--theme <id>` it sets the record's `theme` key and rewrites only the shells, the files a theme
// picks, so a site changes theme by this one command.
//
// A site that holds `scaffold-exceptions.json` keeps every path that list names: no mode writes
// one or compares it.
//
// Interface:
//   node scripts/build/write-site.mjs <site> [--new | --check | --theme <id>]
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { repoRoot } from '../repo-root.mjs';
import { walk } from '../walk-files.mjs';

/** The list of paths a site keeps out of every write and check. */
const EXCEPTIONS_FILE = 'scaffold-exceptions.json';

/** The site whose record `--new` makes a site from. */
const SHOWCASE = 'examples/showcase';

const USAGE = 'usage: node scripts/build/write-site.mjs <site> [--new | --check | --theme <id>]';

/**
 * @typedef {object} SiteFile
 * @property {string} path - The file's path from the site's root.
 * @property {'owner' | 'shell' | 'generated'} kind - How cairn treats the file once the site exists.
 * @property {string} [text] - The file's whole text.
 * @property {string} [source] - The file's path inside the package, copied as it is.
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
 * @param {string} options.packageRoot - The folder a copied file's `source` is under.
 * @returns {string[]} The paths that differed before the run, missing files included.
 */
export function writeSite({ site, files, check, keep, packageRoot }) {
  /** @type {string[]} */
  const differing = [];
  for (const file of files) {
    if (keep.has(file.path)) continue;
    const target = join(site, file.path);
    const want = file.source === undefined ? Buffer.from(file.text ?? '') : readFileSync(join(packageRoot, file.source));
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
 * Every file under a kind's starter set in the package, as the package paths `siteFiles` takes.
 * @param {string} packageRoot - The package's root folder.
 * @param {string} kind - The record's kind.
 * @returns {string[]} The set's paths, each under `sets/<kind>/`, or none when the kind has no set.
 */
export function setPaths(packageRoot, kind) {
  const dir = join(packageRoot, 'sets', kind);
  if (!existsSync(dir)) return [];
  return walk(dir, () => true)
    .map((file) => relative(packageRoot, file).split(sep).join('/'))
    .sort();
}

/**
 * Whether a folder is absent or holds nothing.
 * @param {string} dir - The folder.
 * @returns {boolean}
 */
function isEmptyFolder(dir) {
  return !existsSync(dir) || readdirSync(dir).length === 0;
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
  if (fresh && !isEmptyFolder(site)) refuse(`write-site: --new writes only into an empty folder, and ${site} holds files`);
  if (theme !== undefined) {
    try {
      setRecordTheme(site, theme);
    } catch (error) {
      refuse(error instanceof Error ? error.message : String(error));
    }
  }
  const { readSiteRecord } = await import(pathToFileURL(join(dist, 'site/record.js')).href);
  const { siteFiles } = await import(pathToFileURL(join(dist, 'scaffold/index.js')).href);
  const recordSite = fresh ? join(root, SHOWCASE) : site;
  const read = readSiteRecord(recordSite);
  if (read === undefined) refuse(`write-site: no cairn-site.json in ${recordSite}`);
  if ('problem' in read) refuse(`write-site: ${read.problem}`);
  /** @type {SiteFile[]} */
  const all = siteFiles(read.record, fresh ? { set: setPaths(root, read.record.kind) } : {});
  // A theme change rewrites only the shells, a new site takes every file, and a plain run or a
  // check leaves the owner's files alone.
  /** @type {(file: SiteFile) => boolean} */
  const wanted =
    theme !== undefined ? (file) => file.kind === 'shell' : fresh ? () => true : (file) => file.kind !== 'owner';
  const files = all.filter(wanted);
  const differing = writeSite({ site, files, check, keep: listedPaths(site), packageRoot: root });
  for (const path of differing) console.log(`${check ? 'differs' : 'wrote'}: ${path}`);
  if (!check) console.log(`write-site: ${differing.length} of ${files.length} files written`);
  else if (differing.length > 0) process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
