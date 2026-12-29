// cairn-cms: what setup reads from and creates in the owner's Cloudflare account before the first deploy: the
// domain, the site's address, the database, the bucket, and email sending. Each `done` looks a resource up by
// name, so a run that stopped after a create and before its record goes on with what it made.
import { domainToASCII } from 'node:url';
import { CairnError } from '../../../diagnostics/error.js';
import type { deriveNames } from '../names.js';
import { isDatabaseId } from '../state.js';
import type { CfCallOptions, CfRunner } from './run.js';

/** The most items Cloudflare returns in one page of domains, and in one page of Workers. */
const ZONE_PAGE = 50;
const WORKER_PAGE = 100;

/** A host name of two labels or more. No label starts with a hyphen, so `cf` can't read one as a flag. */
const HOST = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
/** What a host name can't hold. `domainToASCII` drops some of these, and would take a pasted link as its host. */
const NOT_IN_HOST = /[\s/\\?#@:%]/;
const ZONE_ID = /^[0-9a-f]{32}$/;

/** The DNS record types that already send an address's visitors somewhere, as a message names them. */
const ADDRESS_RECORDS = { A: 'an A record', AAAA: 'an AAAA record', CNAME: 'a CNAME record' };

/** A domain in the owner's account, as the run file keeps it. */
export interface Domain {
  readonly zoneId: string;
  readonly zoneName: string;
}

/** The address and domain that email is turned on for. */
export interface EmailTarget {
  readonly zoneId: string;
  /** The site's address, as `checkAddress` returned it. */
  readonly address: string;
}

/** Joins names for a message, as in "a, b, and c". */
const joinNames = (names: string[]): string => new Intl.ListFormat('en').format(names);

/** Whether a value is an object that holds text under every key given. */
export const hasText = <K extends string>(value: unknown, ...keys: K[]): value is Record<K, string> =>
  typeof value === 'object' && value !== null && keys.every((key) => typeof Reflect.get(value, key) === 'string');

type Named = Record<'name', string>;
const isNamed = (value: unknown): value is Named => hasText(value, 'name');
const isRecord = (value: unknown): value is Record<'type', string> => hasText(value, 'type');
const isSubdomain = (value: unknown): value is Named & { readonly enabled: boolean } =>
  isNamed(value) && 'enabled' in value && typeof value.enabled === 'boolean';
const isBucketList = (value: unknown): value is { readonly buckets: Named[] } =>
  typeof value === 'object' && value !== null && 'buckets' in value && isListOf(isNamed)(value.buckets);

// An id goes into a later command or into the site's config, so only one of Cloudflare's own form is read.
const isZone = (value: unknown): value is Record<'id' | 'name' | 'status', string> & { account: Record<'id', string> } =>
  hasText(value, 'id', 'name', 'status') && ZONE_ID.test(value.id) && 'account' in value && hasText(value.account, 'id');
const isDatabase = (value: unknown): value is Record<'uuid' | 'name', string> =>
  hasText(value, 'uuid', 'name') && isDatabaseId(value.uuid);

/** Makes a check for a list whose every item passes `isItem`. */
export function isListOf<T>(isItem: (value: unknown) => value is T): (value: unknown) => value is T[] {
  return (value): value is T[] => Array.isArray(value) && value.every(isItem);
}

/**
 * Reads every page of a list. `cf` prints how many pages there are to stderr only, so a page that isn't full is
 * taken as the last.
 */
export async function readPages<T>(
  cf: CfRunner,
  args: readonly string[],
  { size, isItem, call }: { size: number; isItem: (value: unknown) => value is T; call: CfCallOptions },
): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page += 1) {
    const paged = [...args, '--per-page', String(size), '--page', String(page)];
    const found = await cf.runJson(paged, { ...call, isExpected: isListOf(isItem) });
    items.push(...found);
    if (found.length < size) return items;
  }
}

/** Whether the account has a Worker of this name. */
export async function hasWorker(cf: CfRunner, name: string, call: CfCallOptions): Promise<boolean> {
  const args = ['workers', 'list', '--order-by', 'name'];
  const workers = await readPages(cf, args, { size: WORKER_PAGE, isItem: isNamed, call });
  return workers.some((worker) => worker.name === name);
}

/**
 * Lists the domains the owner can put the site on: the active ones of the chosen account.
 * @throws CairnError `setup.no-domain` when there is none
 */
export async function listDomains(cf: CfRunner, accountId: string, call: CfCallOptions): Promise<Domain[]> {
  // `cf` doesn't limit this list to the account it runs with, so the command names the account.
  const args = ['zones', 'list', '--status', 'active', '--account-id', accountId];
  const zones = await readPages(cf, args, { size: ZONE_PAGE, isItem: isZone, call });
  const domains = zones
    // The reply is checked too, so a filter that was ignored can't offer another account's domain.
    .filter(({ status, account }) => status === 'active' && account.id === accountId)
    .map(({ id, name }) => ({ zoneId: id, zoneName: domainToASCII(name) }))
    // A name goes on the owner's screen, so one that is no host name is left out.
    .filter(({ zoneName }) => HOST.test(zoneName));
  if (domains.length === 0) {
    throw new CairnError('setup.no-domain', { message: 'Your Cloudflare account has no active domain' });
  }
  return domains;
}

/**
 * Checks the address the owner typed: the domain or a name under it, with nothing there yet.
 * @returns the address in lower case, with any letter outside a to z in the form DNS uses
 * @throws CairnError `setup.inputs-invalid` for any other host, and `setup.address-in-use` when the address
 *   has an A, AAAA, or CNAME record
 */
export async function checkAddress(cf: CfRunner, domain: Domain, typed: string, call: CfCallOptions): Promise<string> {
  const { zoneId, zoneName } = domain;
  const host = typed.trim();
  const address = NOT_IN_HOST.test(host) ? '' : domainToASCII(host);
  if (!HOST.test(address) || (address !== zoneName && !address.endsWith(`.${zoneName}`))) {
    throw new CairnError('setup.inputs-invalid', {
      message: `The site's address has to be ${zoneName} or a name under it, such as www.${zoneName}, with no https:// or path`,
    });
  }
  const records = await cf.runJson(['dns', 'records', 'list', '--zone', zoneId, '--name', address, '--per-page', '1000'], {
    ...call,
    isExpected: isListOf(isRecord),
  });
  const inUse = Object.entries(ADDRESS_RECORDS)
    .filter(([type]) => records.some((record) => record.type === type))
    .map(([, label]) => label);
  if (inUse.length > 0) {
    throw new CairnError('setup.address-in-use', { message: `${address} already has ${joinNames(inUse)} in DNS` });
  }
  return address;
}

/**
 * Checks that the account has nothing under the names a new site would take. It runs before Review. After Review
 * a resource of the planned name is the run's own.
 * @throws CairnError `setup.name-taken`, naming each Worker, database, and bucket that exists
 */
export async function checkNames(
  cf: CfRunner,
  names: Pick<ReturnType<typeof deriveNames>, 'worker' | 'database' | 'bucket'>,
  call: CfCallOptions,
): Promise<void> {
  // One at a time, so a lookup that fails leaves no other `cf` running.
  const hasSameWorker = await hasWorker(cf, names.worker, call);
  const databaseId = await database.done(cf, names.database, call);
  const hasBucket = await bucket.done(cf, names.bucket, call);

  const taken = [
    hasSameWorker && `the Worker ${names.worker}`,
    databaseId !== undefined && `the database ${names.database}`,
    hasBucket && `the bucket ${names.bucket}`,
  ].filter((found) => found !== false);
  if (taken.length > 0) {
    throw new CairnError('setup.name-taken', { message: `The Cloudflare account already has ${joinNames(taken)}` });
  }
}

/** The database that holds who can sign in. */
export const database = {
  /** Finds the database of this name. Returns its id, which a stopped run may not have recorded, or nothing. */
  async done(cf: CfRunner, name: string, call: CfCallOptions): Promise<string | undefined> {
    // `cf` also lists names that only contain this one.
    const args = ['d1', 'list', '--name', name, '--per-page', '1000'];
    const found = await cf.runJson(args, { ...call, isExpected: isListOf(isDatabase) });
    return found.find((one) => one.name === name)?.uuid;
  },
  /** Creates the database and returns its id. */
  async create(cf: CfRunner, name: string, call: CfCallOptions): Promise<string> {
    return (await cf.runJson(['d1', 'create', '--name', name], { ...call, isExpected: isDatabase })).uuid;
  },
};

/** The bucket that holds the site's media. */
export const bucket = {
  /** Whether the account has a bucket of this name. */
  async done(cf: CfRunner, name: string, call: CfCallOptions): Promise<boolean> {
    const args = ['r2', 'buckets', 'list', '--name-contains', name, '--per-page', '1000'];
    const { buckets } = await cf.runJson(args, { ...call, isExpected: isBucketList });
    return buckets.some((one) => one.name === name);
  },
  /** Creates the bucket. */
  async create(cf: CfRunner, name: string, call: CfCallOptions): Promise<void> {
    await cf.run(['r2', 'buckets', 'create', '--name', name], call);
  },
};

/** Email sending from the site's address. */
export const emailSending = {
  /** Whether the address can send email. One that was turned off again can't. */
  async done(cf: CfRunner, { zoneId, address }: EmailTarget, call: CfCallOptions): Promise<boolean> {
    const args = ['email-sending', 'subdomains', 'list', '--zone', zoneId];
    const found = await cf.runJson(args, { ...call, isExpected: isListOf(isSubdomain) });
    return found.some(({ name, enabled }) => name === address && enabled);
  },
  /** Turns email on for the address, or back on. */
  async create(cf: CfRunner, { zoneId, address }: EmailTarget, call: CfCallOptions): Promise<void> {
    await cf.run(['email-sending', 'subdomains', 'create', '--zone', zoneId, '--name', address], call);
  },
};
