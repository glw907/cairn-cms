import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import type { ServerResponse } from 'node:http';
import { createServer } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TLSSocket } from 'node:tls';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { waitForHttps, type HttpsWaitOptions } from '../../lib/cli/setup/https-wait.js';
import { startFakeGithub, type FakeGithub, type FakeReply } from './_fake-github.js';

const HOST = 'www.example.test';
const MINUTE = 60_000;
/** The lookup service's reply for a name that has no record yet. */
const NO_NAME = { json: { Status: 3 } };

const closers: (() => Promise<unknown>)[] = [];
let folder: string;

/** Makes a certificate for a host, which is its own authority. */
function certify(host: string): { key: string; cert: string } {
  const key = join(folder, `${host}.key`);
  const cert = join(folder, `${host}.pem`);
  const subject = ['-subj', `/CN=${host}`, '-addext', `subjectAltName=DNS:${host}`];
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '1', ...subject], {
    stdio: 'ignore',
  });
  return { key: readFileSync(key, 'utf8'), cert: readFileSync(cert, 'utf8') };
}

/** A site on loopback that records what it was asked. It answers 503 unless `answer` does something else. */
async function startSite(certHost: string, answer = (reply: ServerResponse): unknown => reply.writeHead(503).end()) {
  const { key, cert } = certify(certHost);
  const requests: { method?: string; url?: string; host?: string; servername: unknown }[] = [];
  const server = createServer({ key, cert }, ({ method, url, headers, socket }, reply) => {
    requests.push({ method, url, host: headers.host, servername: (socket as TLSSocket).servername });
    answer(reply);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  closers.push(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  return { server, requests, testServer: { port: (server.address() as AddressInfo).port, ca: cert } };
}

/** A lookup service on loopback. `reply` answers each request by the record type it asks for. */
async function startLookup(reply: (type: string | null) => FakeReply): Promise<FakeGithub & { lookupUrl: string }> {
  const service = await startFakeGithub({
    'GET /dns-query': ({ path }) => reply(new URL(path, 'http://lookup').searchParams.get('type')),
  });
  closers.push(service.close);
  return { ...service, lookupUrl: `${service.origin}/dns-query` };
}

/** A lookup reply that gives one address, after the alias record a real one can start with. */
const found = (type: number, data: string): FakeReply => ({
  json: { Status: 0, Answer: [{ name: HOST, type: 5, TTL: 300, data: 'alias.example.test.' }, { name: HOST, type, TTL: 300, data }] },
});

/** A clock on which 8 minutes pass between two looks, so a wait has time for two tries. */
function fastClock(): () => number {
  let time = 0;
  return () => (time += 8 * MINUTE);
}

/** Options with a clock that only a pause moves. `pauses` holds each pause's length. */
function clocked(options: Pick<HttpsWaitOptions, 'lookupUrl'> & Partial<HttpsWaitOptions>) {
  let time = 0;
  const pauses: number[] = [];
  const onFallback = vi.fn();
  return {
    pauses,
    onFallback,
    options: {
      signal: new AbortController().signal,
      onFallback,
      now: () => time,
      sleep: async (ms: number) => {
        pauses.push(ms);
        time += ms;
      },
      ...options,
    },
  };
}

beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'cairn-https-wait-'));
});

afterAll(() => rmSync(folder, { recursive: true, force: true }));

afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(closers.splice(0).map((close) => close()));
});

describe('waitForHttps: finds the host and connects to it', () => {
  it('looks the host up over HTTPS for A and AAAA records', async () => {
    const { testServer } = await startSite(HOST);
    // The second address is the same loopback server's, written as IPv6.
    const answers = { A: found(1, '127.0.0.1'), AAAA: found(28, '::ffff:127.0.0.1') };
    for (const [only, answer] of Object.entries(answers)) {
      const service = await startLookup((type) => (type === only ? answer : NO_NAME));
      const { options, onFallback } = clocked({ lookupUrl: service.lookupUrl, testServer });
      await waitForHttps(HOST, options);
      expect(service.requests.map(({ path }) => path).sort()).toEqual([
        `/dns-query?name=${HOST}&type=A`,
        `/dns-query?name=${HOST}&type=AAAA`,
      ]);
      for (const { headers } of service.requests) expect(headers.accept).toBe('application/dns-json');
      expect(onFallback).not.toHaveBeenCalled();
    }
  });

  it('answers when an address returns any HTTP reply over TLS with the host as server name', async () => {
    const site = await startSite(HOST);
    let lookups = 0;
    // The record appears on the second try, each of which asks for two types.
    const { lookupUrl } = await startLookup((type) => (++lookups > 2 && type === 'A' ? found(1, '127.0.0.1') : NO_NAME));
    const { options, pauses } = clocked({ lookupUrl, testServer: site.testServer });
    await waitForHttps(HOST, options);
    expect(pauses).toEqual([5_000]);
    expect(site.requests).toEqual([{ method: 'GET', url: '/', host: HOST, servername: HOST }]);
  });

  it('a certificate for another name does not count as an answer', async () => {
    const site = await startSite('other.example.test');
    const { lookupUrl } = await startLookup((type) => (type === 'A' ? found(1, '127.0.0.1') : NO_NAME));
    // The check holds in a shell that turns it off for every program.
    vi.stubEnv('NODE_TLS_REJECT_UNAUTHORIZED', '0');
    const { options } = clocked({ lookupUrl, testServer: site.testServer });
    await expect(waitForHttps(HOST, options)).rejects.toMatchObject({ conditionId: 'setup.https-timeout' });
    expect(site.requests).toEqual([]);
    // The same server answers for the name its certificate holds.
    await waitForHttps('other.example.test', options);
    expect(site.requests).toHaveLength(1);
  });

  it('never connects to a name the lookup service gives as an address', async () => {
    const site = await startSite(HOST);
    const { lookupUrl } = await startLookup((type) => (type === 'A' ? found(1, 'localhost') : NO_NAME));
    const { options } = clocked({ lookupUrl, testServer: site.testServer });
    await expect(waitForHttps(HOST, options)).rejects.toMatchObject({ conditionId: 'setup.https-timeout' });
    expect(site.requests).toEqual([]);
  });
});

describe('waitForHttps: replies that are not to be trusted', () => {
  it('connects to no more than eight addresses of a kind', async () => {
    const site = await startSite('other.example.test');
    const connected = vi.fn();
    site.server.on('connection', connected);
    const many = Array.from({ length: 50 }, () => ({ name: HOST, type: 1, TTL: 300, data: '127.0.0.1' }));
    const { lookupUrl } = await startLookup((type) => (type === 'A' ? { json: { Status: 0, Answer: many } } : NO_NAME));
    const { options, pauses } = clocked({ lookupUrl, testServer: site.testServer, now: fastClock() });
    await expect(waitForHttps(HOST, options)).rejects.toMatchObject({ conditionId: 'setup.https-timeout' });
    expect(connected).toHaveBeenCalledTimes(8 * (pauses.length + 1));
  });

  it('a server that switches protocols does not hold the wait', async () => {
    const switching = 'HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: other\r\n\r\n';
    const site = await startSite(HOST, (reply) => reply.socket?.end(switching));
    const { lookupUrl } = await startLookup((type) => (type === 'A' ? found(1, '127.0.0.1') : NO_NAME));
    const { options, pauses } = clocked({ lookupUrl, testServer: site.testServer, now: fastClock() });
    await expect(waitForHttps(HOST, options)).rejects.toMatchObject({ conditionId: 'setup.https-timeout' });
    expect(site.requests).toHaveLength(pauses.length + 1);
  });
});

describe('waitForHttps: how long it waits', () => {
  it('tries every 5 seconds and stops after 15 minutes with setup.https-timeout', async () => {
    const service = await startLookup(() => NO_NAME);
    const { options, pauses } = clocked({ lookupUrl: service.lookupUrl });
    await expect(waitForHttps(HOST, options)).rejects.toMatchObject({
      conditionId: 'setup.https-timeout',
      detail: expect.stringContaining(HOST),
    });
    expect(new Set(pauses)).toEqual(new Set([5_000]));
    expect(pauses.length * 5_000).toBe(15 * MINUTE);
    // One try at the start and one after each pause, with two lookups in each.
    expect(service.requests).toHaveLength(2 * (pauses.length + 1));
  });

  it('an abort ends the wait', async () => {
    const reason = new Error('the owner stopped setup');
    const service = await startLookup(() => NO_NAME);
    const inPause = new AbortController();
    const paused = clocked({ lookupUrl: service.lookupUrl, signal: inPause.signal, sleep: async () => inPause.abort(reason) });
    await expect(waitForHttps(HOST, paused.options)).rejects.toBe(reason);
    expect(service.requests).toHaveLength(2);

    // An abort in a lookup isn't taken for a service that can't be reached.
    const inLookup = new AbortController();
    const slow = await startLookup(() => {
      inLookup.abort(reason);
      return NO_NAME;
    });
    const asked = clocked({ lookupUrl: slow.lookupUrl, signal: inLookup.signal });
    await expect(waitForHttps(HOST, asked.options)).rejects.toBe(reason);
    expect(asked.onFallback).not.toHaveBeenCalled();
    expect(asked.pauses).toEqual([]);

    // Nor does it wait for a server that has the request and never replies.
    const inDial = new AbortController();
    const silent = await startSite(HOST, () => inDial.abort(reason));
    const named = await startLookup((type) => (type === 'A' ? found(1, '127.0.0.1') : NO_NAME));
    const dialed = clocked({ lookupUrl: named.lookupUrl, signal: inDial.signal, testServer: silent.testServer });
    await expect(waitForHttps(HOST, dialed.options)).rejects.toBe(reason);

    // Nor does it wait out a real pause.
    const inTimer = new AbortController();
    const { lookupUrl } = await startLookup(() => {
      setTimeout(() => inTimer.abort(reason), 100);
      return NO_NAME;
    });
    const timed = clocked({ lookupUrl, signal: inTimer.signal, sleep: undefined });
    await expect(waitForHttps(HOST, timed.options)).rejects.toBe(reason);
  });
});

describe('waitForHttps: without the lookup service', () => {
  it('uses the system resolver and reports it when the lookup service cannot be reached', async () => {
    // Every system resolver knows this name.
    const site = await startSite('localhost');
    const stopped = await startFakeGithub({});
    await stopped.close();
    const blocked = await startLookup(() => ({ status: 403, text: '<html>Blocked</html>' }));
    const portal = await startLookup(() => ({ text: '<html>Sign in to this network</html>' }));
    const failing = await startLookup(() => ({ json: { Status: 2 } }));
    for (const lookupUrl of [`${stopped.origin}/dns-query`, blocked.lookupUrl, portal.lookupUrl, failing.lookupUrl]) {
      const { options, onFallback } = clocked({ lookupUrl, testServer: site.testServer });
      await waitForHttps('localhost', options);
      expect(onFallback).toHaveBeenCalledOnce();
    }
    expect(site.requests).toHaveLength(4);

    // One failed lookup is no reason to use it, when the other finds an address.
    const half = await startLookup((type) => (type === 'A' ? found(1, '127.0.0.1') : { status: 429 }));
    const helped = clocked({ lookupUrl: half.lookupUrl, testServer: site.testServer });
    await waitForHttps('localhost', helped.options);
    expect(helped.onFallback).not.toHaveBeenCalled();

    // It's reported once, however many tries need it.
    const { options, onFallback, pauses } = clocked({ lookupUrl: `${stopped.origin}/dns-query`, now: fastClock() });
    await expect(waitForHttps('missing.invalid', options)).rejects.toMatchObject({ conditionId: 'setup.https-timeout' });
    expect(pauses).toHaveLength(1);
    expect(onFallback).toHaveBeenCalledOnce();
  });
});
