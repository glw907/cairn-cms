// cairn-cms: the deploy token setup creates and deletes. Each test starts the stand-in `_fake-cf.mjs`, so it
// checks the commands `cf` receives and what setup makes of the replies. The replies and errors have the shape
// `cf` 1.4.0 prints. No test reaches Cloudflare.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createCfRunner, type CfRunner, type CfRunOptions, type CredentialSource } from '../../lib/cli/setup/cloudflare/run.js';
import { createDeployToken, deleteDeployTokens } from '../../lib/cli/setup/cloudflare/token.js';
import { createScrubber, type Scrubber } from '../../lib/cli/setup/scrub.js';

const FAKE = fileURLToPath(new URL('./_fake-cf.mjs', import.meta.url));
const ACCOUNT = 'a'.repeat(32);
const NAME = 'cairn-deploy-my-site';
const ID = '1'.repeat(32);
const VALUE = 'cfat_Zq7RkW2mXv9TbL4sNc8PdHy3GfJe6UaKo1Bi';
const PROFILE: CredentialSource = { kind: 'profile' };
const SUPPLIED: CredentialSource = { kind: 'token', token: 'given' };

const CREATE = ['accounts', 'tokens', 'create'];
const LIST = ['accounts', 'tokens', 'list', '--per-page', '50', '--page'];
const DELETE = ['accounts', 'tokens', 'delete'];

interface Scenario {
  match: string[];
  stdout?: string;
  stderr?: string;
  exit?: number;
}

let scratch: string;
let call: { cwd: string };
let scrubber: Scrubber;

function fakeCf(scenarios: Scenario[], source = PROFILE): CfRunner {
  writeFileSync(join(scratch, 'scenarios.json'), JSON.stringify(scenarios));
  return createCfRunner({ source, scrub: scrubber.scrub, binary: FAKE, accountId: ACCOUNT });
}

/** The arguments of each command `cf` received, without the profile the runner adds. */
function commands(): string[][] {
  if (!existsSync(join(scratch, 'calls.log'))) return [];
  const lines = readFileSync(join(scratch, 'calls.log'), 'utf8').trim().split('\n');
  return lines.map((line) => JSON.parse(line).args.filter((arg: string) => !['--profile', 'cairn-setup'].includes(arg)));
}

const reply = (match: string[], value: unknown): Scenario => ({ match, stdout: JSON.stringify(value, null, 2) });
const refusal = (match: string[], status: number, message = 'Unauthorized to access requested resource'): Scenario => ({
  match,
  stderr: `\n${JSON.stringify({ error: { kind: 'api', message, status, errors: [{ code: 9109, message }] } })}\n`,
  exit: 1,
});
const token = (id: string, name = NAME) => ({ id, name, status: 'active' });
const create = (cf: CfRunner) => createDeployToken(cf, { name: NAME, accountId: ACCOUNT, scrubber }, call);

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), 'cairn-cf-token-'));
  call = { cwd: scratch };
  scrubber = createScrubber();
  vi.stubEnv('CAIRN_FAKE_CF_SCENARIOS', join(scratch, 'scenarios.json'));
  vi.stubEnv('CAIRN_FAKE_CF_LOG', join(scratch, 'calls.log'));
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(scratch, { recursive: true, force: true });
});

it('creates a token with Workers Scripts Write and D1 Write on the one account and no expiry', async () => {
  const cf = fakeCf([reply(CREATE, { ...token(ID), value: VALUE })]);
  expect(await create(cf)).toEqual({ id: ID, value: VALUE });
  const [args] = commands();
  // The whole command, so a flag that sets an expiry would fail here.
  expect(args.slice(0, -1)).toEqual([...CREATE, '--name', NAME, '--policies']);
  expect(JSON.parse(args.at(-1) ?? '')).toEqual([
    {
      effect: 'allow',
      permission_groups: [{ id: 'e086da7e2179491d91ee5f35b3ca210a' }, { id: '09b2857d1c31407795e75e3fed8617a1' }],
      resources: { [`com.cloudflare.api.account.${ACCOUNT}`]: '*' },
    },
  ]);
});

it('registers the value with the scrubber before it returns', async () => {
  await create(fakeCf([reply(CREATE, { ...token(ID), value: VALUE })]));
  expect(scrubber.scrub(`token ${VALUE}`)).toBe('token [removed]');
});

it('the value reaches no output, even when the options it is given take output', async () => {
  const seen: string[] = [];
  const shared: CfRunOptions = { ...call, onOutput: (line) => seen.push(line) };
  const cf = fakeCf([reply(CREATE, { ...token(ID), value: VALUE })]);
  await createDeployToken(cf, { name: NAME, accountId: ACCOUNT, scrubber }, shared);
  expect(seen.join('\n')).not.toContain(VALUE);
});

it('a reply setup cannot read is refused, and the error leaves the value out', async () => {
  for (const unread of [{ value: VALUE }, { id: '--profile', value: VALUE }, { id: ID, value: '' }]) {
    const err = await create(fakeCf([reply(CREATE, unread)])).catch((thrown: unknown) => thrown);
    expect(err).toMatchObject({ conditionId: 'setup.provider-refused' });
    expect(String(err)).not.toContain(VALUE);
  }
});

it('deletes a token by its recorded id', async () => {
  const cf = fakeCf([reply(LIST, [token('2'.repeat(32), 'other')]), reply(DELETE, { id: ID })]);
  await deleteDeployTokens(cf, { id: ID, name: NAME }, call);
  expect(commands()).toEqual([[...LIST, '1'], [...DELETE, ID, '--force']]);
});

it('deletes every token of the name it finds', async () => {
  const others = Array.from({ length: 48 }, (_, i) => token(`other${i}`, `${NAME}-${i}`));
  const cf = fakeCf([
    reply([...LIST, '1'], [token(ID), ...others, token('2'.repeat(32))]),
    reply([...LIST, '2'], [token('3'.repeat(32))]),
    reply(DELETE, {}),
  ]);
  await deleteDeployTokens(cf, { id: ID, name: NAME }, call);
  const deleted = commands().filter((args) => args[2] === 'delete');
  expect(deleted.map((args) => args[3])).toEqual([ID, '2'.repeat(32), '3'.repeat(32)]);
});

it('a token that is already gone counts as deleted, and any other failure does not', async () => {
  const gone = [reply(LIST, []), refusal(DELETE, 404, 'Token not found')];
  await deleteDeployTokens(fakeCf(gone), { id: ID, name: NAME }, call);
  const fault = deleteDeployTokens(fakeCf([reply(LIST, []), refusal(DELETE, 500)]), { id: ID, name: NAME }, call);
  await expect(fault).rejects.toMatchObject({ conditionId: 'setup.provider-refused' });
});

it('never passes a recorded id that cf could read as a flag', async () => {
  await deleteDeployTokens(fakeCf([reply(LIST, [])]), { id: '--local', name: NAME }, call);
  expect(commands()).toEqual([[...LIST, '1']]);
});

it('a refusal for lack of role is setup.token-role-missing', async () => {
  const missing = { conditionId: 'setup.token-role-missing', detail: expect.stringContaining('Unauthorized') };
  await expect(create(fakeCf([refusal(CREATE, 403)]))).rejects.toMatchObject(missing);
  // The step that stores the token deletes old ones first, so a member can meet the refusal there.
  const remove = (scenarios: Scenario[]) => deleteDeployTokens(fakeCf(scenarios), { id: ID, name: NAME }, call);
  await expect(remove([refusal(LIST, 403)])).rejects.toMatchObject(missing);
  await expect(remove([reply(LIST, []), refusal(DELETE, 403)])).rejects.toMatchObject(missing);

  // A bad policy, a lost session, a rate limit, and a fault say nothing of the owner's role.
  for (const status of [400, 401, 429, 503]) {
    await expect(create(fakeCf([refusal(CREATE, status)]))).rejects.toMatchObject({ conditionId: 'setup.provider-refused' });
  }
});

it('a refusal under a supplied token is setup.token-rejected', async () => {
  const cf = fakeCf([refusal(CREATE, 403)], SUPPLIED);
  await expect(create(cf)).rejects.toMatchObject({ conditionId: 'setup.token-rejected' });
});
