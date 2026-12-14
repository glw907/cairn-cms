// Where the house themes live, and how one reaches a site. Every theme tool finds a theme through
// this module, so a theme that changes folders changes one function here. A theme the package holds
// lives under `src/lib/themes`; the others still live under `themes/` and are laid in.
// `scripts/catalog/publish.mjs` is the exception and names `themes/` itself.
//
//   node scripts/theme/roots.mjs <siteDir> <id>
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { repoRoot } from '../repo-root.mjs';
import { layIn } from './lay-in.mjs';

const ROOT = repoRoot(import.meta.url);
const THEMES = path.join(ROOT, 'themes');
const PACKAGED = path.join(ROOT, 'src/lib/themes');
const WRITE_SHELLS = path.join(ROOT, 'scripts/build/write-shells.mjs');

/**
 * Whether a theme directory is one the package holds, whose site files are shells.
 * @param {string} dir the theme's directory
 * @returns {boolean}
 */
export function isPackagedTheme(dir) {
  return path.dirname(path.resolve(dir)) === PACKAGED;
}

/**
 * A theme's directory, whether or not it exists: the package's folder when it holds the theme,
 * otherwise the folder under `themes/`.
 * @param {string} id the theme's id
 * @param {string} [themesDir] the directory that holds the themes; the repository's when omitted
 * @returns {string}
 */
export function themeDir(id, themesDir) {
  if (themesDir !== undefined) return path.join(themesDir, id);
  return packagedIds().includes(id) ? path.join(PACKAGED, id) : path.join(THEMES, id);
}

/**
 * The names of a directory's subdirectories, or none when it doesn't exist.
 * @param {string} dir
 * @returns {string[]}
 */
function subdirectories(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

/**
 * The id of every theme the package holds: each folder under `src/lib/themes` with a manifest.
 * @returns {string[]}
 */
function packagedIds() {
  return subdirectories(PACKAGED).filter((id) => existsSync(path.join(PACKAGED, id, 'cairn-theme.json')));
}

/**
 * The id of every theme, sorted. In the repository that is each packaged theme and each directory
 * under `themes/`; a directory there with no manifest is listed too, so the theme check can report
 * it.
 * @param {string} [themesDir] the directory that holds the themes; the repository's when omitted
 * @returns {string[]}
 */
export function themeIds(themesDir) {
  if (themesDir !== undefined) return subdirectories(themesDir).sort();
  return [...new Set([...packagedIds(), ...subdirectories(THEMES)])].sort();
}

/**
 * Give a site a theme from its directory. A packaged theme becomes the record's `theme` key, and
 * the site's shells are written from it, so `npm run package` must have run. A theme laid in
 * before is removed first, so no file of it outlives the switch. Any other theme is laid into the
 * site's `src/theme/`.
 * @param {string} siteDir the site root, holding `package.json` and `cairn-site.json`
 * @param {string} dir the theme's directory
 */
export function layThemeDir(siteDir, dir) {
  if (!isPackagedTheme(dir)) {
    layIn(dir, siteDir);
    return;
  }
  const recordPath = path.join(siteDir, 'cairn-site.json');
  if (!existsSync(recordPath)) throw new Error(`roots: ${path.resolve(siteDir)} has no cairn-site.json to name the theme in`);
  const record = JSON.parse(readFileSync(recordPath, 'utf8'));
  const id = path.basename(path.resolve(dir));
  const siteTheme = path.join(siteDir, 'src/theme');
  if (existsSync(path.join(siteTheme, 'cairn-theme.json'))) rmSync(siteTheme, { recursive: true, force: true });
  if (record.theme !== id) writeFileSync(recordPath, `${JSON.stringify({ ...record, theme: id }, null, 2)}\n`);
  execFileSync(process.execPath, [WRITE_SHELLS, siteDir], { stdio: ['ignore', 'ignore', 'inherit'] });
}

/**
 * Give a site a house theme by id, as {@link layThemeDir} does.
 * @param {string} siteDir the site root, holding `package.json` and `cairn-site.json`
 * @param {string} id the theme's id
 */
export function layTheme(siteDir, id) {
  layThemeDir(siteDir, themeDir(id));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [siteDir, id] = process.argv.slice(2);
  if (!siteDir || !id) {
    console.error('usage: roots.mjs <siteDir> <id>');
    process.exit(2);
  }
  try {
    layTheme(siteDir, id);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
