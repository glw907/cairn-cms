// cairn-cms: what a setup step is, and what steps share: asking for an input, and running
// npm or git so that any failure names the step.
import { CairnError } from '../../diagnostics/error.js';
import { childOutput, runChild, runNpm, type ChildOptions, type ChildResult } from '../site/child.js';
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
 * Runs git on the repository in the site's folder, with every hook off. Git otherwise looks for a
 * repository in the folders above too, and would commit into one that holds the site.
 * @param root - the site's folder
 * @param args - git's command and its arguments
 * @param options - what git reads, and what its environment adds
 * @returns the exit code and both streams
 * @throws Node's spawn error when git can't be started
 */
export function runGit(root: string, args: readonly string[], options: GitOptions = {}): Promise<ChildResult> {
  // All three are set, since a value inherited from a Git hook would point at another repository.
  const own = { GIT_DIR: '.git', GIT_WORK_TREE: '.', GIT_INDEX_FILE: '.git/index' };
  // Git documents this path as the way to turn off every hook. `--no-verify` leaves some on.
  const settings = ['-c', 'core.hooksPath=/dev/null', '--literal-pathspecs'];
  return runChild('git', [...settings, ...args], { ...options, cwd: root, env: { ...options.env, ...own } });
}

/**
 * Runs git for a step, as {@link runGit} does.
 * @returns what git printed to stdout
 * @throws CairnError `setup.step-failed`, naming the step, when git can't start or exits non-zero
 */
export async function runStepGit(
  { root, step }: SetupContext,
  args: readonly string[],
  options?: GitOptions,
): Promise<string> {
  return finishChild(step, 'git', args, runGit(root, args, options));
}
