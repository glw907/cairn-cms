// cairn-cms: `cairn update`, run through the frame in a Git site the test writes, with a stand-in
// `npm` first on `PATH`. The stand-in installs by writing the same files npm writes, so these cover
// each refusal and each restore without a network. The real npm, type check, and doctor run in
// `site-copies.test.ts`.
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Outcome } from '../../lib/cli/command.js';
import { runCli } from '../../lib/cli/frame.js';
import type { FileLedger } from '../../lib/cli/site/saved-files.js';
import { hashText } from '../../lib/cli/site/stock-index.js';
import { applyFileChanges, planSiteFiles, type FileChange } from '../../lib/cli/site/update-files.js';
import { siteFiles } from '../../lib/scaffold/site-files.js';
import type { SiteRecord } from '../../lib/site/record.js';

// No shipped feature adds a route yet, so the running version has a sample one.
vi.mock('../../lib/scaffold/feature-shells.js', () => ({
  FEATURE_SHELLS: new Map([['src/routes/(site)/tags/+page.svelte', { feature: 'tags', text: '<h1>Tags</h1>\n' }]]),
  FEATURE_VIEWS: new Map(),
}));

const ROOT = process.cwd();
const RECORD_TEXT = readFileSync(join(ROOT, 'examples/showcase/cairn-site.json'), 'utf8');
const ENGINE = '@glw907/cairn-cms';
const DEV = '@glw907/cairn-cms-dev';

/**
 * The published entry of the engine the stand-in installs. It lists the files `NEW_FILES` holds, and
 * first writes the ones `READ_WRITES` holds, as a person saving a file at that moment would.
 */
const FAKE_SCAFFOLD = `import { writeFileSync } from 'node:fs';
export function siteFiles() {
  for (const [path, text] of Object.entries(JSON.parse(process.env.READ_WRITES ?? '{}'))) writeFileSync(path, text);
  if (process.env.NEW_FILES === 'broken') throw new Error('the new table is broken');
  return JSON.parse(process.env.NEW_FILES ?? '[]');
}
`;

/**
 * The stand-in `npm`. It logs each call. An install that names packages writes both at the version
 * given, one that names none puts back the versions `package.json` holds, and `run` and `exec`
 * exit 0. `NPM_FAILS` names the call that exits 1 instead, after it wrote what it writes. `run` also
 * sends its parent the signal `NPM_SIGNAL` names, writes the files `NPM_WRITES` holds, and makes a
 * folder at the path `NPM_BLOCKS` names.
 */
const FAKE_NPM = `#!${process.execPath}
const fs = require('node:fs');
const { join, dirname } = require('node:path');
const args = process.argv.slice(2);
fs.appendFileSync(process.env.NPM_LOG, args.join(' ') + '\\n');
const named = args.filter((arg) => arg.startsWith('@glw907/'));
const manifest = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const kinds = { '${ENGINE}': 'dependencies', '${DEV}': 'devDependencies' };
if (args[0] === 'install') {
  for (const arg of named) {
    const at = arg.lastIndexOf('@');
    manifest[kinds[arg.slice(0, at)]][arg.slice(0, at)] = arg.slice(at + 1);
  }
  if (named.length > 0) fs.writeFileSync('package.json', JSON.stringify(manifest));
  fs.writeFileSync('package-lock.json', JSON.stringify({ wrote: args }));
  for (const [name, kind] of Object.entries(kinds)) {
    const path = join('node_modules', name, 'package.json');
    fs.mkdirSync(dirname(path), { recursive: true });
    const exports = { './package.json': './package.json', './scaffold': './scaffold.js' };
    fs.writeFileSync(path, JSON.stringify({ name, version: manifest[kind][name], type: 'module', exports }));
    fs.writeFileSync(join(dirname(path), 'scaffold.js'), ${JSON.stringify(FAKE_SCAFFOLD)});
  }
}
const call = args[0] === 'install' ? (named.length > 0 ? 'install' : 'reinstall') : args[0];
if (call === 'run' && process.env.NPM_SIGNAL) process.kill(process.ppid, process.env.NPM_SIGNAL);
if (call === 'run') for (const [path, text] of Object.entries(JSON.parse(process.env.NPM_WRITES ?? '{}'))) fs.writeFileSync(path, text);
if (call === 'run' && process.env.NPM_BLOCKS) fs.mkdirSync(process.env.NPM_BLOCKS, { recursive: true });
if ((process.env.NPM_FAILS ?? '').split(',').includes(call)) {
  console.error('the stand-in npm failed at ' + call);
  process.exit(1);
}
`;

let scratch: string;
let site: string;

/** Writes a file under the site folder, making its folders. */
function put(path: string, text: string): void {
  mkdirSync(dirname(join(site, path)), { recursive: true });
  writeFileSync(join(site, path), text);
}

/** A file of the site, as text. */
const read = (path: string): string => readFileSync(join(site, path), 'utf8');

/** Runs Git in the site and returns what it printed. */
const git = (...args: string[]): string => execFileSync('git', args, { cwd: site, encoding: 'utf8' });

/** Commits every file of the site. */
function commit(message: string): void {
  git('add', '--all');
  git('-c', 'user.name=cairn test', '-c', 'user.email=test@example.invalid', 'commit', '--quiet', '--message', message);
}

/** The versions installed in the site's `node_modules`, the engine's first. */
const installed = (): string[] => [ENGINE, DEV].map((name) => JSON.parse(read(`node_modules/${name}/package.json`)).version);

/** Each call the stand-in npm got, its first argument alone. */
const npmCalls = (): string[] => {
  const log = join(scratch, 'npm.log');
  return existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map((line) => line.split(' ')[0]) : [];
};

const ROBOTS = 'src/routes/robots.txt/+server.ts';
const SITEMAP = 'src/routes/sitemap.xml/+server.ts';
const CHECK_YML = '.github/workflows/check.yml';
const ARCHIVE_PAGE = 'src/routes/(site)/archive/[page]/+page.svelte';
const ARCHIVE_LOAD = 'src/routes/(site)/archive/[page]/+page.server.ts';

/** The text the running version writes at a path. */
function stock(path: string): string {
  const text = siteFiles(JSON.parse(RECORD_TEXT)).find((file) => file.path === path)?.text;
  if (text === undefined) throw new Error(`the running version writes no ${path}`);
  return text;
}

/** Writes files as the running version writes them. */
function putStock(...paths: string[]): void {
  for (const path of paths) put(path, stock(path));
}

/** Sets the files the version about to be installed writes, each as `[path, text, kind]`. */
function newVersionWrites(...files: [path: string, text: string, kind?: string][]): void {
  vi.stubEnv('NEW_FILES', JSON.stringify(files.map(([path, text, kind = 'shell']) => ({ path, kind, text }))));
}

/** The path of each file the site's index lists. */
const indexed = (): string[] => Object.keys(JSON.parse(read('.cairn-stock/index.json')).files);

/** Runs `cairn update` in the site, with the named npm calls failing. */
function update(args: string[] = ['2.0.0'], fails = ''): Promise<Outcome> {
  vi.stubEnv('NPM_FAILS', fails);
  return runCli(['update', ...args]);
}

/** The site is on its first commit's files, with the version it started on installed. */
function expectRestored(): void {
  expect(git('status', '--porcelain')).toBe('');
  expect(installed()).toEqual(['1.0.0', '1.0.0']);
}

beforeEach(() => {
  scratch = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'cairn-update-'));
  site = join(scratch, 'site');
  const bin = join(scratch, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'npm'), FAKE_NPM);
  chmodSync(join(bin, 'npm'), 0o755);
  put('cairn-site.json', RECORD_TEXT);
  put('.gitignore', 'node_modules\n.dev.vars\n');
  put('package.json', `${JSON.stringify({ dependencies: { [ENGINE]: '1.0.0' }, devDependencies: { [DEV]: '1.0.0' } }, null, 2)}\n`);
  put('package-lock.json', '{"the":"first lockfile"}\n');
  put('.dev.vars', 'SECRET=kept\n');
  for (const name of [ENGINE, DEV]) put(`node_modules/${name}/package.json`, JSON.stringify({ name, version: '1.0.0' }));
  // The command's git inherits no `GIT_` name, so an empty home keeps this computer's git config out.
  vi.stubEnv('HOME', scratch);
  vi.stubEnv('XDG_CONFIG_HOME', undefined);
  git('init', '--quiet');
  commit('The site');
  vi.stubEnv('PATH', `${bin}${delimiter}${process.env.PATH}`);
  vi.stubEnv('NPM_LOG', join(scratch, 'npm.log'));
  vi.spyOn(process, 'cwd').mockReturnValue(site);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  rmSync(scratch, { recursive: true, force: true });
});

describe('cairn update', () => {
  it('installs both packages, runs both checks, and records the version in the index', async () => {
    const outcome = await update();
    expect(outcome.stderr).toBeUndefined();
    expect(outcome.exitCode).toBe(0);
    expect(outcome.stdout).toContain('Updated cairn from 1.0.0 to 2.0.0.');
    expect(installed()).toEqual(['2.0.0', '2.0.0']);
    expect(JSON.parse(read('.cairn-stock/index.json')).engine).toBe('2.0.0');
    expect(npmCalls()).toEqual(['install', 'run', 'exec']);
  });

  it('installs the latest tag when no version is named', async () => {
    await update([]);
    expect(readFileSync(process.env.NPM_LOG!, 'utf8')).toContain(`${ENGINE}@latest ${DEV}@latest`);
  });

  it('installs and restores with scripts off', async () => {
    await update(['2.0.0'], 'run');
    const installs = readFileSync(process.env.NPM_LOG!, 'utf8').split('\n').filter((line) => line.startsWith('install '));
    expect(installs).toHaveLength(2);
    for (const line of installs) expect(line.split(' ')).toContain('--ignore-scripts');
  });

  it('refuses a tree with an untracked file with site.tree-not-clean and installs nothing', async () => {
    // A site can tell Git to leave untracked files out of its status; the refusal still sees one.
    git('config', 'status.showUntrackedFiles', 'no');
    put('notes.txt', 'mine\n');
    const outcome = await update();
    expect(outcome.exitCode).toBe(1);
    expect(outcome.stderr).toContain('site.tree-not-clean');
    expect(outcome.stderr).toContain('?? notes.txt');
    expect(npmCalls()).toEqual([]);
    expect(read('notes.txt')).toBe('mine\n');
    expect(installed()).toEqual(['1.0.0', '1.0.0']);
  });

  it('refuses a folder Git does not track with site.tree-not-clean', async () => {
    rmSync(join(site, '.git'), { recursive: true });
    const outcome = await update();
    expect(outcome).toMatchObject({ exitCode: 1, stderr: expect.stringContaining('site.tree-not-clean') });
    expect(npmCalls()).toEqual([]);
  });

  it('refuses a path or a URL as the version and installs nothing', async () => {
    for (const spec of ['file:../other', 'npm:other@1.0.0', 'owner/repo', 'https://example.com/a.tgz']) {
      const outcome = await update([spec]);
      expect(outcome).toMatchObject({ exitCode: 1, stderr: expect.stringContaining(`${spec} isn't a version or an npm tag`) });
    }
    expect(npmCalls()).toEqual([]);
  });

  it('restores when cairn doctor fails after the install', async () => {
    const outcome = await update(['2.0.0'], 'exec');
    expect(outcome.exitCode).toBe(1);
    expect(outcome.stderr).toContain('site.update-check-failed: cairn doctor failed with cairn 2.0.0 installed:');
    expect(outcome.stderr).toContain('the stand-in npm failed at exec');
    expect(outcome.stderr).toContain('Every file is as it was, and cairn 1.0.0 is installed again.');
    expect(npmCalls()).toEqual(['install', 'run', 'exec', 'install']);
    expectRestored();
    expect(read('.dev.vars')).toBe('SECRET=kept\n');
  });

  it('restores when the install fails', async () => {
    const outcome = await update(['2.0.0'], 'install');
    expect(outcome.exitCode).toBe(1);
    expect(outcome.stderr).toContain("site.update-install-failed: npm couldn't install cairn 2.0.0:");
    expect(outcome.stderr).toContain('the stand-in npm failed at install');
    expect(npmCalls()).toEqual(['install', 'install']);
    expectRestored();
  });

  it('restores a site with no lockfile to no lockfile', async () => {
    rmSync(join(site, 'package-lock.json'));
    commit('No lockfile');
    expect((await update(['2.0.0'], 'run')).exitCode).toBe(1);
    expect(existsSync(join(site, 'package-lock.json'))).toBe(false);
    expectRestored();
  });

  // The stand-in exits 0 after it signals, as a child does when only this process gets the signal.
  it.each(['SIGINT', 'SIGHUP', 'SIGTERM'])('restores when %s stops it during the checks', async (signal) => {
    const listeners = process.listenerCount(signal);
    vi.stubEnv('NPM_SIGNAL', signal);
    const outcome = await update();
    expect(outcome.exitCode).toBe(1);
    expect(outcome.stderr).toContain(`cairn update was stopped by ${signal}.\n\nEvery file is as it was`);
    expect(npmCalls()).toEqual(['install', 'run', 'install']);
    expectRestored();
    expect(process.listenerCount(signal)).toBe(listeners);
  });

  it('keeps an edit someone made during the checks, outside the restored site', async () => {
    vi.stubEnv('TMPDIR', scratch);
    vi.stubEnv('NPM_WRITES', JSON.stringify({ 'package.json': '{"mine":true}' }));
    const outcome = await update(['2.0.0'], 'exec');
    expectRestored();
    const kept = /package\.json was edited during the update\. The edited text is at (.*)\.$/m.exec(outcome.stderr ?? '')?.[1];
    expect(readFileSync(kept!, 'utf8')).toBe('{"mine":true}');
    expect(outcome.stderr).not.toContain('package-lock.json was edited');
  });

  it('keeps what another command saved in the index during the checks', async () => {
    await update();
    commit('Updated');
    const index = JSON.parse(read('.cairn-stock/index.json'));
    const home = { copy: 'src/theme/Home.svelte', module: 'themes/waymark/Home.svelte', engine: '2.0.0', pristine: '.cairn-stock/src/theme/Home.svelte' };
    vi.stubEnv('NPM_WRITES', JSON.stringify({ '.cairn-stock/index.json': JSON.stringify({ ...index, takenOver: { Home: home } }) }));
    expect((await update(['3.0.0'])).exitCode).toBe(0);
    expect(JSON.parse(read('.cairn-stock/index.json'))).toMatchObject({ engine: '3.0.0', takenOver: { Home: home } });
  });

  it('says what is not restored when the reinstall fails', async () => {
    const outcome = await update(['2.0.0'], 'run,reinstall');
    expect(outcome.exitCode).toBe(1);
    expect(outcome.stderr).toContain("the site isn't fully restored:\n  npm install failed: the stand-in npm failed at reinstall");
    expect(git('status', '--porcelain')).toBe('');
  });

  it('a failed restore says to run npm ci --ignore-scripts', async () => {
    const outcome = await update(['2.0.0'], 'run,reinstall');
    expect(outcome.stderr).toContain('Then run npm ci --ignore-scripts to reinstall.');
  });

  it("reads the new version's table in a child, never the running one's", async () => {
    putStock(ROBOTS);
    commit('The robots shell');
    newVersionWrites([ROBOTS, `// from 2.0.0\n${stock(ROBOTS)}`]);
    const outcome = await update();
    expect(outcome.stderr).toBeUndefined();
    expect(read(ROBOTS)).toBe(`// from 2.0.0\n${stock(ROBOTS)}`);
    expect(outcome.stdout).toContain(`Rewritten with the new version's text:\n  ${ROBOTS}\n`);
    expect(indexed()).toContain(ROBOTS);
    // A second run finds the file as cairn wrote it, so the hash it recorded was the new text's.
    commit('Updated');
    newVersionWrites([ROBOTS, stock(ROBOTS)]);
    expect((await update(['3.0.0'])).exitCode).toBe(0);
    expect(read(ROBOTS)).toBe(stock(ROBOTS));
  });

  it('keeps and names each file it did not write or someone changed', async () => {
    const humans = 'src/routes/humans.txt/+server.ts';
    put(SITEMAP, `// mine\n${stock(SITEMAP)}`);
    put(CHECK_YML, `# mine\n${stock(CHECK_YML)}`);
    put(humans, '// my own route\n');
    commit('My edits');
    const later = stock(CHECK_YML).replace('node-version: 24', 'node-version: 26');
    newVersionWrites([SITEMAP, '// new\n'], [CHECK_YML, later, 'generated'], [humans, '// new\n'], [ROBOTS, '// new\n']);
    const outcome = await update();
    expect(outcome.exitCode, outcome.stderr).toBe(0);
    // The robots shell is on the running version's list and gone from the site, so it stays gone.
    expect(git('status', '--porcelain').match(/ (src|\.github)\/.*/g)).toBeNull();
    expect(outcome.stdout).toContain(`  ${SITEMAP} (edited)\n`);
    expect(outcome.stdout).toContain(`  ${CHECK_YML} (edited)\n`);
    expect(outcome.stdout).toContain(`  ${humans} (the new version writes a file here, but the site already has one)\n`);
    expect(outcome.stdout).toContain(`  ${ROBOTS} (deleted from the site, so not written again)\n`);
    expect(outcome.stdout?.split('\n').filter((line) => /^[-+][^-+]/.test(line))).toEqual([
      expect.stringMatching(/^-.*node-version: 24$/),
      expect.stringMatching(/^\+.*node-version: 26$/),
    ]);
    expect(outcome.stdout).not.toContain('# mine');
    expect(indexed()).not.toContain(humans);
  });

  it('takes a file that already holds the new text as one cairn wrote', async () => {
    put(SITEMAP, '// new\n');
    commit('Ahead of the update');
    newVersionWrites([SITEMAP, '// new\n']);
    const outcome = await update();
    expect(outcome.stdout).not.toContain(SITEMAP);
    commit('Updated');
    newVersionWrites([SITEMAP, '// newer\n']);
    await update(['3.0.0']);
    expect(read(SITEMAP)).toBe('// newer\n');
  });

  it('files a turned-off feature leaves are headed as unused by the site', async () => {
    const tags = 'src/routes/(site)/tags/+page.svelte';
    putStock(ROBOTS);
    put(tags, '<h1>Tags</h1>\n');
    const files = Object.fromEntries([ROBOTS, tags].map((path) => [path, { kind: 'shell', sha256: hashText(read(path)) }]));
    put('.cairn-stock/index.json', JSON.stringify({ engine: '1.0.0', files, takenOver: {} }));
    commit('Turn the tags feature off');
    newVersionWrites([ROBOTS, stock(ROBOTS)]);
    const outcome = await update(['1.0.0']);
    expect(outcome.stdout).toContain(`\nDeleted, because the site no longer uses them:\n  ${tags}\n\n`);
    expect(outcome.stdout).not.toContain('the new version no longer writes them');
    expect(existsSync(join(site, tags))).toBe(false);
    expect(indexed()).toEqual([ROBOTS]);
  });

  it('files a new version drops keep a true heading', async () => {
    putStock(ROBOTS);
    commit('Files');
    const outcome = await update();
    expect(outcome.stdout).toContain(`\nDeleted, because the new version no longer writes them:\n  ${ROBOTS}\n\n`);
    expect(outcome.stdout).not.toContain('the site no longer uses them');
  });

  it('never deletes a file the new version leaves to the site', async () => {
    putStock(ROBOTS);
    commit('The robots shell');
    newVersionWrites([ROBOTS, '// the first text\n', 'owner']);
    expect((await update()).exitCode).toBe(0);
    expect(read(ROBOTS)).toBe(stock(ROBOTS));
    expect(indexed()).not.toContain(ROBOTS);
  });

  it('deletes a dropped route, and keeps every file of one that holds an edit', async () => {
    putStock(ROBOTS);
    put(ARCHIVE_PAGE, `<!-- mine -->\n${stock(ARCHIVE_PAGE)}`);
    putStock(ARCHIVE_LOAD);
    commit('Three shells');
    const outcome = await update();
    expect(outcome.stdout).toContain(`Deleted, because the new version no longer writes them:\n  ${ROBOTS}\n`);
    expect(existsSync(join(site, dirname(ROBOTS)))).toBe(false);
    expect(read(ARCHIVE_LOAD)).toBe(stock(ARCHIVE_LOAD));
    expect(outcome.stdout).toContain(`  ${ARCHIVE_PAGE} (cairn no longer writes it; kept because it was edited)\n`);
    expect(outcome.stdout).toContain(`  ${ARCHIVE_LOAD} (cairn no longer writes it; kept because +page.svelte beside it was edited)\n`);
  });

  it('never deletes a file outside the site that a changed index names', async () => {
    const outside = join(scratch, 'outside.txt');
    writeFileSync(outside, stock(ROBOTS));
    const files = { 'src/../../outside.txt': { kind: 'shell', sha256: hashText(stock(ROBOTS)) } };
    put('.cairn-stock/index.json', JSON.stringify({ engine: '1.0.0', files, takenOver: {} }));
    commit('A changed index');
    expect((await update()).exitCode).toBe(0);
    expect(existsSync(outside)).toBe(true);
  });

  it('puts back each file it wrote or deleted when a check fails, and says which', async () => {
    const security = 'src/routes/security.txt/+server.ts';
    putStock(ROBOTS, SITEMAP);
    commit('Two shells');
    newVersionWrites([SITEMAP, '// new\n'], [security, '// new\n']);
    const outcome = await update(['2.0.0'], 'run');
    expect(outcome.exitCode).toBe(1);
    const [before, after] = (outcome.stderr ?? '').split('site.update-check-failed');
    expect(before).toContain(`Rewritten with the new version's text:\n  ${SITEMAP}\n`);
    expect(before).toContain(`Added:\n  ${security}\n`);
    expect(before).toContain(`no longer writes them:\n  ${ROBOTS}\n`);
    expect(after).toContain('Every file is as it was, and cairn 1.0.0 is installed again.');
    expectRestored();
    expect(existsSync(join(site, dirname(security)))).toBe(false);
  });

  it('restores when the new version cannot list its files', async () => {
    vi.stubEnv('NEW_FILES', 'broken');
    const outcome = await update();
    expect(outcome.exitCode).toBe(1);
    expect(outcome.stderr).toContain("site.update-check-failed: cairn 2.0.0 couldn't list the files it writes for this site:");
    expect(outcome.stderr).toContain('the new table is broken');
    expectRestored();
  });

  it('keeps a link that points nowhere where the new version writes a file', async () => {
    const security = 'src/routes/security.txt/+server.ts';
    mkdirSync(join(site, dirname(security)), { recursive: true });
    symlinkSync('gone.ts', join(site, security));
    commit('A dangling link');
    newVersionWrites([security, '// new\n']);
    const outcome = await update();
    expect(outcome.stdout).toContain(`  ${security} (the new version writes a file here, but the site already has one)\n`);
    expect(readlinkSync(join(site, security))).toBe('gone.ts');
  });

  it('keeps a link where cairn writes a file, even one whose target holds the text', async () => {
    put('shared/robots.ts', stock(ROBOTS));
    mkdirSync(join(site, dirname(ROBOTS)), { recursive: true });
    symlinkSync('../../../shared/robots.ts', join(site, ROBOTS));
    commit('A linked shell');
    const outcome = await update();
    expect(outcome.stdout).toContain(`  ${ROBOTS} (cairn no longer writes it; kept because it was edited)\n`);
    expect(readlinkSync(join(site, ROBOTS))).toBe('../../../shared/robots.ts');
  });

  it('keeps a file that sits where a new route needs a folder', async () => {
    put('src/routes/humans.txt', 'mine\n');
    commit('A file, not a folder');
    newVersionWrites(['src/routes/humans.txt/+server.ts', '// new\n']);
    const outcome = await update();
    expect(outcome.exitCode, outcome.stderr).toBe(0);
    expect(outcome.stdout).toContain('  src/routes/humans.txt/+server.ts (the new version writes a file here');
    expect(read('src/routes/humans.txt')).toBe('mine\n');
  });

  it('puts a deleted file back with its mode', async () => {
    putStock(ROBOTS);
    chmodSync(join(site, ROBOTS), 0o755);
    commit('An executable shell');
    const outcome = await update(['2.0.0'], 'run');
    expect(outcome.stderr).toContain('Every file is as it was');
    expectRestored();
  });

  it('keeps a dropped route that uses a copy on every later update, when no version lists it', async () => {
    const page = 'src/routes/old/+page.svelte';
    const load = 'src/routes/old/+page.server.ts';
    put(page, "<script>import Archive from '#theme/Archive.svelte';</script>\n");
    put(load, '// the load\n');
    const files = Object.fromEntries([page, load].map((path) => [path, { kind: 'shell', sha256: hashText(read(path)) }]));
    const copy = 'src/theme/Archive.svelte';
    const entry = { copy, module: 'themes/waymark/Archive.svelte', engine: '1.0.0', pristine: `.cairn-stock/${copy}` };
    put('.cairn-stock/index.json', JSON.stringify({ engine: '1.0.0', files, takenOver: { Archive: entry } }));
    commit('A route an earlier update kept');
    // The stand-in clears nothing in the package, so the stock file it needs can be laid in first.
    put(`node_modules/${ENGINE}/src/lib/themes/waymark/Archive.svelte`, '');
    const outcome = await update();
    expect(outcome.exitCode, outcome.stderr).toBe(0);
    expect(outcome.stdout).toContain(`  ${page} (cairn no longer writes it; kept because it uses ${copy})\n`);
    expect(outcome.stdout).toContain(`  ${load} (cairn no longer writes it; kept because +page.svelte beside it uses ${copy})\n`);
    expect(existsSync(join(site, load))).toBe(true);
  });

  it('keeps a dropped load beside a page someone edited and the new version still writes', async () => {
    put(ARCHIVE_PAGE, `<!-- mine -->\n${stock(ARCHIVE_PAGE)}`);
    putStock(ARCHIVE_LOAD);
    commit('An edited page');
    newVersionWrites([ARCHIVE_PAGE, '<!-- new -->\n']);
    const outcome = await update();
    expect(outcome.stdout).toContain(`  ${ARCHIVE_LOAD} (cairn no longer writes it; kept because +page.svelte beside it was edited)\n`);
    expect(read(ARCHIVE_LOAD)).toBe(stock(ARCHIVE_LOAD));
  });

  it('puts the index back with its mode, or as the link it was', async () => {
    put('.cairn-stock/index.json', JSON.stringify({ engine: '1.0.0', files: {}, takenOver: {} }));
    chmodSync(join(site, '.cairn-stock/index.json'), 0o755);
    commit('An executable index');
    expect((await update(['2.0.0'], 'run')).stderr).toContain('Every file is as it was');
    expectRestored();

    renameSync(join(site, '.cairn-stock/index.json'), join(site, 'index-elsewhere.json'));
    symlinkSync('../index-elsewhere.json', join(site, '.cairn-stock/index.json'));
    commit('A linked index');
    expect((await update(['2.0.0'], 'run')).stderr).toContain('Every file is as it was');
    expectRestored();
  });

  it('reinstalls the old version when a file it was to rewrite is read-only', async () => {
    putStock(SITEMAP);
    chmodSync(join(site, SITEMAP), 0o444);
    commit('A read-only shell');
    newVersionWrites([SITEMAP, '// new\n']);
    const outcome = await update();
    expect(outcome.exitCode).toBe(1);
    expect(outcome.stderr).toContain('EACCES');
    expect(outcome.stderr).toContain('Every file is as it was, and cairn 1.0.0 is installed again.');
    expectRestored();
  });

  it('puts back every other file, and reinstalls, when one cannot be put back', async () => {
    putStock(ROBOTS, SITEMAP);
    commit('Two shells');
    // A folder at the deleted shell's path stops that one file from coming back.
    vi.stubEnv('NPM_BLOCKS', ROBOTS);
    newVersionWrites([SITEMAP, '// new\n']);
    const outcome = await update(['2.0.0'], 'run');
    expect(outcome.stderr).toContain(`the site isn't fully restored:\n  ${ROBOTS} couldn't be put back: `);
    expect(read(SITEMAP)).toBe(stock(SITEMAP));
    expect(installed()).toEqual(['1.0.0', '1.0.0']);
  });

  it('keeps an edit to package.json made while it reads the new version', async () => {
    vi.stubEnv('TMPDIR', scratch);
    vi.stubEnv('READ_WRITES', JSON.stringify({ 'package.json': '{"mine":true}' }));
    const outcome = await update(['2.0.0'], 'run');
    expectRestored();
    const kept = /package\.json was edited during the update\. The edited text is at (.*)\.$/m.exec(outcome.stderr ?? '')?.[1];
    expect(readFileSync(kept!, 'utf8')).toBe('{"mine":true}');
  });
});

describe('applyFileChanges', () => {
  it('leaves a file someone changed after the plan was made, and names it', async () => {
    putStock(ROBOTS, SITEMAP);
    const files = Object.fromEntries([ROBOTS, SITEMAP].map((path) => [path, { kind: 'shell' as const, sha256: hashText(stock(path)) }]));
    const added = 'src/routes/security.txt/+server.ts';
    const next = [SITEMAP, added].map((path) => ({ path, kind: 'shell' as const, text: '// new\n' }));
    const plan = await planSiteFiles({ root: site, record: JSON.parse(RECORD_TEXT) as SiteRecord, index: { engine: '1.0.0', files, takenOver: {} }, next, from: '1.0.0', to: '2.0.0' });
    expect(plan.changes.map((change) => change.kind).sort()).toEqual(['added', 'deleted', 'rewritten']);
    for (const path of [ROBOTS, SITEMAP, added]) put(path, '// typed just now\n');
    const ledger: FileLedger = { saved: new Map(), written: new Map() };
    const done: FileChange[] = [];
    await applyFileChanges(site, plan, done, ledger);
    expect(done).toEqual([]);
    expect(ledger.saved.size).toBe(0);
    for (const path of [ROBOTS, SITEMAP, added]) expect(read(path)).toBe('// typed just now\n');
    expect(plan.kept.map((file) => file.path).sort()).toEqual([ROBOTS, SITEMAP, added].sort());
    expect(plan.files).toEqual(files);
  });
});
