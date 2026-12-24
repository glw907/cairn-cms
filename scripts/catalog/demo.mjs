// The demo build: a theme's public pages over a content set, built as a site and left as a static
// assets directory with the `cloudflare.config.ts` that deploys it. The Worker has no script, so only the
// prerendered pages are served and an unmatched path answers 404. Nothing here reaches a Cloudflare
// API; the publish step deploys what this leaves.
//
//   DEMO_WORKER=cairn-demo-{id} DEMO_ORIGIN=https://{id}.example node scripts/catalog/demo.mjs <themeDir> --out <dir>
//
// The config is written only into the output directory and never into the repository.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { parse, parseDocument } from 'yaml';
import { pruneMenus, DEMO_CONTENT_DIR } from '../lab/made-site.mjs';
import { repoRoot } from '../repo-root.mjs';
import { buildSite, composeSite, readManifest } from '../theme/viewer/site.mjs';
import { demoMarker, sourceDigest } from './source.mjs';

/** The name of the marker each demo page's head carries, which the demo check reads. */
export const MARKER_NAME = 'cairn-theme-release';

/**
 * Write the demo marker into a site's `src/app.html`, ahead of SvelteKit's head placeholder, so
 * every rendered page carries it.
 * @param {string} siteDir
 * @param {string} release the `<id>@<source>` the marker names
 */
export function writeMarker(siteDir, release) {
  const file = path.join(siteDir, 'src/app.html');
  const text = readFileSync(file, 'utf8');
  const placeholder = '%sveltekit.head%';
  if (!text.includes(placeholder)) throw new Error(`demo: ${file} has no ${placeholder} to put the demo marker before`);
  writeFileSync(file, text.replace(placeholder, `<meta name="${MARKER_NAME}" content="${release}" />\n    ${placeholder}`));
}

/**
 * Set the public origin in a site's `cairn-site.json`, so the canonical links, feeds, sitemap, and
 * `robots.txt` of the build name the demo's own address.
 * @param {string} siteDir
 * @param {string} origin the demo's origin, with no path
 */
export function writeOrigin(siteDir, origin) {
  const file = path.join(siteDir, 'cairn-site.json');
  const record = JSON.parse(readFileSync(file, 'utf8'));
  if (typeof record.deploy?.publicOrigin !== 'string') throw new Error(`demo: ${file} has no deploy.publicOrigin to set to the demo origin`);
  record.deploy.publicOrigin = origin;
  writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
}

/**
 * The site name a demo over a set shows, since no owner is there to give one: the title of the set's
 * `home` page, or the theme's name when the set has no such page.
 * @param {string} set the set directory
 * @param {string} themeName
 * @returns {string}
 */
function demoSiteName(set, themeName) {
  const file = path.join(set, 'src/content/pages/home.md');
  if (!existsSync(file)) return themeName;
  const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(file, 'utf8'))?.[1];
  const title = front === undefined ? undefined : parse(front)?.title;
  if (typeof title !== 'string' || title.trim() === '') throw new Error(`demo: ${file} has no title in its front matter`);
  return title;
}

/**
 * Lay a set's `site.config.yaml` over a composed site's, with the demo's site name in place of the
 * set's own.
 * @param {string} siteDir
 * @param {string} set the set directory
 * @param {string} siteName
 */
function writeSetConfig(siteDir, set, siteName) {
  const doc = parseDocument(readFileSync(path.join(set, 'src/site/site.config.yaml'), 'utf8'));
  doc.set('siteName', siteName);
  writeFileSync(path.join(siteDir, 'src/site/site.config.yaml'), doc.toString());
}

/**
 * Whether a menu address points into the admin, which a demo does not have.
 * @param {unknown} url
 * @returns {boolean}
 */
function isAdmin(url) {
  return typeof url === 'string' && (url === '/admin' || url.startsWith('/admin/'));
}

/**
 * Remove every menu entry whose address is the admin from a site's `src/site/site.config.yaml`.
 * @param {string} siteDir
 */
export function removeAdminMenus(siteDir) {
  const file = path.join(siteDir, 'src/site/site.config.yaml');
  const doc = parseDocument(readFileSync(file, 'utf8'));
  pruneMenus(doc, isAdmin);
  writeFileSync(file, doc.toString());
}

/**
 * The patterns of an `.assetsignore` file, each as a test on a path relative to the assets
 * directory. A pattern follows `.gitignore`: one with no inner slash matches a name at any depth,
 * `*` stops at a slash, and a trailing slash is dropped. A negation is refused, since the adapter
 * writes none and a wrong reading would deploy a file the adapter meant to keep back.
 * @param {string} text
 * @returns {RegExp[]}
 */
function ignorePatterns(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'))
    .map((line) => {
      if (line.startsWith('!')) throw new Error(`demo: .assetsignore has the negation "${line}", which the demo build does not apply`);
      const pattern = line.replace(/\/+$/, '');
      const anchored = pattern.replace(/^\/+/, '').includes('/') || pattern.startsWith('/');
      const body = pattern
        .replace(/^\/+/, '')
        .split(/(\*\*|\*|\?)/)
        .map((part) => (part === '**' ? '.*' : part === '*' ? '[^/]*' : part === '?' ? '[^/]' : part.replace(/[.+^${}()|[\]\\]/g, '\\$&')))
        .join('');
      return new RegExp(`${anchored ? '^' : '(?:^|/)'}${body}(?:/|$)`);
    });
}

/**
 * Copy the adapter's static output to the assets directory, leaving out what an `.assetsignore`
 * there names. Adapter 10 writes the Worker outside its static output and writes no `.assetsignore`,
 * so the file is read only when present.
 * @param {string} from the adapter's static output directory
 * @param {string} to the assets directory, created fresh
 */
function copyAssets(from, to) {
  const ignore = path.join(from, '.assetsignore');
  const patterns = existsSync(ignore) ? ignorePatterns(readFileSync(ignore, 'utf8')) : [];
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, {
    recursive: true,
    filter: (source) => {
      const rel = path.relative(from, source).split(path.sep).join('/');
      return rel === '' || !patterns.some((pattern) => pattern.test(rel));
    },
  });
}

/**
 * The compatibility date a site's `cloudflare.config.ts` sets, read through the built engine's
 * reader, so the demo runs on the same date.
 * @param {string} root the repository root, whose `dist/` holds the built engine
 * @param {string} siteDir
 * @returns {Promise<string>}
 */
async function compatibilityDate(root, siteDir) {
  const { readCloudflareConfig } = await import(pathToFileURL(path.join(root, 'dist/internal.js')).href);
  return (await readCloudflareConfig(siteDir)).compatibilityDate;
}

/**
 * Build a theme's demo into `out`: `assets/`, the public pages, and `cloudflare.config.ts`, a
 * static-assets Worker with no script, no route, and no `workers.dev` or preview address. A deploy
 * with a per-Worker Editor token is refused when the config names a route or a domain, so the
 * custom domain is attached once by hand and every deploy leaves it in place.
 * @param {object} options
 * @param {string} options.root the repository root
 * @param {string} options.themeDir the theme directory
 * @param {string} options.out the output directory; its `assets/` and `cloudflare.config.ts` are replaced
 * @param {string} options.worker the Worker's name, with `{id}` standing for the theme id
 * @param {string} options.origin the demo's public origin, which its canonical links, feeds, and sitemap name
 * @param {string} [options.set] a set directory, absolute, whose content and config the pages show; the demo content when omitted
 * @param {string} [options.release] the marker the pages carry; the theme's id and its folder's
 *   `source` digest when omitted, so a caller that already holds the digest passes it
 * @returns {Promise<{ release: string, assets: string, config: string }>}
 */
export async function buildDemo({ root, themeDir, out, worker, origin, set, release }) {
  const manifest = readManifest(themeDir);
  release ??= demoMarker(manifest.id, sourceDigest(themeDir).source);
  const siteName = set === undefined ? undefined : demoSiteName(set, manifest.name);
  const site = composeSite({ root, themeDir, contentDirs: [set ?? DEMO_CONTENT_DIR] });
  try {
    writeMarker(site.dir, release);
    writeOrigin(site.dir, origin);
    if (set !== undefined) writeSetConfig(site.dir, set, /** @type {string} */ (siteName));
    removeAdminMenus(site.dir);
    buildSite(site.dir);
    mkdirSync(out, { recursive: true });
    const assets = path.join(out, 'assets');
    // Adapter-cloudflare 10 writes the static files to the Build Output's `assets/` and the Worker to
    // its `bundle/`.
    copyAssets(path.join(site.dir, '.cloudflare/output/v1/workers/default/assets'), assets);
    const configFile = path.join(out, 'cloudflare.config.ts');
    // A plain object, with no import of `cf/config`: the output directory has no `node_modules`, and
    // `cf deploy ./assets` takes the folder from its argument, so the config names no assets.
    const workerConfig = {
      name: worker.replaceAll('{id}', manifest.id),
      compatibilityDate: await compatibilityDate(root, site.dir),
      workersDev: false,
      previewUrls: false,
    };
    writeFileSync(configFile, `export default ${JSON.stringify({ worker: workerConfig }, null, 2)};\n`);
    return { release, assets, config: configFile };
  } finally {
    site.remove();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { out: { type: 'string' } } });
  const worker = process.env.DEMO_WORKER;
  const demoOrigin = process.env.DEMO_ORIGIN;
  if (positionals.length !== 1 || !values.out || !worker || !demoOrigin) {
    console.error('usage: DEMO_WORKER=<name, {id} for the theme id> DEMO_ORIGIN=<origin, {id} for the theme id> demo.mjs <themeDir> --out <dir>');
    process.exit(2);
  }
  const themeDir = path.resolve(positionals[0]);
  const origin = new URL(demoOrigin.replaceAll('{id}', readManifest(themeDir).id)).origin;
  const { release, assets } = await buildDemo({ root: repoRoot(import.meta.url), themeDir, out: path.resolve(values.out), worker, origin });
  console.log(`demo: built ${release} into ${assets}`);
}
