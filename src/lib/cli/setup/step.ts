// cairn-cms: what a setup step is, and the two things steps share: asking for an input, and running
// npm so that any failure names the step.
import { CairnError } from '../../diagnostics/error.js';
import { childOutput, runNpm, type ChildResult } from '../site/child.js';
import type { SetupInputs } from './state.js';

/** What every step reads. */
export interface SetupContext {
  /** The site's folder. */
  readonly root: string;
  /** Every input known so far. */
  readonly inputs: Partial<SetupInputs>;
  /** The id of the step being run, which its errors name. */
  readonly step: string;
}

/** One step of setup. */
export interface SetupStep {
  readonly id: string;
  /** Whether the folder already shows the step's result. It reads the disk and writes nothing. */
  done(context: SetupContext): Promise<boolean>;
  /** Does the step's work. A run that stopped partway is safe to run again. */
  run(context: SetupContext): Promise<void>;
}

/**
 * Returns an input the step can't run without.
 * @throws CairnError `setup.inputs-invalid`, naming the step and the input, when no run has given it
 */
export function requireInput<K extends keyof SetupInputs>({ inputs, step }: SetupContext, key: K): SetupInputs[K] {
  const value = inputs[key];
  if (value === undefined) {
    throw new CairnError('setup.inputs-invalid', { message: `The ${step} step needs ${key}, which is missing` });
  }
  return value;
}

/**
 * Runs npm in the site's folder for a step.
 * @throws CairnError `setup.step-failed`, naming the step, when npm can't start or exits non-zero
 */
export async function runStepNpm({ root, step }: SetupContext, args: readonly string[]): Promise<void> {
  const command = `npm ${args.join(' ')}`;
  let result: ChildResult;
  try {
    result = await runNpm(args, { cwd: root });
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err);
    throw new CairnError('setup.step-failed', {
      cause: err,
      message: `The ${step} step couldn't start ${command}. Check that npm is installed and on your PATH:\n${why}`,
    });
  }
  if (result.code !== 0) {
    const output = childOutput(result);
    throw new CairnError('setup.step-failed', {
      message: `The ${step} step failed. ${command} stopped with exit code ${result.code}${output && `:\n${output}`}`,
    });
  }
}
