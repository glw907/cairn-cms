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
