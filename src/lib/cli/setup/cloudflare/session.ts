// cairn-cms: the owner's Cloudflare session. It signs the owner in through `cf`, reads who is signed in, checks
// a token the owner supplied instead, and signs out.
import { CairnError } from '../../../diagnostics/error.js';
import type { CloudflareAccount, SignInCode } from '../../term/index.js';
import { dropUnseen } from '../scrub.js';
import { listDomains, type Domain } from './resources.js';
import { PROFILE, readFailure, type CfCallOptions, type CfRunner } from './run.js';
import { DEPLOY_GROUPS } from './token.js';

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
// link, so only a plain address on Cloudflare's dashboard counts as one, with no character a shell acts on.
const LINK_LINE = /^\s+(https:\/\/dash\.cloudflare\.com(?:\/[\w./?=~-]*)?)\s*$/;
const CODE_LINE = /^\s+([A-Z0-9]{4}-?[A-Z0-9]{4})\s*$/i;
const TIME_LINE = /^\s*You have (?:(\d+) minutes?)?(?: and )?(?:(\d+) seconds?)? to approve this request\./;

/** The two ways `cf` says the owner ran out of time: Cloudflare's answer, and its own clock. */
const EXPIRED = /device code expired|device authorization timed out/i;

/** What a name from Cloudflare shows as a space, so that it stays on one line. */
const BLANK = /[\n\t\u2800]/g;

/**
 * The group a token needs before it can create another. Cloudflare publishes its name and no id. Its dashboard says
 * "Edit" where its API says "Write".
 */
const CREATE_TOKENS_GROUP = /\bAPI Tokens (?:Write|Edit)$/i;

/** What `cf` adds when the owner declines: to set a variable that setup keeps from it. */
const TOKEN_ADVICE = /\s*If you don't want to do this consider passing an API token.*/;

/** Tells whether a value is an id that is safe to pass to a command, where a leading dash would make it a flag. */
export const isCloudflareId = (value: unknown): value is string => typeof value === 'string' && /^\w[\w-]*$/.test(value);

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
 * gets a new one. `cf` first writes to the keychain once the owner has approved, so a caller runs `readSession`
 * before this to meet most keychain failures early.
 * @returns what the owner needs, and an `outcome` that settles when `cf` ends. It rejects as this function does.
 * @throws CairnError `setup.no-keyring` when `cf` can't reach the system keychain, and `setup.sign-in-failed` when
 *   it fails any other way or the runner has a supplied token. A stop is an `AbortError`.
 */
export async function startSignIn(runner: CfRunner, call: CfCallOptions): Promise<SignInCode> {
  // Under a supplied token the runner leaves the keychain off, and `cf` would keep the sign-in in a plain file.
  if (runner.source !== 'profile') {
    const message = "Setup can't start a Cloudflare sign-in while `CAIRN_CF_SETUP_TOKEN` is set. To sign in instead, remove that variable";
    throw new CairnError('setup.sign-in-failed', { message });
  }
  let show: (shown: Omit<SignInCode, 'outcome'>) => void;
  const shown = new Promise<Omit<SignInCode, 'outcome'>>((resolve) => {
    show = resolve;
  });
  // Ends `cf` when its prompt holds no link or code setup accepts. It would otherwise wait out its five minutes.
  const unreadable = new AbortController();
  const signal = call.signal ? AbortSignal.any([call.signal, unreadable.signal]) : unreadable.signal;
  let link: string | undefined;
  let code: string | undefined;
  const readLine = (line: string): void => {
    link ??= LINK_LINE.exec(line)?.[1];
    code ??= CODE_LINE.exec(line)?.[1];
    const time = TIME_LINE.exec(line);
    if (!time) return;
    if (!link || !code) return unreadable.abort();
    const [, minutes = 0, seconds = 0] = time;
    show({ link, code, deadline: new Date(Date.now() + (Number(minutes) * 60 + Number(seconds)) * 1000) });
  };
  const noPrompt = (): CairnError => {
    const message = "Setup couldn't read a sign-in link and code from `cf auth create`";
    return new CairnError('setup.sign-in-failed', { message });
  };
  const finish = async (): Promise<'signed-in' | 'expired'> => {
    try {
      const args = ['auth', 'create', PROFILE, '--no-browser', '--scopes', ...SCOPES];
      await runner.run(args, { ...call, signal, onOutput: readLine });
      return 'signed-in';
    } catch (err) {
      if (unreadable.signal.aborted && !call.signal?.aborted) throw noPrompt();
      if (!(err instanceof CairnError) || err.conditionId === 'setup.no-keyring') throw err;
      if (EXPIRED.test(err.detail)) return 'expired';
      throw new CairnError('setup.sign-in-failed', { message: err.detail.replace(TOKEN_ADVICE, '') });
    }
  };
  const outcome = finish();
  const first = await Promise.race([shown, outcome]);
  if (typeof first === 'string') throw noPrompt();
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
    accounts.every((account) => isCloudflareId(account?.id) && typeof account.name === 'string') &&
    (scopes === undefined || (Array.isArray(scopes) && scopes.every((scope) => typeof scope === 'string'))) &&
    (tokenValid === null || typeof tokenValid === 'boolean')
  );
}

/**
 * Reads who is signed in. The email and the account names are safe to print.
 * @returns undefined when no one is. `cf` answers the same way when it can't renew a sign-in.
 */
export async function readSession(runner: CfRunner, call: CfCallOptions): Promise<CfSession | undefined> {
  const reply = await runner.runJson(['auth', 'whoami', '--json'], { ...call, isExpected: isWhoami });
  if (!reply.authenticated) return undefined;
  const { email, accounts, scopes, tokenValid } = reply;
  const clean = (text: string): string => dropUnseen(text).replace(BLANK, ' ');
  return {
    email: email === undefined ? undefined : clean(email),
    accounts: accounts.map(({ id, name }) => ({ id, name: clean(name) })),
    scopes,
    tokenValid,
  };
}

/**
 * Tells whether the owner turned on the API token switch while approving. A supplied token carries no scopes. The
 * scopes come from `cf`'s own record, so a session whose `tokenValid` isn't true may have lost them since.
 */
export function canCreateTokens(session: CfSession | undefined): boolean {
  return session?.scopes?.includes(CREATE_TOKENS) ?? false;
}

/** Checks a `tokens verify` reply. */
function isVerified(value: unknown): value is { id: string; status: string } {
  const { id, status } = (value ?? {}) as Record<string, unknown>;
  return isCloudflareId(id) && typeof status === 'string';
}

/** One permission group. Cloudflare says `is_selectable` tells whether the caller can give it to a new token. */
interface PermissionGroup {
  readonly id: string;
  readonly name?: string;
  readonly is_selectable?: boolean;
}

/** Checks a list of permission groups. */
const isGroups = (value: unknown): value is PermissionGroup[] =>
  Array.isArray(value) && value.every((group) => typeof group?.id === 'string');

/** Checks a token's details for the policies that say what it can do. */
function isTokenDetails(
  value: unknown,
): value is { policies: { effect: string; permission_groups: PermissionGroup[] }[] } {
  const { policies } = (value ?? {}) as Record<string, unknown>;
  return Array.isArray(policies) && policies.every((policy) => isGroups(policy?.permission_groups));
}

/** Tells whether Cloudflare turned a request down. A rate limit, a timeout, or a server fault says nothing of it. */
function isDenied(err: unknown): err is CairnError {
  const { kind, status } = readFailure(err);
  return kind === 'api' && typeof status === 'number' && status >= 400 && status < 500 && ![408, 429].includes(status);
}

/** Tells whether a failure speaks against the token: Cloudflare denied the request, or `cf` found it no account. */
const isRefusal = (err: unknown): err is CairnError => isDenied(err) || readFailure(err).kind === 'command';

/** Makes the error for a token that Cloudflare doesn't say is active. */
function inactiveToken(): CairnError {
  const message = "Cloudflare didn't confirm that the token in `CAIRN_CF_SETUP_TOKEN` is active";
  return new CairnError('setup.token-rejected', { message });
}

/** Finds the id of a token the account owns. Cloudflare denies the request for a token a user owns. */
async function readAccountTokenId(runner: CfRunner, call: CfCallOptions): Promise<string | undefined> {
  try {
    const args = ['accounts', 'tokens', 'verify'];
    const { id, status } = await runner.runJson(args, { ...call, isExpected: isVerified });
    if (status !== 'active') throw inactiveToken();
    return id;
  } catch (err) {
    if (isDenied(err)) return undefined;
    throw err;
  }
}

/**
 * Finds what keeps a token from creating the deploy token. Reading the groups takes only a read permission, so a
 * token the account owns is also asked for its policies. A token a user owns can't be, and only the groups speak
 * for it.
 * @returns the reason to give the owner, or undefined when nothing does
 */
async function findMissingRight(
  runner: CfRunner,
  id: string | undefined,
  call: CfCallOptions,
): Promise<string | undefined> {
  const listGroups = ['accounts', 'tokens', 'permission-groups', 'list'];
  const groups = await runner.runJson(listGroups, { ...call, isExpected: isGroups });
  const isGiven = (id: string): boolean => groups.some((group) => group.id === id && group.is_selectable === true);
  if (!DEPLOY_GROUPS.every(isGiven)) {
    return "The token in `CAIRN_CF_SETUP_TOKEN` can't give the deploy token permission to edit Workers scripts and D1";
  }
  if (id === undefined) return undefined;
  const { policies } = await runner.runJson(['accounts', 'tokens', 'get', id], { ...call, isExpected: isTokenDetails });
  const effects = policies
    .filter(({ permission_groups }) => permission_groups.some(({ name = '' }) => CREATE_TOKENS_GROUP.test(name)))
    .map(({ effect }) => effect);
  if (effects.length > 0 && effects.every((effect) => effect === 'allow')) return undefined;
  return "The token in `CAIRN_CF_SETUP_TOKEN` can't create the account API token that GitHub uses to deploy your site";
}

/**
 * Checks a supplied token with commands that only read, so a bad one stops setup before it creates anything. When
 * `readSession` shows several accounts, the caller has the owner choose one first and passes a runner that names
 * it, since `cf` refuses to guess.
 * @returns the token's session, which may have no email
 * @throws CairnError `setup.token-rejected` when the token isn't valid or lacks a permission,
 *   `setup.provider-unreachable` when Cloudflare gave no answer, and `setup.provider-refused` when its answer
 *   says nothing about the token, as with a rate limit
 */
export async function checkSuppliedToken(runner: CfRunner, call: CfCallOptions): Promise<CfSession> {
  try {
    const id = await readAccountTokenId(runner, call);
    // `whoami` is what verifies a token a user owns.
    const session = await readSession(runner, call);
    // `whoami` also hides a lost connection. This read reports one, so it runs before the token is judged.
    await runner.run(['zones', 'list'], call);
    if (!session || !(id || session.tokenValid)) throw inactiveToken();
    const missing = await findMissingRight(runner, id, call);
    if (missing) throw new CairnError('setup.token-rejected', { message: missing });
    return session;
  } catch (err) {
    if (isRefusal(err)) throw new CairnError('setup.token-rejected', { message: err.detail });
    throw err;
  }
}

/**
 * Finds a session that setup can go on with.
 * @returns undefined when the owner has to sign in: no one is, or the sign-in can't create the deploy token
 * @throws CairnError as `checkSuppliedToken` does, for a token that no one is signed in by
 */
export async function findSession(runner: CfRunner, call: CfCallOptions): Promise<CfSession | undefined> {
  const session = await readSession(runner, call);
  if (runner.source === 'token') return session ?? (await checkSuppliedToken(runner, call));
  return canCreateTokens(session) && session?.tokenValid !== false ? session : undefined;
}

/**
 * Checks that a session came with an account to put the site in.
 * @throws CairnError `setup.provider-unreachable` when it has none, since `cf` reads a lost connection that way
 */
export function requireAccounts(session: CfSession): CfSession {
  if (session.accounts.length > 0) return session;
  throw new CairnError('setup.provider-unreachable', { message: 'Setup got no list of accounts from Cloudflare' });
}

/**
 * Lists the domains of the chosen account. A supplied token is checked there first, since `cf` can't check it
 * before one of several accounts is chosen.
 * @throws CairnError as `checkSuppliedToken` and `listDomains` do
 */
export async function listAccountDomains(runner: CfRunner, accountId: string, call: CfCallOptions): Promise<Domain[]> {
  if (runner.source === 'token') await checkSuppliedToken(runner, call);
  return listDomains(runner, accountId, call);
}

/** Checks an `auth list` reply for the names setup reads. */
const isProfiles = (value: unknown): value is { name: string }[] =>
  Array.isArray(value) && value.every((profile) => typeof profile?.name === 'string');

/**
 * Tells whether this computer still holds the owner's sign-in. The list is a local one, so this stays true for a
 * sign-in that `whoami` doesn't report because `cf` couldn't renew it.
 */
export async function hasProfile(runner: CfRunner, call: CfCallOptions): Promise<boolean> {
  const profiles = await runner.runJson(['auth', 'list'], { ...call, isExpected: isProfiles });
  return profiles.some(({ name }) => name === PROFILE);
}

/**
 * Tells whether a run that ends now leaves the owner signed in. A supplied token is no sign-in, and a lookup that
 * fails finds none.
 */
export async function isLeftSignedIn(runner: CfRunner, root: string): Promise<boolean> {
  return runner.source === 'profile' && (await hasProfile(runner, { cwd: root }).catch(() => false));
}

/** Signs the owner out by deleting the profile. A supplied token has no profile, so nothing runs. */
export async function signOut(runner: CfRunner, call: CfCallOptions): Promise<void> {
  if (runner.source === 'token') return;
  await runner.run(['auth', 'delete', PROFILE], call);
}
