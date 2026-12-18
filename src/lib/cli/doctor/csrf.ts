// cairn-cms: the doctor check on SvelteKit's origin check. It reads `csrf.trustedOrigins` from the
// options Kit resolved through the site loader. That value is the one the build sees, wherever the
// site's config sets it. SvelteKit compares a request's raw Origin with each entry. A "*" entry turns
// the check off on every route, and a "null" entry admits every post from an opaque origin, which a
// sandboxed iframe sends. Kit doesn't document the field the loader reads. A Kit that hides it costs
// this check its verdict and leaves the run going.
import { isLocalHost } from '../../dev-flag.js';
import type { CheckResult, DoctorCheck } from './check.js';

/** Why each failing entry fails, keyed by the entry. */
const FAILING_ENTRIES: ReadonlyMap<string, string> = new Map([
  ['*', '"*", which turns the check off on every route'],
  ['null', '"null", which admits a POST from any opaque origin, such as a sandboxed iframe'],
]);

/** Fails on a `csrf.trustedOrigins` entry of "*" or "null" in the options Kit resolved. */
export const csrfTrustedOrigins: DoctorCheck = {
  id: 'config.csrf-trusted-origins',
  condition: 'config.csrf-trusted-origins-wildcard',
  passTitle: "SvelteKit's origin check is on",
  skipTitle: 'Trusted origins setting',
  needsSite: true,
  async run({ site }): Promise<CheckResult> {
    const options = site?.kitOptions;
    if (!options) {
      return { state: 'unknown', detail: "the installed SvelteKit doesn't expose its resolved options, so csrf.trustedOrigins couldn't be read" };
    }
    const entries = trustedOrigins(options);
    if (!entries) {
      return { state: 'unknown', detail: "csrf.trustedOrigins in SvelteKit's resolved options isn't a list of strings, so cairn couldn't read the entries" };
    }
    const failing = entries.flatMap((entry) => FAILING_ENTRIES.get(entry) ?? []);
    if (failing.length > 0) return { state: 'fail', detail: `csrf.trustedOrigins holds ${failing.join(', and ')}` };
    if (entries.length === 0) return { state: 'pass', detail: "csrf.trustedOrigins is empty, so SvelteKit's origin check covers every route" };
    const plain = entries.filter(isPlainHttpOnPublicHost);
    const verb = plain.length === 1 ? 'uses' : 'use';
    const warning = plain.length > 0 ? ` ${plain.join(', ')} ${verb} plain http, so an attacker on the network path can post from it.` : '';
    return { state: 'pass', detail: `csrf.trustedOrigins lists ${entries.join(', ')}. Each entry also widens the check on /admin.${warning}` };
  },
};

/** The `csrf.trustedOrigins` entries in Kit's resolved options, or `undefined` when they aren't a list of strings. */
function trustedOrigins(options: Readonly<Record<string, unknown>>): string[] | undefined {
  const csrf = options.csrf;
  if (typeof csrf !== 'object' || csrf === null) return undefined;
  const entries: unknown = (csrf as Record<string, unknown>).trustedOrigins;
  if (!Array.isArray(entries) || !entries.every((entry): entry is string => typeof entry === 'string')) return undefined;
  return entries;
}

/** Whether `entry` is an http origin on a host other than a local one. */
function isPlainHttpOnPublicHost(entry: string): boolean {
  if (!URL.canParse(entry)) return false;
  const url = new URL(entry);
  return url.protocol === 'http:' && !isLocalHost(url.hostname);
}
