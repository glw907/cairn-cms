// cairn-cms: the owner's Cloudflare session. It signs the owner in through `cf`, reads who is signed in, checks
// a token the owner supplied instead, and signs out.
import { CairnError } from '../../../diagnostics/error.js';
import type { CloudflareAccount, SignInCode } from '../../term/index.js';
import { PROFILE, type CfCallOptions, type CfRunner } from './run.js';

/** The scope that lets setup create the deploy token. Its switch starts off on Cloudflare's approval page. */
const CREATE_TOKENS = 'account_api_tokens:create';

/** Everything setup asks the owner to approve. */
const SCOPES = [
  'account:read',
  'user:read',
  'zone:read',
  CREATE_TOKENS,
  'workers_scripts:write',
  'workers_routes:write',
  'd1:write',
  'workers-r2.write',
  'dns_records:edit',
  'email_sending:write',
];

// `cf` prints the link and the code each alone on an indented line, then says how long they last. Setup opens the
// link, so only an address on Cloudflare's own domain counts as one.
const LINK_LINE = /^\s+(https:\/\/(?:[a-z0-9-]+\.)*cloudflare\.com(?:\/\S*)?)\s*$/;
const CODE_LINE = /^\s+([A-Z0-9]{4}-?[A-Z0-9]{4})\s*$/i;
const TIME_LINE = /^\s*You have (?:(\d+) minutes?)?(?: and )?(?:(\d+) seconds?)? to approve this request\./;

/** The two ways `cf` says the owner ran out of time: Cloudflare's answer, and its own clock. */
const EXPIRED = /device code expired|device authorization timed out/i;

/** Who is signed in, as `cf auth whoami` tells it. */
export interface CfSession {
  /** Absent when Cloudflare doesn't give it, as with an account's token. */
  readonly email?: string;
  /** Empty also when Cloudflare gave no answer, since `whoami` doesn't report that as a failure. */
  readonly accounts: readonly CloudflareAccount[];
  /** What the owner approved. Absent under a supplied token. */
  readonly scopes?: readonly string[];
  /** Null when `cf` couldn't tell. */
  readonly tokenValid: boolean | null;
}

/**
 * Starts a sign-in and waits until `cf` has printed what the owner needs. An expired code ends it, and a new call
 * gets a new one.
 * @returns what the owner needs, and an `outcome` that settles when `cf` ends. It rejects as this function does.
 * @throws CairnError `setup.no-keyring` when `cf` can't reach the system keychain, and `setup.sign-in-failed` when
 *   it fails any other way or the runner has a supplied token. A stop is an `AbortError`.
 */
export async function startSignIn(runner: CfRunner, call: CfCallOptions): Promise<SignInCode> {
  // Under a supplied token the runner leaves the keychain off, and `cf` would keep the sign-in in a plain file.
  if (runner.source !== 'profile') {
    const message = "Setup can't start a Cloudflare sign-in while `CAIRN_CF_SETUP_TOKEN` is set";
    throw new CairnError('setup.sign-in-failed', { message });
  }
  let show: (shown: Omit<SignInCode, 'outcome'>) => void;
  const shown = new Promise<Omit<SignInCode, 'outcome'>>((resolve) => {
    show = resolve;
  });
  let link: string | undefined;
  let code: string | undefined;
  const readLine = (line: string): void => {
    link ??= LINK_LINE.exec(line)?.[1];
    code ??= CODE_LINE.exec(line)?.[1];
    const time = TIME_LINE.exec(line);
    if (!time || !link || !code) return;
    const [, minutes = 0, seconds = 0] = time;
    show({ link, code, deadline: new Date(Date.now() + (Number(minutes) * 60 + Number(seconds)) * 1000) });
  };
  const finish = async (): Promise<'signed-in' | 'expired'> => {
    try {
      const args = ['auth', 'create', PROFILE, '--no-browser', '--scopes', ...SCOPES];
      await runner.run(args, { ...call, onOutput: readLine });
      return 'signed-in';
    } catch (err) {
      if (!(err instanceof CairnError) || err.conditionId === 'setup.no-keyring') throw err;
      if (EXPIRED.test(err.detail)) return 'expired';
      throw new CairnError('setup.sign-in-failed', { message: err.detail });
    }
  };
  const outcome = finish();
  const first = await Promise.race([shown, outcome]);
  if (typeof first === 'string') {
    const message = '`cf auth create` ended before setup could read a sign-in link and code';
    throw new CairnError('setup.sign-in-failed', { message });
  }
  return { ...first, outcome };
}

/** Checks a `whoami` reply for the fields setup reads. */
function isWhoami(value: unknown): value is { authenticated: false } | ({ authenticated: true } & CfSession) {
  if (typeof value !== 'object' || value === null || !('authenticated' in value)) return false;
  if (value.authenticated === false) return true;
  const { authenticated, email, accounts, scopes, tokenValid } = value as Record<string, unknown>;
  return (
    authenticated === true &&
    (email === undefined || typeof email === 'string') &&
    Array.isArray(accounts) &&
    accounts.every((account) => typeof account?.id === 'string' && typeof account.name === 'string') &&
    (scopes === undefined || (Array.isArray(scopes) && scopes.every((scope) => typeof scope === 'string'))) &&
    (tokenValid === null || typeof tokenValid === 'boolean')
  );
}

/**
 * Reads who is signed in.
 * @returns undefined when no one is. `cf` answers the same way when it can't renew a sign-in.
 */
export async function readSession(runner: CfRunner, call: CfCallOptions): Promise<CfSession | undefined> {
  const reply = await runner.runJson(['auth', 'whoami', '--json'], { ...call, isExpected: isWhoami });
  if (!reply.authenticated) return undefined;
  const { email, accounts, scopes, tokenValid } = reply;
  return { email, accounts, scopes, tokenValid };
}

/** Tells whether the owner turned on the API token switch while approving. A supplied token carries no scopes. */
export function canCreateTokens(session: CfSession | undefined): boolean {
  return session?.scopes?.includes(CREATE_TOKENS) ?? false;
}

/** Checks a reply about a token for its status. */
function hasStatus(value: unknown): value is { status: string } {
  return typeof value === 'object' && value !== null && 'status' in value && typeof value.status === 'string';
}

/** Tells whether a failure is Cloudflare or `cf` turning a command down, rather than no answer or a stop. */
const isRefusal = (err: unknown): err is CairnError =>
  err instanceof CairnError && err.conditionId === 'setup.provider-refused';

/** Asks whether the token is an active one of the account. The answer is also no for a token a user owns. */
async function isActiveAccountToken(runner: CfRunner, call: CfCallOptions): Promise<boolean> {
  try {
    const args = ['accounts', 'tokens', 'verify'];
    return (await runner.runJson(args, { ...call, isExpected: hasStatus })).status === 'active';
  } catch (err) {
    if (isRefusal(err)) return false;
    throw err;
  }
}

/**
 * Checks a supplied token with commands that only read, so a bad one stops setup before it creates anything. No
 * command proves the token can create another, so this proves only that it can list them. A token that can see
 * several accounts needs a runner that names one.
 * @returns the token's session, which may have no email
 * @throws CairnError `setup.token-rejected` when the token isn't valid or lacks a permission, and
 *   `setup.provider-unreachable` when Cloudflare gave no answer
 */
export async function checkSuppliedToken(runner: CfRunner, call: CfCallOptions): Promise<CfSession> {
  const isActive = await isActiveAccountToken(runner, call);
  // `whoami` is what verifies a token a user owns. It succeeds whatever it finds, so its own failure is no verdict.
  const session = await readSession(runner, call);
  try {
    // `whoami` also hides a lost connection. This read reports one, so it runs before the token is judged.
    await runner.run(['zones', 'list', '--per-page', '1'], call);
    if (!session || !(isActive || session.tokenValid)) {
      const message = "Cloudflare didn't confirm that the token in `CAIRN_CF_SETUP_TOKEN` is active";
      throw new CairnError('setup.token-rejected', { message });
    }
    await runner.run(['accounts', 'tokens', 'list', '--per-page', '1'], call);
    return session;
  } catch (err) {
    if (isRefusal(err)) throw new CairnError('setup.token-rejected', { message: err.detail });
    throw err;
  }
}

/** Signs the owner out by deleting the profile. A supplied token has no profile, so nothing runs. */
export async function signOut(runner: CfRunner, call: CfCallOptions): Promise<void> {
  if (runner.source === 'token') return;
  await runner.run(['auth', 'delete', PROFILE], call);
}
