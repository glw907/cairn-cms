// cairn-cms: a made site for the repo's tools. `scripts/build/write-site.mjs --new` writes it from
// the built package's `siteFiles`, as the setup command would, and this module then gives it what a
// tool's build needs beyond that: the showcase's site name, menus, and tag vocabulary, a local
// `cloudflare.config.ts`, and the content folders, which replace the starter set's. A site a tool serves with the dev backend also
// gets a wrapper config that declares the dev-backend switches. The engine must be built
// (`npm run package`) in the repository the site is written from.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMap, isSeq, parseDocument } from 'yaml';
import { repoRoot } from '../repo-root.mjs';

/** The demo content every tool's site shows unless it names its own: the blog starter set. */
export const DEMO_CONTENT_DIR = path.join(repoRoot(import.meta.url), 'sets/blog');

/**
 * The Cloudflare names a tool's site runs under. Nothing reaches Cloudflare: `vite preview` and
 * `vite dev` bind each one locally, so the database id is a placeholder.
 */
const LOCAL_RESOURCES = {
  workerName: 'cairn-site',
  authDatabase: { name: 'cairn-site-auth', id: '00000000-0000-4000-8000-000000000000' },
  mediaBucket: 'cairn-site-media',
};

/** Where a dev-backend site keeps the config `siteFiles` wrote, which the wrapper spreads. */
const SITE_CONFIG = 'cloudflare.site.config.ts';

/**
 * The `cloudflare.config.ts` of a site a tool serves with the dev backend. Only a declared binding
 * reaches a previewed Worker, so a build made with `VITE_CAIRN_E2E=1` declares the two switches and
 * the origin as secrets, and the serving process supplies each from its environment, as the
 * showcase's own config does. A default build declares the site's config unchanged.
 */
const DEV_BACKEND_CONFIG = `import { bindings, defineConfig } from 'cf/config';
import site from './${SITE_CONFIG}';

const e2e = process.env.VITE_CAIRN_E2E === '1';

export default defineConfig({
  ...site,
  worker: {
    ...site.worker,
    env: {
      ...site.worker.env,
      ...(e2e
        ? {
            PUBLIC_ORIGIN: bindings.secret(),
            CAIRN_DEV_BACKEND: bindings.secret(),
            CAIRN_DEV_CONTENT: bindings.secret(),
          }
        : {}),
    },
  },
});
`;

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
 * What the built package's `siteFiles` writes for the local resources beyond a site with none: the
 * `cloudflare.config.ts` text and the two `migrate` scripts. A child process imports the package, so
 * every caller stays synchronous.
 * @param {string} root the repository whose built package writes the files
 * @param {string} site the site, holding its `cairn-site.json`
 * @returns {{ config: string, migrate: string, migrateRemote: string }}
 */
function localResourceFiles(root, site) {
  const script = `const { siteFiles } = await import(process.argv[1]);
const { readFileSync } = await import('node:fs');
const files = siteFiles(JSON.parse(readFileSync(process.argv[2], 'utf8')), { resources: JSON.parse(process.argv[3]) });
const text = (p) => files.find((file) => file.path === p).text;
const { scripts } = JSON.parse(text('package.json'));
process.stdout.write(JSON.stringify({ config: text('cloudflare.config.ts'), migrate: scripts.migrate, migrateRemote: scripts['migrate:remote'] }));`;
  const entry = pathToFileURL(path.join(root, 'dist/scaffold/index.js')).href;
  const args = ['--input-type=module', '-e', script, entry, path.join(site, 'cairn-site.json'), JSON.stringify(LOCAL_RESOURCES)];
  return JSON.parse(execFileSync(process.execPath, args, { encoding: 'utf8' }));
}

/**
 * Write a made site into an empty or absent folder. It holds no content manifest, so a caller that
 * builds it runs `cairn manifest` first.
 * @param {object} options
 * @param {string} options.site the folder to write the site into
 * @param {string} [options.root] the repository whose built package writes the site; this one when omitted
 * @param {string[]} [options.contentDirs] folders each holding `src/content` and `static`, copied in
 *   order, a later one's file winning; the demo content when omitted. The site holds nothing else
 *   in either folder
 * @param {string} [options.engineSpec] the `@glw907/cairn-cms` version or `file:` spec the site
 *   installs; the record's engine version when omitted
 * @param {string} [options.devSpec] the same for `@glw907/cairn-cms-dev`
 * @param {string} [options.name] the site's package name
 * @param {boolean} [options.devBackend] whether a tool serves the site with the dev backend, which
 *   writes the site's config to `cloudflare.site.config.ts` under the switches' wrapper
 * @param {(line: string) => void} [options.log] where each step is reported; silent when omitted
 * @returns {string} the site's folder
 */
export function writeMadeSite({
  site,
  root = repoRoot(import.meta.url),
  contentDirs = [DEMO_CONTENT_DIR],
  engineSpec,
  devSpec,
  name,
  devBackend = false,
  log = () => {},
}) {
  execFileSync(process.execPath, [path.join(root, 'scripts/build/write-site.mjs'), site, '--new'], { stdio: ['ignore', 'ignore', 'inherit'] });
  log(`write-site --new ${site}`);

  writeFileSync(path.join(site, 'src/site/site.config.yaml'), demoSiteConfig(root));
  const local = localResourceFiles(root, site);
  writeFileSync(path.join(site, devBackend ? SITE_CONFIG : 'cloudflare.config.ts'), local.config);
  if (devBackend) writeFileSync(path.join(site, 'cloudflare.config.ts'), DEV_BACKEND_CONFIG);

  // `--new` laid the record's starter set, which would otherwise show beside the content asked for.
  const contentEntries = ['src/content', 'static'];
  for (const entry of contentEntries) rmSync(path.join(site, entry), { recursive: true, force: true });
  for (const dir of contentDirs) {
    for (const entry of contentEntries) {
      if (existsSync(path.join(dir, entry))) cpSync(path.join(dir, entry), path.join(site, entry), { recursive: true });
    }
  }

  const file = path.join(site, 'package.json');
  const pkg = JSON.parse(readFileSync(file, 'utf8'));
  pkg.scripts.migrate = local.migrate;
  pkg.scripts['migrate:remote'] = local.migrateRemote;
  if (name !== undefined) pkg.name = name;
  if (engineSpec !== undefined) pkg.dependencies['@glw907/cairn-cms'] = engineSpec;
  if (devSpec !== undefined) pkg.devDependencies['@glw907/cairn-cms-dev'] = devSpec;
  writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
  return site;
}
