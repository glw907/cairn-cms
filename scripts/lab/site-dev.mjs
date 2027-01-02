// cairn-cms: the dev-server harness. It proves `npm run dev` works on a site that installs the
// published package. It packs the engine, writes a made site, installs the tarballs into it outside
// the repository, and asks the site's dev server for the home page and the admin. Nothing but an
// install shows a fault in how Vite pre-bundles the package: over a `file:` link, as the showcase
// has, Vite reads the engine's modules one by one.
//
// Usage: `npm run test:site-dev`, which builds the package first. The dev server runs on
// SITE_DEV_PORT (default 4394). It needs the network for the site's registry dependencies, and
// several hundred megabytes under `os.tmpdir()`: set `TMPDIR` to a directory on disk where `/tmp` is
// a small tmpfs.
import { lstatSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { repoRoot } from '../repo-root.mjs';
import { childEnv } from '../theme/viewer/site.mjs';
import { HarnessFailure, pack, removeOnExit, run, serverLog, startServer, stop, verifyInstalled } from './harness.mjs';
import { DEMO_CONTENT_DIR, writeMadeSite } from './made-site.mjs';

const ROOT = repoRoot(import.meta.url);
const PORT = Number(process.env.SITE_DEV_PORT ?? 4394);
/** The origin the dev server answers on. */
const ORIGIN = `http://localhost:${PORT}`;

/** The home page's title, which its theme draws as the page's one `h1`. No theme or starter text holds it. */
const HEADING = 'The dev server read this page';

/**
 * Write the content the site shows beside the demo posts: a `home` page with its own heading.
 * @param {string} dir
 */
function writeHomePage(dir) {
  const pages = join(dir, 'src/content/pages');
  mkdirSync(pages, { recursive: true });
  writeFileSync(join(pages, 'home.md'), `---\ntitle: ${HEADING}\n---\n\nA page for the dev-server check.\n`);
}

/**
 * Fail unless an install is a real folder. npm links a `file:` directory, and a link hides the fault
 * this harness exists to catch.
 * @param {string} installed
 */
function refuseLink(installed) {
  if (lstatSync(installed).isSymbolicLink()) throw new HarnessFailure(`${installed} is a link, not an installed package`);
}

/**
 * Request one path without following a redirect, and fail if the answer takes over 90 seconds.
 * @param {string} path
 * @returns {Promise<Response>}
 */
function ask(path) {
  return fetch(`${ORIGIN}${path}`, { redirect: 'manual', signal: AbortSignal.timeout(90_000) });
}

/**
 * Ask the running dev server for both pages, and fail naming each answer that is wrong.
 * @returns {Promise<void>}
 */
async function checkPages() {
  const wrong = [];

  const home = await ask('/');
  const body = await home.text();
  const headings = [...body.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((match) => match[1].trim());
  console.log(`GET / -> ${home.status}, h1: ${headings.join(' | ') || 'none'}`);
  if (home.status !== 200 || !headings.includes(HEADING)) {
    wrong.push(`/ answered ${home.status} without the heading "${HEADING}":\n${body.slice(0, 1000)}`);
  }

  const admin = await ask('/admin');
  const location = admin.headers.get('location');
  console.log(`GET /admin -> ${admin.status}, location: ${location ?? 'none'}`);
  if (admin.status !== 303 || location === null || new URL(location, ORIGIN).pathname !== '/admin/login') {
    wrong.push(`/admin answered ${admin.status} to ${location ?? 'no location'}, not 303 to /admin/login`);
  }

  if (wrong.length > 0) throw new HarnessFailure(wrong.join('\n'));
}

async function main() {
  const tmp = mkdtempSync(join(tmpdir(), 'cairn-site-dev-'));
  removeOnExit(tmp);
  const packs = join(tmp, 'packs');
  mkdirSync(packs);
  const engine = pack(ROOT, packs);
  const dev = pack(join(ROOT, 'packages/cairn-cms-dev'), packs);

  const content = join(tmp, 'content');
  writeHomePage(content);
  const site = writeMadeSite({
    site: join(tmp, 'site'),
    contentDirs: [DEMO_CONTENT_DIR, content],
    engineSpec: `file:${engine}`,
    devSpec: `file:${dev}`,
    name: 'site-dev',
  });
  run('npm', ['install', '--no-audit', '--no-fund'], { cwd: site });
  const installed = join(site, 'node_modules/@glw907/cairn-cms');
  refuseLink(installed);
  console.log(`installed the packed engine: ${verifyInstalled(engine, installed, join(tmp, 'verify'))} files match the tarball`);
  run('npm', ['run', 'cairn:manifest'], { cwd: site });

  const server = await startServer({
    cwd: site,
    script: 'dev',
    port: PORT,
    portVariable: 'SITE_DEV_PORT',
    env: childEnv(),
    // Any answer means the server is up, and `checkPages` judges what it says.
    ready: (signal) => fetch(`${ORIGIN}/`, { redirect: 'manual', signal }).then(() => true),
    until: 'answer',
  });
  try {
    await checkPages();
  } catch (err) {
    console.error(`the dev server printed:\n${serverLog(site, 'dev')}`);
    throw err;
  } finally {
    stop(server);
  }
  console.log('site-dev: PASS');
}

main().catch((err) => {
  console.error(`site-dev: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
