// cairn-cms: `cairn new --plan`, against a stand-in Cloudflare account and a stand-in GitHub. A plan reads the
// account, writes one file, and prints the events an agent follows it by.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { runCli } from '../../lib/cli/frame.js';
import { readKindChoices, runPlan, type PlanOptions } from '../../lib/cli/setup/index.js';
import type { SetupPlan } from '../../lib/cli/setup/plan.js';
import { CODE_PROMPT, HOST, makeWorld, SECRETS, ZONE, type World } from './_fake-owner.js';
import { answerFlags } from './_new-flags.js';

/** One line of a plan's stream, with the fields these tests read. */
interface Line {
  kind: string;
  timestamp: string;
  step?: string;
  waiting?: string;
  sentence?: string;
  link?: string;
  code?: string;
  until?: string;
  path?: string;
  review?: SetupPlan['review'];
  failure?: { reason: string; happened: string; did: string; left?: string; do: string; detail?: string };
}

const readSchema = (name: string) => new Ajv2020({ strict: false }).compile(JSON.parse(readFileSync(`schema/${name}.schema.json`, 'utf8')));
const isEvent = readSchema('cairn-setup-event');
const isPlan = readSchema('cairn-setup-plan');

const ANSWERS: PlanOptions['answers'] = {
  siteName: 'Tidewater',
  kind: 'blog',
  theme: 'survey',
  themeOptions: {},
  aiPosture: 'decline',
  address: HOST,
  email: 'marlow@example.com',
};
const ACCOUNT_ID = ZONE.account.id;
const OTHER = { id: '00112233445566778899aabbccddeeff', name: 'Harbor club' };
/** A token in capitals and small letters, which a host name loses. */
const MIXED = 'ThImBlE-LaGoOn-ScArLeT-93';
const WITH_TOKEN = { CAIRN_CF_SETUP_TOKEN: SECRETS.suppliedToken };

let world: World;
beforeEach(async () => {
  world = await makeWorld();
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await world.close();
});

/** Runs a plan in the world's folder, and returns how it ended with everything it printed. */
async function plan(changes: Partial<PlanOptions> = {}, address = HOST) {
  let stdout = '';
  let stderr = '';
  const ended = await runPlan({
    root: world.root,
    streams: { output: { write: (text) => (stdout += text) }, error: { write: (text) => (stderr += text) } },
    env: { HOME: world.folder },
    endpoints: world.endpoints,
    answers: { ...ANSWERS, address },
    kinds: await readKindChoices(),
    engine: '1.2.3',
    ...changes,
  });
  const lines = stdout.split('\n').filter(Boolean).map((line) => JSON.parse(line) as Line);
  return { ended, stdout, stderr, lines };
}

const planPath = () => join(world.root, '.cairn/plan.json');
const readPlan = () => JSON.parse(readFileSync(planPath(), 'utf8')) as SetupPlan;

it('a plan reads and creates nothing on either provider (Revert proof)', async () => {
  const before = world.readAccount();
  expect((await plan()).ended).toEqual({ exitCode: 0 });

  const READS = /^(auth (whoami|create|list)|zones list|dns records list|d1 list|r2 buckets list|workers list)\b/;
  expect(world.listCalls().filter((call) => !READS.test(call))).toEqual([]);
  expect(world.github.requests).toEqual([]);
  // Only the sign-in changed, and it stays for the run that applies the plan.
  expect(world.readAccount()).toEqual({ ...before, isSignedIn: true });
  expect(readdirSync(world.root)).toEqual(['.cairn']);
  expect(readdirSync(join(world.root, '.cairn')).sort()).toEqual(['.gitignore', 'plan.json']);

  const written = readPlan();
  expect(isPlan(written), JSON.stringify(isPlan.errors)).toBe(true);
  expect(written).toMatchObject({
    checked: true,
    engine: '1.2.3',
    folder: world.root,
    cloudflare: { accountId: ACCOUNT_ID, accountName: 'Marlow', zoneId: ZONE.id, zoneName: ZONE.name },
    answers: { siteName: 'Tidewater', address: HOST },
  });

  // A second plan replaces the first, and finds the sign-in.
  expect((await plan({ engine: '1.2.4' })).ended).toEqual({ exitCode: 0 });
  expect(readPlan().engine).toBe('1.2.4');
  expect(world.listCalls().filter((call) => call.startsWith('auth create'))).toHaveLength(1);
});

it('the last event of a plan is planned, and no summary appears (Revert proof)', async () => {
  const { lines, stderr } = await plan();
  expect(lines.map(({ kind, step }) => [kind, step])).toEqual([
    ['step_started', 'sign-in'],
    ['waiting', 'sign-in'],
    ['step_done', 'sign-in'],
    ['step_started', 'check'],
    ['step_done', 'check'],
    ['planned', undefined],
  ]);
  expect(lines.at(-1)).toMatchObject({
    path: '.cairn/plan.json',
    review: readPlan().review,
    sentence: 'The plan is ready. Setup has created nothing.',
  });
  expect(stderr).toContain('The plan is ready. Setup has created nothing.');
});

it('every line a plan prints matches the event schema', async () => {
  const runs = [await plan()];
  world.setAccount({ workers: ['tidewater'] });
  runs.push(await plan());
  world.setAccount({ isSignedIn: false });
  world.setOrders({ refusal: { words: 'auth create', stdout: CODE_PROMPT, stderr: 'The device code expired.' } });
  runs.push(await plan());
  runs.push(await plan({ env: { SSH_CONNECTION: '10.0.0.1' } }));
  expect(runs.map(({ ended }) => ended)).toEqual([{ exitCode: 0 }, { exitCode: 1 }, { exitCode: 1 }, { exitCode: 1 }]);

  for (const line of runs.flatMap(({ lines }) => lines)) {
    expect(isEvent(line), `${JSON.stringify(line)} ${JSON.stringify(isEvent.errors)}`).toBe(true);
  }
  expect(runs[3].lines.map(({ failure }) => failure?.reason)).toEqual(['setup.over-ssh']);
});

it('the Cloudflare wait carries the link, the code, and the time it ends', async () => {
  const started = Date.now();
  const { lines } = await plan();
  const wait = lines.find(({ kind }) => kind === 'waiting')!;
  const link = 'https://dash.cloudflare.com/oauth2/device?user_code=ABCD-EFGH';
  expect(wait).toMatchObject({ waiting: 'approve-cloudflare', link, code: 'ABCD-EFGH' });
  expect(wait.sentence).toContain('check that the code is ABCD-EFGH, turn on Account API Token Provisioning, and approve');
  const left = Date.parse(wait.until!) - started;
  expect(left).toBeGreaterThan(4 * 60_000);
  expect(left).toBeLessThan(6 * 60_000);
  expect(world.listVisits().map(({ address }) => address)).toEqual([link]);
});

it('a code that runs out is replaced twice, and then the plan stops', async () => {
  world.setOrders({ refusal: { words: 'auth create', stdout: CODE_PROMPT, stderr: 'The device code expired.' } });
  const { ended, lines } = await plan();
  expect(ended).toEqual({ exitCode: 1 });
  expect(lines.map(({ kind }) => kind)).toEqual(['step_started', 'waiting', 'waiting', 'waiting', 'step_failed']);
  expect(lines.at(-1)?.failure).toMatchObject({ reason: 'setup.approval-timed-out', did: 'Setup stopped. The plan created nothing.' });
});

it('an approval without the API token switch asks again, and names the switch when it stops', async () => {
  world.setAccount({ scopes: ['zone:read'] });
  const { ended, lines } = await plan();
  expect(ended).toEqual({ exitCode: 1 });
  expect(lines.filter(({ kind }) => kind === 'waiting')).toHaveLength(3);
  const { failure } = lines.at(-1)!;
  expect(failure?.reason).toBe('setup.sign-in-failed');
  expect(failure?.detail).toContain('Account API Token Provisioning');
  expect(failure?.left).toContain('still signed in to Cloudflare');
});

it('a supplied token opens no page and appears in no event and no file (Revert proof)', async () => {
  // The provider repeats the token in a name it returns, and then in what it says when it refuses.
  // Characters no one can see split it, one time after eight characters and the next after seven.
  const split = SECRETS.suppliedToken.replace(/(.{8})(.{7})/, '$1\u200b$2\u200b');
  world.setAccount({ accounts: [{ id: ACCOUNT_ID, name: `Marlow ${split}` }] });
  // A token opens no page, so a run over SSH may use one.
  const done = await plan({ env: { ...WITH_TOKEN, SSH_CONNECTION: '10.0.0.1' } });
  expect(done.ended).toEqual({ exitCode: 0 });
  expect(done.lines.some(({ kind }) => kind === 'waiting')).toBe(false);
  expect(readPlan().cloudflare?.accountName).toBe('Marlow [removed]');
  world.setOrders({ refusal: { words: 'zones list', stderr: `Bad token ${split}` } });
  const refused = await plan({ env: WITH_TOKEN });
  expect(refused.lines.at(-1)?.failure?.detail).toContain('Bad token [removed]');
  expect(refused.stdout).not.toContain('lagoon');
  expect(refused.ended).toEqual({ exitCode: 1 });
  world.setAccount({ accounts: [OTHER, { id: ACCOUNT_ID, name: SECRETS.suppliedToken }] });
  const unnamed = await plan({ env: WITH_TOKEN });
  expect(unnamed.ended.exitCode).toBe(2);

  expect(world.listCalls().some((call) => call.startsWith('auth create'))).toBe(false);
  expect(world.listVisits()).toEqual([]);
  const files = readdirSync(world.root, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  const texts = files.map((entry) => readFileSync(join(entry.parentPath, entry.name), 'utf8'));
  for (const text of [...texts, ...[done, refused, unnamed].flatMap(({ stdout, stderr, ended }) => [stdout, stderr, JSON.stringify(ended)])]) {
    expect(text).not.toContain(SECRETS.suppliedToken);
  }
});

it('an account must be named when the sign-in sees two', async () => {
  world.setAccount({ accounts: [OTHER, { id: ACCOUNT_ID, name: 'Marlow' }] });
  const { ended, lines } = await plan();
  expect(ended).toEqual({ exitCode: 2, usage: expect.stringContaining('--account') });
  for (const words of [OTHER.id, OTHER.name, ACCOUNT_ID, 'Marlow']) expect(ended.usage).toContain(words);
  expect(lines.some(({ kind }) => kind === 'planned')).toBe(false);
  expect(existsSync(planPath())).toBe(false);

  const wrong = await plan({ accountId: 'ffffffffffffffffffffffffffffffff' });
  expect(wrong.ended).toEqual({ exitCode: 2, usage: expect.stringContaining(ACCOUNT_ID) });
  expect((await plan({ accountId: ACCOUNT_ID })).ended).toEqual({ exitCode: 0 });
  expect(readPlan().cloudflare?.accountId).toBe(ACCOUNT_ID);
});

it('a taken name or a domain the account lacks stops the plan and writes no file', async () => {
  world.setAccount({ workers: ['tidewater'] });
  const taken = await plan();
  world.setAccount({ workers: [] });
  const foreign = await plan({}, 'www.example.org');
  // The end of the name matches, and the domain doesn't.
  const lookalike = await plan({}, 'notexample.com');
  expect([taken, foreign, lookalike].map(({ ended, lines }) => [ended.exitCode, lines.at(-1)?.step, lines.at(-1)?.failure?.reason])).toEqual([
    [1, 'check', 'setup.name-taken'],
    [1, 'check', 'setup.inputs-invalid'],
    [1, 'check', 'setup.inputs-invalid'],
  ]);
  expect(taken.lines.at(-1)?.failure?.detail).toContain('the Worker tidewater');
  expect(foreign.lines.at(-1)?.failure?.detail).toContain('example.com');
  expect(existsSync(planPath())).toBe(false);
});

it('an address with a record in DNS stops the plan and writes no file', async () => {
  world.setAccount({ records: [{ type: 'A', name: HOST }] });
  const { ended, lines } = await plan();
  expect(ended).toEqual({ exitCode: 1 });
  expect(lines.at(-1)).toMatchObject({ kind: 'step_failed', step: 'check', failure: { reason: 'setup.address-in-use' } });
  expect(existsSync(planPath())).toBe(false);
});

it('a supplied token that cannot create the deploy token stops the plan and writes no file', async () => {
  world.setAccount({ tokenEffect: 'deny' });
  const { ended, lines } = await plan({ env: WITH_TOKEN });
  expect(ended).toEqual({ exitCode: 1 });
  expect(lines.at(-1)).toMatchObject({ kind: 'step_failed', step: 'check', failure: { reason: 'setup.token-rejected' } });
  expect(existsSync(planPath())).toBe(false);
});

it.each<[string, Partial<PlanOptions['answers']>]>([
  ['the site name', { siteName: `Tide ${MIXED}` }],
  ['the email, split by characters no one can see', { email: `${MIXED.replace(/.{7}/g, '$&\u200b')}@example.org` }],
  ['the address, in the small letters setup gives it', { address: `${MIXED.toLowerCase()}.${HOST}` }],
])('a token pasted into an answer is refused before anything is sent or saved: %s', async (_, change) => {
  const { ended, stdout, stderr } = await plan({ env: { CAIRN_CF_SETUP_TOKEN: MIXED }, answers: { ...ANSWERS, ...change } });
  expect(ended).toEqual({ exitCode: 2, usage: expect.stringContaining('CAIRN_CF_SETUP_TOKEN') });
  expect([ended.usage, stdout, stderr].join().toLowerCase()).not.toContain(MIXED.toLowerCase());
  expect(world.listCalls()).toEqual([]);
  expect(readdirSync(world.root)).toEqual([]);
});

it('an address goes on the closest of two domains that hold it', async () => {
  world.setAccount({ zones: [ZONE, { ...ZONE, id: 'a'.repeat(32), name: HOST }] });
  expect((await plan({}, `www.${HOST}`)).ended).toEqual({ exitCode: 0 });
  expect(readPlan().cloudflare?.zoneName).toBe(HOST);
});

it('a plan refuses a folder whose run has started', async () => {
  mkdirSync(join(world.root, '.cairn'));
  writeFileSync(join(world.root, '.cairn/run.json'), JSON.stringify({ answers: ANSWERS }));
  const { ended, lines } = await plan();
  expect(ended).toEqual({ exitCode: 2, usage: expect.stringContaining('`npx cairn new`') });
  expect(lines).toEqual([]);
  expect(world.listCalls()).toEqual([]);
  expect(existsSync(planPath())).toBe(false);
});

it('a plan refuses a folder that holds something else before it signs anyone in', async () => {
  writeFileSync(join(world.root, 'notes.txt'), 'Tide tables');
  const { ended, lines } = await plan();
  expect(ended).toEqual({ exitCode: 1 });
  expect(lines.map(({ kind, failure }) => [kind, failure?.reason])).toEqual([['step_failed', 'setup.folder-not-empty']]);
  // It only asks whether a sign-in is there, to say how to end it.
  expect(world.listCalls()).toEqual(['auth list']);
});

it('a plan goes on past the empty folder Claude Code leaves (Revert proof)', async () => {
  mkdirSync(join(world.root, '.claude/.cc-writes'), { recursive: true });
  const { ended } = await plan();
  expect(ended).toEqual({ exitCode: 0 });
  expect(existsSync(planPath())).toBe(true);
});

it('a stop ends the plan with 130 and prints no failure', async () => {
  world.setOrders({ hold: 'auth create' });
  const stop = new AbortController();
  const running = plan({ signal: stop.signal });
  await world.waitHeld();
  stop.abort();
  const { ended, lines } = await running;
  expect(ended).toEqual({ exitCode: 130 });
  expect(lines.map(({ kind }) => kind)).toEqual(['step_started', 'waiting']);
  expect(existsSync(planPath())).toBe(false);
});

it('the command reads the answers before it starts a plan', async () => {
  const outcome = await runCli(['new', '--plan', ...answerFlags({ name: undefined })]);
  expect(outcome).toMatchObject({ exitCode: 2, stderr: expect.stringContaining('--name') });
});

it('the command turns a refused plan into a usage error with its help', async () => {
  mkdirSync(join(world.root, '.cairn'));
  writeFileSync(join(world.root, '.cairn/run.json'), JSON.stringify({ answers: ANSWERS }));
  for (const name of ['SSH_CONNECTION', 'SSH_CLIENT', 'SSH_TTY']) vi.stubEnv(name, undefined);
  vi.spyOn(process, 'cwd').mockReturnValue(world.root);
  const outcome = await runCli(['new', '--plan', ...answerFlags()]).finally(() => vi.restoreAllMocks());
  expect(outcome).toMatchObject({ exitCode: 2, stderr: expect.stringMatching(/Setup has already started in this folder[^]*Usage: cairn new/) });
  expect(process.listenerCount('SIGTERM')).toBe(0);
});
