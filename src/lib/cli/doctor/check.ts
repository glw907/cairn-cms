// cairn-cms: the contract between `cairn doctor` and each check it runs. A check names its condition
// and the titles its passing and skipped lines print, says whether it needs the site loaded through
// its Vite config, and returns a result. The runner settles the verdict and the reports word it, so
// a check never prints.
import type { LoadedSite } from '../../vite/site-loader.js';

/**
 * How one check settled. `info` passes with an advisory, and `unknown` means the check applied but
 *  couldn't read what it needed.
 */
export type CheckState = 'pass' | 'fail' | 'skip' | 'info' | 'unknown';

/** What one check returns. */
export interface CheckResult {
  /** How the check settled. */
  state: CheckState;
  /** What the check saw, printed after the line's title. A `skip` or `unknown` result puts its reason here. */
  detail?: string;
}

/** What the runner hands a check. */
interface CheckContext {
  /** The site's folder, absolute. */
  dir: string;
  /** The site loaded through its Vite config. Present only for a check that sets `needsSite`. */
  site?: LoadedSite;
}

/** One check `cairn doctor` runs. */
export interface DoctorCheck {
  /** The check's id, such as `config.site-config`. */
  readonly id: string;
  /** The registered condition a failure raises, whose title, why, remedy, and docs link the report prints. */
  readonly condition: string;
  /** The title a passing or `info` line prints. */
  readonly passTitle: string;
  /** The title a skipped or `unknown` line prints. */
  readonly skipTitle: string;
  /** Whether the check reads the site through its Vite config, which the runner loads once for every check that does. */
  readonly needsSite: boolean;
  /** Runs the check. A throw settles it as `unknown`, with a CairnError's detail or another error's message as its reason. */
  run(context: CheckContext): Promise<CheckResult>;
}
