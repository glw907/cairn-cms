// cairn-cms: the wait for a new site's address. A computer that looked the address up too early can
// remember "no such name" for 30 minutes, so setup asks a public lookup service over HTTPS and connects to
// the addresses it gives (record 0037). Neither the service nor the network is trusted. The certificate
// check decides: only a server that holds one for the site's host counts as an answer.
import { lookup } from 'node:dns/promises';
import { get } from 'node:https';
import { isIP } from 'node:net';
import { setTimeout as pause } from 'node:timers/promises';
import { CairnError } from '../../diagnostics/error.js';
import { createClient, type ProviderRequest } from './http.js';

/** How long the whole wait lasts. A try that has started by then still finishes. */
const WAIT_MS = 15 * 60_000;

/** The pause between two tries. */
const PAUSE_MS = 5_000;

/** How long one try gives the system resolver, and then the servers, to answer. */
const LIMIT_MS = 10_000;

/** How many addresses of one kind a try connects to. A site has a few, and a hostile reply could list thousands. */
const MAX_ADDRESSES = 8;

/** The lookup results that say something about the name: it was found, or no such name exists. */
const USABLE_STATUSES: readonly unknown[] = [0, 3];

/** The record types setup asks for: the number each has in an answer, and the kind of address it holds. */
const RECORDS = [
  { type: 'A', code: 1, family: 4 },
  { type: 'AAAA', code: 28, family: 6 },
] as const;

/** Where a test's server listens, and the authority that signed its certificate. */
export interface TestServer {
  readonly port: number;
  readonly ca: string;
}

/** What one try needs besides the host. */
export interface HttpsTryOptions {
  /** The lookup service's address, such as `https://1.1.1.1/dns-query`. */
  readonly lookupUrl: string;
  /** The run's signal, which ends the try, or the wait it's part of. */
  readonly signal: AbortSignal;
  /** Only a test passes this. A real try uses port 443 and the authorities Node trusts. */
  readonly testServer?: TestServer;
}

/** What the wait needs besides the host. */
export interface HttpsWaitOptions extends HttpsTryOptions {
  /** Called once, the first time the system resolver stands in for the lookup service. */
  readonly onFallback: () => void;
  /** A clock in milliseconds. Only a test passes one. */
  readonly now?: () => number;
  /** Waits that many milliseconds. Only a test passes one. */
  readonly sleep?: (ms: number) => Promise<void>;
}

/** Reads one kind of address from a lookup's reply, or returns `undefined` for a reply that isn't one. */
function readAddresses(json: unknown, { code, family }: (typeof RECORDS)[number]): string[] | undefined {
  if (typeof json !== 'object' || json === null || !('Status' in json)) return undefined;
  if (!USABLE_STATUSES.includes(json.Status)) return undefined;
  const answers: unknown = 'Answer' in json ? json.Answer : [];
  if (!Array.isArray(answers)) return undefined;
  return (answers as ({ type?: unknown; data?: unknown } | null)[]).flatMap((answer) =>
    // Node would look a name up, so only an address goes on to the connection.
    answer?.type === code && typeof answer.data === 'string' && isIP(answer.data) === family ? [answer.data] : [],
  );
}

/** Asks the lookup service for one kind of address. It returns `undefined` when the service can't be used. */
async function askForRecord(
  request: ProviderRequest,
  path: string,
  host: string,
  record: (typeof RECORDS)[number],
): Promise<string[] | undefined> {
  const query = new URLSearchParams({ name: host, type: record.type });
  try {
    const { status, json } = await request('GET', `${path}?${query}`, { headers: { accept: 'application/dns-json' } });
    return status === 200 ? readAddresses(json, record) : undefined;
  } catch (err) {
    if (err instanceof CairnError && err.conditionId === 'setup.provider-unreachable') return undefined;
    throw err;
  }
}

/**
 * Asks the lookup service for the host's addresses. One failed lookup doesn't matter when the other finds an
 * address. It returns `undefined` when a lookup failed and none was found.
 */
async function askService(request: ProviderRequest, path: string, host: string): Promise<string[] | undefined> {
  const found = await Promise.all(RECORDS.map((record) => askForRecord(request, path, host, record)));
  const addresses = found.flatMap((some) => some ?? []);
  return addresses.length > 0 || !found.includes(undefined) ? addresses : undefined;
}

/** Asks the computer's own resolver. A name it doesn't know has no address yet. */
async function askSystem(host: string, signal: AbortSignal): Promise<string[]> {
  try {
    // A system lookup can't be stopped, so the wait goes on without it.
    const found = await Promise.race([lookup(host, { all: true }), pause(LIMIT_MS, [], { signal, ref: false })]);
    return found.map(({ address }) => address);
  } catch {
    return [];
  }
}

/** Resolves when the server at an address answers a request for the host, whatever its reply says. */
function dial(address: string, host: string, signal: AbortSignal, server?: TestServer): Promise<void> {
  return new Promise((resolve, reject) => {
    get({
      host: address,
      port: server?.port ?? 443,
      ca: server?.ca,
      servername: host,
      headers: { host },
      // The shell can turn this check off for every connection that doesn't ask for it.
      rejectUnauthorized: true,
      agent: false,
      signal,
    })
      .on('response', () => resolve())
      .on('error', reject)
      // A server that switches protocols gets its connection closed, with no response and no error. After
      // either of those, this does nothing.
      .on('close', reject);
  });
}

/** Whether the host answers at any of the addresses. */
async function isAnswering(addresses: string[], host: string, signal: AbortSignal, server?: TestServer): Promise<boolean> {
  const settled = new AbortController();
  const stop = AbortSignal.any([signal, settled.signal, AbortSignal.timeout(LIMIT_MS)]);
  const dialed = RECORDS.flatMap(({ family }) => addresses.filter((one) => isIP(one) === family).slice(0, MAX_ADDRESSES));
  try {
    await Promise.any(dialed.map((address) => dial(address, host, stop, server)));
    return true;
  } catch {
    return false;
  } finally {
    // This closes every connection, the one that answered included.
    settled.abort();
  }
}

/**
 * Tries a site's address once, by the rules of `waitForHttps`.
 * @param host - the site's host, without a scheme
 * @param options - where to look the host up, and the signal that ends the try
 * @param onFallback - called when the system resolver stands in for the lookup service
 * @returns whether it answered
 * @throws CairnError `setup.step-failed` when the shell has turned Node's certificate check off, and the
 *  signal's reason when it aborts
 */
export async function tryHttps(host: string, options: HttpsTryOptions, onFallback?: () => void): Promise<boolean> {
  const { lookupUrl, signal, testServer } = options;
  const { origin, pathname } = new URL(lookupUrl);
  signal.throwIfAborted();
  // A lookup sends no secret, so its errors hold none to remove.
  let addresses = await askService(createClient(origin, { scrub: (text) => text, signal }), pathname, host);
  if (!addresses) {
    signal.throwIfAborted();
    onFallback?.();
    addresses = await askSystem(host, signal);
  }
  if (await isAnswering(addresses, host, signal, testServer)) return true;
  signal.throwIfAborted();
  return false;
}

/**
 * Waits until a site's address answers over HTTPS. Any HTTP reply counts, from a server whose certificate
 * is for the host. It tries every 5 seconds for 15 minutes, and a later run can wait again.
 * @param host - the site's host name, without a scheme or port
 * @param options - the lookup service, the run's signal, and what to call when the service can't be used
 * @throws CairnError `setup.https-timeout` when nothing answered in time, `setup.step-failed` when the shell
 *  has turned Node's certificate check off, and the signal's reason when it aborts
 */
export async function waitForHttps(host: string, options: HttpsWaitOptions): Promise<void> {
  const { signal, onFallback } = options;
  // An abort ends the pause early, and the loop then throws the signal's reason.
  const { now = () => performance.now(), sleep = (ms) => pause(ms, undefined, { signal }).catch(() => {}) } = options;
  const end = now() + WAIT_MS;
  let hasFallenBack = false;
  const noteFallback = (): void => {
    if (!hasFallenBack) onFallback();
    hasFallenBack = true;
  };
  for (;;) {
    if (await tryHttps(host, options, noteFallback)) return;
    if (now() >= end) {
      throw new CairnError('setup.https-timeout', { message: `Setup waited 15 minutes, and https://${host} didn't answer` });
    }
    await sleep(PAUSE_MS);
  }
}
