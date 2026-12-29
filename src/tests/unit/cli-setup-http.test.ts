import { afterEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '../../lib/cli/setup/http.js';
import { createScrubber } from '../../lib/cli/setup/scrub.js';
import type { CairnError } from '../../lib/diagnostics/error.js';
import { startFakeGithub, type FakeGithub, type FakeRoutes } from './_fake-github.js';

const plain = { scrub: (text: string) => text };
const servers: FakeGithub[] = [];

async function start(routes: FakeRoutes): Promise<FakeGithub> {
  const server = await startFakeGithub(routes);
  servers.push(server);
  return server;
}

/** The error a request ends in. */
async function failureOf(request: Promise<unknown>): Promise<CairnError> {
  return request.then(
    () => {
      throw new Error('the request succeeded');
    },
    (err: CairnError) => err,
  );
}

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await Promise.all(servers.splice(0).map((server) => server.close()));
});

describe('createClient: requests to one origin', () => {
  it('refuses a request to any origin but its own', async () => {
    const other = await start({ 'GET /app': { json: {} } });
    const home = await start({ 'GET /app': { json: {} } });
    const request = createClient(home.origin, plain);
    const { host } = new URL(other.origin);
    for (const path of [`${other.origin}/app`, `//${host}/app`, `/\\${host}/app`, `https://${new URL(home.origin).host}/app`, 'http://[']) {
      expect(await failureOf(request('GET', path))).toMatchObject({ conditionId: 'setup.step-failed' });
    }
    expect([...home.requests, ...other.requests]).toEqual([]);
    // The same path on its own origin goes through.
    expect((await request('GET', `${home.origin}/app`)).status).toBe(200);
  });

  it("sends nothing while the shell turns Node's certificate check off", async () => {
    const send = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
    const request = createClient('https://api.github.com', plain);
    vi.stubEnv('NODE_TLS_REJECT_UNAUTHORIZED', '0');
    const failure = await failureOf(request('GET', '/app'));
    expect(failure.conditionId).toBe('setup.step-failed');
    expect(failure.detail).toContain('NODE_TLS_REJECT_UNAUTHORIZED');
    expect(send).not.toHaveBeenCalled();
    vi.stubEnv('NODE_TLS_REJECT_UNAUTHORIZED', undefined);
    expect((await request('GET', '/app')).status).toBe(200);
  });

  it('returns a redirect as a status and never follows it', async () => {
    const other = await start({ 'GET /next': { json: {} } });
    const home = await start({
      'GET /away': { status: 302, headers: { location: `${other.origin}/next` } },
      'GET /here': { status: 307, headers: { location: '/next' } },
      'GET /next': { json: {} },
    });
    const request = createClient(home.origin, plain);
    expect((await request('GET', '/away')).status).toBe(302);
    expect((await request('GET', '/here')).status).toBe(307);
    expect(home.requests.map(({ path }) => path)).toEqual(['/away', '/here']);
    expect(other.requests).toEqual([]);
  });

  it("stops a request after 15 seconds or on the run's signal with setup.provider-unreachable", async () => {
    const limit = new AbortController();
    const run = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(limit.signal);
    for (const stop of [run, limit]) {
      // The stand-in never answers. It stops the request itself, so the request has arrived by then.
      const server = await start({
        'GET /slow': () => {
          stop.abort();
          return new Promise(() => {});
        },
      });
      const signal = stop === run ? run.signal : undefined;
      const failure = await failureOf(createClient(server.origin, { ...plain, signal })('GET', '/slow'));
      expect(failure.conditionId).toBe('setup.provider-unreachable');
      expect(failure.detail.includes('15 seconds')).toBe(stop === limit);
    }
    expect(timeout.mock.calls).toEqual([[15_000], [15_000]]);
  });

  it('a network error is setup.provider-unreachable', async () => {
    const server = await startFakeGithub({});
    await server.close();
    const failure = await failureOf(createClient(server.origin, plain)('GET', '/app'));
    expect(failure.conditionId).toBe('setup.provider-unreachable');
    expect(failure.message).toContain(new URL(server.origin).host);
    expect(failure.message).toContain('ECONNREFUSED');
  });
});

describe('createClient: bodies', () => {
  it('parses a JSON body and returns it with the status', async () => {
    const server = await start({
      'POST /tokens': { status: 201, json: { token: 'abc' } },
      'GET /refused': { status: 409, json: { message: 'Git Repository is empty.' } },
      'DELETE /install': { status: 204 },
      'GET /page': { status: 502, text: '<html>Bad gateway</html>' },
    });
    const request = createClient(server.origin, plain);
    const sent = { headers: { authorization: 'Bearer jwt' }, body: { repository_ids: [7] } };
    expect(await request('POST', '/tokens?per_page=1', sent)).toEqual({ status: 201, json: { token: 'abc' } });
    expect(await request('GET', '/refused')).toEqual({ status: 409, json: { message: 'Git Repository is empty.' } });
    expect(await request('DELETE', '/install')).toEqual({ status: 204, json: undefined });
    expect(await request('GET', '/page')).toEqual({ status: 502, json: undefined });
    expect(server.requests[0]).toMatchObject({
      method: 'POST',
      path: '/tokens?per_page=1',
      headers: { authorization: 'Bearer jwt', 'content-type': 'application/json' },
      body: '{"repository_ids":[7]}',
    });
  });

  it('an error passes through the scrubber before it is thrown', async () => {
    const secret = 'ghs-0123456789AbCdEf';
    const scrubber = createScrubber();
    scrubber.add(secret);
    const request = createClient('http://127.0.0.1:9', scrubber);
    const failures = [
      // Fetch quotes a header value it can't send.
      await failureOf(request('GET', '/', { headers: { authorization: `Bearer ${secret}\nx` } })),
      // It also quotes an address that has a password in it.
      await failureOf(request('GET', `//user:${secret}@127.0.0.1:9/`)),
    ];
    for (const failure of failures) {
      expect(failure.message).toContain('[removed]');
      expect(failure.cause).toBeUndefined();
      expect(`${failure.stack}${failure.detail}`).not.toContain(secret);
    }
    // A host is lowercased before the scrubber could see it, so the refusal names no other address.
    const refused = await failureOf(request('GET', `https://${secret}.example/`));
    expect(refused.message.toLowerCase()).not.toContain(secret.toLowerCase());
  });
});
