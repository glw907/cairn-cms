// cairn-cms: what a setup step is, the one loop that runs steps, and what steps share: asking for an
// input, and running npm or git so that any failure names the step.
import { CairnError } from '../../diagnostics/error.js';
import { childOutput, runChild, runNpm, type ChildOptions, type ChildResult } from '../site/child.js';
import type { Wait } from '../term/progress-state.js';
import type { CfCallOptions, CfRunner } from './cloudflare/run.js';
import type { GithubEndpoints } from './github/app.js';
import type { Scrubber } from './scrub.js';
import type { SetupInputs } from './state.js';

/** What every step that makes the site in its folder reads. */
export interface SetupContext {
  /** The site's folder. */
  readonly root: string;
  /** Every input known so far. */
  readonly inputs: Partial<SetupInputs>;
  /** The id of the step being run, which its errors name. */
  readonly step: string;
}

/** Something the owner does in the browser while a step waits, under the id the event schema gives it. */
export interface Approval {
  readonly waiting: 'approve-create-repository' | 'approve-create-app' | 'approve-install-repo';
  readonly sentence: string;
}

/** What a step waits for, and what the owner has to approve before it ends. */
export interface StepWait extends Wait {
  /** Absent when the step waits for a service and not for the owner. */
  readonly approvals?: readonly Approval[];
}

/** What a step tells the owner while it runs: that it waits for them, or a line to read. */
export type StepReport = ({ readonly kind: 'waiting' } & StepWait) | { readonly kind: 'notice'; readonly line: string };

/**
 * What a step that works at Cloudflare or GitHub reads. The run file isn't here, because steps change it:
 * each step reads it from the folder.
 */
export interface LiveContext {
  /** The site's folder. */
  readonly root: string;
  /** The id of the step being run. */
  readonly step: string;
  /** Runs `cf`, in the account the run file names. */
  readonly cf: CfRunner;
  readonly endpoints: GithubEndpoints;
  /** Holds every secret the run has met. */
  readonly scrubber: Scrubber;
  /** Tells the owner something about the step being run. */
  readonly report: (report: StepReport) => void;
  /** Opens an address in the browser. It must not put it in a command, where other users can read it. */
  readonly open: (address: string) => void;
  /** Stops the run, along with any program or request it's waiting for. */
  readonly signal?: AbortSignal;
}

/** How a step calls `cf`: from the site's folder, until the run stops. */
export const buildCall = ({ root, signal }: Pick<LiveContext, 'root' | 'signal'>): CfCallOptions => ({ cwd: root, signal });

/** One step of setup. */
export interface SetupStep<Context = SetupContext> {
  readonly id: string;
  /** Whether the folder, or the provider, already shows the step's result. It changes nothing in either. */
  done(context: Context): Promise<boolean>;
  /** Does the step's work. A run that stopped partway is safe to run again. */
  run(context: Context): Promise<void>;
}

/** How a run of steps is stopped and watched. */
export interface StepsOptions {
  /** Stops the run before its next step. */
  readonly signal?: AbortSignal;
  /** Called with a step's id as the step starts and finishes, or once when it's already done. */
  readonly onStep?: (id: string, state: 'running' | 'finished' | 'already done') => void;
}

/**
 * Runs each step that isn't done, in order.
 * @param steps - what to run, first to last
 * @param context - what every step reads, to which each step's id is added
 * @throws the signal's reason when it stopped the run, or the error of the step that failed
 */
export async function runSteps<Shared extends object>(
  steps: readonly SetupStep<Shared & { readonly step: string }>[],
  context: Shared,
  { signal, onStep }: StepsOptions = {},
): Promise<void> {
  for (const step of steps) {
    signal?.throwIfAborted();
    const own = { ...context, step: step.id };
    try {
      if (await step.done(own)) {
        onStep?.(step.id, 'already done');
        continue;
      }
      onStep?.(step.id, 'running');
      await step.run(own);
    } catch (err) {
      // A stop also ends the step's child or request, so the stop is what happened and not their failure.
      signal?.throwIfAborted();
      throw err;
    }
    onStep?.(step.id, 'finished');
  }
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
 * Waits for a program a step started and returns what it printed to stdout.
 * @param step - the step's id
 * @param program - the program, as a person knows it
 * @param args - its arguments, as the message shows them
 * @param running - the started program
 * @throws CairnError `setup.step-failed`, naming the step, when the program can't start or exits non-zero
 */
async function finishChild(
  step: string,
  program: string,
  args: readonly string[],
  running: Promise<ChildResult>,
): Promise<string> {
  const command = `${program} ${args.join(' ')}`;
  let result: ChildResult;
  try {
    result = await running;
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err);
    throw new CairnError('setup.step-failed', {
      cause: err,
      message: `The ${step} step couldn't start ${command}. Check that ${program} is installed and on your PATH:\n${why}`,
    });
  }
  if (result.code !== 0) {
    const output = childOutput(result);
    throw new CairnError('setup.step-failed', {
      message: `The ${step} step failed. ${command} stopped with exit code ${result.code}${output && `:\n${output}`}`,
    });
  }
  return result.stdout;
}

/**
 * Runs npm in the site's folder for a step.
 * @throws CairnError `setup.step-failed`, naming the step, when npm can't start or exits non-zero
 */
export async function runStepNpm({ root, step }: SetupContext, args: readonly string[]): Promise<void> {
  await finishChild(step, 'npm', args, runNpm(args, { cwd: root }));
}

/** How a step's git command is started beyond its arguments: what it reads, and what its environment adds. */
type GitOptions = Pick<ChildOptions, 'input' | 'env'>;

/**
 * Runs git for a step, on the repository in the site's folder, with every hook off. Git otherwise looks
 * for a repository in the folders above too, and would commit into one that holds the site.
 * @returns what git printed to stdout
 * @throws CairnError `setup.step-failed`, naming the step, when git can't start or exits non-zero
 */
export async function runStepGit(
  { root, step }: Pick<SetupContext, 'root' | 'step'>,
  args: readonly string[],
  options: GitOptions = {},
): Promise<string> {
  // All three are set, since a value inherited from a Git hook would point at another repository.
  const own = { GIT_DIR: '.git', GIT_WORK_TREE: '.', GIT_INDEX_FILE: '.git/index' };
  // Git documents this path as the way to turn off every hook. `--no-verify` leaves some on.
  const settings = ['-c', 'core.hooksPath=/dev/null', '--literal-pathspecs'];
  const running = runChild('git', [...settings, ...args], { ...options, cwd: root, env: { ...options.env, ...own } });
  return finishChild(step, 'git', args, running);
}
