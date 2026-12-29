// cairn-cms: what setup reads from and creates in the owner's Cloudflare account. Each test starts the
// stand-in `_fake-cf.mjs`, so it checks the commands `cf` receives and what setup makes of the replies. A reply
// here has the shape `cf` 1.4.0 prints, which is the API's `result` alone. No test reaches Cloudflare.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  bucket,
  checkAddress,
  checkNames,
  database,
  emailSending,
  listDomains,
} from '../../lib/cli/setup/cloudflare/resources.js';
import { createCfRunner, type CfRunner } from '../../lib/cli/setup/cloudflare/run.js';
import { deriveNames } from '../../lib/cli/setup/names.js';

const FAKE = fileURLToPath(new URL('./_fake-cf.mjs', import.meta.url));
const ACCOUNT = 'a'.repeat(32);
const ZONE = 'b'.repeat(32);
const DATABASE = '01234567-89ab-4cde-8f01-23456789abcd';
const DOMAIN = { zoneId: ZONE, zoneName: 'example.com' };
const EMAIL = { zoneId: ZONE, address: 'www.example.com' };
const NAMES = deriveNames('My Site');

const LIST_ZONES = ['zones', 'list', '--status', 'active', '--account-id', ACCOUNT, '--per-page', '50', '--page'];
const LIST_WORKERS = ['workers', 'list', '--order-by', 'name', '--per-page', '100', '--page'];
const LIST_RECORDS = ['dns', 'records', 'list', '--zone', ZONE, '--name'];
const LIST_DATABASES = ['d1', 'list', '--name', 'my-site-auth'];
const LIST_BUCKETS = ['r2', 'buckets', 'list', '--name-contains', 'my-site-media'];
const LIST_SUBDOMAINS = ['email-sending', 'subdomains', 'list', '--zone', ZONE];

let scratch: string;
let call: { cwd: string };

/** A runner whose `cf` answers each command with the reply beside it, and fails on any other. */
function fakeCf(replies: [match: string[], reply: unknown][]): CfRunner {
  const scenarios = replies.map(([match, reply]) => ({ match, stdout: JSON.stringify(reply, null, 2) }));
  writeFileSync(join(scratch, 'scenarios.json'), JSON.stringify(scenarios));
  return createCfRunner({ source: { kind: 'token', token: 'given' }, scrub: (text) => text, binary: FAKE });
}

/** The arguments of each command `cf` received. */
function commands(): string[][] {
  const lines = readFileSync(join(scratch, 'calls.log'), 'utf8').trim().split('\n');
  return lines.map((line) => JSON.parse(line).args);
}

const zone = (name: string, id = ZONE, status = 'active') => ({ id, name, status, account: { id: ACCOUNT, name: 'Mine' } });

/** The replies of an account that holds these Workers, databases, and buckets. */
function holding(workers: string[], databases: string[], buckets: string[]): [string[], unknown][] {
  return [
    [LIST_WORKERS, workers.map((name) => ({ id: 'c'.repeat(32), name }))],
    [LIST_DATABASES, databases.map((name) => ({ uuid: DATABASE, name }))],
    [LIST_BUCKETS, { buckets: buckets.map((name) => ({ name, location: 'WNAM' })) }],
  ];
}

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), 'cairn-cf-resources-'));
  call = { cwd: scratch };
  vi.stubEnv('CAIRN_FAKE_CF_SCENARIOS', join(scratch, 'scenarios.json'));
  vi.stubEnv('CAIRN_FAKE_CF_LOG', join(scratch, 'calls.log'));
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(scratch, { recursive: true, force: true });
});

it("lists the chosen account's active domains", async () => {
  const pending = zone('waiting.com', 'd'.repeat(32), 'pending');
  const foreign = { ...zone('other.com', 'f'.repeat(32)), account: { id: 'c'.repeat(32), name: 'Theirs' } };
  const cf = fakeCf([[LIST_ZONES, [zone('example.com'), pending, foreign, zone('bücher.example', 'e'.repeat(32))]]]);
  expect(await listDomains(cf, ACCOUNT, call)).toEqual([DOMAIN, { zoneId: 'e'.repeat(32), zoneName: 'xn--bcher-kva.example' }]);
  expect(commands()).toEqual([[...LIST_ZONES, '1']]);
});

it('reads the domains and Workers past the first page', async () => {
  const fill = (length: number) => Array.from({ length }, (_, i) => zone(`site-${i}.com`));
  const cf = fakeCf([
    [[...LIST_ZONES, '1'], fill(50)],
    [[...LIST_ZONES, '2'], [zone('last.com')]],
    [[...LIST_WORKERS, '1'], fill(100)],
    [[...LIST_WORKERS, '2'], [{ id: 'c', name: 'my-site' }]],
    ...holding([], [], []),
  ]);
  const domains = await listDomains(cf, ACCOUNT, call);
  expect(domains).toHaveLength(51);
  expect(domains.at(-1)?.zoneName).toBe('last.com');
  await expect(checkNames(cf, NAMES, call)).rejects.toMatchObject({ conditionId: 'setup.name-taken' });
});

it('no active domain is setup.no-domain', async () => {
  for (const zones of [[], [zone('waiting.com', ZONE, 'pending')], [zone('\u001b[2Jexample.com')]]) {
    await expect(listDomains(fakeCf([[LIST_ZONES, zones]]), ACCOUNT, call)).rejects.toMatchObject({ conditionId: 'setup.no-domain' });
  }
});

it('refuses an id that is not in the form Cloudflare uses', async () => {
  const refused = { conditionId: 'setup.provider-refused' };
  await expect(listDomains(fakeCf([[LIST_ZONES, [zone('example.com', '--profile')]]]), ACCOUNT, call)).rejects.toMatchObject(refused);
  const cf = fakeCf([[LIST_DATABASES, [{ uuid: '../other', name: 'my-site-auth' }]]]);
  await expect(database.done(cf, 'my-site-auth', call)).rejects.toMatchObject(refused);
});

it('takes the domain or a name under it and refuses any other host', async () => {
  const cf = fakeCf([[LIST_RECORDS, []]]);
  expect(await checkAddress(cf, DOMAIN, 'example.com', call)).toBe('example.com');
  expect(await checkAddress(cf, DOMAIN, ' WWW.Example.com ', call)).toBe('www.example.com');
  expect(await checkAddress(cf, DOMAIN, 'bücher.example.com', call)).toBe('xn--bcher-kva.example.com');
  expect(commands().map((args) => args.slice(0, 7))).toEqual(
    ['example.com', 'www.example.com', 'xn--bcher-kva.example.com'].map((host) => [...LIST_RECORDS, host]),
  );

  const others = [
    '', 'other.com', 'notexample.com', 'example.com.other.com', '--zone.example.com', '*.example.com', 'a..example.com',
    'https://example.com', 'www.example.com/blog', 'www.example.com:80', 'w\nw.example.com', `${'a'.repeat(64)}.example.com`,
  ];
  for (const other of others) {
    await expect(checkAddress(cf, DOMAIN, other, call), other).rejects.toMatchObject({ conditionId: 'setup.inputs-invalid' });
  }
  expect(commands()).toHaveLength(3);
});

it('an address with an A, AAAA, or CNAME record is setup.address-in-use', async () => {
  const record = (type: string) => ({ id: 'r', type, name: 'www.example.com', content: 'x', proxied: true });
  const inUse: [string[], string][] = [
    [['A'], 'an A record'],
    [['AAAA'], 'an AAAA record'],
    [['CNAME'], 'a CNAME record'],
    [['AAAA', 'A', 'A'], 'an A record and an AAAA record'],
  ];
  for (const [types, which] of inUse) {
    const cf = fakeCf([[LIST_RECORDS, ['TXT', ...types].map(record)]]);
    await expect(checkAddress(cf, DOMAIN, 'www.example.com', call)).rejects.toMatchObject({
      conditionId: 'setup.address-in-use',
      detail: `www.example.com already has ${which} in DNS`,
    });
  }
  const mailOnly = fakeCf([[LIST_RECORDS, [record('TXT'), record('MX')]]]);
  expect(await checkAddress(mailOnly, DOMAIN, 'www.example.com', call)).toBe('www.example.com');
});

it('a Worker, database, or bucket of the planned name is setup.name-taken and names which', async () => {
  const worker = 'the Worker my-site';
  const taken: [ReturnType<typeof holding>, string][] = [
    [holding(['my-site'], [], []), worker],
    [holding([], ['my-site-auth'], []), 'the database my-site-auth'],
    [holding([], [], ['my-site-media']), 'the bucket my-site-media'],
    [holding(['my-site'], ['my-site-auth'], ['my-site-media']), `${worker}, the database my-site-auth, and the bucket my-site-media`],
  ];
  for (const [replies, which] of taken) {
    await expect(checkNames(fakeCf(replies), NAMES, call)).rejects.toMatchObject({
      conditionId: 'setup.name-taken',
      detail: `The Cloudflare account already has ${which}`,
    });
  }
  // The database and bucket lists also return names that only contain the one asked for.
  const near = holding(['my-site-2'], ['my-site-auth-old'], ['old-my-site-media']);
  await expect(checkNames(fakeCf(near), NAMES, call)).resolves.toBeUndefined();
});

it('creates the database and returns its id', async () => {
  const cf = fakeCf([[['d1', 'create'], { uuid: DATABASE, name: 'my-site-auth' }]]);
  expect(await database.create(cf, 'my-site-auth', call)).toBe(DATABASE);
  expect(commands()).toEqual([['d1', 'create', '--name', 'my-site-auth']]);
});

it('creates the bucket', async () => {
  await bucket.create(fakeCf([[['r2', 'buckets', 'create'], { name: 'my-site-media' }]]), 'my-site-media', call);
  expect(commands()).toEqual([['r2', 'buckets', 'create', '--name', 'my-site-media']]);
});

it('turns email on for the address', async () => {
  const cf = fakeCf([[['email-sending', 'subdomains', 'create'], { name: 'www.example.com', enabled: true }]]);
  await emailSending.create(cf, EMAIL, call);
  expect(commands()).toEqual([['email-sending', 'subdomains', 'create', '--zone', ZONE, '--name', 'www.example.com']]);
});

it('each done finds a resource of the planned name, so a second run creates nothing', async () => {
  const subdomains = (name: string, enabled: boolean): [string[], unknown] => [LIST_SUBDOMAINS, [{ tag: 't', name, enabled }]];

  const made = fakeCf([...holding([], ['my-site-auth-old', 'my-site-auth'], ['my-site-media']), subdomains('www.example.com', true)]);
  expect(await database.done(made, 'my-site-auth', call)).toBe(DATABASE);
  expect(await bucket.done(made, 'my-site-media', call)).toBe(true);
  expect(await emailSending.done(made, EMAIL, call)).toBe(true);

  const near = fakeCf([...holding([], ['my-site-auth-old'], ['old-my-site-media']), subdomains('example.com', true)]);
  expect(await database.done(near, 'my-site-auth', call)).toBeUndefined();
  expect(await bucket.done(near, 'my-site-media', call)).toBe(false);
  expect(await emailSending.done(near, EMAIL, call)).toBe(false);
  expect(await emailSending.done(fakeCf([subdomains('www.example.com', false)]), EMAIL, call)).toBe(false);
});
