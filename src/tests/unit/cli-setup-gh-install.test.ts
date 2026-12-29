import { createVerify, generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { ServerResponse } from 'node:http';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GithubApp } from '../../lib/cli/setup/github/app.js';
import { createInstallationToken, installApp } from '../../lib/cli/setup/github/install.js';
import { startLocalServer, type LocalServer } from '../../lib/cli/setup/github/server.js';
import { deleteAppKey, writeAppKey } from '../../lib/cli/setup/key-file.js';
import { readRunFile, updateRunFile } from '../../lib/cli/setup/run-file.js';
import { createScrubber, type Scrubber } from '../../lib/cli/setup/scrub.js';
import { startFakeGithub, type FakeGithub, type FakeReply, type FakeRoutes } from './_fake-github.js';

const WEB = 'https://github.com';
const INSTALL_URL = `${WEB}/apps/cairn-tidewater/installations/new`;
const { privateKey: PEM, publicKey: PUBLIC } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
});
const APP: GithubApp = { appId: 4521, appSlug: 'cairn-tidewater', clientId: 'Iv23liTidewater', ownerId: 77, ownerLogin: 'marlow' };
const ACCEPTED = { installationId: 31, repositoryId: 900, repositoryName: 'tidewater' };

/** One install on the stand-in. An install on all repositories reaches every one the owner has. */
interface Installed {
  readonly id: number;
  readonly on: 'all' | readonly string[];
  readonly account?: number;
}

let root: string;
let scrubber: Scrubber;
/** The owner's repositories by name, and whether each has files. */
let repositories: Record<string, { id: number; files: boolean }>;
let installs: Installed[];
const closers: (() => Promise<void>)[] = [];

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'cairn-gh-install-'));
  scrubber = createScrubber();
  repositories = { tidewater: { id: 900, files: false } };
  installs = [];
  await updateRunFile(root, () => ({ github: APP }));
  await writeAppKey(root, PEM);
});

afterEach(async () => {
  await Promise.all(closers.splice(0).map((close) => close()));
  rmSync(root, { recursive: true, force: true });
});

function describeRepository(name: string) {
  return { id: repositories[name].id, name, owner: { id: 77, login: 'marlow' } };
}

/** Starts a GitHub that holds `installs` and `repositories`, and removes an install when it's told to. */
async function startGithub(overrides: FakeRoutes = {}): Promise<FakeGithub> {
  let tokens = 0;
  const routes: Record<string, FakeRoutes[string]> = {
    'GET /app/installations': () => ({
      json: installs.map(({ id, on, account = 77 }) => ({ id, account: { id: account }, repository_selection: on === 'all' ? 'all' : 'selected' })),
    }),
    'GET /installation/repositories': () => {
      const held = installs.flatMap(({ on }) => (on === 'all' ? Object.keys(repositories) : on)).map(describeRepository);
      return { json: { total_count: held.length, repositories: held } };
    },
  };
  for (const id of [31, 32, 33, 34]) {
    routes[`POST /app/installations/${id}/access_tokens`] = () => ({ status: 201, json: { token: `not-a-real-token-${id}-${++tokens}` } });
    routes[`DELETE /app/installations/${id}`] = () => {
      installs = installs.filter((install) => install.id !== id);
      return { status: 204 };
    };
  }
  for (const name of ['tidewater', 'harbor']) {
    routes[`GET /repos/marlow/${name}`] = () => (name in repositories ? { json: describeRepository(name) } : { status: 404 });
    routes[`GET /repos/marlow/${name}/git/matching-refs/heads`] = () =>
      repositories[name].files ? { json: [{ ref: 'refs/heads/main' }] } : { status: 409, json: { message: 'Git Repository is empty.' } };
  }
  const github = await startFakeGithub({ ...routes, ...overrides });
  closers.push(github.close);
  return github;
}

/** Starts the wait for the install, as a run does once the app exists. */
async function begin({ github, pollMs = 5, now, signal, server: running }: { github: FakeGithub; pollMs?: number; now?: () => number; signal?: AbortSignal; server?: LocalServer }) {
  const server = running ?? (await startLocalServer({ siteName: 'Tidewater', scrub: scrubber.scrub, signal }));
  closers.push(server.close);
  const open = vi.fn<(address: string) => void>();
  const onWait = vi.fn<(until: number) => void>();
  const onNotice = vi.fn<(line: string) => void>();
  const options = { root, siteName: 'Tidewater', app: APP, endpoints: { api: github.origin, web: WEB }, scrubber, signal };
  const done = installApp({ ...options, server, open, onWait, onNotice, now, pollMs });
  done.catch(() => undefined);
  return { server, open, onWait, onNotice, done };
}

/** Comes back from GitHub's install page, as the browser does, and returns the page it gets. */
async function comeBack(server: LocalServer, id = 31): Promise<string> {
  const answer = await fetch(`${server.origin}/installed?installation_id=${id}&setup_action=install`);
  return (await answer.text()).replaceAll('&amp;', '&');
}

const listRequests = (github: FakeGithub) => github.requests.map(({ method, path }) => `${method} ${path.split('?')[0]}`);
const REPAIRED = 'DELETE /app/installations/31';

/** Waits until the page has been opened, since a browser that comes back sooner is refused. */
async function beginWaiting(github: FakeGithub, signal?: AbortSignal) {
  // A long pause leaves the checks to the browser's visits.
  const run = await begin({ github, pollMs: 60_000, signal });
  await vi.waitFor(() => expect(run.open).toHaveBeenCalled());
  return run;
}

describe('installApp: the check', () => {
  it("lists installations with the app's JWT and never trusts the redirect's id", async () => {
    const github = await startGithub();
    const { server, done } = await beginWaiting(github);
    // Nothing is installed, whatever the redirect says.
    expect(await comeBack(server, 34)).toContain('Only select repositories');
    expect((await readRunFile(root)).github).toEqual(APP);

    installs = [{ id: 31, on: ['tidewater'] }];
    expect(await comeBack(server, 34)).toContain('GitHub is set up');
    expect(await done).toEqual(ACCEPTED);
    expect(github.requests.filter(({ path }) => path.includes('34'))).toEqual([]);

    const lists = github.requests.filter(({ path }) => path.startsWith('/app/installations?'));
    expect(lists.length).toBeGreaterThanOrEqual(3);
    for (const { headers } of lists) {
      const [head, claims, signature] = String(headers.authorization).replace('Bearer ', '').split('.');
      expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toMatchObject({ iss: '4521' });
      expect(createVerify('RSA-SHA256').update(`${head}.${claims}`).verify(PUBLIC, signature, 'base64url')).toBe(true);
    }
  });

  it('accepts one install, on selected repositories, holding one empty repository of the owner', async () => {
    installs = [{ id: 31, on: ['tidewater'] }];
    const github = await startGithub();
    const { server, open, onNotice, done } = await begin({ github });
    expect(await done).toEqual(ACCEPTED);
    expect((await readRunFile(root)).github).toEqual({ ...APP, ...ACCEPTED });
    expect(listRequests(github).filter((request) => request.startsWith('DELETE'))).toEqual([]);
    expect(open).not.toHaveBeenCalled();
    expect(onNotice).not.toHaveBeenCalled();
    await expect(fetch(server.origin)).rejects.toThrow();
  });

  it('takes a repository of another name and says which', async () => {
    repositories.harbor = { id: 901, files: false };
    installs = [{ id: 31, on: ['harbor'] }];
    const { onNotice, done } = await begin({ github: await startGithub() });
    expect(await done).toEqual({ installationId: 31, repositoryId: 901, repositoryName: 'harbor' });
    expect(onNotice.mock.calls).toEqual([['Setup is using the repository marlow/harbor, the one you installed the app on.']]);
  });

  it('keeps the repository an earlier run accepted once the site is in it', async () => {
    await updateRunFile(root, () => ({ github: { ...APP, ...ACCEPTED } }));
    repositories.tidewater.files = true;
    installs = [{ id: 31, on: ['tidewater'] }];
    const github = await startGithub();
    expect(await (await begin({ github })).done).toEqual(ACCEPTED);
    expect(listRequests(github)).not.toContain(REPAIRED);
  });

  it("stops at an install on another account, and doesn't remove it", async () => {
    installs = [{ id: 31, on: ['tidewater'], account: 78 }];
    const github = await startGithub();
    await expect((await begin({ github })).done).rejects.toMatchObject({ conditionId: 'setup.step-failed' });
    expect(listRequests(github)).toEqual(['GET /app/installations']);
  });

  it('waits while GitHub still lists an install the owner removed beside the new one', async () => {
    installs = [{ id: 31, on: 'all' }, { id: 32, on: ['tidewater'] }];
    const github = await startGithub();
    const { server, done } = await beginWaiting(github);
    installs = installs.slice(1);
    await comeBack(server, 32);
    expect(await done).toEqual({ ...ACCEPTED, installationId: 32 });
    expect(listRequests(github)).not.toContain(REPAIRED);
  });

  const emptyRoute = 'GET /repos/marlow/tidewater/git/matching-refs/heads';
  it.each<[string, string, FakeReply]>([
    ['a refused list', 'GET /app/installations', { status: 401, json: { message: 'Bad credentials' } }],
    ['an install of no account', 'GET /app/installations', { json: [{ id: 31, repository_selection: 'all' }] }],
    ['no token', 'POST /app/installations/31/access_tokens', { status: 201, json: {} }],
    ['a repository of another owner', 'GET /installation/repositories', { json: { repositories: [{ id: 900, name: 'tidewater', owner: { id: 78, login: 'other' } }] } }],
    ['a repository name that is a path', 'GET /installation/repositories', { json: { repositories: [{ id: 900, name: '..', owner: { id: 77, login: 'marlow' } }] } }],
    ['an outage in place of the files', emptyRoute, { status: 502, text: '<html>' }],
    ['a conflict that says nothing of empty', emptyRoute, { status: 409, json: { message: 'Conflict' } }],
  ])('removes nothing after %s', async (_, route, reply) => {
    installs = [{ id: 31, on: ['tidewater'] }];
    const github = await startGithub({ [route]: reply });
    await expect((await begin({ github })).done).rejects.toMatchObject({ conditionId: 'setup.provider-refused' });
    expect(listRequests(github)).not.toContain(REPAIRED);
    expect((await readRunFile(root)).github).toEqual(APP);
  });
});

describe('installApp: the repair', () => {
  it('deletes an install on all repositories and offers the page with the repository selected', async () => {
    const github = await startGithub();
    const { server, onWait, done } = await beginWaiting(github);
    installs = [{ id: 31, on: 'all' }];
    const page = await comeBack(server);
    expect(page).toContain('installed on all repositories');
    expect(page).toContain(`href="${INSTALL_URL}/permissions?suggested_target_id=77&repository_ids[]=900"`);
    expect(installs).toEqual([]);
    // The repository's id is read while the install still lets setup see it.
    const requests = listRequests(github);
    expect(requests.indexOf('GET /repos/marlow/tidewater')).toBeLessThan(requests.indexOf(REPAIRED));
    expect(onWait).toHaveBeenCalledTimes(2);

    installs = [{ id: 32, on: ['tidewater'] }];
    expect(await comeBack(server, 32)).toContain('GitHub is set up');
    expect(await done).toEqual({ ...ACCEPTED, installationId: 32 });
  });

  it('deletes an install on a repository with files', async () => {
    repositories.tidewater.files = true;
    const github = await startGithub();
    const { server } = await beginWaiting(github);
    installs = [{ id: 31, on: ['tidewater'] }];
    const page = await comeBack(server);
    expect(page).toContain('<strong>marlow/tidewater</strong> already has files');
    expect(page).toContain(`href="${INSTALL_URL}"`);
    expect(installs).toEqual([]);
    expect((await readRunFile(root)).github).toEqual(APP);
  });

  it('deletes an install on more than one repository', async () => {
    repositories.harbor = { id: 901, files: true };
    const github = await startGithub();
    const { server } = await beginWaiting(github);
    installs = [{ id: 31, on: ['harbor', 'tidewater'] }];
    const page = await comeBack(server);
    expect(page).toContain('installed on more than one repository');
    expect(page).toContain('repository_ids[]=900"');
    expect(installs).toEqual([]);
  });

  it('sends the owner to the new-repository page when the repository does not exist', async () => {
    repositories = {};
    const github = await startGithub();
    const { server } = await beginWaiting(github);
    installs = [{ id: 31, on: 'all' }];
    const page = await comeBack(server);
    expect(page).toContain('Create the repository first');
    expect(page).toContain(`href="${WEB}/new?name=tidewater&visibility=private"`);
    expect(installs).toEqual([]);
  });

  it('stops after three repairs with setup.install-refused', async () => {
    const github = await startGithub();
    const { server, done } = await beginWaiting(github);
    const pages: string[] = [];
    for (const id of [31, 32, 33]) {
      installs = [{ id, on: 'all' }];
      pages.push(await comeBack(server, id));
    }
    expect(pages[1]).toContain('Install the app');
    expect(pages[2]).toContain('Return to the terminal to see what happened');
    await expect(done).rejects.toMatchObject({ conditionId: 'setup.install-refused' });
    expect(listRequests(github).filter((request) => request.startsWith('DELETE'))).toHaveLength(3);
    await expect(fetch(server.origin)).rejects.toThrow();
  });

  it("counts an install once when GitHub's list still shows it", async () => {
    const list = { json: [{ id: 31, account: { id: 77 }, repository_selection: 'all' }] };
    const github = await startGithub({ 'GET /app/installations': list });
    const { server } = await beginWaiting(github);
    await comeBack(server);
    await comeBack(server);
    expect(listRequests(github).filter((request) => request === REPAIRED)).toHaveLength(1);
  });

  it("leaves an install the run file names, because the site may use it", async () => {
    await updateRunFile(root, () => ({ github: { ...APP, ...ACCEPTED } }));
    installs = [{ id: 31, on: 'all' }];
    const github = await startGithub();
    await expect((await begin({ github })).done).rejects.toMatchObject({
      conditionId: 'setup.step-failed',
      message: expect.stringContaining(`${WEB}/settings/installations/31`),
    });
    expect(listRequests(github)).not.toContain(REPAIRED);
  });
});

describe('installApp: the wait', () => {
  it('an install never finished is setup.approval-timed-out, and a second run waits again', async () => {
    const github = await startGithub();
    let time = 0;
    const first = await begin({ github, now: () => time });
    await vi.waitFor(() => expect(listRequests(github).length).toBeGreaterThan(2));
    expect(first.onWait.mock.calls).toEqual([[15 * 60_000]]);
    time = 15 * 60_000;
    await expect(first.done).rejects.toMatchObject({ conditionId: 'setup.approval-timed-out' });
    await expect(fetch(first.server.origin)).rejects.toThrow();

    // GitHub sends the browser to the first run's port, so the second run finds the install by itself.
    const second = await begin({ github });
    await vi.waitFor(() => expect(second.open).toHaveBeenCalledWith(second.server.address));
    expect(await (await fetch(second.server.address)).text()).toContain(`href="${INSTALL_URL}"`);
    installs = [{ id: 31, on: ['tidewater'] }];
    expect(await second.done).toEqual(ACCEPTED);
  });

  it('goes on after one lost request', async () => {
    let calls = 0;
    const github = await startGithub({
      'GET /app/installations': () => {
        calls += 1;
        // A length the body never reaches makes the client lose the answer.
        if (calls === 2) return { headers: { 'content-length': '1', 'transfer-encoding': 'chunked' }, text: '[]' };
        return { json: calls < 4 ? [] : [{ id: 31, account: { id: 77 }, repository_selection: 'selected' }] };
      },
    });
    installs = [{ id: 31, on: ['tidewater'] }];
    expect(await (await begin({ github })).done).toEqual(ACCEPTED);
  });

  it('names the key file when setup cannot sign as the app', async () => {
    await deleteAppKey(root);
    const { done } = await begin({ github: await startGithub() });
    await expect(done).rejects.toMatchObject({ conditionId: 'setup.step-failed', message: expect.stringContaining('.cairn/app-key.json') });
  });

  it('stops with the run', async () => {
    const run = new AbortController();
    const { open, done } = await begin({ github: await startGithub(), pollMs: 60_000, signal: run.signal });
    await vi.waitFor(() => expect(open).toHaveBeenCalled());
    // The first check has ended by the time the wait can be stopped.
    await new Promise((resolve) => setTimeout(resolve, 20));
    run.abort(new Error('stopped'));
    await expect(done).rejects.toThrow('stopped');
  });

  it('stops with the run after a browser has come back', async () => {
    const run = new AbortController();
    const { server, done } = await beginWaiting(await startGithub(), run.signal);
    await comeBack(server);
    await new Promise((resolve) => setTimeout(resolve, 20));
    run.abort(new Error('stopped'));
    await expect(done).rejects.toThrow('stopped');
  });

  it('gives the reason the run stopped when that ends a request', async () => {
    const run = new AbortController();
    const reason = new Error('stopped');
    const github = await startGithub({
      'GET /app/installations': () => {
        run.abort(reason);
        return { json: [] };
      },
    });
    await expect((await begin({ github, signal: run.signal })).done).rejects.toBe(reason);
  });

  it.each([
    ['HTTP/1.1', ''],
    ['HTTP/1.0', 'Connection: keep-alive\r\nTE: chunked\r\n'],
  ])('finds the install while a program asks for the page over %s and never reads it', async (version, headers) => {
    const { server, done } = await beginWaiting(await startGithub());
    const { hostname, port, host } = new URL(server.origin);
    const program = connect(Number(port), hostname).on('error', () => undefined);
    closers.push(async () => void program.destroy());
    program.pause();
    await new Promise((resolve) => program.write(`GET /installed ${version}\r\nHost: ${host}\r\n${headers}\r\n`.repeat(20_000), resolve));
    // Its replies fill the connection before the owner installs the app.
    await new Promise((resolve) => setTimeout(resolve, 500));
    installs = [{ id: 31, on: ['tidewater'] }];
    void comeBack(server).catch(() => undefined);
    expect(await done).toEqual(ACCEPTED);
  });

  it('finds the install when the reply to an earlier visit never goes out', async () => {
    const { server, done } = await beginWaiting(await startGithub());
    const end = ServerResponse.prototype.end;
    const stuck = vi.spyOn(ServerResponse.prototype, 'end').mockImplementation(function (this: ServerResponse, ...args: unknown[]) {
      return this.req.url === '/installed?stuck' ? this : Reflect.apply(end, this, args);
    });
    closers.push(async () => stuck.mockRestore());
    const visit = fetch(`${server.origin}/installed?stuck`).catch(() => undefined);
    await vi.waitFor(() => expect(stuck.mock.contexts.some((reply) => (reply as ServerResponse).req.url === '/installed?stuck')).toBe(true));
    installs = [{ id: 31, on: ['tidewater'] }];
    expect(await comeBack(server)).toContain('GitHub is set up');
    expect(await done).toEqual(ACCEPTED);
    await visit;
  });

  it('goes on in the browser that approved the app, and opens no second page', async () => {
    const server = await startLocalServer({ siteName: 'Tidewater', scrub: scrubber.scrub });
    const created = server.waitForCode(async () => ({ app: APP, next: INSTALL_URL }));
    await fetch(`${server.origin}/manifest?code=abc&state=${server.state}`, { redirect: 'manual' });
    await created;
    const { open, onWait, done } = await begin({ github: await startGithub(), pollMs: 60_000, server });
    await vi.waitFor(() => expect(onWait).toHaveBeenCalled());
    installs = [{ id: 31, on: ['tidewater'] }];
    expect(await comeBack(server)).toContain('GitHub is set up');
    expect(await done).toEqual(ACCEPTED);
    expect(open).not.toHaveBeenCalled();
  });

  it('refuses a browser that comes back before anything waits for it', async () => {
    const server = await startLocalServer({ siteName: 'Tidewater', scrub: scrubber.scrub });
    closers.push(server.close);
    expect((await fetch(`${server.origin}/installed?installation_id=31`)).status).toBe(400);
  });
});

describe('createInstallationToken: the token later steps use', () => {
  const start = async (now?: () => number) => {
    installs = [{ id: 31, on: ['tidewater'] }];
    const github = await startGithub();
    const endpoints = { api: github.origin, web: WEB };
    return { github, take: createInstallationToken({ root, siteName: 'Tidewater', app: APP, endpoints, scrubber, now }, ACCEPTED) };
  };

  it('takes a token for the one repository by repository_ids', async () => {
    const { github, take } = await start();
    expect(await take()).toBe('not-a-real-token-31-1');
    expect(listRequests(github)).toEqual(['POST /app/installations/31/access_tokens']);
    expect(JSON.parse(github.requests[0].body)).toEqual({ repository_ids: [900] });
  });

  it('registers each token with the scrubber', async () => {
    let time = 0;
    const { take } = await start(() => time);
    const first = await take();
    time = 50 * 60_000;
    const second = await take();
    expect(second).not.toBe(first);
    for (const token of [first, second]) expect(scrubber.scrub(`x ${token} x`)).toBe('x [removed] x');
  });

  it('takes another token after 50 minutes', async () => {
    let time = 0;
    const { github, take } = await start(() => time);
    const first = await take();
    time = 50 * 60_000 - 1;
    expect(await take()).toBe(first);
    expect(github.requests).toHaveLength(1);
    time += 1;
    expect(await take()).not.toBe(first);
    expect(github.requests).toHaveLength(2);
  });
});
