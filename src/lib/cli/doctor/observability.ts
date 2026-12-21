// cairn-cms: the doctor check on Workers Logs. It reads `observability.enabled` from the site's
// `cloudflare.config.ts` through Cloudflare's loader, so a config written as a function is read as a
// production build evaluates it. A config that can't be read settles the check as `unknown`.
import type { CheckResult, DoctorCheck } from './check.js';
import { readConfigOrReason } from './cloudflare.js';

/** Fails when `cloudflare.config.ts` leaves `observability.enabled` unset or false. */
export const observability: DoctorCheck = {
  id: 'config.observability',
  condition: 'config.observability-off',
  passTitle: 'Workers Logs keeps the logs',
  skipTitle: 'Workers Logs setting',
  needsSite: false,
  async run({ dir }): Promise<CheckResult> {
    const read = await readConfigOrReason(dir);
    if ('reason' in read) return { state: 'unknown', detail: read.reason };
    return read.config.observability
      ? { state: 'pass', detail: 'observability.enabled is true in cloudflare.config.ts' }
      : { state: 'fail', detail: 'observability.enabled is not true in cloudflare.config.ts' };
  },
};
