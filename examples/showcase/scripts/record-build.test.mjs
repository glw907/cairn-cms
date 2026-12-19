// Build a made site as `write-site --new` writes it and prove `cairn-site.json` drives the build:
// the AI posture reaches robots.txt, every `deploy` value reaches the place the site uses it, a
// record that is missing, not JSON, or lacking its origin fails the build with one line, and the
// site's record test fails when the record and `cloudflare.config.ts` name different hosts or the
// `migrate` script and the config name different auth databases. It lives in
// the showcase's `scripts/`, runs under the showcase's `vitest run`, and needs the engine built
// (`npm run package` at the repo root).
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { expect, test } from 'vitest';
import { writeMadeSite } from '../../../scripts/lab/made-site.mjs';

const showcase = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TIMEOUT = { timeout: 10 * 60 * 1000 };
const run = promisify(execFile);

/** What each posture adds to robots.txt, read from the engine's documented output. */
const INVITE_LINE = 'Content-Signal: search=yes, ai-train=yes';
const DECLINE_LINE = 'Content-Signal: ai-train=no';

/**
 * Write a made site as a new site gets it, ready to build in a scratch directory.
 * @returns {Promise<{ dir: string, record: any, writeRecord: (record: any) => Promise<void> }>} the
 *  site's directory, its parsed `cairn-site.json`, and a writer that replaces the file
 */
async function madeSite() {
  const dir = await mkdtemp(path.join(tmpdir(), 'cairn-record-build-'));
  writeMadeSite({ site: dir });
  // Link each installed package rather than the folder: a linked folder would share Vite's
  // `.vite` pre-bundle cache with any other build of the showcase's packages, and two builds
  // racing on it fail with "a new version of the pre-bundle".
  await mkdir(path.join(dir, 'node_modules'));
  for (const entry of await readdir(path.join(showcase, 'node_modules'))) {
    if (entry === '.vite') continue;
    await symlink(path.join(showcase, 'node_modules', entry), path.join(dir, 'node_modules', entry));
  }
  const recordPath = path.join(dir, 'cairn-site.json');
  return {
    dir,
    record: JSON.parse(await readFile(recordPath, 'utf8')),
    writeRecord: (record) => writeFile(recordPath, JSON.stringify(record, null, 2) + '\n'),
  };
}

/**
 * Regenerate the manifest, then build.
 * @param {string} dir the site's directory
 * @returns {Promise<void>}
 */
async function manifestAndBuild(dir) {
  await run('npx', ['cairn', 'manifest'], { cwd: dir, maxBuffer: 64 * 1024 * 1024 });
  await run('npm', ['run', 'build'], { cwd: dir, maxBuffer: 64 * 1024 * 1024 });
}

/**
 * Run a build that must fail.
 * @param {string} dir the site's directory
 * @returns {Promise<string>} the build's stdout and stderr, which carry the failure's line
 */
async function failingBuild(dir) {
  const error = await run('npm', ['run', 'build'], { cwd: dir, maxBuffer: 64 * 1024 * 1024 }).then(
    () => undefined,
    (e) => e,
  );
  expect(error, 'the build should have failed').toBeDefined();
  expect(error.code, 'the build should exit nonzero').not.toBe(0);
  return `${error.stdout}\n${error.stderr}`;
}

/**
 * The text a prerender wrote for a page or a file the site serves.
 * @param {string} dir the site's directory
 * @param {string} relative a path under `.svelte-kit/output/prerendered`
 * @returns {Promise<string>} the file's text
 */
function prerendered(dir, relative) {
  return readFile(path.join(dir, '.svelte-kit', 'output', 'prerendered', relative), 'utf8');
}

/**
 * Every file under a directory, as text, joined.
 * @param {string} root a directory
 * @returns {Promise<string>} the concatenated text of every file beneath it
 */
async function allText(root) {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  const parts = await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map((entry) => readFile(path.join(entry.parentPath, entry.name), 'utf8').catch(() => '')),
  );
  return parts.join('\n');
}

test('an unset posture builds the base robots.txt and an invite or decline adds its directive', TIMEOUT, async () => {
  const unset = await madeSite();
  try {
    expect(unset.record.aiPosture, 'the showcase record sets no posture').toBeUndefined();
    await manifestAndBuild(unset.dir);
    const base = await prerendered(unset.dir, 'pages/robots.txt');
    expect(base).not.toContain('Content-Signal');
    expect(base).toBe(
      `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${unset.record.deploy.publicOrigin}/sitemap.xml\n`,
    );

    for (const [posture, line] of [
      ['invite', INVITE_LINE],
      ['decline', DECLINE_LINE],
    ]) {
      await unset.writeRecord({ ...unset.record, aiPosture: posture });
      await manifestAndBuild(unset.dir);
      const robots = await prerendered(unset.dir, 'pages/robots.txt');
      expect(robots, `${posture} robots.txt`).toContain(line);
      expect(robots, `${posture} robots.txt`).not.toBe(base);
    }
  } finally {
    await rm(unset.dir, { recursive: true, force: true });
  }
});

test('every deploy value changed in the record alone reaches where the site uses it', TIMEOUT, async () => {
  const site = await madeSite();
  try {
    const changed = {
      publicOrigin: 'https://changed-origin.test',
      emailFrom: 'sender@changed-origin.test',
      github: { owner: 'changedowner', repo: 'changedrepo', branch: 'changedbranch', appId: '424242', installationId: '737373' },
    };
    await site.writeRecord({ ...site.record, aiPosture: 'invite', deploy: changed });
    await manifestAndBuild(site.dir);

    expect(await prerendered(site.dir, 'pages/index.html')).toMatch(
      new RegExp(`<link[^>]*rel="canonical"[^>]*href="${changed.publicOrigin}`),
    );
    expect(await prerendered(site.dir, 'pages/feed.xml')).toContain(changed.publicOrigin);

    const server = await allText(path.join(site.dir, '.cloudflare', 'output', 'v1', 'workers', 'default', 'bundle'));
    for (const value of [changed.emailFrom, ...Object.values(changed.github)]) {
      expect(server, `the built server output lacks ${value}`).toContain(value);
    }
  } finally {
    await rm(site.dir, { recursive: true, force: true });
  }
});

test('a missing, unparseable, or origin-less record fails the build with one line', TIMEOUT, async () => {
  const site = await madeSite();
  try {
    const recordPath = path.join(site.dir, 'cairn-site.json');

    // The engine's plugin skips its check for a site with no record, so a missing record fails where
    // `src/site/cairn.config.ts` imports it.
    await rm(recordPath);
    expect(await failingBuild(site.dir)).toContain('Failed to load url ../../cairn-site.json');

    await writeFile(recordPath, '{ "kind": ');
    expect(await failingBuild(site.dir)).toContain('cairn-site.json: not valid JSON (');

    const { publicOrigin: _gone, ...deploy } = site.record.deploy;
    await site.writeRecord({ ...site.record, deploy });
    expect(await failingBuild(site.dir)).toContain(
      "cairn-site.json: deploy.publicOrigin must have required property 'publicOrigin'",
    );
  } finally {
    await rm(site.dir, { recursive: true, force: true });
  }
});

/**
 * Run the made site's record test.
 * @param {string} dir the site's directory
 * @returns {Promise<string | undefined>} the run's output when it fails, or undefined when it passes
 */
async function recordTest(dir) {
  return run('npx', ['vitest', 'run', 'src/site/record.test.ts'], { cwd: dir, maxBuffer: 64 * 1024 * 1024 }).then(
    () => undefined,
    (e) => `${e.stdout}\n${e.stderr}`,
  );
}

test("the site's origin test passes when the record and cloudflare.config.ts agree and names both when they differ", TIMEOUT, async () => {
  const site = await madeSite();
  try {
    const configPath = path.join(site.dir, 'cloudflare.config.ts');
    const config = await readFile(configPath, 'utf8');
    const origin = /(PUBLIC_ORIGIN: bindings\.text\()"[^"]*"/;
    expect(config).toMatch(origin);
    const agreeing = site.record.deploy.publicOrigin;
    await writeFile(configPath, config.replace(origin, `$1${JSON.stringify(agreeing)}`));
    expect(await recordTest(site.dir)).toBeUndefined();

    const drifted = 'https://drifted-origin.test';
    await site.writeRecord({ ...site.record, deploy: { ...site.record.deploy, publicOrigin: drifted } });
    expect(await recordTest(site.dir)).toContain(
      `deploy.publicOrigin in cairn-site.json is ${drifted}, but PUBLIC_ORIGIN in cloudflare.config.ts is ${agreeing}`,
    );
  } finally {
    await rm(site.dir, { recursive: true, force: true });
  }
});

test("a made site's record test fails when the migrate script names another id", TIMEOUT, async () => {
  const site = await madeSite();
  try {
    const config = await readFile(path.join(site.dir, 'cloudflare.config.ts'), 'utf8');
    const declared = /AUTH_DB: bindings\.d1\(\{ name: "[^"]*", id: "([^"]*)" \}\)/.exec(config)?.[1];
    expect(declared, 'the config declares AUTH_DB with an id').toBeDefined();
    const pkgPath = path.join(site.dir, 'package.json');
    const pkg = JSON.parse(await readFile(pkgPath, 'utf8'));
    expect(pkg.scripts.migrate).toContain(declared);
    expect(await recordTest(site.dir)).toBeUndefined();

    const other = '11111111-2222-4333-8444-555555555555';
    pkg.scripts.migrate = pkg.scripts.migrate.replace(declared, other);
    await writeFile(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    expect(await recordTest(site.dir)).toContain(
      `the migrate script in package.json applies to ${other}, but AUTH_DB in cloudflare.config.ts is ${declared}`,
    );
  } finally {
    await rm(site.dir, { recursive: true, force: true });
  }
});

