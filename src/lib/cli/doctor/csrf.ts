// cairn-cms: the doctor check on SvelteKit's origin check. It reads `csrf.trustedOrigins` from the
// options Kit resolved through the site loader. That value is the one the build sees, wherever the
// site's config sets it. SvelteKit compares a request's raw Origin with each entry. A "*" entry turns
// the check off on every route, and a "null" entry admits every post from an opaque origin, which a
// sandboxed iframe sends. Kit doesn't document the field the loader reads. A Kit that hides it costs
// this check its verdict and leaves the run going.
import type { CheckResult, DoctorCheck } from './check.js';

/** Why each failing entry fails, keyed by the entry. */
const FAILING_ENTRIES: Readonly<Record<string, string>> = {
  '*': '"*" turns the check off on every route, /admin included',
  null: '"null" admits every post from an opaque origin, such as a sandboxed iframe, on every route, /admin included',
};

/** The hosts a plain-http entry may name without exposing the site to a network attacker. */
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Fails on a `csrf.trustedOrigins` entry of "*" or "null" in the options Kit resolved. */
export const csrfTrustedOrigins: DoctorCheck = {
  id: 'config.csrf-trusted-origins',
  condition: 'config.csrf-trusted-origins-wildcard',
  passTitle: "Trusted origins keep SvelteKit's origin check",
  skipTitle: 'Trusted origins setting',
  needsSite: true,
  async run({ site }): Promise<CheckResult> {
    const options = site?.kitOptions;
    if (!options) {
      return { state: 'unknown', detail: "the installed SvelteKit doesn't expose its resolved options, so csrf.trustedOrigins couldn't be read" };
    }
    const entries = trustedOrigins(options);
    if (!entries) {
      return { state: 'unknown', detail: "SvelteKit's resolved options hold no csrf.trustedOrigins list of strings, so its entries couldn't be read" };
    }
    const failing = entries.filter((entry) => Object.hasOwn(FAILING_ENTRIES, entry)).map((entry) => FAILING_ENTRIES[entry]);
    if (failing.length > 0) return { state: 'fail', detail: `csrf.trustedOrigins bypasses SvelteKit's origin check: ${failing.join('; ')}` };
    if (entries.length === 0) return { state: 'pass', detail: "csrf.trustedOrigins is empty, so SvelteKit's origin check covers every route" };
    const plain = entries.filter(isPlainHttpOnPublicHost);
    const warning = plain.length > 0 ? `; ${plain.join(', ')} ${plain.length === 1 ? 'is' : 'are'} plain http, so a network attacker on that origin can post too` : '';
    return { state: 'pass', detail: `csrf.trustedOrigins lists ${entries.join(', ')}, and each entry widens SvelteKit's origin check on /admin too${warning}` };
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

/** Whether `entry` is an http origin on a host other than the loopback. */
function isPlainHttpOnPublicHost(entry: string): boolean {
  if (!URL.canParse(entry)) return false;
  const url = new URL(entry);
  return url.protocol === 'http:' && !LOOPBACK_HOSTS.has(url.hostname);
}
