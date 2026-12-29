// cairn-cms: the owner's way in to a new site. Setup writes the owner and one sign-in row into the site's
// database, and it alone holds the link that row accepts. The first mail carries no link, so a mail that
// Cloudflare won't take costs the owner nothing.
import { setTimeout as pause } from 'node:timers/promises';
import { generateToken, hashToken, TOKEN_TTL_MS } from '../../../auth/crypto.js';
import { CairnError } from '../../../diagnostics/error.js';
import { noteAttention } from '../run-file.js';
import type { Scrubber } from '../scrub.js';
import { isListOf } from './resources.js';
import type { CfCallOptions, CfRunner } from './run.js';

/** The codes Cloudflare refuses a mail with while email is still being turned on for an address. */
const NOT_READY: readonly unknown[] = [10202, 10203, 10204];

/** The pause between two tries, and how long after the first try the last one can start. */
const PAUSE_MS = 10_000;
const RETRY_MS = 3 * 60_000;

/** One SQL statement and the values its placeholders take, in order. */
interface Statement {
  readonly sql: string;
  /** Text only, since that is all `cf` sends. The number columns turn it back into numbers. */
  readonly params: readonly string[];
}

/** Who the owner is, and the time their sign-in starts, in epoch milliseconds. */
interface OwnerInput {
  readonly email: string;
  readonly now: number;
}

/** The statements that let the owner in, and what the caller needs to make their link. */
interface OwnerStatements {
  readonly statements: readonly Statement[];
  /** The secret the link carries. */
  readonly token: string;
  /** When the token stops working, in epoch milliseconds. */
  readonly expiresAt: number;
}

/** Where the owner signs in. */
export interface OwnerSignIn {
  /** The site's host name, without a scheme or port. */
  readonly host: string;
  /** The address the owner signs in with. */
  readonly email: string;
}

/** What writing the owner takes besides that. */
export interface SeedInput extends OwnerSignIn {
  readonly databaseId: string;
  /** Learns the link's token before anything can print it. */
  readonly scrubber: Scrubber;
}

/** What the wait for the first mail takes. The folder `cf` runs in is the site's, which holds the run file. */
export interface FirstMailOptions extends CfCallOptions {
  /** A clock in milliseconds. Only a test passes one. */
  readonly now?: () => number;
  /** Waits that many milliseconds. Only a test passes one. */
  readonly sleep?: (ms: number) => Promise<void>;
}

/** The address as the site's sign-in looks it up. */
const normalizeEmail = (email: string): string => email.trim().toLowerCase();

/**
 * Makes the statements that let the owner in, and the token their link carries. An owner row that exists is
 * kept. The sign-in row holds only the token's digest, and it names no browser, so the link works in any.
 * Exported for its tests.
 * @internal
 */
export async function ownerStatements({ email, now }: OwnerInput): Promise<OwnerStatements> {
  const address = normalizeEmail(email);
  const name = address.slice(0, address.lastIndexOf('@'));
  const token = generateToken();
  const expiresAt = now + TOKEN_TTL_MS;
  return {
    statements: [
      {
        sql: 'INSERT OR IGNORE INTO editor (email, display_name, role, created_at) VALUES (?, ?, ?, ?)',
        params: [address, name, 'owner', String(now)],
      },
      {
        sql: 'INSERT INTO magic_token (token_hash, email, expires_at, created_at) VALUES (?, ?, ?, ?)',
        params: [await hashToken(token), address, String(expiresAt), String(now)],
      },
    ],
    token,
    expiresAt,
  };
}

/** The arguments that run a statement. The `=` form keeps a value that starts with a hyphen from being read as a flag. */
const buildQuery = (databaseId: string, { sql, params }: Statement): string[] =>
  ['d1', 'query', databaseId, '--sql', sql, ...params.map((value) => `--params=${value}`)];

/**
 * Writes the owner and a new sign-in row into the site's database.
 * @returns the link, which works once, and when it stops working, in epoch milliseconds
 */
export async function seedOwner(
  cf: CfRunner,
  { host, email, databaseId, scrubber }: SeedInput,
  call: CfCallOptions,
): Promise<{ readonly link: string; readonly expiresAt: number }> {
  const { statements, token, expiresAt } = await ownerStatements({ email, now: Date.now() });
  scrubber.add(token);
  for (const statement of statements) await cf.run(buildQuery(databaseId, statement), call);
  return { link: `https://${host}/admin/auth/confirm?token=${encodeURIComponent(token)}`, expiresAt };
}

/** A sign-in that setup wrote. */
export interface SavedSignIn {
  readonly email: string;
  /** When it stops working, in epoch milliseconds. */
  readonly expiresAt: number;
}

/**
 * The statement that finds a sign-in row. A row is there until its link is used. Exported for its tests.
 * @internal
 */
export function signInQuery({ email, expiresAt }: SavedSignIn): Statement {
  return {
    sql: 'SELECT email FROM magic_token WHERE email = ? AND expires_at = ?',
    params: [normalizeEmail(email), String(expiresAt)],
  };
}

const isQueryReply = isListOf((value: unknown): value is { results: unknown[] } =>
  Array.isArray((value as { results?: unknown } | null)?.results),
);

/** Whether the site's database still holds a sign-in, which means that no one has used its link. */
export async function hasUnusedSignIn(
  cf: CfRunner,
  { databaseId, ...signIn }: SavedSignIn & Pick<SeedInput, 'databaseId'>,
  call: CfCallOptions,
): Promise<boolean> {
  const replies = await cf.runJson(buildQuery(databaseId, signInQuery(signIn)), { ...call, isExpected: isQueryReply });
  return replies.some(({ results }) => results.length > 0);
}

/** Whether a line `cf` printed is an error that carries one of the codes worth another try. */
function isNotReady(line: string): boolean {
  if (!line.startsWith('{"error":')) return false;
  try {
    const errors: unknown = JSON.parse(line).error?.errors;
    return Array.isArray(errors) && errors.some((one) => NOT_READY.includes(one?.code));
  } catch {
    return false;
  }
}

/**
 * Sends the owner a mail that says where the admin is. Cloudflare can refuse mail for a minute or more after
 * email is turned on, so that refusal is tried again every 10 seconds for 3 minutes. Any other failure is
 * final. A mail that never went out is noted in the run file as `mail-refused`, and nothing is thrown for it. One
 * that did clears the note.
 * @throws the signal's `AbortError` when the run is stopped
 */
export async function sendFirstMail(cf: CfRunner, { host, email }: OwnerSignIn, options: FirstMailOptions): Promise<void> {
  const { cwd, signal, now = () => performance.now(), sleep = (ms) => pause(ms, undefined, { signal }) } = options;
  const text = `Your site is live at https://${host}.\n\nTo edit it, go to https://${host}/admin and enter this email address. You'll get a sign-in link by email.`;
  const args = ['email-sending', 'send', '--from-address', `no-reply@${host}`, `--to-address=${normalizeEmail(email)}`];
  args.push('--subject', `${host} is ready to edit`, '--text', text);

  const lastTry = now() + RETRY_MS;
  for (;;) {
    let notReady = false;
    const onOutput = (line: string): void => {
      notReady ||= isNotReady(line);
    };
    try {
      await cf.run(args, { cwd, signal, onOutput });
      return noteAttention(cwd, ['mail-refused'], []);
    } catch (err) {
      if (!(err instanceof CairnError)) throw err;
    }
    if (!notReady || now() + PAUSE_MS > lastTry) break;
    await sleep(PAUSE_MS);
  }
  await noteAttention(cwd, ['mail-refused'], ['mail-refused']);
}
