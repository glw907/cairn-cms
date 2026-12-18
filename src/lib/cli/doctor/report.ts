// cairn-cms: the two `cairn doctor` reports. The text report prints one line per check, opening with
// PASS, FAIL, SKIP, INFO, or UNCHECKED, then a block for each failure with its why, its fix, and its
// docs link, then one count line. The JSON report follows schema/cairn-doctor.schema.json, which has
// no `info` or `unchecked` state: an INFO line is written as `pass` with a `note`, and an UNCHECKED
// line as `unknown` with a `reason`.
import type { CairnCondition } from '../../diagnostics/conditions.js';
import type { CheckState } from './check.js';
import type { DoctorRun, SettledCheck, Verdict } from './run.js';

/** One check in the JSON report. */
interface ReportedCheck {
  checkId: string;
  state: 'pass' | 'fail' | 'skip' | 'unknown';
  reason?: string;
  condition?: string;
  detail?: string;
  note?: string;
  fix?: { summary: string; url?: string };
}

/** The JSON report, as `cairn doctor --json` prints it. */
export interface DoctorReport {
  schemaVersion: 1;
  kind: 'doctor';
  verdict: Verdict;
  exitCode: number;
  dir: string;
  checkedAt: string;
  checks: ReportedCheck[];
}

/** The word each state opens its text line with. */
const WORDS: Readonly<Record<CheckState, string>> = {
  pass: 'PASS',
  fail: 'FAIL',
  skip: 'SKIP',
  info: 'INFO',
  unknown: 'UNCHECKED',
};

/** Where the published admin docs live; a condition's `docsAnchor` is relative to it. */
const ADMIN_DOCS = 'https://cairn.pub/docs/admin/';

/** The JSON report of a run, stamped with `checkedAt`. */
export function jsonReport(run: DoctorRun, checkedAt: Date = new Date()): DoctorReport {
  return {
    schemaVersion: 1,
    kind: 'doctor',
    verdict: run.verdict,
    exitCode: run.exitCode,
    dir: run.dir,
    checkedAt: checkedAt.toISOString(),
    checks: run.settled.map(reportedCheck),
  };
}

/** The text report of a run, ending with one newline. */
export function textReport(run: DoctorRun): string {
  const lines = run.settled.map(({ check, condition, result }) => {
    const title = titleOf(result.state, check.passTitle, check.skipTitle, condition);
    return `${WORDS[result.state]}  ${title}${result.detail ? `: ${result.detail}` : ''}`;
  });
  const failures = run.settled.filter(({ result }) => result.state === 'fail').map(({ condition }) => failureBlock(condition));
  const sections = [lines.join('\n'), ...failures, countLine(run.settled)].filter((section) => section !== '');
  return `${sections.join('\n\n')}\n`;
}

/** The message a folder that isn't a cairn site prints on stderr. */
export function notASiteMessage(dir: string): string {
  return `${dir} is not a cairn site: it holds no cairn-site.json and no package.json that names @glw907/cairn-cms`;
}

/** A line's title: the condition's title on a failure, the pass title on a pass or a note, the skip title otherwise. */
function titleOf(state: CheckState, passTitle: string, skipTitle: string, condition: CairnCondition): string {
  if (state === 'fail') return condition.title;
  return state === 'pass' || state === 'info' ? passTitle : skipTitle;
}

/** The block a failure adds below the lines: its title, why, fix, and docs link. */
function failureBlock(condition: CairnCondition): string {
  const url = docsUrl(condition);
  return [
    `${condition.title} failed.`,
    `  Why: ${condition.why}`,
    `  Fix: ${condition.remediation}`,
    ...(url ? [`  Docs: ${url}`] : []),
  ].join('\n');
}

/** The count line that closes the text report. */
function countLine(settled: readonly SettledCheck[]): string {
  const count = (state: CheckState): number => settled.filter(({ result }) => result.state === state).length;
  return `${count('pass')} passed, ${count('fail')} failed, ${count('skip')} skipped, ${count('info')} info, ${count('unknown')} unchecked`;
}

/** One settled check in the schema's shape. */
function reportedCheck({ check, condition, result }: SettledCheck): ReportedCheck {
  const checkId = check.id;
  switch (result.state) {
    case 'pass':
      return { checkId, state: 'pass', ...(result.detail ? { detail: result.detail } : {}) };
    case 'info':
      return { checkId, state: 'pass', note: result.detail ?? check.passTitle };
    case 'skip':
      return { checkId, state: 'skip', reason: result.detail ?? check.skipTitle };
    case 'unknown':
      return { checkId, state: 'unknown', reason: result.detail ?? check.skipTitle };
    case 'fail': {
      const url = docsUrl(condition);
      return {
        checkId,
        state: 'fail',
        condition: condition.id,
        ...(result.detail ? { detail: result.detail } : {}),
        fix: { summary: condition.remediation, ...(url ? { url } : {}) },
      };
    }
  }
}

/** The published page a condition's `docsAnchor` names, as `is-it-working#<heading>`. */
function docsUrl(condition: CairnCondition): string | undefined {
  return condition.docsAnchor ? ADMIN_DOCS + condition.docsAnchor.replace(/\.md(?=#|$)/, '') : undefined;
}
