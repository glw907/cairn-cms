// cairn-cms: `cairn update`, run through the frame in a Git site the test writes, with a stand-in
// `npm` first on `PATH`. The stand-in installs by writing the same files npm writes, so these cover
// each refusal and each restore without a network. The real npm, type check, and doctor run in
// `site-copies.test.ts`.
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Outcome } from '../../lib/cli/command.js';
import { runCli } from '../../lib/cli/frame.js';

const ROOT = process.cwd();
const RECORD_TEXT = readFileSync(join(ROOT, 'examples/showcase/cairn-site.json'), 'utf8');
const ENGINE = '@glw907/cairn-cms';
const DEV = '@glw907/cairn-cms-dev';

/**
 * The stand-in `npm`. It logs each call. An install that names packages writes both at the version
 * given, one that names none puts back the versions `package.json` holds, and `run` and `exec`
 * exit 0. `NPM_FAILS` names the call that exits 1 instead, after it wrote what it writes. `run` also
 * sends its parent the signal `NPM_SIGNAL` names, and writes the files `NPM_WRITES` holds.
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
    fs.writeFileSync(path, JSON.stringify({ name, version: manifest[kind][name] }));
  }
}
const call = args[0] === 'install' ? (named.length > 0 ? 'install' : 'reinstall') : args[0];
if (call === 'run' && process.env.NPM_SIGNAL) process.kill(process.ppid, process.env.NPM_SIGNAL);
if (call === 'run') for (const [path, text] of Object.entries(JSON.parse(process.env.NPM_WRITES ?? '{}'))) fs.writeFileSync(path, text);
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
  vi.stubEnv('GIT_CONFIG_GLOBAL', '/dev/null');
  vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1');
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
    vi.stubEnv('GIT_CEILING_DIRECTORIES', scratch);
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
});
