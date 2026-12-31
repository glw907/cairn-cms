// cairn-cms: the events an agent follows a run by. Each is one line of JSON on stdout, in the shape of
// `schema/cairn-setup-event.schema.json`, and stderr says the same in sentences for a person. Every line goes
// through the scrubber here, so no caller has to remember to.
import type { StepFailure } from '../term/progress-state.js';
import type { SetupPlan } from './plan.js';
import { dropUnseen, type Scrubber } from './scrub.js';

/** Something that happened, before it's a line. */
export type RunEvent =
  | { readonly kind: 'step_started' | 'step_done'; readonly step: string }
  | {
      readonly kind: 'step_failed';
      readonly step: string;
      /** The failure, with the id of its condition as the `reason`. */
      readonly failure: StepFailure & { readonly reason: string };
    }
  | {
      readonly kind: 'waiting';
      readonly step: string;
      /** The approval the run waits for. */
      readonly waiting: string;
      readonly sentence: string;
      readonly link: string;
      readonly until: Date;
      /** The code Cloudflare's page shows, which is meant to be seen. */
      readonly code: string;
    }
  | {
      readonly kind: 'planned';
      /** The plan file, from the site's folder. */
      readonly path: string;
      readonly review: SetupPlan['review'];
      readonly sentence: string;
    };

/** Where a run that draws no screen writes. */
export interface EventStreams {
  /** Gets the events, one JSON object to a line, and nothing else. */
  readonly output: { write(text: string): unknown };
  /** Gets sentences for a person. */
  readonly error: { write(text: string): unknown };
}

/** Says an event to a person. A step that starts or ends says nothing. */
function describeEvent(event: RunEvent): string | undefined {
  if (event.kind === 'step_failed') {
    const { happened, detail, did, left, do: toDo } = event.failure;
    return [`${happened}.`, detail, did, left, toDo].filter((part) => part !== undefined).join('\n');
  }
  return 'sentence' in event ? event.sentence : undefined;
}

/** Makes the function that prints each event of a run, with every secret the run has met taken out. */
export function createEventPrinter({ output, error }: EventStreams, scrubber: Scrubber): (event: RunEvent) => void {
  const clean = (text: string): string => scrubber.scrub(dropUnseen(text));
  return (event) => {
    const { failure, ...rest } = { failure: undefined, ...event };
    const line = {
      schemaVersion: 1,
      timestamp: new Date().toISOString(),
      ...rest,
      ...(failure && { failure: { step: event.kind === 'step_failed' && event.step, ...failure } }),
    };
    // Each value is cleaned before JSON escapes it, since an escape inside a secret would hide it.
    const cleanValue = (_key: string, value: unknown): unknown => (typeof value === 'string' ? clean(value) : value);
    output.write(`${JSON.stringify(line, cleanValue)}\n`);
    const words = describeEvent(event);
    if (words !== undefined) error.write(`${clean(words)}\n`);
  };
}
