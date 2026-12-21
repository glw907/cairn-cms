// cairn-cms: the checks `cairn doctor` runs, in the order its reports list them, and their ids, which
// a repo check can read from the built file.
import type { DoctorCheck } from './check.js';
import { csrfTrustedOrigins } from './csrf.js';
import { dependencyFloors } from './floors.js';
import { observability } from './observability.js';
import { noReferrerBlanket } from './referrer.js';
import { siteConfig } from './site-config.js';
import { siteRecord } from './site-record.js';

/** The checks `cairn doctor` runs, in report order. */
export const CHECKS: readonly DoctorCheck[] = [
  siteRecord,
  siteConfig,
  observability,
  dependencyFloors,
  csrfTrustedOrigins,
  noReferrerBlanket,
];

/**
 * The id of each check in {@link CHECKS}, in the same order. A repo check reads it from the built file,
 *  and no package entry exports it.
 * @internal
 */
export const CHECK_IDS: readonly string[] = CHECKS.map((check) => check.id);
