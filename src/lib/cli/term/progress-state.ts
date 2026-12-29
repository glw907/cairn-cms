// cairn-cms: what setup's Progress screen knows, as plain data that pure functions move. A run reports
// what it does as events, named as `schema/cairn-setup-event.schema.json` names them, so one report
// serves this screen and the JSON stream an agent reads.

/** One step of setup, in the words a person reads. */
export interface ProgressStep {
  readonly id: string;
  /** What the step does, such as "Commit the site". */
  readonly label: string;
  /** A sentence that explains the step while it runs. */
  readonly detail?: string;
}

/** Why a step failed, in the schema's four parts. */
export interface StepFailure {
  readonly happened: string;
  readonly did: string;
  /** What setup leaves in place, a line for each thing, marked up as `paintSentence` reads it. Absent when it leaves nothing. */
  readonly left?: string;
  /** What the person can do now. A command stands between backticks. */
  readonly do: string;
  /** The last lines of the failed step's own output. */
  readonly detail?: string;
}

/** What a step waits for. */
export interface Wait {
  readonly sentence: string;
  /** The page to open. A sentence that names the same address shows it once. */
  readonly link?: string;
  /** When the approval stops working. */
  readonly until?: Date;
}

/** What a run reports, as the parts of the schema's events this screen draws. */
export type SetupEvent =
  | { readonly kind: 'step_started' | 'step_done'; readonly step: string }
  | { readonly kind: 'step_failed'; readonly step: string; readonly failure: StepFailure }
  | ({ readonly kind: 'waiting'; readonly step: string } & Wait)
  /** The run goes on with an unfinished site, at the named step. */
  | { readonly kind: 'resumed'; readonly step?: string }
  | { readonly kind: 'summary' };

/** A step and how far it is. */
export type StepState = ProgressStep &
  (
    | { readonly status: 'not started' | 'running' | 'done' }
    | { readonly status: 'waiting'; readonly wait: Wait }
    | { readonly status: 'failed'; readonly failure: StepFailure }
  );

/** Everything the screen draws. */
export interface ProgressState {
  readonly steps: readonly StepState[];
  /** Milliseconds since the run started. */
  readonly elapsed: number;
  /** The time of day at the last move of the clock, in milliseconds, and 0 before the first. */
  readonly now: number;
  /** `ended` means the run is over, whether its steps finished or one failed. */
  readonly phase: 'running' | 'ended' | 'stopped';
}

/** The state before the first event. */
export function createProgress(steps: readonly ProgressStep[]): ProgressState {
  return { steps: steps.map((step) => ({ ...step, status: 'not started' })), elapsed: 0, now: 0, phase: 'running' };
}

/** Moves the steps on one event. An event for a step the list lacks changes nothing. */
export function applyEvent(state: ProgressState, event: SetupEvent): ProgressState {
  return { ...state, steps: moveSteps(state.steps, event) };
}

function moveSteps(steps: readonly StepState[], event: SetupEvent): readonly StepState[] {
  if (event.kind === 'summary') return steps.map((step) => ({ ...step, status: 'done' }));
  const at = steps.findIndex(({ id }) => id === event.step);
  if (at === -1) return steps;
  if (event.kind === 'resumed') return steps.map((step, index) => (index < at ? { ...step, status: 'done' } : step));
  return steps.map((step, index) => (index === at ? moveStep(step, event) : step));
}

function moveStep(step: StepState, event: Exclude<SetupEvent, { readonly kind: 'resumed' | 'summary' }>): StepState {
  switch (event.kind) {
    case 'step_started':
      return { ...step, status: 'running' };
    case 'step_done':
      return { ...step, status: 'done' };
    case 'step_failed':
      return { ...step, status: 'failed', failure: event.failure };
    case 'waiting':
      return { ...step, status: 'waiting', wait: event };
  }
}

/** Whether a step has started and has no end yet. */
export function isUnderWay({ status }: StepState): boolean {
  return status === 'running' || status === 'waiting';
}

/** The first failure a run reported, if any. */
export function findFailure({ steps }: ProgressState): StepFailure | undefined {
  return steps.find((step) => step.status === 'failed')?.failure;
}
