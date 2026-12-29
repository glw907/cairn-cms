// cairn-cms: the owner's first sign-in and the first mail. Each test starts the stand-in `_fake-cf.mjs`, so it
// checks the commands `cf` receives. No test reaches Cloudflare.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { hashToken, TOKEN_TTL_MS } from '../../lib/auth/crypto.js';
import { createCfRunner, type CfRunner } from '../../lib/cli/setup/cloudflare/run.js';
import { ownerStatements, seedOwner, sendFirstMail } from '../../lib/cli/setup/cloudflare/seed.js';
import { readRunFile, updateRunFile } from '../../lib/cli/setup/run-file.js';
import { createScrubber, type Scrubber } from '../../lib/cli/setup/scrub.js';

const FAKE = fileURLToPath(new URL('./_fake-cf.mjs', import.meta.url));
const DATABASE = '01234567-89ab-4cde-8f01-23456789abcd';
const HOST = 'www.example.com';
const NOW = 1_800_000_000_000;
const QUERY = ['d1', 'query', DATABASE, '--sql'];
const SEND = ['email-sending', 'send'];

let scratch: string;
let scrubber: Scrubber;

/** A runner whose `cf` answers each command with the reply beside it, and fails on any other. */
function fakeCf(scenarios: { match: string[]; stdout?: string; stderr?: string; exit?: number }[]): CfRunner {
  writeFileSync(join(scratch, 'scenarios.json'), JSON.stringify(scenarios));
  return createCfRunner({ source: { kind: 'token', token: 'given' }, scrub: scrubber.scrub, binary: FAKE });
}

/** A `cf` that refuses every mail, with the error line `cf` 1.4.0 prints for a reply that holds these codes. */
function refusingCf(...codes: number[]): CfRunner {
  const errors = codes.map((code) => ({ code, message: 'email.sending.error.email.invalid' }));
  const error = { kind: 'api', message: errors[0].message, status: 400, errors, messages: [] };
  return fakeCf([{ match: SEND, stderr: `\n${JSON.stringify({ error })}\n`, exit: 1 }]);
}

/** What `cf` was started with, once for each call. */
function calls(): { args: string[] }[] {
  const lines = readFileSync(join(scratch, 'calls.log'), 'utf8').trim().split('\n');
  return lines.map((line) => JSON.parse(line));
}

/** A clock that only a pause moves, and the pauses taken. */
function fakeClock() {
  let time = 0;
  const pauses: number[] = [];
  const sleep = async (ms: number): Promise<void> => {
    pauses.push(ms);
    time += ms;
  };
  return { pauses, now: () => time, sleep };
}

const seed = (email: string) =>
  seedOwner(fakeCf([{ match: QUERY, stdout: '[]' }]), { host: HOST, email, databaseId: DATABASE, scrubber }, { cwd: scratch });

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), 'cairn-seed-'));
  scrubber = createScrubber();
  vi.stubEnv('CAIRN_FAKE_CF_SCENARIOS', join(scratch, 'scenarios.json'));
  vi.stubEnv('CAIRN_FAKE_CF_LOG', join(scratch, 'calls.log'));
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(scratch, { recursive: true, force: true });
});

it("writes the owner with INSERT OR IGNORE and a sign-in row that holds only the token's digest", async () => {
  const { statements, token, expiresAt } = await ownerStatements({ email: ' Owner@Example.com ', now: NOW });
  const [owner, signIn] = statements;
  expect(statements).toHaveLength(2);
  expect(owner.sql).toMatch(/^INSERT OR IGNORE INTO editor \(email, display_name, role, created_at\)/);
  expect(owner.params).toEqual(['owner@example.com', 'owner', 'owner', String(NOW)]);
  expect(signIn.sql).toMatch(/^INSERT INTO magic_token \(token_hash, email, expires_at, created_at\)/);
  expect(signIn.params).toEqual([await hashToken(token), 'owner@example.com', String(NOW + TOKEN_TTL_MS), String(NOW)]);
  expect(expiresAt).toBe(NOW + TOKEN_TTL_MS);
  expect(JSON.stringify(statements)).not.toContain(token);
});

it('passes every value as a parameter, never inside the SQL', async () => {
  const email = "-o'); drop table editor;--@example.com";
  await seed(email);
  const sent = calls().map(({ args }) => args);
  expect(sent).toHaveLength(2);
  for (const args of sent) {
    expect(args.slice(0, 4)).toEqual(QUERY);
    expect(args[4]).toMatch(/^INSERT (OR IGNORE )?INTO \w+ \([a-z_, ]+\) VALUES \(\?, \?, \?, \?\)$/);
    const values = args.slice(5);
    expect(values).toHaveLength(4);
    expect(values.every((value) => value.startsWith('--params='))).toBe(true);
    expect(values).toContain(`--params=${email}`);
  }
});

it('the link is the confirm address with the token, and the token is registered with the scrubber', async () => {
  const before = Date.now();
  const { link, expiresAt } = await seed('owner@example.com');
  const { origin, pathname, searchParams } = new URL(link);
  const token = searchParams.get('token') ?? '';
  expect(origin + pathname).toBe(`https://${HOST}/admin/auth/confirm`);
  expect([...searchParams.keys()]).toEqual(['token']);
  expect(calls()[1].args).toContain(`--params=${await hashToken(token)}`);
  expect(expiresAt).toBeGreaterThanOrEqual(before + TOKEN_TTL_MS);
  expect(scrubber.scrub(link)).not.toContain(token);
  // The log holds each call's whole environment too, so the token reached `cf` by neither route.
  expect(readFileSync(join(scratch, 'calls.log'), 'utf8')).not.toContain(token);
});

it('retries a refusal of code 10202, 10203, or 10204 every 10 seconds for 3 minutes', async () => {
  for (const code of [10202, 10203, 10204]) {
    const { pauses, ...clock } = fakeClock();
    rmSync(join(scratch, 'calls.log'), { force: true });
    await sendFirstMail(refusingCf(code), { host: HOST, email: 'owner@example.com' }, { cwd: scratch, ...clock });
    expect(pauses).toEqual(Array(18).fill(10_000));
    expect(calls()).toHaveLength(19);
  }
}, 60_000);

it('stops trying once Cloudflare takes the mail', async () => {
  const { pauses, ...clock } = fakeClock();
  const cf = refusingCf(10202);
  const sleep = async (ms: number): Promise<void> => {
    await clock.sleep(ms);
    if (pauses.length === 2) fakeCf([{ match: SEND, stdout: '{}' }]);
  };
  await sendFirstMail(cf, { host: HOST, email: '-Owner@Example.com' }, { cwd: scratch, ...clock, sleep });
  expect(calls()).toHaveLength(3);
  expect(await readRunFile(scratch)).toEqual({});
  const { args } = calls()[2];
  expect(args.slice(0, 5)).toEqual([...SEND, '--from-address', `no-reply@${HOST}`, '--to-address=-owner@example.com']);
  expect(args.at(-1)).toContain(`https://${HOST}/admin`);
});

it('a mail still refused adds mail-refused and does not throw', async () => {
  await updateRunFile(scratch, () => ({ attention: ['workflow-slow'] }));
  const { pauses, ...clock } = fakeClock();
  for (const code of [10001, 10202]) {
    await sendFirstMail(refusingCf(code), { host: HOST, email: 'owner@example.com' }, { cwd: scratch, ...clock });
    expect(await readRunFile(scratch)).toEqual({ attention: ['workflow-slow', 'mail-refused'] });
    // Only the second code is one that a later try can get past.
    expect(pauses).toHaveLength(code === 10202 ? 18 : 0);
  }
}, 60_000);

it('a stopped run ends the wait for the first mail', async () => {
  const stop = new AbortController();
  const cf = refusingCf(10202);
  const sent = sendFirstMail(cf, { host: HOST, email: 'owner@example.com' }, { cwd: scratch, signal: stop.signal });
  await vi.waitFor(() => expect(calls()).toHaveLength(1), { timeout: 10_000 });
  stop.abort();
  await expect(sent).rejects.toMatchObject({ name: 'AbortError' });
  expect(await readRunFile(scratch)).toEqual({});
});
