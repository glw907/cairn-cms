// cairn-cms: how the `cairn` command starts another program. Each test starts a real child, so what
// it checks is what the program receives. The Windows branches run here with `process.platform` set
// to `win32`, which proves the branch and not Windows itself.
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runChild, runNpm } from '../../lib/cli/site/child.js';

const TOKENS = [
  'CLOUDFLARE_API_TOKEN',
  'CLOUDFLARE_API_KEY',
  'CLOUDFLARE_EMAIL',
  'CF_API_TOKEN',
  'CF_API_KEY',
  'CF_EMAIL',
  'GITHUB_TOKEN',
  'GH_TOKEN',
  'GITHUB_APP_PRIVATE_KEY_B64',
  'CAIRN_CF_API_TOKEN',
  'CAIRN_CF_READ_TOKEN',
  'CAIRN_CF_SETUP_TOKEN',
  'CAIRN_GH_READ_TOKEN',
];

/** The names that point `cf` at another host, sign-in app, profile, account, or zone, or add to its requests. */
const AIMS = [
  'CLOUDFLARE_AUTH_USE_KEYRING',
  'CLOUDFLARE_AUTH_PROFILE',
  'CLOUDFLARE_API_BASE_URL',
  'CF_API_BASE_URL',
  'CLOUDFLARE_API_HEADERS',
  'CLOUDFLARE_ACCOUNT_ID',
  'CF_ACCOUNT_ID',
  'CLOUDFLARE_ZONE_ID',
  'WRANGLER_API_ENVIRONMENT',
  'WRANGLER_AUTH_DOMAIN',
  'WRANGLER_AUTH_URL',
  'WRANGLER_TOKEN_URL',
  'WRANGLER_REVOKE_URL',
  'CLOUDFLARE_CLIENT_ID',
  'CLOUDFLARE_COMPLIANCE_REGION',
  'CLOUDFLARE_ACCESS_CLIENT_ID',
  'CLOUDFLARE_ACCESS_CLIENT_SECRET',
  'WRANGLER_CF_AUTHORIZATION_TOKEN',
];

const { execPath, platform } = process;
let scratch: string;

/** Sets a property of `process` that is no environment variable; `afterEach` puts both back. */
function setProcess(name: 'execPath' | 'platform', value: string): void {
  Object.defineProperty(process, name, { ...Object.getOwnPropertyDescriptor(process, name), value });
}

/** The environment a child started with these additions sees. */
async function childSees(env?: Record<string, string>): Promise<Record<string, string>> {
  const result = await runChild(execPath, ['-p', 'JSON.stringify(process.env)'], { cwd: scratch, env });
  expect(result.code, result.stderr).toBe(0);
  return JSON.parse(result.stdout);
}

/** Writes a program that prints its label and its arguments, and returns its path. */
function putEcho(path: string, label: string): string {
  const file = join(scratch, path);
  mkdirSync(dirname(file), { recursive: true });
  const text = `#!${execPath}\nconsole.log(JSON.stringify([${JSON.stringify(label)}, ...process.argv.slice(2)]));\n`;
  writeFileSync(file, text, { mode: 0o755 });
  return file;
}

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), 'cairn-child-'));
});

afterEach(() => {
  setProcess('platform', platform);
  setProcess('execPath', execPath);
  vi.unstubAllEnvs();
  rmSync(scratch, { recursive: true, force: true });
});

describe('runChild', () => {
  it('gives a child none of the Cloudflare or GitHub token names', async () => {
    for (const name of TOKENS) vi.stubEnv(name, 'planted');
    vi.stubEnv('CAIRN_TEST_KEPT', 'kept');
    const seen = await childSees();
    expect(Object.keys(seen).filter((name) => TOKENS.includes(name))).toEqual([]);
    expect(Object.values(seen)).not.toContain('planted');
    expect(seen).toMatchObject({ CAIRN_TEST_KEPT: 'kept', PATH: process.env.PATH });
  });

  it('gives a child none of the names that aim cf at another host or account', async () => {
    for (const name of AIMS) vi.stubEnv(name, 'planted');
    expect(Object.keys(await childSees()).filter((name) => AIMS.includes(name))).toEqual([]);
  });

  it('gives a child no inherited GIT_ variable', async () => {
    for (const name of ['GIT_DIR', 'GIT_CONFIG_COUNT', 'GIT_SSL_NO_VERIFY', 'GIT_ANY_NEW_NAME']) vi.stubEnv(name, 'planted');
    vi.stubEnv('Git_Dir', 'planted');
    vi.stubEnv('GITHUB_REPOSITORY', 'kept');
    const gitNames = (seen: Record<string, string>): string[] => Object.keys(seen).filter((name) => /^git_/i.test(name));
    const seen = await childSees({ GIT_AUTHOR_NAME: 'given' });
    expect(gitNames(seen).sort()).toEqual(['GIT_AUTHOR_NAME', 'Git_Dir']);
    expect(seen).toMatchObject({ GIT_AUTHOR_NAME: 'given', GITHUB_REPOSITORY: 'kept' });
    setProcess('platform', 'win32');
    expect(gitNames(await childSees())).toEqual([]);
  });

  it('matches a token name without case on Windows', async () => {
    vi.stubEnv('Cloudflare_Api_Token', 'planted');
    // Elsewhere the two spellings are two variables, and only one is a token.
    expect(await childSees()).toMatchObject({ Cloudflare_Api_Token: 'planted' });
    setProcess('platform', 'win32');
    expect(Object.values(await childSees())).not.toContain('planted');
  });

  it('gives a child the variables its caller adds', async () => {
    vi.stubEnv('CLOUDFLARE_API_TOKEN', 'planted');
    // Of two spellings, Node on Windows passes on the one that sorts first, which here is the inherited one.
    vi.stubEnv('CAIRN_TEST_NAME', 'inherited');
    const env = { CLOUDFLARE_API_TOKEN: 'given', Cairn_Test_Name: 'added' };
    expect(await childSees(env)).toMatchObject({ ...env, CAIRN_TEST_NAME: 'inherited' });
    setProcess('platform', 'win32');
    const seen = await childSees(env);
    expect(seen).toMatchObject(env);
    expect(seen).not.toHaveProperty('CAIRN_TEST_NAME');
  });

  it('an abort ends the child', async () => {
    const abort = new AbortController();
    let child = 0;
    const running = runChild(execPath, ['-e', 'console.log(process.pid); setInterval(() => {}, 1000)'], {
      cwd: scratch,
      signal: abort.signal,
      onOutput: (chunk) => (child = Number(chunk)),
    });
    await vi.waitFor(() => expect(child).toBeGreaterThan(0));
    expect(process.kill(child, 0)).toBe(true);
    abort.abort();
    await expect(running).rejects.toMatchObject({ name: 'AbortError' });
    // Signal 0 only asks whether the process exists.
    await vi.waitFor(() => expect(() => process.kill(child, 0)).toThrow('ESRCH'));
  });

  it('hands each chunk of output to onOutput as it arrives', async () => {
    // The child ends only once its first chunk has been handed over, so a late hand-over never ends.
    const flag = join(scratch, 'seen');
    const program = `
      const { existsSync } = require('node:fs');
      process.stdout.write('first');
      const timer = setInterval(() => {
        if (!existsSync(${JSON.stringify(flag)})) return;
        clearInterval(timer);
        process.stderr.write('second');
      }, 5);`;
    const seen: [string, string][] = [];
    const result = await runChild(execPath, ['-e', program], {
      cwd: scratch,
      onOutput: (chunk, stream) => {
        seen.push([stream, chunk]);
        writeFileSync(flag, '');
      },
    });
    expect(seen).toEqual([['stdout', 'first'], ['stderr', 'second']]);
    expect(result).toEqual({ code: 0, stdout: 'first', stderr: 'second' });
  });
});

describe('runNpm', () => {
  it('starts npm through node on Windows and by name elsewhere', async () => {
    putEcho('bin/npm', 'by name');
    vi.stubEnv('PATH', `${join(scratch, 'bin')}${delimiter}${process.env.PATH}`);
    const args = ['install', 'a & b'];
    const started = async (): Promise<string[]> => JSON.parse((await runNpm(args, { cwd: scratch })).stdout);
    vi.stubEnv('npm_execpath', putEcho('launcher/npm-cli.js', 'npm_execpath'));
    expect(await started()).toEqual(['by name', ...args]);

    setProcess('platform', 'win32');
    expect(await started()).toEqual(['npm_execpath', ...args]);

    // Another package manager's launcher, and then none, both fall back to the npm beside `node`.
    putEcho('node/node_modules/npm/bin/npm-cli.js', 'beside node');
    symlinkSync(execPath, join(scratch, 'node/node'));
    setProcess('execPath', join(scratch, 'node/node'));
    vi.stubEnv('npm_execpath', putEcho('launcher/pnpm.cjs', 'pnpm'));
    expect(await started()).toEqual(['beside node', ...args]);
    vi.stubEnv('npm_execpath', undefined);
    expect(await started()).toEqual(['beside node', ...args]);
  });
});
