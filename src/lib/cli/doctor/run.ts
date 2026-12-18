// cairn-cms: the `cairn doctor` runner. It decides whether a folder is a cairn site, runs each
// check, loads the site through its Vite config once for the checks that need it, and settles the
// verdict. A folder that isn't a cairn site runs no check. A site whose config won't load still runs
// the checks that read files alone, and each check that needs the config settles as `unknown` with
// the load error as its reason.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { condition as lookupCondition, type CairnCondition } from '../../diagnostics/conditions.js';
import { loadSite, type LoadedSite } from '../../vite/site-loader.js';
import type { CheckContext, CheckResult, DoctorCheck } from './check.js';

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
    const site = checks.some((check) => check.needsSite) ? await loadOrReason(dir) : undefined;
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

/** Loads the site, or returns the load error's message for the checks that needed it. */
async function loadOrReason(dir: string): Promise<LoadedSite | { reason: string }> {
  try {
    return await loadSite(dir);
  } catch (err) {
    return { reason: err instanceof Error ? err.message : String(err) };
  }
}

/** Runs one check, settling a missing site or a throw as `unknown` with its reason. */
async function settle(check: DoctorCheck, dir: string, site: LoadedSite | { reason: string } | undefined): Promise<CheckResult> {
  let context: CheckContext = { dir };
  if (check.needsSite) {
    if (site === undefined || 'reason' in site) return { state: 'unknown', detail: site?.reason ?? 'the site was not loaded' };
    context = { dir, site };
  }
  try {
    return await check.run(context);
  } catch (err) {
    return { state: 'unknown', detail: err instanceof Error ? err.message : String(err) };
  }
}
