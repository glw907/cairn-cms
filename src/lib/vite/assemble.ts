// cairn-cms: the pure report helpers of `cairn manifest`: the summary line and the exit code. The
// command and the dev-server plugin both format a write through them.
import type { ManifestProblem } from '../content/manifest.js';

/** What applying a regenerated manifest found, the input to {@link formatManifestSummary}. */
export interface ManifestReport {
  /** The rows the applied manifest holds. */
  entries: number;
  /** The rows added, removed, or altered against the committed file. */
  changed: number;
  /** Whether the file's bytes changed, which a reformatted file can do with no row changed. */
  written: boolean;
  /** The entries the build found wrong, in build order. */
  problems: ManifestProblem[];
  /**
   * Set when a dev start withheld the write because a published entry went invalid and its row would
   *  have been dropped, which loses its publish stamp. Then `entries` and `changed` count the
   *  committed file as it stays. Only a dev start holds; `cairn manifest` always writes.
   */
  held?: true;
}

/** One problem as `concept/id: field: message`, naming its first error. */
function formatProblem(problem: ManifestProblem): string {
  const key = `${problem.concept}/${problem.id}`;
  const first = Object.entries(problem.errors)[0];
  return first ? `${key}: ${first[0]}: ${first[1]}` : key;
}

/** One group's clause: its count, its first problem, and how many more follow. */
function problemClause(problems: ManifestProblem[], one: string, many: string): string {
  const more = problems.length > 1 ? ` (+${problems.length - 1} more)` : '';
  return `${problems.length} ${problems.length === 1 ? one : many}: ${formatProblem(problems[0])}${more}`;
}

/**
 * Format a report as one line, such as
 *  `index.json: 15 entries, 2 changed; 1 invalid: posts/hello: title: Title is required`.
 *  A problem clause is omitted when no problem belongs in it.
 */
export function formatManifestSummary(report: ManifestReport): string {
  const { entries, changed, problems } = report;
  const clauses = [`index.json: ${entries} ${entries === 1 ? 'entry' : 'entries'}, ${changed} changed`];
  const live = problems.filter((p) => !p.draft);
  const drafts = problems.filter((p) => p.draft);
  if (report.held) clauses.push('held, not written: a published entry is invalid (fix it; cairn manifest still writes)');
  if (live.length > 0) clauses.push(problemClause(live, 'invalid', 'invalid'));
  if (drafts.length > 0) clauses.push(problemClause(drafts, 'invalid draft', 'invalid drafts'));
  return clauses.join('; ');
}

/** The command's exit code for a finished write: 1 when a non-draft entry has a problem, else 0. */
export function manifestExitCode(report: ManifestReport): 0 | 1 {
  return report.problems.some((p) => !p.draft) ? 1 : 0;
}
