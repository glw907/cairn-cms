// cairn-cms: how a doctor check reads the site's `cloudflare.config.ts`. A config the loader can't
// read settles a check as `unknown`, with the reader's message less its remedy, since the report
// prints a reason and no fix for an unchecked line.
import { CairnError } from '../../diagnostics/error.js';
import { readCloudflareConfig, type CloudflareConfig } from '../../vite/cloudflare-config.js';

/** The config the reader returned, or why it couldn't read one. */
export type ConfigRead = { config: CloudflareConfig } | { reason: string };

/** Reads the Cloudflare config of the site at `dir`, or returns why it couldn't. */
export async function readConfigOrReason(dir: string): Promise<ConfigRead> {
  try {
    return { config: await readCloudflareConfig(dir) };
  } catch (err) {
    if (err instanceof CairnError && err.conditionId === 'config.cloudflare-config-unreadable') return { reason: err.detail };
    throw err;
  }
}
