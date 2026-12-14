import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync, lstatSync, readlinkSync, statSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { repoRoot } from '../repo-root.mjs';
import { themeDir } from './roots.mjs';

const REPO = repoRoot(import.meta.url);
const LAY_IN = path.join(REPO, 'scripts/theme/lay-in.mjs');
// Pennant's folder, a whole theme for the lay-in to copy.
const THEME = themeDir('pennant');

/** A scratch site: a package.json and the app shell the generated names rewrite. */
async function scratchSite(t) {
  const dir = await mkdtemp(path.join(tmpdir(), 'cairn-lay-in-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, 'src'), { recursive: true });
  await writeFile(path.join(dir, 'package.json'), '{ "name": "scratch" }\n');
  await cp(path.join(REPO, 'examples/showcase/src/app.html'), path.join(dir, 'src/app.html'));
  return dir;
}

function layIn(themeDir, siteDir) {
  return spawnSync(process.execPath, [LAY_IN, themeDir, siteDir], { encoding: 'utf8' });
}

test('a lay-in copies the theme, writes the generated names, and leaves the screenshots behind', async (t) => {
  const site = await scratchSite(t);
  const theme = await mkdtemp(path.join(tmpdir(), 'cairn-lay-in-theme-'));
  t.after(() => rm(theme, { recursive: true, force: true }));
  await cp(THEME, theme, { recursive: true });
  await mkdir(path.join(theme, 'screenshots'), { recursive: true });
  await writeFile(path.join(theme, 'screenshots/home.png'), 'png');
  const run = layIn(theme, site);
  assert.equal(run.status, 0, run.stderr);
  for (const file of ['cairn-theme.json', 'theme.css', 'site.css', 'icons.ts', 'fonts/fonts.css', 'theme-names.ts']) {
    assert.ok(existsSync(path.join(site, 'src/theme', file)), `${file} is missing from the lay-in`);
  }
  assert.ok(!existsSync(path.join(site, 'src/theme/screenshots')), 'screenshots must not be laid in');
  const names = await readFile(path.join(site, 'src/theme/theme-names.ts'), 'utf8');
  assert.match(names, /light: 'light'/);
});

test('a lay-in removes a file the theme lacks, so a stale file is gone afterward', async (t) => {
  const site = await scratchSite(t);
  await mkdir(path.join(site, 'src/theme'), { recursive: true });
  await writeFile(path.join(site, 'src/theme/stale.css'), '/* stale */');
  const run = layIn(THEME, site);
  assert.equal(run.status, 0, run.stderr);
  assert.ok(!existsSync(path.join(site, 'src/theme/stale.css')));
  assert.ok(existsSync(path.join(site, 'src/theme/theme.css')));
});

test('a lay-in over a laid-in theme rewrites only the files that changed', async (t) => {
  const site = await scratchSite(t);
  const theme = await mkdtemp(path.join(tmpdir(), 'cairn-lay-in-edit-'));
  t.after(() => rm(theme, { recursive: true, force: true }));
  await cp(THEME, theme, { recursive: true });
  assert.equal(layIn(theme, site).status, 0);
  const stamp = (/** @type {string} */ rel) => statSync(path.join(site, 'src/theme', rel), { bigint: true }).mtimeNs;
  const before = { theme: stamp('theme.css'), header: stamp('components/SiteHeader.svelte') };
  await writeFile(path.join(theme, 'site.css'), '/* edited */\n');
  const run = layIn(theme, site);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(await readFile(path.join(site, 'src/theme/site.css'), 'utf8'), '/* edited */\n');
  assert.equal(stamp('theme.css'), before.theme, 'an unchanged stylesheet is not rewritten');
  assert.equal(stamp('components/SiteHeader.svelte'), before.header, 'an unchanged component is not rewritten');
  assert.ok(existsSync(path.join(site, 'src/theme/theme-names.ts')));
});

test('a lay-in copies a symlink as a link with the same target, and a second lay-in keeps it', async (t) => {
  const site = await scratchSite(t);
  const theme = await mkdtemp(path.join(tmpdir(), 'cairn-lay-in-link-'));
  t.after(() => rm(theme, { recursive: true, force: true }));
  await cp(THEME, theme, { recursive: true });
  symlinkSync('site.css', path.join(theme, 'linked.css'));
  symlinkSync('components', path.join(theme, 'linked-components'));
  for (let pass = 1; pass <= 2; pass++) {
    const run = layIn(theme, site);
    assert.equal(run.status, 0, `lay-in ${pass}: ${run.stderr}`);
    for (const [name, target] of [['linked.css', 'site.css'], ['linked-components', 'components']]) {
      const laid = path.join(site, 'src/theme', name);
      assert.ok(lstatSync(laid).isSymbolicLink(), `lay-in ${pass}: ${name} is not a link`);
      assert.equal(readlinkSync(laid), target, `lay-in ${pass}: ${name} points elsewhere`);
    }
  }
});

test('a manifest with a bad color-mode name is refused before the site copy is touched', async (t) => {
  const site = await scratchSite(t);
  await mkdir(path.join(site, 'src/theme'), { recursive: true });
  await writeFile(path.join(site, 'src/theme/keep.css'), '/* the previous theme */');
  const theme = await mkdtemp(path.join(tmpdir(), 'cairn-lay-in-bad-'));
  t.after(() => rm(theme, { recursive: true, force: true }));
  await cp(THEME, theme, { recursive: true });
  const manifest = JSON.parse(await readFile(path.join(theme, 'cairn-theme.json'), 'utf8'));
  manifest.colorModes.dark = "x'; alert(1)";
  await writeFile(path.join(theme, 'cairn-theme.json'), JSON.stringify(manifest));
  const run = layIn(theme, site);
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /colorModes\.dark/);
  assert.ok(existsSync(path.join(site, 'src/theme/keep.css')), 'the previous theme must survive a refused lay-in');
});

test('a lay-in refuses a theme directory with no manifest, naming the file', async (t) => {
  const site = await scratchSite(t);
  const empty = await mkdtemp(path.join(tmpdir(), 'cairn-lay-in-empty-'));
  t.after(() => rm(empty, { recursive: true, force: true }));
  const run = layIn(empty, site);
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /cairn-theme\.json/);
});

test('a lay-in refuses a site directory with no package.json, naming the file', async (t) => {
  const site = await mkdtemp(path.join(tmpdir(), 'cairn-lay-in-nosite-'));
  t.after(() => rm(site, { recursive: true, force: true }));
  const run = layIn(THEME, site);
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /package\.json/);
});

test('a lay-in refuses swapped arguments and a theme that is the site copy itself', async (t) => {
  const site = await scratchSite(t);
  assert.equal(layIn(THEME, site).status, 0);
  const copy = path.join(site, 'src/theme');
  const same = layIn(copy, site);
  assert.notEqual(same.status, 0);
  assert.match(same.stderr, /overlap/);
  await writeFile(path.join(site, 'cairn-theme.json'), '{}');
  const inside = layIn(site, site);
  assert.notEqual(inside.status, 0);
  assert.match(inside.stderr, /overlap/);
});
