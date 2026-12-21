// cairn-cms: the `cairn doctor` runner. It decides whether a folder is a cairn site, runs each
// check, and settles the verdict. It loads the site through its Vite config once, when the first
// check that needs it runs. A folder that isn't a cairn site runs no check. A site whose config won't
// load still runs the checks that read files alone, and each check that needs the config settles as
// `unknown` with the load error as its reason.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { condition as lookupCondition, type CairnCondition } from '../../diagnostics/conditions.js';
import { CairnError } from '../../diagnostics/error.js';
import { loadSite, type LoadedSite } from '../../vite/site-loader.js';
import type { CheckResult, DoctorCheck } from './check.js';

/** The report's verdict, the first that applies in this order: CRITICAL, UNKNOWN, WARNING, OK. */
export type Verdict = 'OK' | 'WARNING' | 'CRITICAL' | 'UNKNOWN';

/** One check with the result it settled on. */
export interface SettledCheck {
  /** The check that ran. */
  check: DoctorCheck;
  /** The condition a failure raises, resolved from the registry. */
  condition: CairnCondition;
  /** What the check returned. */
  result: CheckResult;
}

/** One run of `cairn doctor` over a folder. */
export interface DoctorRun {
  /** The folder the run read, absolute. */
  dir: string;
  /** Whether the folder is a cairn site. When it isn't, no check ran. */
  isSite: boolean;
  /** Each check in report order, with its result. */
  settled: SettledCheck[];
  /** The verdict over every result. */
  verdict: Verdict;
  /** The exit code the verdict maps to. */
  exitCode: number;
}

/** The engine's package name, which a cairn site's package.json depends on. */
const ENGINE_PACKAGE = '@glw907/cairn-cms';

/** The exit code of each verdict, as the doctor schema sets them. */
const EXIT_CODES: Readonly<Record<Verdict, number>> = { OK: 0, WARNING: 1, CRITICAL: 2, UNKNOWN: 3 };

/** Runs `checks` over the folder `dir`, which the caller resolves to an absolute path. */
export async function runDoctor(dir: string, checks: readonly DoctorCheck[]): Promise<DoctorRun> {
  const isSite = isCairnSite(dir);
  const settled: SettledCheck[] = [];
  if (isSite) {
    let load: Promise<SiteLoad> | undefined;
    const site = (): Promise<SiteLoad> => (load ??= loadOrReason(dir));
    for (const check of checks) settled.push({ check, condition: lookupCondition(check.condition), result: await settle(check, dir, site) });
  }
  const verdict = verdictOf(settled);
  return { dir, isSite, settled, verdict, exitCode: EXIT_CODES[verdict] };
}

/**
 * The verdict over settled checks: CRITICAL when a blocker failed, then UNKNOWN when a check couldn't
 *  read its input or no check ran, then WARNING when a warning failed, and OK otherwise.
 */
function verdictOf(settled: readonly SettledCheck[]): Verdict {
  const failed = settled.filter(({ result }) => result.state === 'fail');
  if (failed.some(({ condition }) => condition.severity === 'blocker')) return 'CRITICAL';
  if (settled.length === 0 || settled.some(({ result }) => result.state === 'unknown')) return 'UNKNOWN';
  if (failed.length > 0) return 'WARNING';
  return 'OK';
}

/** Whether `dir` holds a `cairn-site.json` or a package.json that depends on the engine. */
function isCairnSite(dir: string): boolean {
  if (existsSync(join(dir, 'cairn-site.json'))) return true;
  const manifest = join(dir, 'package.json');
  if (!existsSync(manifest)) return false;
  try {
    const pkg = JSON.parse(readFileSync(manifest, 'utf8')) as Record<string, unknown>;
    return ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'].some((field) => {
      const deps = pkg[field];
      return typeof deps === 'object' && deps !== null && Object.hasOwn(deps, ENGINE_PACKAGE);
    });
  } catch {
    return false;
  }
}

/** The site loaded once for every check that needs it, or the load error's message. */
type SiteLoad = { site: LoadedSite } | { reason: string };

/** Loads the site, or returns the load error's message for the checks that needed it. */
async function loadOrReason(dir: string): Promise<SiteLoad> {
  try {
    return { site: await loadSite(dir) };
  } catch (err) {
    return { reason: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Runs one check, loading the site first when it needs it, and settles a failed load or a throw as
 *  `unknown` with its reason.
 */
async function settle(check: DoctorCheck, dir: string, site: () => Promise<SiteLoad>): Promise<CheckResult> {
  const load = check.needsSite ? await site() : undefined;
  if (load && 'reason' in load) return { state: 'unknown', detail: load.reason };
  try {
    return await check.run(load ? { dir, site: load.site } : { dir });
  } catch (err) {
    // A CairnError's `detail` leaves off the remedy, which an unchecked line has no place for.
    return { state: 'unknown', detail: err instanceof CairnError ? err.detail : err instanceof Error ? err.message : String(err) };
  }
}
