// The gate's authoritative lookup and its pinned fetch, against a stand-in for Cloudflare's API and a
// local HTTPS server with a throwaway certificate, so no test touches the network or this machine's resolver.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import { createServer, type Server } from 'node:https';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { authoritativeAddress, edgeAddress } from '../../../scripts/gate/resolve.mjs';
import { gateFetch } from '../../../scripts/gate/fetch-check.mjs';

const EDGE = '104.21.0.5';
type DnsRecord = { type: string; content: string; proxied?: boolean };

/** Cloudflare's API with one zone, holding these records for every name asked. */
function cloudflare(records: DnsRecord[]) {
  const asked: string[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    asked.push(`${new Headers(init.headers).get('authorization')} ${new URL(url).pathname}${new URL(url).search}`);
    return Response.json({ success: true, result: url.includes('/dns_records') ? records : [{ id: 'zone-1' }] });
  }) as unknown as typeof fetch;
  return { fetchImpl, asked };
}
const proxied = { type: 'AAAA', content: '100::', proxied: true };

describe('authoritativeAddress', () => {
  const look = (host: string, fetchImpl: typeof fetch, edge = async (): Promise<string | undefined> => EDGE) => authoritativeAddress(host, { token: 'token-1', fetchImpl, edge });

  it("takes the record from Cloudflare's API, and gives a proxied one an edge address (Revert proof)", async () => {
    const { fetchImpl, asked } = cloudflare([proxied]);
    expect(await look('gate.carin-test.org', fetchImpl)).toBe(EDGE);
    expect(asked).toEqual(['Bearer token-1 /client/v4/zones?name=carin-test.org', 'Bearer token-1 /client/v4/zones/zone-1/dns_records?name=gate.carin-test.org']);
  });

  it('gives an unproxied A record its own address', async () => {
    expect(await look('gate.carin-test.org', cloudflare([{ type: 'A', content: '203.0.113.7', proxied: false }]).fetchImpl)).toBe('203.0.113.7');
  });

  it('returns null when the zone answers with no address', async () => {
    expect(await look('gate.carin-test.org', cloudflare([]).fetchImpl)).toBeNull();
    expect(await look('gate.carin-test.org', cloudflare([{ type: 'TXT', content: 'v=spf1' }]).fetchImpl)).toBeNull();
  });

  it('returns undefined, not null, when nothing could be asked', async () => {
    const refused = (async () => Response.json({ success: false, errors: [{ code: 9109, message: 'Unauthorized' }] }, { status: 403 })) as unknown as typeof fetch;
    expect(await look('gate.carin-test.org', refused)).toBeUndefined();
    const down = (async () => { throw new TypeError('fetch failed'); }) as unknown as typeof fetch;
    expect(await look('gate.carin-test.org', down)).toBeUndefined();
    expect(await look('gate.carin-test.org', cloudflare([proxied]).fetchImpl, async () => undefined)).toBeUndefined();
    const { fetchImpl, asked } = cloudflare([]);
    expect(await authoritativeAddress('gate.carin-test.org', { token: '', fetchImpl })).toBeUndefined();
    expect(await look('elsewhere.example', fetchImpl)).toBeUndefined();
    expect(asked).toEqual([]);
  });
});

describe('edgeAddress', () => {
  it('asks for a site other than the test domain, and is undefined when the lookup fails', async () => {
    const names: string[] = [];
    expect(await edgeAddress(async (name) => { names.push(name); return [EDGE]; })).toBe(EDGE);
    expect(names[0]).not.toContain('carin-test.org');
    expect(await edgeAddress(async () => { throw new Error('ENOTFOUND'); })).toBeUndefined();
  });
});

describe('gateFetch', () => {
  let dir: string;
  const servers: Server[] = [];
  const makeCert = (cn: string, name: string) => {
    const key = path.join(dir, `${name}.key`);
    const cert = path.join(dir, `${name}.crt`);
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '1', '-subj', `/CN=${cn}`, '-addext', `subjectAltName=DNS:${cn}`], { stdio: 'ignore' });
    return { key: readFileSync(key), cert: readFileSync(cert) };
  };
  async function serve(tls: { key: Buffer; cert: Buffer }, handler: (url: string, host: string) => { status: number; headers?: Record<string, string>; body: string }) {
    const hosts: string[] = [];
    const server = createServer(tls, (request, response) => {
      hosts.push(request.headers.host ?? '');
      const answer = handler(request.url ?? '', request.headers.host ?? '');
      response.writeHead(answer.status, answer.headers ?? {});
      response.end(answer.body);
    });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    return { port: (server.address() as AddressInfo).port, hosts };
  }
  const failing = (async () => { throw new TypeError('fetch failed'); }) as unknown as typeof fetch;

  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'gate-resolve-'));
  });
  afterAll(() => {
    for (const server of servers) server.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('retries through a pinned request when the global fetch throws, and reads the body', async () => {
    const tls = makeCert('carin-test.org', 'good');
    const { port, hosts } = await serve(tls, () => ({ status: 200, body: 'marker-live' }));
    const resolved: string[] = [];
    const answer = await gateFetch(`https://carin-test.org:${port}/about`, { headers: { 'cache-control': 'no-cache' } }, {
      fetchImpl: failing,
      resolveAddress: async (domain) => { resolved.push(domain); return '127.0.0.1'; },
      ca: tls.cert,
    });
    expect(answer.status).toBe(200);
    expect(await answer.text()).toBe('marker-live');
    expect(resolved).toEqual(['carin-test.org']);
    expect(hosts).toEqual([`carin-test.org:${port}`]);
  });

  it('follows a same-host redirect and stops at a cross-host one', async () => {
    const tls = makeCert('carin-test.org', 'redirect');
    const { port } = await serve(tls, (url) => {
      if (url === '/old') return { status: 301, headers: { location: '/new' }, body: '' };
      if (url === '/away') return { status: 302, headers: { location: 'https://elsewhere.example/' }, body: '' };
      return { status: 200, body: 'arrived' };
    });
    const options = { fetchImpl: failing, resolveAddress: async () => '127.0.0.1', ca: tls.cert };
    expect(await (await gateFetch(`https://carin-test.org:${port}/old`, {}, options)).text()).toBe('arrived');
    expect((await gateFetch(`https://carin-test.org:${port}/away`, {}, options)).status).toBe(302);
  });

  it('does not pin when the global fetch works', async () => {
    let resolved = false;
    const working = (async () => new Response('plain', { status: 200 })) as unknown as typeof fetch;
    const answer = await gateFetch('https://carin-test.org/', {}, { fetchImpl: working, resolveAddress: async () => { resolved = true; return '127.0.0.1'; } });
    expect(await answer.text()).toBe('plain');
    expect(resolved).toBe(false);
  });

  it('rethrows the original error when no authoritative address is found', async () => {
    await expect(gateFetch('https://carin-test.org/', {}, { fetchImpl: failing, resolveAddress: async () => null })).rejects.toThrow('fetch failed');
  });

  it('rejects a certificate for another name', async () => {
    const tls = makeCert('other.example', 'wrong');
    const { port } = await serve(tls, () => ({ status: 200, body: 'should not be read' }));
    await expect(
      gateFetch(`https://carin-test.org:${port}/`, {}, { fetchImpl: failing, resolveAddress: async () => '127.0.0.1', ca: tls.cert }),
    ).rejects.toThrow(/altnames|certificate|match/i);
  });
});
