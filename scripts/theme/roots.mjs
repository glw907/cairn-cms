// Where the house themes live, and how one reaches a site. Every theme tool finds a theme through
// this module, so a theme that changes folders changes one function here. Every house theme lives
// under `src/lib/themes` and reaches a site through the record's `theme` key and its shells. A theme
// directory outside the package, such as a test fixture, is a stylesheet only: it stands in for the
// site's entry sheet over a packaged theme's views.
// `scripts/catalog/publish.mjs` is the exception: it reads `src/lib/themes` under the root it is given.
//
//   node scripts/theme/roots.mjs <siteDir> <id>
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { repoRoot } from '../repo-root.mjs';

const ROOT = repoRoot(import.meta.url);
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
 * A theme's directory, whether or not it exists.
 * @param {string} id the theme's id
 * @param {string} [themesDir] the directory that holds the themes; the package's `src/lib/themes` when omitted
 * @returns {string}
 */
export function themeDir(id, themesDir) {
  return path.join(themesDir ?? PACKAGED, id);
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
 * The id of every theme, sorted: each directory under the themes directory. A directory with no
 * manifest is listed too, so the theme check can report it.
 * @param {string} [themesDir] the directory that holds the themes; the package's `src/lib/themes` when omitted
 * @returns {string[]}
 */
export function themeIds(themesDir) {
  return subdirectories(themesDir ?? PACKAGED).sort();
}

/**
 * Give a site a packaged theme from its directory: the theme becomes the record's `theme` key, and
 * `write-shells.mjs` writes the site's shells from it, so `npm run package` must have run. Throws for
 * a directory outside the package, which reaches a site only through {@link swapThemeSheet}.
 * @param {string} siteDir the site root, holding `package.json` and `cairn-site.json`
 * @param {string} dir the theme's directory
 */
export function layThemeDir(siteDir, dir) {
  if (!isPackagedTheme(dir)) {
    throw new Error(`roots: ${path.resolve(dir)} is not a theme the package holds; a theme outside the package is a stylesheet only`);
  }
  if (!existsSync(path.join(siteDir, 'cairn-site.json'))) {
    throw new Error(`roots: ${path.resolve(siteDir)} has no cairn-site.json to name the theme in`);
  }
  const id = path.basename(path.resolve(dir));
  execFileSync(process.execPath, [WRITE_SHELLS, siteDir, '--theme', id], { stdio: ['ignore', 'ignore', 'inherit'] });
}

/**
 * Make an outside theme's `theme.css` the site's entry sheet, `src/theme/theme.css`. The theme's
 * folder, less its screenshots, is copied to `src/theme/outside/` and the entry imports its sheet
 * from there, so the sheet's relative imports and its package imports both resolve inside the site.
 * The site keeps the packaged views its shells draw.
 * @param {string} siteDir the site root
 * @param {string} dir the outside theme's directory, holding `theme.css`
 */
export function swapThemeSheet(siteDir, dir) {
  const theme = path.resolve(dir);
  const outside = path.join(siteDir, 'src/theme/outside');
  rmSync(outside, { recursive: true, force: true });
  cpSync(theme, outside, { recursive: true, filter: (source) => path.relative(theme, source) !== 'screenshots' });
  writeFileSync(path.join(siteDir, 'src/theme/theme.css'), '@import "./outside/theme.css";\n');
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
