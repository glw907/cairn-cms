import { generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildAuthor, buildManifest, createApp, readApp, type GithubApp } from '../../lib/cli/setup/github/app.js';
import { renderLocalPage, type LocalPage } from '../../lib/cli/setup/github/pages.js';
import { startLocalServer, type LocalServer } from '../../lib/cli/setup/github/server.js';
import { APP_KEY_PATH, readAppKey, writeAppKey } from '../../lib/cli/setup/key-file.js';
import { readRunFile, updateRunFile } from '../../lib/cli/setup/run-file.js';
import { createScrubber, type Scrubber } from '../../lib/cli/setup/scrub.js';
import { startFakeGithub } from './_fake-github.js';

const WEB = 'https://github.com';
const SITE = 'https://tidewater.example';
const CODE = 'a180b1a3d263c81bc6441d7b990bae27d4c10679';
const { privateKey: PEM } = generateKeyPairSync('rsa', {
  modulusLength: 1024,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
});
const ANSWER = {
  id: 4521,
  slug: 'cairn-tidewater',
  client_id: 'Iv23liTidewater',
  owner: { id: 77, login: 'marlow' },
  pem: PEM,
  client_secret: 'not-a-real-client-secret',
  webhook_secret: 'not-a-real-webhook-secret',
};
const APP: GithubApp = { appId: 4521, appSlug: 'cairn-tidewater', clientId: 'Iv23liTidewater', ownerId: 77, ownerLogin: 'marlow' };

type Routes = Parameters<typeof startFakeGithub>[0];

let root: string;
let scrubber: Scrubber;
const closers: (() => Promise<void>)[] = [];

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'cairn-gh-app-'));
  scrubber = createScrubber();
});

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(closers.splice(0).map((close) => close()));
  rmSync(root, { recursive: true, force: true });
});

async function startServer(siteName = 'Tidewater', signal?: AbortSignal): Promise<LocalServer> {
  const server = await startLocalServer({ siteName, scrub: scrubber.scrub, signal });
  closers.push(server.close);
  return server;
}

/** Starts the app step against a stand-in, and waits until it opens its page. */
async function begin(reply: Routes[string] = { status: 201, json: ANSWER }) {
  const github = await startFakeGithub({ [`POST /app-manifests/${CODE}/conversions`]: reply });
  closers.push(github.close);
  const server = await startServer();
  let created!: Promise<GithubApp>;
  const address = await new Promise<string>((open, fail) => {
    const endpoints = { api: github.origin, web: WEB };
    created = createApp({ root, siteName: 'Tidewater', siteOrigin: SITE, endpoints, server, scrubber, open });
    created.catch(fail);
  });
  return { github, server, created, address };
}

/** Follows GitHub's redirect to the local server, as the browser does. */
function land(server: LocalServer, query: Record<string, string> = { code: CODE, state: server.state }): Promise<Response> {
  return fetch(`${server.origin}/manifest?${new URLSearchParams(query)}`, { redirect: 'manual' });
}

const REPAIR = { repository: 'marlow/tidewater', repositoryUrl: `${WEB}/new`, installUrl: `${WEB}/apps/x/installations/new` };
const PAGES: LocalPage[] = [
  { kind: 'start', slug: 'tidewater', repositoryUrl: `${WEB}/new`, appUrl: `${WEB}/settings/apps/new`, manifest: '{}' },
  { kind: 'installed' },
  { kind: 'install', ...REPAIR },
  { kind: 'all-repositories', ...REPAIR },
  { kind: 'several-repositories', ...REPAIR },
  { kind: 'has-files', ...REPAIR },
  { kind: 'no-repository', ...REPAIR },
  { kind: 'wrong-state' },
  { kind: 'failed' },
];

describe('startLocalServer: the loopback server', () => {
  it('listens on 127.0.0.1 at a port the system picks', async () => {
    const one = await startServer();
    const two = await startServer();
    expect(one.origin).toMatch(/^http:\/\/127\.0\.0\.1:[1-9]\d*$/);
    expect(two.origin).not.toBe(one.origin);
    expect(Buffer.from(one.state, 'base64url')).toHaveLength(32);
    expect(two.state).not.toBe(one.state);

    one.show({ kind: 'installed' });
    expect((await fetch(one.address)).status).toBe(200);
    // A server on every address would answer here too.
    await expect(fetch(one.address.replace('127.0.0.1', '127.0.0.2'))).rejects.toThrow();
    await one.close();
    await expect(fetch(one.origin)).rejects.toThrow();
  });

  it('a redirect whose state does not match gets a 400 page and changes nothing', async () => {
    const { github, server, created } = await begin();
    const other = await startServer();
    const wrong: Record<string, string>[] = [
      { code: CODE },
      { code: CODE, state: '' },
      { code: CODE, state: `${server.state}x` },
      { code: CODE, state: other.state },
    ];
    for (const query of wrong) {
      const page = await land(server, query);
      expect(page.status).toBe(400);
      expect(await page.text()).toContain("didn't come from the setup that's running");
    }
    expect(github.requests).toEqual([]);
    expect(await readRunFile(root)).toEqual({});
    expect(existsSync(join(root, APP_KEY_PATH))).toBe(false);

    // The wait goes on, and the right redirect still counts.
    expect((await land(server)).status).toBe(302);
    expect(await created).toEqual(APP);
  });

  it.each(['', '../app', 'a/b', 'a?b', '%2e%2e'])('refuses the code %j even with the right state', async (code) => {
    const { github, server } = await begin();
    expect((await land(server, { code, state: server.state })).status).toBe(400);
    expect(github.requests).toEqual([]);
  });

  it('shows the page and its state only to a browser that has the whole address', async () => {
    const { server, address } = await begin();
    for (const path of ['/', '/?key=', `/?key=${server.state}`, `${new URL(address).pathname}?key=x`]) {
      const answer = await fetch(new URL(path, server.origin));
      expect(answer.status).toBe(400);
      expect(await answer.text()).not.toContain(server.state);
    }
    expect(await (await fetch(address)).text()).toContain(server.state);
  });

  it('refuses a request made under another host name', async () => {
    const { server, address } = await begin();
    const host = `rebound.example:${new URL(server.origin).port}`;
    const status = await new Promise((resolve, reject) => {
      const sent = httpRequest(address, { headers: { host } }, (response) => {
        response.resume();
        resolve(response.statusCode);
      });
      sent.on('error', reject).end();
    });
    expect(status).toBe(400);
  });

  it('closes after 15 minutes without the redirect with setup.approval-timed-out', async () => {
    const server = await startServer();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const convert = vi.fn();
    const outcome = server.waitForCode(convert).catch((err: unknown) => err);
    await vi.advanceTimersByTimeAsync(15 * 60_000 - 1);
    expect((await land(server, { code: CODE, state: 'other' })).status).toBe(400);
    await vi.advanceTimersByTimeAsync(1);
    expect(await outcome).toMatchObject({ conditionId: 'setup.approval-timed-out' });
    await expect(fetch(server.origin)).rejects.toThrow();
    expect(convert).not.toHaveBeenCalled();
  });

  it('closes when the run stops', async () => {
    const run = new AbortController();
    const server = await startServer('Tidewater', run.signal);
    const outcome = server.waitForCode(vi.fn()).catch((err: unknown) => err);
    run.abort(new Error('stopped'));
    expect(await outcome).toMatchObject({ message: 'stopped' });
    await expect(fetch(server.origin)).rejects.toThrow();
  });

  it('leaves no timer behind when it closes during a wait', async () => {
    const server = await startServer();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    void server.waitForCode(vi.fn());
    expect(vi.getTimerCount()).toBe(1);
    await server.close();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('no page or address holds a secret', async () => {
    const { server, created, address } = await begin();
    const answers = [await fetch(address), await land(server), await land(server), await land(server, { state: 'other' }), await fetch(address)];
    await created;
    const secrets = [PEM, Buffer.from(PEM).toString('base64'), PEM.split('\n')[1], ANSWER.client_secret, ANSWER.webhook_secret];
    for (const answer of answers) {
      const sent = [answer.url, ...answer.headers.values(), await answer.text()].join('\n');
      for (const secret of secrets) expect(sent).not.toContain(secret);
    }

    // A secret that reaches the server by mistake is taken out of both.
    const careless = await startServer(`Site ${ANSWER.client_secret}`);
    careless.show({ kind: 'installed' });
    expect(await (await fetch(careless.address)).text()).not.toContain(ANSWER.client_secret);
    const waiting = careless.waitForCode(async () => ({ app: APP, next: `${WEB}/?key=${ANSWER.webhook_secret}` }));
    expect((await land(careless)).headers.get('location')).not.toContain(ANSWER.webhook_secret);
    await waiting;
  });
});

describe('renderLocalPage: what the owner sees', () => {
  it('the first page links to a new private repository of the slug and posts the manifest', async () => {
    const { server, address } = await begin();
    const page = (await (await fetch(address)).text()).replaceAll('&quot;', '"').replaceAll('&amp;', '&');
    expect(page).toContain(`href="${WEB}/new?name=tidewater&visibility=private" target="_blank"`);
    expect(page).toContain(`<form action="${WEB}/settings/apps/new?state=${server.state}" method="post">`);
    const manifest = JSON.stringify(buildManifest('cairn-tidewater', SITE, server.origin));
    expect(page).toContain(`name="manifest" value="${manifest}"`);
  });

  it('escapes every value it shows', () => {
    const bad = `"><img src=x onerror='alert(1)'>&`;
    for (const page of PAGES) {
      const hostile = Object.fromEntries(Object.entries(page).map(([key, value]) => [key, key === 'kind' ? value : bad]));
      const html = renderLocalPage(bad, hostile as LocalPage);
      expect(html).toContain('&lt;img src=x');
      expect(html).not.toContain('<img');
      expect(html).not.toContain(`'alert`);
    }
  });

  it('a page loads no script and no outside resource', async () => {
    for (const page of PAGES) {
      const html = renderLocalPage('Tidewater', page);
      expect(html).not.toMatch(/<(script|link|img|iframe|object|embed|base)\b|\s(src|srcset|on\w+)=|url\(|@import|http-equiv/i);
    }
    // The browser is told to refuse them too.
    const server = await startServer();
    server.show({ kind: 'installed' });
    expect((await fetch(server.address)).headers.get('content-security-policy')).toContain("default-src 'none'");
  });
});

describe('buildManifest: what the app may do', () => {
  const manifest = buildManifest('cairn-tidewater', SITE, 'http://127.0.0.1:5000');

  it('asks for contents, workflows, and secrets write, actions and metadata read, and no events', () => {
    expect(manifest.default_permissions).toEqual({
      contents: 'write',
      workflows: 'write',
      secrets: 'write',
      actions: 'read',
      metadata: 'read',
    });
    expect(manifest.default_events).toEqual([]);
    expect(manifest.hook_attributes.active).toBe(false);
    expect(manifest.public).toBe(false);
  });

  it('has setup_url and no callback_urls or request_oauth_on_install', () => {
    expect(manifest.setup_url).toBe('http://127.0.0.1:5000/installed');
    expect(manifest.redirect_url).toBe('http://127.0.0.1:5000/manifest');
    expect(manifest).not.toHaveProperty('callback_urls');
    expect(manifest).not.toHaveProperty('request_oauth_on_install');
  });
});

describe('createApp: the conversion', () => {
  it('records the ids before it writes the key file', async () => {
    const { server, created } = await begin(() => {
      // Something takes the key's place while GitHub answers, so only the key's write fails.
      mkdirSync(join(root, APP_KEY_PATH));
      return { status: 201, json: ANSWER };
    });
    const page = await land(server);
    expect(page.status).toBe(500);
    expect(await page.text()).toContain('Return to the terminal');
    await expect(created).rejects.toMatchObject({ conditionId: 'setup.key-file-refused' });
    expect((await readRunFile(root)).github).toEqual(APP);
  });

  it('drops the client secret and the webhook secret', async () => {
    const { server, created } = await begin();
    await land(server);
    expect(await created).toEqual(APP);
    const saved = ['run.json', 'app-key.json'].map((file) => readFileSync(join(root, '.cairn', file), 'utf8')).join('\n');
    for (const secret of [ANSWER.client_secret, ANSWER.webhook_secret]) {
      expect(saved).not.toContain(secret);
      // A later error can't show it either.
      expect(scrubber.scrub(`x ${secret} x`)).not.toContain(secret);
    }
    expect(await readAppKey(root)).toBe(Buffer.from(PEM).toString('base64'));
    expect(scrubber.scrub(PEM)).not.toContain(PEM.split('\n')[1]);
  });

  it('uses the slug GitHub returns when the owner renamed the app', async () => {
    const { server, created } = await begin({ status: 201, json: { ...ANSWER, slug: 'marlow-site-app' } });
    const next = await land(server);
    expect(next.status).toBe(302);
    expect(next.headers.get('location')).toBe(`${WEB}/apps/marlow-site-app/installations/new`);
    expect((await created).appSlug).toBe('marlow-site-app');
    expect((await readRunFile(root)).github?.appSlug).toBe('marlow-site-app');
  });

  it("the first commit's author is the owner's noreply address", async () => {
    const { server, created } = await begin();
    await land(server);
    expect(buildAuthor(await created)).toEqual({ name: 'marlow', email: '77+marlow@users.noreply.github.com' });
  });

  it('trades the code once, however often the browser returns', async () => {
    const { github, server, created } = await begin();
    const pages = await Promise.all([land(server), land(server)]);
    expect(pages.map((page) => page.status)).toEqual([302, 302]);
    await created;
    expect(github.requests).toHaveLength(1);
    expect(github.requests[0].headers.authorization).toBeUndefined();
  });

  it('keeps the app when the browser goes away before the answer', async () => {
    const tab = new AbortController();
    const { server, created } = await begin(() => {
      tab.abort();
      return { status: 201, json: ANSWER };
    });
    const query = new URLSearchParams({ code: CODE, state: server.state });
    await expect(fetch(`${server.origin}/manifest?${query}`, { signal: tab.signal })).rejects.toThrow();
    expect(await created).toEqual(APP);
  });

  it.each([
    ['a refusal', { status: 404, json: { message: 'Not Found' } }],
    ['a slug that is a path', { status: 201, json: { ...ANSWER, slug: '../evil' } }],
    ['an id that is text', { status: 201, json: { ...ANSWER, id: '4521' } }],
    ['no owner', { status: 201, json: { ...ANSWER, owner: null } }],
    ['no JSON', { status: 201, text: '<html>' }],
    ['an empty key', { status: 201, json: { ...ANSWER, pem: '' } }],
  ])('saves no key from an answer with %s', async (_, reply) => {
    const { server, created } = await begin(reply);
    await land(server);
    await expect(created).rejects.toMatchObject({ conditionId: 'setup.provider-refused' });
    await expect(created).rejects.toThrow(`Delete the new app from the list at ${WEB}/settings/apps`);
    // No ids are saved either, so the next run creates a new app, and the run file still names this one.
    const left = { kind: 'GitHub App', name: 'cairn-tidewater', link: 'https://github.com/settings/apps' };
    expect(await readRunFile(root)).toEqual({ leftBehind: [left] });
    expect(await readAppKey(root)).toBeUndefined();
  });

  it('names the app to delete when GitHub goes away before it answers', async () => {
    const { github, server, created } = await begin();
    await github.close();
    await land(server);
    await expect(created).rejects.toMatchObject({
      conditionId: 'setup.provider-unreachable',
      message: expect.stringContaining(`Delete the new app from the list at ${WEB}/settings/apps`),
    });
  });

  it('names the app to delete when its ids could not be saved', async () => {
    const { server, created } = await begin(() => {
      rmSync(join(root, '.cairn'), { recursive: true });
      writeFileSync(join(root, '.cairn'), '');
      return { status: 201, json: ANSWER };
    });
    await land(server);
    await expect(created).rejects.toThrow(`Delete the new app from the list at ${WEB}/settings/apps`);
  });

  it('opens no page when the key could not be saved', async () => {
    mkdirSync(join(root, '.cairn'), { mode: 0o700 });
    writeFileSync(join(root, APP_KEY_PATH), 'mine', { mode: 0o600 });
    await expect(begin()).rejects.toMatchObject({ conditionId: 'setup.key-file-refused' });
    expect(readFileSync(join(root, APP_KEY_PATH), 'utf8')).toBe('mine');
  });
});

describe('readApp: the app an earlier run created', () => {
  it('ids with no key file is setup.app-key-lost: the app moves to leftBehind and its ids are cleared', async () => {
    const older = { kind: 'GitHub App', name: 'older', link: `${WEB}/settings/apps/older/advanced` };
    await updateRunFile(root, () => ({ github: { ...APP, installationId: 9 }, leftBehind: [older] }));
    const link = `${WEB}/settings/apps/cairn-tidewater/advanced`;
    const lost = await begin().catch((err: unknown) => err);
    expect(lost).toMatchObject({ conditionId: 'setup.app-key-lost', message: expect.stringContaining(link) });
    expect(await readRunFile(root)).toEqual({ leftBehind: [older, { kind: 'GitHub App', name: 'cairn-tidewater', link }] });
    // The next run starts over.
    expect(await readApp(root)).toBeUndefined();
  });

  it('losing the key has the deploy and its token done again for the next app', async () => {
    const cloudflare = { databaseId: 'd1', deployed: true };
    await updateRunFile(root, () => ({ github: APP, cloudflare, deployToken: { id: 'c0ffee', stored: true } }));
    await expect(begin()).rejects.toMatchObject({ conditionId: 'setup.app-key-lost' });
    expect(await readRunFile(root)).toMatchObject({
      cloudflare: { databaseId: 'd1', deployed: false },
      deployToken: { id: 'c0ffee', stored: false },
    });
  });

  it('returns an app whose key is there, and opens nothing', async () => {
    await updateRunFile(root, () => ({ github: APP }));
    await writeAppKey(root, PEM);
    const open = vi.fn();
    const endpoints = { api: 'http://127.0.0.1:9', web: WEB };
    const server = await startServer();
    expect(await createApp({ root, siteName: 'Tidewater', siteOrigin: SITE, endpoints, server, scrubber, open })).toEqual(APP);
    expect(open).not.toHaveBeenCalled();
    // Later steps use this key, so their errors can't show it.
    expect(scrubber.scrub(PEM)).not.toContain(PEM.split('\n')[1]);
  });
});
