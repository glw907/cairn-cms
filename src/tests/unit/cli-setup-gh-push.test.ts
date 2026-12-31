// cairn-cms: the site's first push and the wait for its deploy. The push goes through the real git to a
// loopback server, which hands each request to git's own server program. A wrapper named `git` stands first
// on `PATH` and writes down what each command was given.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { pushSite, waitForWorkflow, type WorkflowOptions } from '../../lib/cli/setup/github/push.js';
import { readRunFile, updateRunFile } from '../../lib/cli/setup/run-file.js';
import { createScrubber, type Scrubber } from '../../lib/cli/setup/scrub.js';
import { startFakeGithub, type FakeRoutes } from './_fake-github.js';

const TOKEN = 'not-a-real-token-for-the-push';
const BASIC = `basic ${Buffer.from(`x-access-token:${TOKEN}`).toString('base64')}`;
const HEADER = `AUTHORIZATION: ${BASIC}`;
const REPOSITORY = 'marlow/tidewater';
const IDENTITY = ['-c', 'user.name=T', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false'];

/** One git command the wrapper saw. */
interface GitCall {
  readonly args: readonly string[];
  readonly env: Readonly<Record<string, string>>;
}

let scratch: string;
let root: string;
let home: string;
let scrubber: Scrubber;
const closers: (() => Promise<void>)[] = [];

/** Runs git in a folder and returns what it printed. */
const git = (cwd: string, ...args: string[]): string => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

/** Every git command so far that the wrapper saw. */
function calls(): GitCall[] {
  const lines = readFileSync(join(scratch, 'calls'), 'utf8').trim().split('\n');
  return lines.map((line) => JSON.parse(line) as GitCall);
}

/** Puts a program named `git` first on `PATH`. It writes down each call, then runs `body`. */
function wrapGit(body: string): void {
  const bin = join(scratch, 'bin');
  mkdirSync(bin, { recursive: true });
  const text = `#!${process.execPath}
const args = process.argv.slice(2);
require('node:fs').appendFileSync(${JSON.stringify(join(scratch, 'calls'))}, JSON.stringify({ args, env: process.env }) + '\\n');
${body}
`;
  writeFileSync(join(bin, 'git'), text, { mode: 0o755 });
  vi.stubEnv('PATH', `${bin}${delimiter}${process.env.PATH}`);
}

/** A body for {@link wrapGit} that runs the real git with the same arguments and environment. */
function realGit(): string {
  const program = join(git(scratch, '--exec-path'), 'git');
  return `const run = require('node:child_process').spawnSync(${JSON.stringify(program)}, args, { stdio: 'inherit' });
process.exit(run.status ?? 1);`;
}

/** Starts a git host that holds one empty repository and takes a push only with the token. */
async function startGitHost(): Promise<{ origin: string; repository: string; authorizations: (string | undefined)[] }> {
  const projects = join(scratch, 'host');
  const repository = join(projects, `${REPOSITORY}.git`);
  mkdirSync(repository, { recursive: true });
  git(repository, 'init', '--quiet', '--bare');
  const backend = join(git(scratch, '--exec-path'), 'git-http-backend');
  const authorizations: (string | undefined)[] = [];
  const server = createServer((incoming, outgoing) => {
    const { authorization } = incoming.headers;
    authorizations.push(authorization);
    if (authorization !== BASIC) {
      outgoing.writeHead(401, { 'www-authenticate': 'Basic realm="GitHub"' }).end();
      return;
    }
    const url = new URL(incoming.url ?? '/', 'http://host');
    const child = spawn(backend, {
      env: {
        PATH: process.env.PATH,
        GIT_CONFIG_NOSYSTEM: '1',
        GIT_CONFIG_GLOBAL: '/dev/null',
        GIT_PROJECT_ROOT: projects,
        GIT_HTTP_EXPORT_ALL: '1',
        REMOTE_USER: 'app',
        REQUEST_METHOD: incoming.method,
        PATH_INFO: url.pathname,
        QUERY_STRING: url.search.slice(1),
        CONTENT_TYPE: incoming.headers['content-type'] ?? '',
        HTTP_CONTENT_ENCODING: String(incoming.headers['content-encoding'] ?? ''),
      },
    });
    incoming.pipe(child.stdin);
    const chunks: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
    child.on('close', () => {
      const reply = Buffer.concat(chunks);
      const split = reply.indexOf('\r\n\r\n');
      const headers = Object.fromEntries(reply.subarray(0, split).toString().split('\r\n').map((line: string) => line.split(/: (.*)/s, 2)));
      outgoing.writeHead(parseInt(headers.Status ?? '200', 10), headers).end(reply.subarray(split + 4));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  closers.push(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  return { origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, repository, authorizations };
}

/** Pushes the site to the host. */
const push = (origin: string, token = TOKEN): Promise<string> =>
  pushSite({ root, repository: REPOSITORY, branch: 'main', token, remoteBase: origin, scrubber });

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), 'cairn-gh-push-'));
  [root, home] = [join(scratch, 'site'), join(scratch, 'home')];
  mkdirSync(root);
  mkdirSync(home);
  vi.stubEnv('HOME', home);
  vi.stubEnv('XDG_CONFIG_HOME', undefined);
  scrubber = createScrubber();
  git(root, 'init', '--quiet', '--initial-branch=main');
  git(root, ...IDENTITY, 'commit', '--quiet', '--allow-empty', '--message', 'First');
});

afterEach(async () => {
  await Promise.all(closers.splice(0).map((close) => close()));
  vi.unstubAllEnvs();
  rmSync(scratch, { recursive: true, force: true });
});

it('pushes with the global and system git config off and the prompt off', async () => {
  const host = await startGitHost();
  // Both files send the push to an address that answers no one.
  const elsewhere = `[url "http://127.0.0.1:9/"]\n\tinsteadOf = ${host.origin}/\n`;
  vi.stubEnv('XDG_CONFIG_HOME', join(scratch, 'xdg'));
  mkdirSync(join(scratch, 'xdg/git'), { recursive: true });
  writeFileSync(join(scratch, 'xdg/git/config'), elsewhere);
  writeFileSync(join(home, '.gitconfig'), elsewhere);
  wrapGit(realGit());

  const commit = await push(host.origin);

  expect(commit).toBe(git(root, 'rev-parse', 'HEAD'));
  expect(git(host.repository, 'rev-parse', 'refs/heads/main')).toBe(commit);
  const pushed = calls().find(({ args }) => args[0] === 'push');
  expect(pushed?.env).toMatchObject({ GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: '' });
  // Git also reads these, for `.netrc`, an older git's config, and a file that takes each connection's keys.
  const folder = pushed?.env.GIT_DIR;
  expect(folder).toContain('cairn-push-');
  expect(pushed?.env).toMatchObject({ HOME: folder, XDG_CONFIG_HOME: folder, SSLKEYLOGFILE: '' });
  expect(calls().find(({ args }) => args[0] === 'init')?.args).toContain('--template=');
});

it("reads none of the site folder's config or hooks for the push", async () => {
  const host = await startGitHost();
  const ran = join(scratch, 'ran');
  git(root, 'config', 'url.http://127.0.0.1:9/.insteadOf', `${host.origin}/`);
  git(root, 'config', 'credential.helper', `!touch '${ran}'; true`);
  writeFileSync(join(root, '.git/hooks/pre-push'), `#!/bin/sh\ntouch '${ran}'\n`, { mode: 0o755 });
  const commit = await push(host.origin);
  expect(git(host.repository, 'rev-parse', 'refs/heads/main')).toBe(commit);
  expect(existsSync(ran)).toBe(false);
});

it('hands git the token by GIT_CONFIG_VALUE_0 and never in an argument or the remote address', async () => {
  const host = await startGitHost();
  wrapGit(realGit());
  await push(host.origin);

  const holders = calls().filter(({ env }) => JSON.stringify(env).includes(HEADER));
  expect(holders).toHaveLength(1);
  expect(holders[0].args[0]).toBe('push');
  expect(holders[0].env).toMatchObject({ GIT_CONFIG_KEY_0: `http.${host.origin}/.extraheader`, GIT_CONFIG_VALUE_0: HEADER });
  const args = calls().flatMap((call) => call.args);
  expect(args).toContain(`${host.origin}/${REPOSITORY}.git`);
  // The scrubber knows the token in every form, so text it leaves alone holds none.
  expect(scrubber.scrub(args.join('\n'))).toBe(args.join('\n'));
  expect(new Set(host.authorizations)).toEqual(new Set([BASIC]));
});

it('writes no credential to .git/config and sets origin to the plain address', async () => {
  const host = await startGitHost();
  git(root, 'config', 'remote.origin.url', 'https://example.com/old.git');
  await push(host.origin);
  // A second run pushes the same commit and leaves one address.
  await push(host.origin);
  expect(git(root, 'config', '--get-all', 'remote.origin.url')).toBe(`${host.origin}/${REPOSITORY}.git`);
  const config = readFileSync(join(root, '.git/config'), 'utf8');
  expect(scrubber.scrub(config)).toBe(config);
  expect(config).not.toMatch(/extraheader/i);
});

it("stops without a prompt when GitHub refuses the token, and leaves another commit's branch alone", async () => {
  const host = await startGitHost();
  const asked = join(scratch, 'asked');
  writeFileSync(join(scratch, 'askpass'), `#!/bin/sh\ntouch '${asked}'\n`, { mode: 0o755 });
  vi.stubEnv('SSH_ASKPASS', join(scratch, 'askpass'));
  await expect(push(host.origin, 'an-expired-token')).rejects.toMatchObject({ conditionId: 'setup.step-failed' });
  expect(existsSync(asked)).toBe(false);

  const first = await push(host.origin);
  git(root, ...IDENTITY, 'commit', '--quiet', '--amend', '--allow-empty', '--message', 'Another first');
  await expect(push(host.origin)).rejects.toMatchObject({ conditionId: 'setup.step-failed' });
  expect(git(host.repository, 'rev-parse', 'refs/heads/main')).toBe(first);
});

it('sends the token nowhere when GitHub answers with a redirect', async () => {
  const other = await startFakeGithub({});
  closers.push(other.close);
  const path = `/${REPOSITORY}.git/info/refs`;
  const host = await startFakeGithub({ [`GET ${path}`]: { status: 302, headers: { location: `${other.origin}${path}?service=git-receive-pack` } } });
  closers.push(host.close);
  await expect(push(host.origin)).rejects.toMatchObject({ conditionId: 'setup.step-failed' });
  expect(host.requests).toHaveLength(1);
  expect(other.requests).toEqual([]);
});

it('git output passes through the scrubber', async () => {
  // This git quotes the header it was given, as a tracing one does.
  wrapGit(`if (args[0] === 'push') {
  console.error('fatal: sent ' + process.env.GIT_CONFIG_VALUE_0 + ' for ${TOKEN}');
  process.exit(128);
}
console.log('0'.repeat(40));`);
  const failure = await push('https://github.com').catch((err: unknown) => err as Error);
  expect(failure).toMatchObject({ conditionId: 'setup.step-failed', message: expect.stringContaining('fatal: sent AUTHORIZATION: basic') });
  const { message } = failure as Error;
  expect(message).toContain('[removed]');
  expect(message).not.toContain(TOKEN);
  expect(message).not.toContain(HEADER.slice(-24));
});

it.each([
  ['control', '\x07'],
  ['zero-width', '\u200b'],
  ['line separator', '\u2028'],
  ['tag', '\u{e0001}'],
])('finds the token in git output that has %s characters inside it', async (_name, character) => {
  const split = TOKEN.replace(/.{7}/g, `$&${character}`);
  wrapGit(`if (args[0] === 'push') {
  console.error(${JSON.stringify(`remote: ${split}\n\x1b\x1b[0m]0;title\x07`)});
  process.exit(128);
}
console.log('0'.repeat(40));`);
  const { message } = await push('https://github.com').catch((err: unknown) => err as Error) as Error;
  expect(message).toContain('remote: [removed]');
  expect(message).not.toMatch(/[^\P{Cc}\n]/u);
});

it("an abort ends git and gives the signal's reason", async () => {
  wrapGit(`if (args[0] === 'push') setInterval(() => {}, 1000);
else console.log('0'.repeat(40));`);
  const abort = new AbortController();
  const running = pushSite({ root, repository: REPOSITORY, branch: 'main', token: TOKEN, remoteBase: 'https://github.com', scrubber, signal: abort.signal });
  const settled = expect(running).rejects.toBe('stopped');
  await vi.waitFor(() => expect(calls().some(({ args }) => args[0] === 'push')).toBe(true));
  abort.abort('stopped');
  await settled;
});

const COMMIT = 'a'.repeat(40);
const RUNS = `GET /repos/${REPOSITORY}/actions/runs`;
const RUNNING = { id: 71, head_sha: COMMIT, status: 'in_progress', conclusion: null };
const ACTIONS = `https://github.com/${REPOSITORY}/actions`;

/** Waits for the deploy on a clock that only the wait's own pauses move. Returns those pauses and the requests too. */
async function wait(route: FakeRoutes[string], options: Partial<WorkflowOptions> = {}) {
  const github = await startFakeGithub({ [RUNS]: route });
  closers.push(github.close);
  const pauses: number[] = [];
  let clock = 0;
  const outcome = await waitForWorkflow({
    root,
    repository: REPOSITORY,
    commit: COMMIT,
    takeToken: async () => TOKEN,
    endpoints: { api: github.origin, web: 'https://github.com' },
    scrubber,
    now: () => clock,
    sleep: async (ms) => {
      pauses.push(ms);
      clock += ms;
    },
    ...options,
  });
  return { outcome, pauses, requests: github.requests };
}

/** Answers with these replies in turn, and then with the last one again. */
function inTurn(...replies: { status?: number; json?: unknown }[]): FakeRoutes[string] {
  let at = 0;
  return () => replies[Math.min(at++, replies.length - 1)];
}

const list = (...runs: object[]) => ({ json: { workflow_runs: runs } });

it('waits for the run of the pushed commit, every 10 seconds for 10 minutes', async () => {
  await updateRunFile(root, () => ({ attention: ['workflow-slow', 'mail-refused'] }));
  const old = { ...RUNNING, id: 70, head_sha: 'b'.repeat(40), status: 'completed', conclusion: 'failure' };
  const done = { ...RUNNING, status: 'completed', conclusion: 'success' };
  const { outcome, pauses, requests } = await wait(inTurn(list(old), { status: 502 }, list(RUNNING, old), list(done, old)));
  expect(outcome).toEqual({ result: 'passed', link: `${ACTIONS}/runs/71` });
  expect(pauses).toEqual([10_000, 10_000, 10_000]);
  expect(requests[0].path).toBe(`/repos/${REPOSITORY}/actions/runs?head_sha=${COMMIT}`);
  expect(requests[0].headers.authorization).toBe(`Bearer ${TOKEN}`);
  // This wait's answer takes the place of an earlier one's.
  expect(await readRunFile(root)).toEqual({ attention: ['mail-refused'] });

  const whole = await wait(list());
  expect(whole.pauses).toEqual(Array(60).fill(10_000));
  expect(whole.outcome).toEqual({ result: 'workflow-slow', link: ACTIONS });
});

it('a failed run adds workflow-failed with its link and does not throw', async () => {
  await updateRunFile(root, () => ({ attention: ['workflow-slow'] }));
  const failed = { ...RUNNING, id: 72, status: 'completed', conclusion: 'failure', html_url: 'https://example.com/elsewhere' };
  const passed = { ...RUNNING, status: 'completed', conclusion: 'success' };
  const { outcome } = await wait(list(passed, failed));
  expect(outcome).toEqual({ result: 'workflow-failed', link: `${ACTIONS}/runs/72` });
  expect(await readRunFile(root)).toEqual({ attention: ['workflow-failed'] });
});

it('a run still going adds workflow-slow', async () => {
  const { outcome } = await wait(list(RUNNING));
  expect(outcome).toEqual({ result: 'workflow-slow', link: `${ACTIONS}/runs/71` });
  expect(await readRunFile(root)).toEqual({ attention: ['workflow-slow'] });
});

it('stops when GitHub refuses to show the runs, and when the run is aborted', async () => {
  await expect(wait({ status: 403, json: {} })).rejects.toMatchObject({ conditionId: 'setup.provider-refused' });
  const abort = new AbortController();
  const sleep = async (): Promise<void> => abort.abort('stopped');
  await expect(wait(list(RUNNING), { signal: abort.signal, sleep })).rejects.toBe('stopped');
  expect(await readRunFile(root)).toEqual({});
});
