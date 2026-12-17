// cairn-cms: a made site for the repo's tools. `scripts/build/write-site.mjs --new` writes it from
// the built package's `siteFiles`, as the setup command would, and this module then gives it what a
// tool's build needs beyond that: the showcase's site name, menus, and tag vocabulary, a local
// `wrangler.jsonc`, the content folders, and the Worker's types. The engine must be built
// (`npm run package`) in the repository the site is written from.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMap, isSeq, parseDocument } from 'yaml';
import { repoRoot } from '../repo-root.mjs';

/** The standard content every tool's site shows unless it names its own. */
export const STARTER_CONTENT_DIR = path.join(repoRoot(import.meta.url), 'scripts/build/starter-overlay');

/**
 * The Cloudflare names a tool's site runs under. Nothing reaches Cloudflare: `wrangler dev` and
 * `vite dev` bind each one locally, so the database id is a placeholder.
 */
const LOCAL_RESOURCES = {
  workerName: 'cairn-site',
  authDatabase: { name: 'cairn-site-auth', id: '00000000-0000-0000-0000-000000000000' },
  mediaBucket: 'cairn-site-media',
};

/** The showcase-only routes a made site lacks, whose menu entries would fail the prerender crawl. */
const SHOWCASE_ONLY_ROUTES = new Set(['/styleguide']);

/**
 * Remove every menu entry whose address `drop` matches, at any depth, from a parsed site config.
 * @param {import('yaml').Document} doc the parsed `site.config.yaml`
 * @param {(url: unknown) => boolean} drop whether an entry's `url` goes
 */
export function pruneMenus(doc, drop) {
  /** @param {import('yaml').YAMLSeq} seq */
  const prune = (seq) => {
    seq.items = seq.items.filter((item) => !(isMap(item) && drop(item.get('url'))));
    for (const item of seq.items) {
      const children = isMap(item) ? item.get('children') : undefined;
      if (isSeq(children)) prune(children);
    }
  };
  const menus = doc.get('menus');
  if (isMap(menus)) {
    for (const pair of menus.items) if (isSeq(pair.value)) prune(pair.value);
  }
}

/**
 * The showcase's `site.config.yaml` with every menu entry that links a showcase-only route removed:
 * the site name, description, menus, and tag vocabulary the tools' pages and baselines show.
 * @param {string} root the repository root
 * @returns {string} the config's text
 */
function demoSiteConfig(root) {
  const doc = parseDocument(readFileSync(path.join(root, 'examples/showcase/src/site/site.config.yaml'), 'utf8'));
  pruneMenus(doc, (url) => SHOWCASE_ONLY_ROUTES.has(String(url)));
  return doc.toString();
}

/**
 * The site's `wrangler.jsonc` text from the built package's `wranglerConfig`, over the local
 * resources. A child process imports the package, so every caller stays synchronous.
 * @param {string} root the repository whose built package writes the config
 * @param {string} site the site, holding its `cairn-site.json`
 * @returns {string}
 */
function localWranglerConfig(root, site) {
  const script = `const { wranglerConfig } = await import(process.argv[1]);
const { readFileSync } = await import('node:fs');
process.stdout.write(wranglerConfig(JSON.parse(readFileSync(process.argv[2], 'utf8')), JSON.parse(process.argv[3])));`;
  const entry = pathToFileURL(path.join(root, 'dist/scaffold/index.js')).href;
  const args = ['--input-type=module', '-e', script, entry, path.join(site, 'cairn-site.json'), JSON.stringify(LOCAL_RESOURCES)];
  return execFileSync(process.execPath, args, { encoding: 'utf8' });
}

/**
 * Write a made site into an empty or absent folder.
 * @param {object} options
 * @param {string} options.site the folder to write the site into
 * @param {string} [options.root] the repository whose built package writes the site; this one when omitted
 * @param {string[]} [options.contentDirs] folders each holding `src/content` and `static`, copied in
 *   order, a later one's file winning; the starter content when omitted
 * @param {string} [options.engineSpec] the `@glw907/cairn-cms` version or `file:` spec the site
 *   installs; the record's engine version when omitted
 * @param {string} [options.devSpec] the same for `@glw907/cairn-cms-dev`
 * @param {string} [options.name] the site's package name
 * @param {(line: string) => void} [options.log] where each step is reported; silent when omitted
 * @returns {string} the site's folder
 */
export function writeMadeSite({ site, root = repoRoot(import.meta.url), contentDirs = [STARTER_CONTENT_DIR], engineSpec, devSpec, name, log = () => {} }) {
  execFileSync(process.execPath, [path.join(root, 'scripts/build/write-site.mjs'), site, '--new'], { stdio: ['ignore', 'ignore', 'inherit'] });
  log(`write-site --new ${site}`);

  writeFileSync(path.join(site, 'src/site/site.config.yaml'), demoSiteConfig(root));
  writeFileSync(path.join(site, 'wrangler.jsonc'), localWranglerConfig(root, site));

  for (const dir of contentDirs) {
    for (const entry of ['src/content', 'static']) {
      if (existsSync(path.join(dir, entry))) cpSync(path.join(dir, entry), path.join(site, entry), { recursive: true });
    }
  }

  if (engineSpec !== undefined || devSpec !== undefined || name !== undefined) {
    const file = path.join(site, 'package.json');
    const pkg = JSON.parse(readFileSync(file, 'utf8'));
    if (name !== undefined) pkg.name = name;
    if (engineSpec !== undefined) pkg.dependencies['@glw907/cairn-cms'] = engineSpec;
    if (devSpec !== undefined) pkg.devDependencies['@glw907/cairn-cms-dev'] = devSpec;
    writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
  }

  // `src/app.d.ts` references the Worker types, which the site's `cf-typegen` script writes.
  execFileSync(path.join(root, 'node_modules/.bin/wrangler'), ['types', '--include-runtime=false'], {
    cwd: site,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    stdio: 'ignore',
  });
  return site;
}
