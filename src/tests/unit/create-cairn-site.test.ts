// cairn-cms: the `npm create cairn-site` launcher, run against small stand-in engines. A test
// registry serves them through the test's npmrc, so the launcher runs as it does for a stranger,
// with no test-only flag.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ENGINE } from './_site-copy.js';
import { harnessRoot, npmPack, runCommand } from './_site-pack.js';
import { startSiteRegistry, type SiteRegistry } from './_site-registry.js';

const PACKAGE = resolve(__dirname, '../../../packages/create-cairn-site');
const LAUNCHER = join(PACKAGE, 'index.js');
const { version: OWN } = JSON.parse(readFileSync(join(PACKAGE, 'package.json'), 'utf8')) as { version: string };
const NEWER = '99.0.0';
const NEW_FOLDER_TIMEOUT = 60_000;

/** An engine command that prints its version and arguments, then exits 7. */
const ECHO = (version: string) =>
  `console.log(JSON.stringify({ version: '${version}', args: process.argv.slice(2) })); process.exitCode = 7;`;

/** Writes a stand-in engine package into `dir`. */
function writeEngine(dir: string, version: string, bin = ECHO(version)): void {
  mkdirSync(join(dir, 'dist/cli'), { recursive: true });
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: ENGINE, version }));
  writeFileSync(join(dir, 'dist/cli/bin.js'), bin);
}

let registry: SiteRegistry;
let work: string;
const folders: string[] = [];

beforeAll(async () => {
  registry = await startSiteRegistry();
  work = mkdtempSync(join(harnessRoot(), 'cairn-launcher-packs-'));
  await Promise.all(
    [OWN, NEWER].map(async (version) => {
      const source = join(work, version);
      writeEngine(source, version);
      const tarball = await npmPack(source, work, join(work, 'npm-cache'));
      await registry.serve({ tarball, manifest: { name: ENGINE, version } });
    }),
  );
  for (const tag of ['latest', 'next', 'gate']) registry.tag(ENGINE, tag, NEWER);
}, NEW_FOLDER_TIMEOUT);

afterAll(async () => {
  await registry.close();
  rmSync(work, { recursive: true, force: true });
});

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/** A new empty folder. */
function newFolder(): string {
  const folder = mkdtempSync(join(harnessRoot(), 'cairn-launcher-'));
  folders.push(folder);
  return folder;
}

/** A folder whose `node_modules` already holds an engine. */
function folderWithEngine(version: string, bin?: string): string {
  const folder = newFolder();
  writeEngine(join(folder, 'node_modules', ENGINE), version, bin);
  return folder;
}

/** The test's environment, with an empty npm cache, so an engine from another run is never served. */
const env = () => registry.env({ npm_config_cache: join(work, 'install-cache') });

/** Runs the launcher in a folder. */
const launch = (cwd: string, args: string[] = []) =>
  runCommand(process.execPath, [LAUNCHER, ...args], { cwd, env: env() });

describe('create-cairn-site', () => {
  it('it installs the engine at its own version and names no npm tag (Revert proof)', async () => {
    const folder = newFolder();
    const result = await launch(folder);
    expect(JSON.parse(result.stdout), result.stderr).toEqual({ version: OWN, args: ['new'] });
    expect(JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'))).toEqual({
      private: true,
      dependencies: { [ENGINE]: OWN },
    });
    expect(readFileSync(LAUNCHER, 'utf8')).not.toMatch(/\b(latest|next|gate)\b/);
  }, NEW_FOLDER_TIMEOUT);

  it('it uses the engine the folder already has', async () => {
    const folder = folderWithEngine('0.1.0');
    const before = registry.requests.length;
    const result = await launch(folder);
    expect(JSON.parse(result.stdout)).toEqual({ version: '0.1.0', args: ['new'] });
    expect(registry.requests.length).toBe(before);
    expect(existsSync(join(folder, 'package.json'))).toBe(false);
  });

  it("it passes every argument through and returns the engine's exit code", async () => {
    const args = ['--dry-run', '--name', 'Site', '--', '--json', ''];
    const result = await launch(folderWithEngine(OWN), args);
    expect(JSON.parse(result.stdout).args).toEqual(['new', ...args]);
    expect(result.code).toBe(7);
  });

  it('an argument with a space or a shell character reaches the engine unchanged (Revert proof)', async () => {
    const args = ['--name', 'My Site', '$HOME', '`id`', 'a;b', '*', `"it's"`, 'a\\b', 'x && exit 3', 'one\ntwo'];
    const result = await launch(folderWithEngine(OWN), args);
    expect(JSON.parse(result.stdout || '{}').args).toEqual(['new', ...args]);
  });

  it("npm's output goes to stderr", async () => {
    const result = await launch(newFolder());
    expect(result.stderr).toMatch(/added 1 package/);
    expect(result.stdout.trim().split('\n')).toHaveLength(1);
  }, NEW_FOLDER_TIMEOUT);

  it('a failed install says why, even under npm create --silent, and starts no engine', async () => {
    const folder = newFolder();
    writeFileSync(join(folder, 'package.json'), '{ not json');
    const silent = { ...env(), npm_config_loglevel: 'silent' };
    const result = await runCommand(process.execPath, [LAUNCHER], { cwd: folder, env: silent });
    expect(result.code).toBeGreaterThan(0);
    expect(result.stderr).toMatch(/JSON/);
    expect(result.stdout).toBe('');
  }, NEW_FOLDER_TIMEOUT);

  it.each(['SIGINT', 'SIGHUP', 'SIGTERM'] as const)('%s reaches the engine, and the launcher exits 130', async (signal) => {
    const folder = folderWithEngine(OWN, `
      const { writeFileSync } = require('node:fs');
      process.once('${signal}', () => { writeFileSync('got', '${signal}'); process.kill(process.pid, '${signal}'); });
      setInterval(() => {}, 1000);
      console.log('ready');`);
    const child = spawn(process.execPath, [LAUNCHER], { cwd: folder, env: env(), stdio: ['ignore', 'pipe', 'inherit'] });
    child.stdout.once('data', () => child.kill(signal));
    const code = await new Promise((done) => child.on('close', done));
    expect(readFileSync(join(folder, 'got'), 'utf8')).toBe(signal);
    expect(code).toBe(130);
  });
});
