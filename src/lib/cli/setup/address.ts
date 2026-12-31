// cairn-cms: what a site's address can be, as far as the text alone can say. Whether the address is on the owner's
// domain, and free, is for `checkAddress`, which asks Cloudflare.
import { domainToASCII } from 'node:url';

/** A host name of two labels or more. No label starts with a hyphen, so `cf` can't read one as a flag. */
const HOST = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
/** What a host name can't hold. `domainToASCII` drops some of these, and would take a pasted link as its host. */
const NOT_IN_HOST = /[\s/\\?#@:%]/;

/** Whether the text is a host name in lower case, in the form DNS uses. */
export function isHostName(text: string): boolean {
  return HOST.test(text);
}

/** Reads a typed address as a host name in lower case, in the form DNS uses, or gives nothing when it isn't one. */
export function readHostName(typed: string): string | undefined {
  const host = typed.trim();
  const address = NOT_IN_HOST.test(host) ? '' : domainToASCII(host);
  return isHostName(address) ? address : undefined;
}

/** Whether a host name is the domain or a name under it. */
export function isOnDomain(address: string, zoneName: string): boolean {
  return address === zoneName || address.endsWith(`.${zoneName}`);
}

/** Says what the address has to be. Without the domain's name, it says so of any domain. */
export function describeAddressRule(zoneName?: string): string {
  return `The site's address has to be ${zoneName ?? 'your domain'} or a name under it, such as www.${zoneName ?? 'example.com'}, with no https:// or path`;
}
