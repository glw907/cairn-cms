// cairn-cms: how setup builds, migrates, and deploys a site. Each test starts a stand-in for `cf`, so it checks the
// commands `cf` receives and what setup makes of the replies. A reply here has the shape `cf` 1.4.0 prints. No test
// reaches Cloudflare, and the key is random text.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { build, deploy, migrate } from '../../lib/cli/setup/cloudflare/deploy.js';
import { createCfRunner, type CfRunner } from '../../lib/cli/setup/cloudflare/run.js';
import { writeAppKey } from '../../lib/cli/setup/key-file.js';
import { readRunFile, updateRunFile } from '../../lib/cli/setup/run-file.js';
import { createScrubber, type Scrubber } from '../../lib/cli/setup/scrub.js';

const FAKE = fileURLToPath(new URL('./_fake-cf.mjs', import.meta.url));
const DATABASE = '01234567-89ab-4cde-8f01-23456789abcd';
const MIGRATIONS = ['--dir', 'node_modules/@glw907/cairn-cms/migrations'];
const LIST = ['d1', 'migrations', 'list', DATABASE, ...MIGRATIONS];
const APPLY = ['d1', 'migrations', 'apply', DATABASE, ...MIGRATIONS];
const DEPLOY = ['deploy', '--prebuilt', '--secrets-file', '.cairn/app-key.json'];

interface Scenario {
  match: string[];
  stdout?: string;
  stderr?: string;
  exit?: number;
}

let scratch: string;
let log: string;
let root: string;
let call: { cwd: string };
let scrubber: Scrubber;

/** A runner whose `cf` is a script, with the scrubber a setup run would give it. */
const runner = (binary: string): CfRunner =>
  createCfRunner({ source: { kind: 'token', token: 'given' }, scrub: (text) => scrubber.scrub(text), binary });

function fakeCf(...scenarios: Scenario[]): CfRunner {
  writeFileSync(join(scratch, 'scenarios.json'), JSON.stringify(scenarios));
  return runner(FAKE);
}

/** What a stand-in for `cf` wrote down for each call. */
const calls = (): { args: string[]; env?: Record<string, string>; cwd?: string; secrets?: string }[] =>
  readFileSync(log, 'utf8').trim().split('\n').map((line) => JSON.parse(line));

const commands = (): string[][] => calls().map(({ args }) => args);

/**
 * A runner whose `cf` writes down the folder it runs in and what its secrets file holds, read from that folder
 * as the real one reads it.
 */
function recordingCf(): CfRunner {
  const script = join(scratch, 'recording-cf.mjs');
  const lines = [
    "import { appendFileSync, readFileSync } from 'node:fs';",
    'const args = process.argv.slice(2);',
    "const flag = args.indexOf('--secrets-file');",
    "const secrets = flag === -1 ? undefined : readFileSync(args[flag + 1], 'utf8');",
    `appendFileSync(${JSON.stringify(log)}, JSON.stringify({ args, cwd: process.cwd(), secrets }) + '\\n');`,
  ];
  writeFileSync(script, lines.join('\n'));
  return runner(script);
}

/** Saves a made-up key of several lines, as GitHub's is, and returns it. */
async function saveKey(): Promise<string> {
  const key = Array.from({ length: 3 }, () => `${randomBytes(48).toString('base64')}\n`).join('');
  await writeAppKey(root, key);
  return key;
}

beforeEach(() => {
  scratch = realpathSync(mkdtempSync(join(tmpdir(), 'cairn-cf-deploy-')));
  log = join(scratch, 'calls.log');
  root = join(scratch, 'site');
  mkdirSync(root);
  call = { cwd: root };
  scrubber = createScrubber();
  vi.stubEnv('CAIRN_FAKE_CF_SCENARIOS', join(scratch, 'scenarios.json'));
  vi.stubEnv('CAIRN_FAKE_CF_LOG', log);
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(scratch, { recursive: true, force: true });
});

it('builds with cf build in the site folder', async () => {
  await build.run(recordingCf(), call);
  expect(calls()).toEqual([{ args: ['build'], cwd: root }]);
});

it('build is done when a finished build is newer than the last commit', async () => {
  const committed = 1_800_000_000;
  const date = `${committed} +0000`;
  const identity = ['-c', 'user.name=T', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false'];
  execFileSync('git', ['init', '-q'], { cwd: root });
  execFileSync('git', [...identity, 'commit', '-q', '--allow-empty', '-m', 'First'], {
    cwd: root,
    env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
  });
  const context = { root, step: 'build' };
  // The folder alone is what a build that stopped partway leaves.
  const result = join(root, '.cloudflare/output/v1/config.json');
  mkdirSync(dirname(result), { recursive: true });
  expect(await build.done(context)).toBe(false);

  writeFileSync(result, '{}');
  for (const [finished, done] of [
    [committed - 60, false],
    [committed + 0.9, false],
    [committed + 1, true],
  ] as const) {
    utimesSync(result, finished, finished);
    expect(await build.done(context)).toBe(done);
  }
});

it("applies the engine's migrations to the remote database by id", async () => {
  const applied = [{ name: '0000_auth.sql', status: '✅' }];
  await migrate.run(fakeCf({ match: APPLY, stdout: JSON.stringify(applied) }), DATABASE, call);
  // `cf` works on the remote database unless a command has `--local`.
  expect(commands()).toEqual([APPLY]);
});

it('a migration cf marks as failed stops the run, though cf exits 0', async () => {
  const reply = [
    { name: '0000_auth.sql', status: '✅' },
    { name: '0001_next.sql', status: '❌' },
  ];
  const cf = fakeCf({ match: APPLY, stdout: JSON.stringify(reply) });
  await expect(migrate.run(cf, DATABASE, call)).rejects.toMatchObject({
    conditionId: 'setup.provider-refused',
    message: expect.stringContaining('0001_next.sql'),
  });
});

it('migrate is done when cf reports nothing to apply', async () => {
  expect(await migrate.done(fakeCf({ match: LIST, stdout: '[]' }), DATABASE, call)).toBe(true);
  const pending = JSON.stringify([{ Name: '0000_auth.sql' }]);
  expect(await migrate.done(fakeCf({ match: LIST, stdout: pending }), DATABASE, call)).toBe(false);
  expect(commands()).toEqual([LIST, LIST]);
});

it('deploys the built site with the key file as its secrets file', async () => {
  const key = await saveKey();
  await updateRunFile(root, () => ({ cloudflare: { databaseId: DATABASE } }));
  await deploy.run(recordingCf(), scrubber, call);
  const [{ args, cwd, secrets = '' }] = calls();
  expect({ args, cwd }).toEqual({ args: DEPLOY, cwd: root });
  expect(JSON.parse(secrets)).toEqual({ GITHUB_APP_PRIVATE_KEY_B64: Buffer.from(key).toString('base64') });
  expect(await readRunFile(root)).toEqual({ cloudflare: { databaseId: DATABASE, deployed: true } });
});

it("the shell can't change which Worker gets the deploy or what the build holds", async () => {
  await saveKey();
  const names = [
    'CLOUDFLARE_CI_OVERRIDE_WORKER_NAME',
    'CLOUDFLARE_CI_MATCH_WORKER_TAG',
    'WRANGLER_CI_MATCH_TAG',
    'CLOUDFLARE_PREVIEW_BUILD',
    'VITE_CAIRN_E2E',
  ];
  for (const name of names) vi.stubEnv(name, 'planted');
  const cf = fakeCf({ match: [] });
  await build.run(cf, call);
  await deploy.run(cf, scrubber, call);
  // Set and empty, so that `cf` doesn't fill them from the folder's `.env` file either.
  const cleared = Object.fromEntries(names.map((name) => [name, '']));
  expect(calls().map(({ env }) => env)).toEqual([expect.objectContaining(cleared), expect.objectContaining(cleared)]);
});

it('a missing key file stops the deploy before cf starts', async () => {
  await expect(deploy.run(fakeCf(), scrubber, call)).rejects.toMatchObject({ conditionId: 'setup.step-failed' });
  expect(existsSync(log)).toBe(false);
});

it('deploy is done when the Worker exists and the run file records the first deploy', async () => {
  const account = (...names: string[]) =>
    fakeCf({ match: ['workers', 'list'], stdout: JSON.stringify(names.map((name) => ({ id: name, name }))) });
  expect(await deploy.done(account('my-site'), 'my-site', call)).toBe(false);
  await updateRunFile(root, () => ({ cloudflare: { deployed: true } }));
  expect(await deploy.done(account('my-site'), 'my-site', call)).toBe(true);
  expect(await deploy.done(account('my-site-2'), 'my-site', call)).toBe(false);
});

it('the key never reaches an argument, the output, or an error', async () => {
  const key = await saveKey();
  const base64 = Buffer.from(key).toString('base64');
  const secrets = [base64, base64.slice(40, 80), ...key.trim().split('\n')];
  const leak = `it read ${secrets.join(' and ')}\n`;
  const output: string[] = [];
  const onOutput = (line: string) => void output.push(line);

  const failing = fakeCf({ match: DEPLOY, stdout: leak, stderr: leak, exit: 1 });
  const error = await deploy.run(failing, scrubber, { ...call, onOutput }).catch((err: Error) => err);
  if (!(error instanceof Error)) throw new Error('the deploy passed');
  expect(await readRunFile(root)).toEqual({});
  await deploy.run(fakeCf({ match: DEPLOY, stdout: leak, stderr: leak }), scrubber, { ...call, onOutput });

  // The stand-in's log holds the environment `cf` got beside its arguments.
  const seen = { log: readFileSync(log, 'utf8'), output: output.join('\n'), error: `${error.message}\n${error.stack}` };
  expect(commands()).toEqual([DEPLOY, DEPLOY]);
  expect(seen.output).toContain('it read [removed]');
  expect(seen.error).toContain('it read [removed]');
  for (const [where, text] of Object.entries(seen)) {
    expect(secrets.filter((secret) => text.includes(secret)), where).toEqual([]);
  }
});
