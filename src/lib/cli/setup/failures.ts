// cairn-cms: how a failed run of setup reads. Every failure has the same four parts, which are what
// happened, what setup did about it, what it left in place, and what to do. The first and last come from
// the condition registry, the third from the run file, and the second from the one table here, so no step
// words its own failure.
import { condition } from '../../diagnostics/conditions.js';
import { CairnError } from '../../diagnostics/error.js';
import type { StepFailure } from '../term/progress-state.js';
import { leftInPlace, type LocalState } from './left.js';
import type { RunFile } from './run-file.js';
import { cleanText, type Scrubber } from './scrub.js';

const KEPT = 'Setup stopped at this step. Finished steps are saved.';
const CREATED_NOTHING = 'Setup stopped. Nothing was created.';

/** What setup did, for each condition whose answer isn't the one `describeFailure` reads off what is left. */
const DID: Readonly<Partial<Record<string, string>>> = {
  'setup.provider-unreachable': KEPT,
  'setup.provider-refused': KEPT,
  'setup.approval-timed-out': 'Setup closed the local page. Finished steps are saved.',
  'setup.install-refused': "Setup removed each install it couldn't use.",
  'setup.app-key-lost': "Setup forgot the app. It can't sign in without the app's key.",
  'setup.state-unreadable': "Setup didn't change the file.",
  'setup.key-file-refused': "Setup didn't change the file.",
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

/** What a failure is worded from, besides its error. */
interface FailureFacts extends LocalState {
  readonly run: RunFile;
  readonly scrubber: Scrubber;
}

/**
 * The failure to show for an error that stopped a run, with every secret the run has met taken out. An error that
 * names no setup condition reads as a failed step.
 */
export function describeFailure(error: unknown, { run, scrubber, ...local }: FailureFacts): StepFailure {
  const clean = (text: string): string => cleanText(scrubber, text);
  const { id, detail } = readError(error);
  const { title, remediation } = condition(id);
  const left = leftInPlace(run, local);
  return {
    happened: clean(title),
    did: clean(DID[id] ?? (left.length > 0 ? KEPT : CREATED_NOTHING)),
    ...(left.length > 0 && { left: clean(left.join('\n')) }),
    do: clean(remediation),
    ...(detail !== '' && detail !== title && { detail: clean(detail) }),
  };
}

/** A failure as an event carries it, with the id of the condition it met. */
export type ReasonedFailure = StepFailure & { readonly reason: string };

/** Words an error as {@link describeFailure} does, and names the condition it met. */
export function describeReason(error: unknown, facts: FailureFacts): ReasonedFailure {
  return { reason: readError(error).id, ...describeFailure(error, facts) };
}

/** Words an error that stopped a plan, which creates nothing, and names the condition it met. */
export function describePlanFailure(error: unknown, facts: Omit<FailureFacts, 'run' | 'keyFileExists'>): ReasonedFailure {
  const failure = describeReason(error, { ...facts, run: {}, keyFileExists: false });
  return { ...failure, did: 'Setup stopped. The plan created nothing.' };
}
