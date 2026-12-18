// cairn-cms: the doctor check on the peer dependencies the site installed. It reads each peer's range
// from the `package.json` of the engine copy the site resolves, and the version each peer installed,
// both from `node_modules`. The caret test is here, since the ranges the engine declares are mostly
// carets, and a range of any other shape is skipped, as is a prerelease, rather than judged wrongly.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CheckResult, DoctorCheck } from './check.js';

/** The engine's package name, whose installed `package.json` carries the peer ranges. */
const ENGINE = '@glw907/cairn-cms';

/** A caret range, `^5`, `^5.57`, or `^5.57.1`. A missing part reads as 0. */
const CARET = /^\^(\d+)(?:\.(\d+))?(?:\.(\d+))?$/;

/** A release version with no prerelease or build part. */
const RELEASE = /^(\d+)\.(\d+)\.(\d+)$/;

/** The parts of a `package.json` the check reads. */
interface PackageJson {
  version?: unknown;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
}

/** Fails on a required peer installed below its caret floor or outside its caret's major. */
export const dependencyFloors: DoctorCheck = {
  id: 'config.dependency-floors',
  condition: 'config.dependency-floors-unmet',
  passTitle: 'Framework dependencies meet the engine floors',
  skipTitle: 'Framework dependency floors',
  needsSite: false,
  async run({ dir }): Promise<CheckResult> {
    const engine = readPackage(join(dir, 'node_modules', ENGINE, 'package.json'));
    if (!engine) {
      return { state: 'unknown', detail: `found no installed ${ENGINE} under node_modules, so cairn couldn't read its peer ranges. Run the package manager's install first.` };
    }
    const peers = Object.entries(engine.peerDependencies ?? {}).filter(([name]) => engine.peerDependenciesMeta?.[name]?.optional !== true);
    const failures: string[] = [];
    const passes: string[] = [];
    for (const [name, range] of peers) {
      const installed = readPackage(join(dir, 'node_modules', name, 'package.json'));
      const version = typeof installed?.version === 'string' ? installed.version : undefined;
      if (!version) {
        failures.push(`${name} ${range} isn't installed`);
        continue;
      }
      const verdict = judge(version, range);
      if (verdict === 'below') failures.push(`${name} ${version} is below the floor of ${range}`);
      else if (verdict === 'outside') failures.push(`${name} ${version} is outside the major of ${range}`);
      else if (verdict === 'meets') passes.push(`${name} ${version}`);
    }
    if (failures.length > 0) return { state: 'fail', detail: failures.join('; ') };
    if (passes.length === 0) return { state: 'skip', detail: 'every required peer has a range or version the check does not compare' };
    return { state: 'pass', detail: `${passes.join(', ')}` };
  },
};

/** How `version` stands against `range`: `skipped` for a range or a version the check doesn't compare. */
function judge(version: string, range: string): 'meets' | 'below' | 'outside' | 'skipped' {
  const caret = CARET.exec(range.trim());
  const release = RELEASE.exec(version);
  if (!caret || !release) return 'skipped';
  const floor = [caret[1], caret[2] ?? '0', caret[3] ?? '0'].map(Number);
  const have = release.slice(1).map(Number);
  const sameMajor = have[0] === floor[0] && (floor[0] !== 0 || have[1] === floor[1]);
  if (!sameMajor) return have[0] < floor[0] || (have[0] === floor[0] && have[1] < floor[1]) ? 'below' : 'outside';
  for (let part = 0; part < 3; part += 1) {
    if (have[part] !== floor[part]) return have[part] > floor[part] ? 'meets' : 'below';
  }
  return 'meets';
}

/** The parsed `package.json` at `path`, or `undefined` when the file is absent. A file that doesn't parse throws. */
function readPackage(path: string): PackageJson | undefined {
  if (!existsSync(path)) return undefined;
  return JSON.parse(readFileSync(path, 'utf8')) as PackageJson;
}
