// cairn-cms: how setup signs in to Cloudflare, reads the session, checks a supplied token, and signs out. Every
// test starts the stand-in `_fake-cf.mjs`. The sign-in text it prints is copied from the source of `cf` 1.4.0.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createCfRunner, type CfRunner, type CredentialSource } from '../../lib/cli/setup/cloudflare/run.js';
import {
  canCreateTokens,
  checkSuppliedToken,
  readSession,
  signOut,
  startSignIn,
} from '../../lib/cli/setup/cloudflare/session.js';

const FAKE = fileURLToPath(new URL('./_fake-cf.mjs', import.meta.url));
const SECRET = 'planted-secret';
const LINK = 'https://dash.cloudflare.com/oauth2/device';
const CREATE = ['auth', 'create'];
const WHOAMI = ['auth', 'whoami'];
const VERIFY = ['accounts', 'tokens', 'verify'];
const ZONES = ['zones', 'list'];
const GROUPS = ['accounts', 'tokens', 'permission-groups', 'list'];
const DETAILS = ['accounts', 'tokens', 'get', 't1'];

interface Scenario {
  match: string[];
  stdout?: string;
  stderr?: string;
  exit?: number;
}

let scratch: string;

/** Writes the stand-in's replies and returns a runner that starts it. */
function fakeRunner(scenarios: Scenario[], source: CredentialSource = { kind: 'profile' }): CfRunner {
  writeFileSync(join(scratch, 'scenarios.json'), JSON.stringify(scenarios));
  return createCfRunner({ source, scrub: (text) => text.replaceAll(SECRET, '[removed]'), binary: FAKE });
}

/** Every call the stand-in logged. */
function calls(): { args: string[]; env: Record<string, string> }[] {
  const lines = readFileSync(join(scratch, 'calls.log'), 'utf8').split('\n').filter(Boolean);
  return lines.map((line) => JSON.parse(line));
}

/** What `cf auth create` prints while it waits for the owner. */
const prompt = (link = LINK, time = '5 minutes'): string =>
  `Attempting to login via OAuth Device Authorization Grant...
To authorize cf, please visit:

  ${link}

and enter the code:

  WDJB-MJHT

You have ${time} to approve this request.
`;

/** The `{"error": …}` line `cf` prints to stderr when a command fails. */
const cfError = (message: string, kind = 'command', status?: number): string =>
  `\n${JSON.stringify({ error: { kind, message, status } })}\n\n`;

/** A sign-in whose child prints the prompt, then ends as `ending` says. */
const signIn = (ending: { stderr?: string; exit?: number } = {}): Scenario => ({
  match: CREATE,
  stderr: `${prompt()}${ending.stderr ?? 'Successfully logged in.\n'}`,
  exit: ending.exit,
});

/** What `cf auth whoami --json` replies for a session. */
const whoami = (fields: object): Scenario => ({
  match: WHOAMI,
  stdout: JSON.stringify({
    authenticated: true,
    authSource: 'oauth',
    tokenValid: true,
    accounts: [{ id: 'a1', name: 'Main' }],
    ...fields,
  }),
});

const TOKEN: CredentialSource = { kind: 'token', token: SECRET };
const activeToken: Scenario = { match: VERIFY, stdout: JSON.stringify({ id: 't1', status: 'active' }) };
const zones: Scenario = { match: ZONES, stdout: '[]' };

/** The permission groups, and whether the token may give the one that publishes a Worker to a new token. */
const groups = (selectable = true): Scenario => ({
  match: GROUPS,
  stdout: JSON.stringify([
    { id: 'e086da7e2179491d91ee5f35b3ca210a', name: 'Workers Scripts Write', is_selectable: selectable },
    { id: '09b2857d1c31407795e75e3fed8617a1', name: 'D1 Write', is_selectable: true },
  ]),
});

/** What the token itself may do. */
const details = (name = 'Account API Tokens Write', ...effects: string[]): Scenario => ({
  match: DETAILS,
  stdout: JSON.stringify({
    id: 't1',
    policies: (effects.length ? effects : ['allow']).map((effect) => ({ effect, permission_groups: [{ id: 'g1', name }] })),
  }),
});
const refused = (match: string[], status = 403): Scenario => ({
  match,
  stderr: cfError('Authentication error', 'api', status),
  exit: 1,
});

const here = (): { cwd: string } => ({ cwd: scratch });

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), 'cairn-cf-session-'));
  vi.stubEnv('CAIRN_FAKE_CF_SCENARIOS', join(scratch, 'scenarios.json'));
  vi.stubEnv('CAIRN_FAKE_CF_LOG', join(scratch, 'calls.log'));
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(scratch, { recursive: true, force: true });
});

it('reads the link and the code from cf and ignores every other line', async () => {
  const noise = 'See https://example.com for help\n  https://evil.example/device\n  not a code\n';
  const before = Date.now();
  const started = await startSignIn(
    fakeRunner([{ match: CREATE, stdout: noise, stderr: noise + prompt(LINK, '1 minute and 30 seconds') }]),
    here(),
  );
  expect(started).toMatchObject({ link: LINK, code: 'WDJB-MJHT' });
  expect(started.deadline.getTime()).toBeGreaterThanOrEqual(before + 90_000);
  expect(started.deadline.getTime()).toBeLessThanOrEqual(Date.now() + 90_000);
  await expect(started.outcome).resolves.toBe('signed-in');
});

it.each(['https://dash.cloudflare.com.evil.example/device', 'https://dash.cloudflare.com@evil.example/', 'http://dash.cloudflare.com/device', 'https://dash.cloudflare.com/device"&calc'])(
  'refuses a sign-in whose link is %s',
  async (link) => {
    const runner = fakeRunner([{ match: CREATE, stderr: prompt(link) }]);
    await expect(startSignIn(runner, here())).rejects.toMatchObject({ conditionId: 'setup.sign-in-failed' });
  },
);

it('ends a cf that prints no link it accepts and goes on waiting', async () => {
  const run: CfRunner['run'] = (_args, { signal, onOutput }) =>
    new Promise((_resolve, reject) => {
      signal?.addEventListener('abort', () => reject(signal.reason));
      prompt('https://evil.example/device').split('\n').forEach((line) => onOutput?.(line));
    });
  const waiting: CfRunner = { source: 'profile', run, runJson: () => Promise.reject(new Error('not used')) };
  await expect(startSignIn(waiting, here())).rejects.toMatchObject({ conditionId: 'setup.sign-in-failed' });
});

it('runs cf auth create over the cairn-setup profile with the ten scopes and no browser', async () => {
  const { outcome } = await startSignIn(fakeRunner([signIn()]), here());
  await outcome;
  const [flag, ...scopes] = calls()[0].args.slice(4);
  expect(calls()[0].args.slice(0, 4)).toEqual(['auth', 'create', 'cairn-setup', '--no-browser']);
  expect(flag).toBe('--scopes');
  expect(scopes.sort()).toEqual([
    'account:read',
    'account_api_tokens:create',
    'd1:write',
    'dns_records:edit',
    'email_sending:write',
    'user:read',
    'workers-r2.write',
    'workers_routes:write',
    'workers_scripts:write',
    'zone:read',
  ]);
});

it('an expired code resolves as expired', async () => {
  for (const message of [
    'Device code expired before the request was approved. Please run `cf auth create` to try again.',
    'Device authorization timed out after 5 minutes. Please run `cf auth create` to try again.',
  ]) {
    const { outcome } = await startSignIn(fakeRunner([signIn({ stderr: cfError(message), exit: 1 })]), here());
    await expect(outcome).resolves.toBe('expired');
  }
});

it('any other exit is setup.sign-in-failed with the scrubbed message', async () => {
  for (const message of [`Consent denied for ${SECRET}.`, `fetch failed for ${SECRET}.`]) {
    const { outcome } = await startSignIn(fakeRunner([signIn({ stderr: cfError(message), exit: 1 })]), here());
    await expect(outcome).rejects.toMatchObject({
      conditionId: 'setup.sign-in-failed',
      detail: expect.stringContaining(message.replace(SECRET, '[removed]')),
    });
  }
});

it("a declined sign-in leaves out cf's advice to set a variable setup keeps from it", async () => {
  const advice = "If you don't want to do this consider passing an API token via the `CLOUDFLARE_API_TOKEN` variable.";
  const declined = signIn({ stderr: cfError(`Consent denied.\n${advice}`), exit: 1 });
  const { outcome } = await startSignIn(fakeRunner([declined]), here());
  await expect(outcome).rejects.toMatchObject({ detail: expect.not.stringContaining('CLOUDFLARE_API_TOKEN') });
});

it('a sign-in that ends before cf shows a link and a code is setup.sign-in-failed', async () => {
  const failed = { conditionId: 'setup.sign-in-failed' };
  await expect(startSignIn(fakeRunner([refused(CREATE)]), here())).rejects.toMatchObject(failed);
  await expect(startSignIn(fakeRunner([{ match: CREATE }]), here())).rejects.toMatchObject(failed);
});

it('a sign-in never starts under a supplied token, which would leave the keychain off', async () => {
  await expect(startSignIn(fakeRunner([signIn()], TOKEN), here())).rejects.toMatchObject({
    conditionId: 'setup.sign-in-failed',
  });
  expect(existsSync(join(scratch, 'calls.log'))).toBe(false);
});

it('stopping a sign-in rejects with an AbortError', async () => {
  const start = startSignIn(fakeRunner([signIn()]), { ...here(), signal: AbortSignal.abort() });
  await expect(start).rejects.toMatchObject({ name: 'AbortError' });
});

it('a session without account_api_tokens:create cannot create tokens', async () => {
  const all = await readSession(fakeRunner([whoami({ scopes: ['zone:read', 'account_api_tokens:create'] })]), here());
  const some = await readSession(fakeRunner([whoami({ scopes: ['zone:read'] })]), here());
  const unnamed = await readSession(fakeRunner([whoami({})]), here());
  expect([all, some, unnamed, undefined].map(canCreateTokens)).toEqual([true, false, false, false]);
});

it('no session reads as none', async () => {
  const none = { match: WHOAMI, stdout: JSON.stringify({ authenticated: false, error: 'Not logged in' }) };
  await expect(readSession(fakeRunner([none]), here())).resolves.toBeUndefined();
  expect(calls()[0].args).toEqual(['auth', 'whoami', '--json', '--profile', 'cairn-setup']);
});

it('a message that names the keyring is setup.no-keyring, and cf is never run again without the keyring switch', async () => {
  const messages = [
    'CLOUDFLARE_AUTH_USE_KEYRING is set but no keyring backend is available on `freebsd`.',
    'Failed to read key via secret-tool (exit 1): Cannot autolaunch D-Bus',
    'Failed to write key to macOS Keychain (exit 36)',
    '`@napi-rs/keyring` is required for OS keyring storage on Windows but is not installed.',
    'The `@napi-rs/keyring` native binding is not available.',
    'Failed to install `@napi-rs/keyring` (npm exited 1)',
  ];
  for (const message of messages) {
    const broken = { stderr: cfError(message), exit: 1 };
    const noKeyring = { conditionId: 'setup.no-keyring', detail: expect.stringContaining(message) };
    await expect(startSignIn(fakeRunner([{ match: CREATE, ...broken }]), here())).rejects.toMatchObject(noKeyring);
    const { outcome } = await startSignIn(fakeRunner([signIn(broken)]), here());
    await expect(outcome).rejects.toMatchObject(noKeyring);
    await expect(readSession(fakeRunner([{ match: WHOAMI, ...broken }]), here())).rejects.toMatchObject(noKeyring);
  }
  // Three commands for each message, so none ran twice.
  expect(calls()).toHaveLength(messages.length * 3);
  expect(calls().every(({ env }) => env.CLOUDFLARE_AUTH_USE_KEYRING === 'true')).toBe(true);
});

it("a failure that only quotes the owner's own keychain-shop is no keychain failure", async () => {
  const broken = { match: WHOAMI, stderr: cfError('No such folder: /home/owner/keychain-shop'), exit: 1 };
  await expect(readSession(fakeRunner([broken]), here())).rejects.toMatchObject({
    conditionId: 'setup.provider-refused',
  });
});

it('a name from Cloudflare cannot put a link or hidden text on the screen', async () => {
  const name = '\u001b]8;;https://evil.example/\u001b\\Acme\u001b]8;;\u001b\\ \u001b[8m\u202ehidden\u3164\u2800';
  const session = await readSession(fakeRunner([whoami({ email: name, accounts: [{ id: 'a1', name }] })]), here());
  expect(`${session?.email}${session?.accounts[0].name}`).not.toMatch(/[\p{Cc}\p{Cf}\u3164\u2800]/u);
  for (const account of [{ id: '--flag', name: 'Main' }, { name: 'Main' }, null]) {
    const bad = fakeRunner([whoami({ accounts: [account] })]);
    await expect(readSession(bad, here())).rejects.toMatchObject({ conditionId: 'setup.provider-refused' });
  }
});

it("leaves out cf's advice to keep the sign-in in a plain file", async () => {
  const message =
    'CLOUDFLARE_AUTH_USE_KEYRING is set but `secret-tool` is required.\n\nOr disable keyring storage: `cf auth login --no-use-keyring`.';
  const start = startSignIn(fakeRunner([{ match: CREATE, stderr: cfError(message), exit: 1 }]), here());
  await expect(start).rejects.toMatchObject({ detail: expect.not.stringContaining('--no-use-keyring') });
});

it('checks a supplied token before anything is created', async () => {
  const runner = fakeRunner([activeToken, whoami({ email: 'owner@example.com' }), zones, groups(), details()], TOKEN);
  await expect(checkSuppliedToken(runner, here())).resolves.toMatchObject({ email: 'owner@example.com' });
  // Every call only reads.
  expect(calls().map(({ args }) => args.join(' '))).toEqual([
    'accounts tokens verify',
    'auth whoami --json',
    'zones list',
    'accounts tokens permission-groups list',
    'accounts tokens get t1',
  ]);
});

it("takes a user's token, which only whoami can verify", async () => {
  const runner = fakeRunner([refused(VERIFY), whoami({}), zones, groups()], TOKEN);
  await expect(checkSuppliedToken(runner, here())).resolves.toMatchObject({ tokenValid: true });
});

it('a token that is invalid or cannot read zones or create tokens is setup.token-rejected', async () => {
  const disabled = { match: VERIFY, stdout: JSON.stringify({ id: 't1', status: 'disabled' }) };
  const rejected: Scenario[][] = [
    [refused(VERIFY), whoami({ tokenValid: null, accounts: [] }), zones, groups(), details()],
    [disabled, whoami({ tokenValid: false }), zones, groups(), details()],
    [activeToken, whoami({}), refused(ZONES), groups(), details()],
    [activeToken, whoami({}), zones, refused(GROUPS), details()],
    [disabled, whoami({}), zones, groups(), details()],
    [{ match: VERIFY, stderr: cfError('No account id found, quitting...'), exit: 1 }],
    // The last four can read the account's tokens and still can't create one.
    [activeToken, whoami({}), zones, groups(), details('Account API Tokens Write', 'allow', 'deny')],
    [activeToken, whoami({}), zones, groups(), details('Account API Tokens Read')],
    [activeToken, whoami({}), zones, groups(), details('Account API Tokens Write', 'deny')],
    [refused(VERIFY), whoami({}), zones, groups(false)],
  ];
  for (const scenarios of rejected) {
    const check = checkSuppliedToken(fakeRunner(scenarios, TOKEN), here());
    await expect(check).rejects.toMatchObject({ conditionId: 'setup.token-rejected' });
  }
});

it('a network failure while checking a token stays setup.provider-unreachable', async () => {
  for (const [index, match] of [VERIFY, WHOAMI, ZONES, GROUPS, DETAILS].entries()) {
    const replies = [activeToken, whoami({}), zones, groups(), details()];
    replies[index] = { match, stderr: cfError('fetch failed', 'transport'), exit: 1 };
    const check = checkSuppliedToken(fakeRunner(replies, TOKEN), here());
    await expect(check).rejects.toMatchObject({ conditionId: 'setup.provider-unreachable' });
  }
});

it('a fault at Cloudflare neither passes a token nor rejects it', async () => {
  const unreadable = (match: string[]): Scenario => ({ match, stdout: 'oops' });
  const faults = [(match: string[]) => refused(match, 503), (match: string[]) => refused(match, 429), unreadable];
  for (const fault of faults) {
    for (const [index, match] of [VERIFY, WHOAMI, ZONES, GROUPS, DETAILS].entries()) {
      // `zones list` is read for its exit code only, so its text can't be unreadable.
      if (match === ZONES && fault === unreadable) continue;
      const replies = [activeToken, whoami({}), zones, groups(), details('Account API Tokens Read')];
      replies[index] = fault(match);
      const check = checkSuppliedToken(fakeRunner(replies, TOKEN), here());
      await expect(check).rejects.toMatchObject({ conditionId: 'setup.provider-refused' });
    }
  }
});

it('a connection lost while whoami runs is not a rejected token', async () => {
  // `whoami` exits 0 without a network, and answers as it does for a token it can't verify.
  const offline = { match: ZONES, stderr: cfError('fetch failed', 'transport'), exit: 1 };
  const replies = [refused(VERIFY), whoami({ tokenValid: null, accounts: [] }), offline];
  const check = checkSuppliedToken(fakeRunner(replies, TOKEN), here());
  await expect(check).rejects.toMatchObject({ conditionId: 'setup.provider-unreachable' });
});

it('signs out by deleting the cairn-setup profile, and does nothing under a supplied token', async () => {
  await signOut(fakeRunner([{ match: ['auth', 'delete'] }]), here());
  await signOut(fakeRunner([], TOKEN), here());
  expect(calls().map(({ args }) => args)).toEqual([['auth', 'delete', 'cairn-setup']]);
});
