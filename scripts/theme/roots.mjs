// Where the house themes live, and how one is laid into a site. Every theme tool finds a theme
// through this module, so a theme that changes folders changes one function here.
// `scripts/catalog/publish.mjs` is the exception and names `themes/` itself.
//
//   node scripts/theme/roots.mjs <siteDir> <id>
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { repoRoot } from '../repo-root.mjs';
import { layIn } from './lay-in.mjs';

const THEMES = path.join(repoRoot(import.meta.url), 'themes');

/**
 * A theme's directory, whether or not it exists.
 * @param {string} id the theme's id
 * @param {string} [themesDir] the directory that holds the themes; the repository's when omitted
 * @returns {string}
 */
export function themeDir(id, themesDir = THEMES) {
  return path.join(themesDir, id);
}

/**
 * The id of every theme directory, sorted. A directory with no manifest is listed too, so the
 * theme check can report it.
 * @param {string} [themesDir] the directory that holds the themes; the repository's when omitted
 * @returns {string[]}
 */
export function themeIds(themesDir = THEMES) {
  return readdirSync(themesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

/**
 * Make a site's `src/theme/` a copy of a house theme and write the generated names.
 * @param {string} siteDir the site root, holding `package.json`
 * @param {string} id the theme's id
 */
export function layTheme(siteDir, id) {
  layIn(themeDir(id), siteDir);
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
