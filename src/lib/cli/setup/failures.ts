// cairn-cms: how a failed run of setup reads. Every failure has the same four parts, which are what
// happened, what setup did about it, what it left in place, and what to do. The first and last come from
// the condition registry, the third from the run file, and the second from the one table here, so no step
// words its own failure.
import { condition } from '../../diagnostics/conditions.js';
import { CairnError } from '../../diagnostics/error.js';
import type { StepFailure } from '../term/progress-state.js';
import { leftInPlace, type LocalState } from './left.js';
import type { RunFile } from './run-file.js';

const KEPT = 'Setup stopped at this step and kept what it had finished.';
const CREATED_NOTHING = 'Setup stopped before it created anything.';

/** What setup did, for each condition whose answer isn't the one `failureFor` reads off what is left. */
const DID: Readonly<Partial<Record<string, string>>> = {
  'setup.provider-unreachable': KEPT,
  'setup.provider-refused': KEPT,
  'setup.approval-timed-out': 'Setup closed the local page and kept what it had finished.',
  'setup.install-refused': "Setup removed each install it couldn't use.",
  'setup.app-key-lost': "Setup forgot the app, since it can't sign in as it.",
  'setup.state-unreadable': 'Setup left the file untouched.',
  'setup.key-file-refused': 'Setup left the file untouched.',
  'setup.https-timeout': 'Setup deployed the site and stopped waiting.',
};

/** Finds the condition an error names, and what the error adds to its title. */
function readError(error: unknown): { id: string; detail: string } {
  if (!(error instanceof CairnError)) {
    return { id: 'setup.step-failed', detail: error instanceof Error ? error.message : String(error) };
  }
  const id = error.conditionId.startsWith('setup.') ? error.conditionId : 'setup.step-failed';
  return { id, detail: error.detail };
}

/** The failure to show for an error that stopped a run. An error that names no setup condition reads as a failed step. */
export function failureFor(error: unknown, { run, ...local }: LocalState & { readonly run: RunFile }): StepFailure {
  const { id, detail } = readError(error);
  const { title, remediation } = condition(id);
  const left = leftInPlace(run, local);
  return {
    happened: title,
    did: DID[id] ?? (left.length > 0 ? KEPT : CREATED_NOTHING),
    // The failure's row prints a value as it stands, so the marks that only a list draws come out.
    ...(left.length > 0 && { left: left.join(' ').replace(/\*\*|`/g, '') }),
    do: remediation,
    ...(detail !== '' && detail !== title && { detail }),
  };
}
