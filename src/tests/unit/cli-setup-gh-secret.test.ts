import { inspect } from 'node:util';
import sodium from 'libsodium-wrappers';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { storeSecret } from '../../lib/cli/setup/github/secret.js';
import { createClient } from '../../lib/cli/setup/http.js';
import { createScrubber } from '../../lib/cli/setup/scrub.js';
import type { CairnError } from '../../lib/diagnostics/error.js';
import { startFakeGithub, type FakeGithub, type FakeReply } from './_fake-github.js';

const VALUE = 'cfat_Q7mZ2xV9kLr4TnB8wYc3HsD6';
const TOKEN = 'ghs_u5Jp1RfXe0GaNq7KdWi2MoC9';
const SECRETS = '/repos/marlow/tidewater/actions/secrets';
const KEY_ID = '3380204578043523366';

let pair: { publicKey: Uint8Array; privateKey: Uint8Array };
const servers: FakeGithub[] = [];

beforeAll(async () => {
  await sodium.ready;
  pair = sodium.crypto_box_keypair();
});

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(servers.splice(0).map((server) => server.close()));
});

const keyReply = (key: unknown = Buffer.from(pair.publicKey).toString('base64')): FakeReply => ({ json: { key_id: KEY_ID, key } });

/** Stores the value on a stand-in that gives the two answers. */
async function store({ key = keyReply(), stored = { status: 201, json: {} } }: { key?: FakeReply; stored?: FakeReply } = {}) {
  const github = await startFakeGithub({ [`GET ${SECRETS}/public-key`]: key, [`PUT ${SECRETS}/CLOUDFLARE_API_TOKEN`]: stored });
  servers.push(github);
  const scrubber = createScrubber();
  scrubber.add(VALUE);
  scrubber.add(TOKEN);
  const failure = await storeSecret(createClient(github.origin, scrubber), {
    repository: 'marlow/tidewater',
    name: 'CLOUDFLARE_API_TOKEN',
    value: VALUE,
    token: TOKEN,
  }).then(
    () => undefined,
    (err: CairnError) => err,
  );
  return { requests: github.requests, failure };
}

it("seals the value so only the repository's key opens it", async () => {
  const { requests, failure } = await store();
  expect(failure).toBeUndefined();
  const sealed = Buffer.from(JSON.parse(requests[1].body).encrypted_value, 'base64');
  expect(Buffer.from(sodium.crypto_box_seal_open(sealed, pair.publicKey, pair.privateKey)).toString()).toBe(VALUE);
  const other = sodium.crypto_box_keypair();
  expect(() => sodium.crypto_box_seal_open(sealed, other.publicKey, other.privateKey)).toThrow();
});

it('stores the secret under CLOUDFLARE_API_TOKEN with the key id', async () => {
  const { requests } = await store();
  expect(requests.map(({ method, path }) => `${method} ${path}`)).toEqual([`GET ${SECRETS}/public-key`, `PUT ${SECRETS}/CLOUDFLARE_API_TOKEN`]);
  expect(requests.map(({ headers }) => headers.authorization)).toEqual([`Bearer ${TOKEN}`, `Bearer ${TOKEN}`]);
  expect(JSON.parse(requests[1].body)).toEqual({ encrypted_value: expect.any(String), key_id: KEY_ID });
});

it('replaces a secret that is already there', async () => {
  expect((await store({ stored: { status: 204 } })).failure).toBeUndefined();
});

it('sends no secret when GitHub gives no key that can seal it', async () => {
  const keys = [undefined, 7, '', 'c2hvcnQ=', Buffer.alloc(32).toString('base64')].map((key) => ({ json: { key_id: KEY_ID, key } }));
  const noId = { json: { key: Buffer.from(pair.publicKey).toString('base64') } };
  for (const key of [...keys, noId, { ...keyReply(), status: 403 }, { text: 'not JSON' }]) {
    const { requests, failure } = await store({ key });
    expect(failure).toMatchObject({ conditionId: 'setup.provider-refused' });
    expect(requests).toHaveLength(1);
  }
});

it('the value never reaches a request path, an error, or the log', async () => {
  const written: unknown[] = [];
  for (const stream of [process.stdout, process.stderr]) {
    vi.spyOn(stream, 'write').mockImplementation((text) => {
      written.push(text);
      return true;
    });
  }
  for (const level of ['debug', 'log', 'info', 'warn', 'error'] as const) vi.spyOn(console, level).mockImplementation((...args) => void written.push(...args));

  const runs = [
    await store(),
    await store({ key: keyReply('c2hvcnQ=') }),
    await store({ stored: { status: 422, json: { message: `${VALUE} isn't allowed` } } }),
  ];
  expect(runs.map(({ failure }) => failure?.conditionId)).toEqual([undefined, 'setup.provider-refused', 'setup.provider-refused']);
  // Only the authorization header carries the token, and nothing carries the value in the clear.
  const requests = runs.flatMap((run) => run.requests).map(({ headers: { authorization: _, ...headers }, ...request }) => ({ ...request, headers }));
  const seen = inspect([requests, runs.map(({ failure }) => failure), written], { depth: null, maxStringLength: null });
  expect(seen).toContain('HTTP status 422');
  for (const secret of [VALUE, TOKEN]) {
    expect(seen).not.toContain(secret);
    expect(seen).not.toContain(Buffer.from(secret).toString('base64'));
  }
});
