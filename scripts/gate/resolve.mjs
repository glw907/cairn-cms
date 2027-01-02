// Where the test domain's site answers, without asking this network's DNS. The network answers every
// port 53 query from a cache, one sent to the zone's own nameserver included, and can hold a "no such
// name" for 30 minutes. So Cloudflare's API says whether the record exists. It deliberately does not
// import from packages/.
import { promises as dnsPromises } from 'node:dns';
import { TEST_DOMAIN, cfResult, findZone, makeClients } from './sweep.mjs';

/**
 * A site that Cloudflare always serves. Cloudflare's edge picks a site by the name in the request, so
 * an address that serves this one serves the test domain too. Cloudflare's own sites don't qualify:
 * their addresses refuse another zone's name with error 1034.
 */
const EDGE_HOST = 'cairn.pub';

/** The record types that give a name an address. */
const ADDRESS_TYPES = ['A', 'AAAA', 'CNAME'];

/**
 * An address of Cloudflare's edge, where every proxied site answers.
 * @param {(name: string) => Promise<string[]>} [resolve4] the A lookup; tests inject one
 * @returns {Promise<string | undefined>} undefined when the lookup failed
 */
export async function edgeAddress(resolve4 = dnsPromises.resolve4) {
  return (await resolve4(EDGE_HOST).catch(() => []))[0];
}

/**
 * @typedef {object} ResolveOptions
 * @property {string} [token] the cleanroom token; the environment's when omitted
 * @property {typeof fetch} [fetchImpl] the fetch for Cloudflare's API
 * @property {() => Promise<string | undefined>} [edge] finds an edge address
 */

/**
 * The address to connect to for a name in the test domain, by the zone's record in Cloudflare's API.
 * A proxied record holds no address a client can use, so it gives an edge address.
 * Three outcomes, which callers must not conflate: a string is the address; null is Cloudflare's own
 * answer that the zone has no address record for the name; undefined means nothing is known (no
 * token, a name outside the test domain, a failed call, or no usable address), so it says nothing
 * about the zone.
 * @param {string} host the hostname to look up
 * @param {ResolveOptions} [options]
 * @returns {Promise<string | null | undefined>}
 */
export async function authoritativeAddress(host, { token = process.env.CF_WS_CAIRN_CLEANROOM_TOKEN, fetchImpl, edge = edgeAddress } = {}) {
  if (!token || (host !== TEST_DOMAIN && !host.endsWith(`.${TEST_DOMAIN}`))) return undefined;
  try {
    const clients = makeClients({ cloudflareToken: token, githubToken: '', fetchImpl });
    const zone = await findZone(clients);
    /** @type {Array<{ type: string, content: string, proxied?: boolean }>} */
    const all = cfResult(await clients.cf('GET', `/zones/${zone}/dns_records?name=${host}`), 'the record read');
    const records = all.filter((record) => ADDRESS_TYPES.includes(record.type));
    if (records.length === 0) return null;
    if (records.some((record) => record.proxied)) return await edge();
    return records.find((record) => record.type === 'A')?.content;
  } catch {
    return undefined;
  }
}
