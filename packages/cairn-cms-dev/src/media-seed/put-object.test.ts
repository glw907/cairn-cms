// cairn-cms-dev: how cairn-media-seed starts `cf`. The Windows branches run here with
// `process.platform` set to `win32`, which proves the branch and not Windows itself.
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { realDeps } from './run.js';

// Every call reaches the real `execFileSync` unless a test replaces one; the spy reads arguments and output.
vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:child_process')>();
  return { ...actual, execFileSync: vi.fn(actual.execFileSync) };
});

const { execPath, platform } = process;
const run = vi.mocked(execFileSync);
const PUT = ['site-media', 'media/00/00112233445566aa.png', '/tmp/f.png', 'image/png'] as const;
const CF_ARGS = [
  'cf',
  'r2',
  'objects',
  'put',
  'media/00/00112233445566aa.png',
  '--bucket-name',
  'site-media',
  '--file',
  '/tmp/f.png',
  '--content-type',
  'image/png',
  '--local',
];
let scratch: string;

/** Sets a property of `process` that is no environment variable; `afterEach` puts both back. */
function setProcess(name: 'execPath' | 'platform', value: string): void {
  Object.defineProperty(process, name, { ...Object.getOwnPropertyDescriptor(process, name), value });
}

/** Writes a program that prints its label, arguments, and environment, and returns its path. */
function putEcho(path: string, label: string): string {
  const file = join(scratch, path);
  mkdirSync(dirname(file), { recursive: true });
  const seen = `{ label: ${JSON.stringify(label)}, args: process.argv.slice(2), env: process.env }`;
  writeFileSync(file, `#!${execPath}\nconsole.log(JSON.stringify(${seen}));\n`, { mode: 0o755 });
  return file;
}

/** Uploads one object and returns what the program it started saw. */
function childSaw(): { label: string; args: string[]; env: Record<string, string> } {
  const deps = realDeps(scratch);
  try {
    deps.putObject(...PUT);
  } finally {
    deps.cleanup();
  }
  return JSON.parse(String(run.mock.results.at(-1)?.value));
}

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), 'cairn-put-object-'));
  putEcho('bin/npx', 'by name');
  vi.stubEnv('PATH', `${join(scratch, 'bin')}${delimiter}${process.env.PATH}`);
});

afterEach(() => {
  setProcess('platform', platform);
  setProcess('execPath', execPath);
  vi.unstubAllEnvs();
  rmSync(scratch, { recursive: true, force: true });
});

describe('realDeps.putObject', () => {
  it('uploads with cf r2 objects put into the local simulation, from the site folder', () => {
    run.mockImplementationOnce(() => Buffer.from(''));
    const deps = realDeps('/site');
    try {
      deps.putObject(...PUT);
    } finally {
      deps.cleanup();
    }
    expect(run).toHaveBeenLastCalledWith('npx', CF_ARGS, expect.objectContaining({ cwd: '/site', stdio: 'pipe' }));
  });

  it('starts cf without the Cloudflare and GitHub token names', () => {
    vi.stubEnv('CLOUDFLARE_API_TOKEN', 'planted');
    vi.stubEnv('GITHUB_TOKEN', 'planted');
    vi.stubEnv('Gh_Token', 'planted by case');
    vi.stubEnv('CAIRN_TEST_KEPT', 'kept');
    const { env } = childSaw();
    expect(Object.values(env)).not.toContain('planted');
    // Elsewhere than Windows, another spelling is another variable.
    expect(env).toMatchObject({ CAIRN_TEST_KEPT: 'kept', PATH: process.env.PATH, Gh_Token: 'planted by case' });

    setProcess('platform', 'win32');
    vi.stubEnv('npm_execpath', join(scratch, 'npm/npm-cli.js'));
    putEcho('npm/npx-cli.js', 'npm_execpath');
    const onWindows = Object.values(childSaw().env);
    expect(onWindows).toContain('kept');
    expect(onWindows).not.toContain('planted');
    expect(onWindows).not.toContain('planted by case');
  });

  it('starts npx through node on Windows and by name elsewhere', () => {
    vi.stubEnv('npm_execpath', join(scratch, 'npm/npm-cli.js'));
    putEcho('npm/npx-cli.js', 'npm_execpath');
    expect(childSaw()).toMatchObject({ label: 'by name', args: CF_ARGS });

    setProcess('platform', 'win32');
    expect(childSaw()).toMatchObject({ label: 'npm_execpath', args: CF_ARGS });

    // Another package manager's launcher, and then none, both fall back to the npx beside `node`.
    putEcho('node/node_modules/npm/bin/npx-cli.js', 'beside node');
    symlinkSync(execPath, join(scratch, 'node/node'));
    setProcess('execPath', join(scratch, 'node/node'));
    vi.stubEnv('npm_execpath', join(scratch, 'launcher/pnpm.cjs'));
    expect(childSaw()).toMatchObject({ label: 'beside node', args: CF_ARGS });
    vi.stubEnv('npm_execpath', undefined);
    expect(childSaw()).toMatchObject({ label: 'beside node', args: CF_ARGS });
  });
});
