// cairn-cms: the deploy token, the one Cloudflare credential setup leaves behind. GitHub Actions deploys the site
// with it. Cloudflare refuses a policy that names a single Worker, so the token reaches every Worker and database
// in the account. Cloudflare shows its value once: a run that lost the value deletes the token and makes another.
import { CairnError } from '../../../diagnostics/error.js';
import type { Scrubber } from '../scrub.js';
import { hasText, readPages } from './resources.js';
import { readFailure, type CfCallOptions, type CfRunner } from './run.js';

/** What the deploy token may do, by Cloudflare's permission group ids. */
export const DEPLOY_GROUPS = [
  'e086da7e2179491d91ee5f35b3ca210a', // Workers Scripts Write
  '09b2857d1c31407795e75e3fed8617a1', // D1 Write
];

/** The most items Cloudflare returns in one page of tokens. */
const TOKEN_PAGE = 50;

/** An id that is safe in a command. Cloudflare says only that one has at most 32 characters. */
const TOKEN_ID = /^\w{1,32}$/;

const isToken = (value: unknown): value is Record<'id' | 'name', string> =>
  hasText(value, 'id', 'name') && TOKEN_ID.test(value.id);
const isCreated = (value: unknown): value is Record<'id' | 'value', string> =>
  hasText(value, 'id', 'value') && TOKEN_ID.test(value.id) && /^\S+$/.test(value.value);

/** Whether Cloudflare answered a command with this HTTP status. */
function hasStatus(err: unknown, status: number): err is CairnError {
  const failure = readFailure(err);
  return failure.kind === 'api' && failure.status === status;
}

/** Gives a command's failure the condition that tells the owner how to get the right to manage tokens. */
function nameRefusal(err: unknown, cf: CfRunner): unknown {
  if (!hasStatus(err, 403)) return err;
  // A supplied token has rights of its own, so no role the owner gains would help it.
  if (cf.source === 'token') return new CairnError('setup.token-rejected', { message: err.detail });
  return new CairnError('setup.token-role-missing', { message: err.detail });
}

/** What the deploy token is made from. */
export interface DeployTokenOptions {
  readonly name: string;
  /** The account the token reaches. The runner has to name the same one, since that is where `cf` creates it. */
  readonly accountId: string;
  /** Learns the token's value before the caller does. */
  readonly scrubber: Pick<Scrubber, 'add'>;
}

/**
 * Creates the deploy token, which never expires. Call `deleteDeployTokens` first, since Cloudflare lets two tokens
 * share a name.
 * @returns the token's id, and the value Cloudflare won't show again
 * @throws CairnError `setup.token-role-missing` when the owner's role can't create a token, and
 *   `setup.token-rejected` when a supplied token can't
 */
export async function createDeployToken(
  cf: CfRunner,
  { name, accountId, scrubber }: DeployTokenOptions,
  call: CfCallOptions,
): Promise<{ id: string; value: string }> {
  const policy = {
    effect: 'allow',
    permission_groups: DEPLOY_GROUPS.map((id) => ({ id })),
    resources: { [`com.cloudflare.api.account.${accountId}`]: '*' },
  };
  const args = ['accounts', 'tokens', 'create', '--name', name, '--policies', JSON.stringify([policy])];
  try {
    const { id, value } = await cf.runJson(args, { ...call, isExpected: isCreated });
    scrubber.add(value);
    return { id, value };
  } catch (err) {
    throw nameRefusal(err, cf);
  }
}

const listTokens = (cf: CfRunner, call: CfCallOptions): Promise<Record<'id' | 'name', string>[]> =>
  readPages(cf, ['accounts', 'tokens', 'list'], { size: TOKEN_PAGE, isItem: isToken, call });

/**
 * Whether the account still has the token of this id.
 * @throws CairnError as `createDeployToken` does, when Cloudflare won't let the owner list tokens
 */
export async function hasDeployToken(cf: CfRunner, id: string, call: CfCallOptions): Promise<boolean> {
  try {
    return (await listTokens(cf, call)).some((token) => token.id === id);
  } catch (err) {
    throw nameRefusal(err, cf);
  }
}

/** Which deploy tokens an earlier run may have made. */
export interface EarlierTokens {
  readonly name: string;
  /** The id in the run file, when a run recorded one. */
  readonly id?: string;
}

/**
 * Deletes the deploy tokens an earlier run made: the one it recorded, and every token of this name. One that is
 * already gone counts as deleted.
 * @throws CairnError as `createDeployToken` does, when Cloudflare won't let the owner list or delete tokens
 */
export async function deleteDeployTokens(
  cf: CfRunner,
  { id, name }: EarlierTokens,
  call: CfCallOptions,
): Promise<void> {
  try {
    const tokens = await listTokens(cf, call);
    const ids = new Set(tokens.filter((token) => token.name === name).map((token) => token.id));
    // The run file is a plain file anyone can edit, so an id that `cf` could read as a flag is left out.
    if (id !== undefined && TOKEN_ID.test(id)) ids.add(id);
    for (const each of ids) await deleteToken(cf, each, call);
  } catch (err) {
    throw nameRefusal(err, cf);
  }
}

/** Deletes one token, unless Cloudflare has none of this id. */
async function deleteToken(cf: CfRunner, id: string, call: CfCallOptions): Promise<void> {
  try {
    // Without `--force`, `cf` asks for a confirmation that no one can give it here.
    await cf.run(['accounts', 'tokens', 'delete', id, '--force'], call);
  } catch (err) {
    if (!hasStatus(err, 404)) throw err;
  }
}
