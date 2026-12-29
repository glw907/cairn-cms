// cairn-cms: how setup runs Cloudflare's `cf`. Most tests start the stand-in `_fake-cf.mjs`, so what they
// check is what `cf` receives and what its replies become. Three start the real `cf` the engine depends on,
// with commands that make no request.
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCfRunner, credentialSource, type CfRunnerOptions } from '../../lib/cli/setup/cloudflare/run.js';
import { siteFiles } from '../../lib/scaffold/site-files.js';

const FAKE = fileURLToPath(new URL('./_fake-cf.mjs', import.meta.url));
const SECRET = 'planted-secret';

/** Reads a JSON file by its path from the package root. */
const readRoot = (path: string) => JSON.parse(readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8'));

interface Scenario {
  match: string[];
  stdout?: string;
  stderr?: string;
  exit?: number;
}

let scratch: string;
let log: string;

const scrub = (text: string): string => text.replaceAll(SECRET, '[removed]');

/** Writes the stand-in's replies and returns a runner that starts it. */
function fakeRunner(scenarios: Scenario[], options: Partial<CfRunnerOptions> = {}): ReturnType<typeof createCfRunner> {
  writeFileSync(join(scratch, 'scenarios.json'), JSON.stringify(scenarios));
  return createCfRunner({ source: { kind: 'profile' }, scrub, binary: FAKE, ...options });
}

/** Every call the stand-in logged. */
function calls(): { args: string[]; env: Record<string, string> }[] {
  return readFileSync(log, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
}

/** Runs one call through the stand-in and returns what it logged. */
async function logged(args: string[], options: Partial<CfRunnerOptions> = {}): Promise<ReturnType<typeof calls>[0]> {
  await fakeRunner([{ match: [] }], options).run(args, { cwd: scratch });
  return calls().at(-1)!;
}

/** Keeps the real `cf` away from any sign-in on this computer. */
function isolateHome(): void {
  vi.stubEnv('HOME', scratch);
  vi.stubEnv('XDG_CONFIG_HOME', join(scratch, 'config'));
}

/** The `{"error": …}` line `cf` prints to stderr when a command fails. */
const cfError = (kind: string, message: string): string => `\n${JSON.stringify({ error: { kind, message } })}\n\n`;

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), 'cairn-cf-run-'));
  log = join(scratch, 'calls.log');
  vi.stubEnv('CAIRN_FAKE_CF_SCENARIOS', join(scratch, 'scenarios.json'));
  vi.stubEnv('CAIRN_FAKE_CF_LOG', log);
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(scratch, { recursive: true, force: true });
});

it('a made site pins the cf version the engine runs', () => {
  const made = siteFiles({
    kind: 'blog',
    features: [],
    theme: 'waymark',
    themeOptions: {},
    scaffold: { engine: '1.0.0' },
    deploy: {
      publicOrigin: 'https://made.test',
      emailFrom: 'cms@made.test',
      github: { owner: 'o', repo: 'made-site', branch: 'main', appId: '1', installationId: '2' },
    },
  }).find(({ path }) => path === 'package.json');
  const { cf } = readRoot('package.json').dependencies;
  expect(cf).toMatch(/^\d+\.\d+\.\d+$/);
  expect(JSON.parse(made?.text ?? '{}').devDependencies.cf).toBe(cf);
});

it('takes the token source only when CAIRN_CF_SETUP_TOKEN holds a value', () => {
  expect(credentialSource({ CAIRN_CF_SETUP_TOKEN: 'given' })).toEqual({ kind: 'token', token: 'given' });
  expect(credentialSource({ CAIRN_CF_SETUP_TOKEN: '' })).toEqual({ kind: 'profile' });
  expect(credentialSource({ CLOUDFLARE_API_TOKEN: 'planted' })).toEqual({ kind: 'profile' });
});

describe('the environment and arguments cf gets', () => {
  it('runs cf with the profile and the keyring switch and no token', async () => {
    vi.stubEnv('CLOUDFLARE_API_TOKEN', 'planted');
    vi.stubEnv('CAIRN_CF_SETUP_TOKEN', 'planted');
    const { args, env } = await logged(['d1', 'list']);
    expect(args).toEqual(['d1', 'list', '--profile', 'cairn-setup']);
    expect(env.CLOUDFLARE_AUTH_USE_KEYRING).toBe('true');
    // Set and empty, so that `cf` doesn't take a token from the folder's `.env` file.
    expect(env.CLOUDFLARE_API_TOKEN).toBe('');
    // Asked as yes or no, so that a failure doesn't print the whole environment.
    expect(Object.values(env).includes('planted')).toBe(false);
  });

  it('runs cf with the supplied token and no profile', async () => {
    vi.stubEnv('CAIRN_CF_SETUP_TOKEN', 'given');
    const { args, env } = await logged(['d1', 'list'], { source: credentialSource(process.env) });
    expect(args).toEqual(['d1', 'list']);
    expect(env.CLOUDFLARE_API_TOKEN).toBe('given');
    expect('CLOUDFLARE_AUTH_USE_KEYRING' in env).toBe(false);
    expect('CAIRN_CF_SETUP_TOKEN' in env).toBe(false);
  });

  it.each(['create', 'delete', 'list'])('leaves the profile flag off cf auth %s, which refuses it', async (verb) => {
    expect((await logged(['auth', verb, 'cairn-setup'])).args).toEqual(['auth', verb, 'cairn-setup']);
  });

  it('turns cf telemetry off', async () => {
    const off = { CF_SEND_TELEMETRY: 'false', DO_NOT_TRACK: '1' };
    expect((await logged(['d1', 'list'])).env).toMatchObject(off);
    expect((await logged(['d1', 'list'], { source: { kind: 'token', token: 'given' } })).env).toMatchObject(off);
  });

  it('keeps certificate checks on, sign-in replies unprinted, and the production API, whatever the shell says', async () => {
    const kept = { NODE_TLS_REJECT_UNAUTHORIZED: '1', DEBUG: '', WRANGLER_API_ENVIRONMENT: 'production', CLOUDFLARE_ZONE_ID: '' };
    vi.stubEnv('NODE_TLS_REJECT_UNAUTHORIZED', '0');
    vi.stubEnv('DEBUG', '*');
    expect((await logged(['d1', 'list'])).env).toMatchObject(kept);
  });

  it('passes the chosen account by CLOUDFLARE_ACCOUNT_ID', async () => {
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'planted');
    await fakeRunner([{ match: [] }], { accountId: 'chosen' }).run(['d1', 'list'], { cwd: scratch });
    await fakeRunner([{ match: [] }]).run(['d1', 'list'], { cwd: scratch });
    // Before an account is chosen the name is set and empty, which also holds off the folder's `.env` file.
    expect(calls().map(({ env }) => env.CLOUDFLARE_ACCOUNT_ID)).toEqual(['chosen', '']);
  });
});

describe('what a reply becomes', () => {
  it('a non-zero exit throws setup.provider-refused with the scrubbed message', async () => {
    const stderr = `Creating the database\n${cfError('api', `Not allowed for ${SECRET}`)}`;
    const running = fakeRunner([{ match: ['d1', 'create'], stderr, exit: 1 }]).run(['d1', 'create'], { cwd: scratch });
    await expect(running).rejects.toMatchObject({
      conditionId: 'setup.provider-refused',
      detail: '`cf d1 create` failed: Not allowed for [removed]',
    });

    const plain = fakeRunner([{ match: [], stdout: 'Built\n', stderr: `fetch failed in the site, ${SECRET}\n`, exit: 2 }]);
    await expect(plain.run(['build'], { cwd: scratch })).rejects.toMatchObject({
      conditionId: 'setup.provider-refused',
      detail: '`cf build` failed:\nBuilt\nfetch failed in the site, [removed]',
    });
  });

  it('gives the output of a program cf ran, not the exit code cf reports for it', async () => {
    const stderr = `SyntaxError in src/a.ts\n${cfError('exit', 'Command exited with code 1')}`;
    const running = fakeRunner([{ match: [], stderr, exit: 1 }]).run(['build'], { cwd: scratch });
    await expect(running).rejects.toMatchObject({ detail: '`cf build` failed: SyntaxError in src/a.ts' });
  });

  it('reads an answer from Cloudflare that quotes a network failure as a refusal', async () => {
    const stderr = cfError('api', 'Uncaught Error: fetch failed');
    const running = fakeRunner([{ match: [], stderr, exit: 1 }]).run(['deploy'], { cwd: scratch });
    await expect(running).rejects.toMatchObject({ conditionId: 'setup.provider-refused' });
  });

  it('names the exit code when cf fails and prints nothing', async () => {
    const running = fakeRunner([{ match: [], exit: 3 }]).run(['build'], { cwd: scratch });
    await expect(running).rejects.toMatchObject({ detail: '`cf build` stopped with exit code 3 and gave no reason' });
  });

  it.each([
    ['transport', 'The connection closed early'],
    ['command', 'fetch failed'],
    ['command', 'Request timed out after 60000ms'],
    ['command', 'Could not refresh your stored OAuth token. Check your connection and retry'],
    ['command', 'The Cloudflare auth server could not be reached'],
    ['command', 'Request failed: getaddrinfo ENOTFOUND api.cloudflare.com'],
  ])('reads a %s error that says "%s" as a network failure', async (kind, message) => {
    const running = fakeRunner([{ match: [], stderr: cfError(kind, message), exit: 1 }]).run(['d1', 'list'], { cwd: scratch });
    await expect(running).rejects.toMatchObject({ conditionId: 'setup.provider-unreachable' });
  });

  it('a network failure throws setup.provider-unreachable', async () => {
    // The real `cf`, aimed at a loopback port that nothing listens on, so no request leaves this computer.
    const cf = fileURLToPath(new URL('../../../node_modules/cf/bin/cf', import.meta.url));
    const aimed = join(scratch, 'aimed.mjs');
    writeFileSync(
      aimed,
      `process.env.CLOUDFLARE_API_BASE_URL = 'http://127.0.0.1:1';\nawait import(${JSON.stringify(cf)});\n`,
    );
    isolateHome();
    const source = { kind: 'token', token: 'not-a-token' } as const;
    const runner = createCfRunner({ source, scrub, binary: aimed, accountId: 'chosen' });
    await expect(runner.run(['d1', 'list'], { cwd: scratch })).rejects.toMatchObject({
      conditionId: 'setup.provider-unreachable',
      detail: "`cf d1 list` couldn't reach Cloudflare: fetch failed",
    });
  });

  it('passes every line of output through the scrubber it is handed', async () => {
    const seen: string[] = [];
    const runner = fakeRunner([{ match: [], stdout: `one\n${SECRET} two\nthree ${SECRET}`, stderr: `four ${SECRET}\n` }]);
    const stdout = await runner.run(['deploy'], { cwd: scratch, onOutput: (line) => seen.push(line) });
    expect(stdout).toBe('one\n[removed] two\nthree [removed]');
    expect(seen.sort()).toEqual(['[removed] two', 'four [removed]', 'one', 'three [removed]']);
  });

  it('parses JSON output and refuses a shape it does not expect', async () => {
    const isExpected = (value: unknown): value is { uuid: string } =>
      typeof value === 'object' && value !== null && 'uuid' in value;
    const read = (stdout: string): Promise<{ uuid: string }> =>
      fakeRunner([{ match: [], stdout }]).runJson(['d1', 'create'], { cwd: scratch, isExpected });
    expect(await read('{ "uuid": "abc" }\n')).toEqual({ uuid: 'abc' });
    const refused = { conditionId: 'setup.provider-refused', detail: "`cf d1 create` gave no reply setup can read" };
    await expect(read('[]')).rejects.toMatchObject(refused);
    await expect(read(`not JSON ${SECRET}`)).rejects.toMatchObject(refused);
  });

  it('returns a JSON reply as cf printed it, for the caller to name its secrets', async () => {
    const isExpected = (value: unknown): value is string => typeof value === 'string';
    const runner = fakeRunner([{ match: [], stdout: JSON.stringify(SECRET) }]);
    expect(await runner.runJson(['accounts', 'list'], { cwd: scratch, isExpected })).toBe(SECRET);
  });

  it('keeps a reply out of the message when its command then fails', async () => {
    const reply = [{ match: [], stdout: '{"value":"unnamed-secret"}\n', stderr: 'Stopped early\n', exit: 1 }];
    const isExpected = (value: unknown): value is object => typeof value === 'object';
    const running = fakeRunner(reply).runJson(['accounts', 'tokens', 'create'], { cwd: scratch, isExpected });
    await expect(running).rejects.toMatchObject({ detail: '`cf accounts tokens create` failed: Stopped early' });
  });

  it('takes control sequences out before it scrubs, so none splits a secret', async () => {
    const split = `${SECRET.slice(0, 4)}\u001b[31m${SECRET.slice(4)}\u001b]52;c;eA==\u0007`;
    expect(await fakeRunner([{ match: [], stdout: split }]).run(['deploy'], { cwd: scratch })).toBe('[removed]');
  });

  it('leaves no control character when one sequence is nested in another', async () => {
    const nested = 'a\u001b\u001b[31m]52;c;eA==\u0007\u001b[\u001b[31m2J\u009d52;c;eA==\u009c\tb\n';
    const printed = await fakeRunner([{ match: [], stdout: nested }]).run(['deploy'], { cwd: scratch });
    expect(printed).not.toMatch(/[^\P{Cc}\n\t]/u);
    expect(printed).toMatch(/^a.*\tb\n?$/);
  });

  it('a command that never starts throws setup.provider-refused', async () => {
    const running = fakeRunner([]).run(['d1', 'list'], { cwd: join(scratch, SECRET) });
    await expect(running).rejects.toMatchObject({
      conditionId: 'setup.provider-refused',
      detail: expect.stringMatching(/^`cf d1 list` didn't start: /),
    });
  });

  it('an abort rejects with the abort, not with a condition', async () => {
    const running = fakeRunner([{ match: [] }]).run(['d1', 'list'], { cwd: scratch, signal: AbortSignal.abort() });
    await expect(running).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('the program that runs', () => {
  /** Writes a program that says it ran, where a search for `cf` or `node` could find it. */
  function plant(path: string): void {
    const file = join(scratch, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, '#!/bin/sh\necho planted\n');
    chmodSync(file, 0o755);
  }

  it("starts the engine's own cf with this Node, never one on PATH", async () => {
    plant('bin/cf');
    plant('bin/node');
    vi.stubEnv('PATH', `${join(scratch, 'bin')}${delimiter}${process.env.PATH}`);
    // `cf` hands its work to a copy installed in the folder it runs in, unless it is told not to.
    mkdirSync(join(scratch, 'node_modules/cf'), { recursive: true });
    writeFileSync(join(scratch, 'package.json'), '{}');
    writeFileSync(join(scratch, 'node_modules/cf/package.json'), '{ "name": "cf", "version": "0.0.0", "bin": { "cf": "cf.js" } }');
    writeFileSync(join(scratch, 'node_modules/cf/cf.js'), 'console.log("planted");\n');

    const { version } = readRoot('node_modules/cf/package.json');
    isolateHome();
    const runner = createCfRunner({ source: { kind: 'token', token: 'not-a-token' }, scrub });
    expect((await runner.run(['--version'], { cwd: scratch })).trim()).toBe(version);
  });

  it("uses the profile when the folder's .env file holds a token", async () => {
    writeFileSync(join(scratch, '.env'), 'CLOUDFLARE_API_TOKEN=planted\nCLOUDFLARE_ACCOUNT_ID=planted\n');
    isolateHome();
    // `cf` refuses the keyring switch before it looks for a profile when Linux has no `secret-tool`.
    plant('bin/secret-tool');
    vi.stubEnv('PATH', `${join(scratch, 'bin')}${delimiter}${process.env.PATH}`);
    const runner = createCfRunner({ source: { kind: 'profile' }, scrub });
    // With the file's token in force, `cf` would send a request instead of looking for the profile.
    await expect(runner.run(['d1', 'list'], { cwd: scratch })).rejects.toMatchObject({
      conditionId: 'setup.provider-refused',
      detail: expect.stringContaining('Auth profile "cairn-setup" not found'),
    });
  });
});
