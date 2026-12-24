// cairn-cms: setup's runner. Setup is an ordered table of steps, and each step reads from the folder
// whether it's done, so running setup again after a stop goes on from the first step that isn't. The
// runner is the only code that writes the state file, through `saveInputs`.
import { commitStep } from './commit.js';
import { installStep } from './install.js';
import { manifestStep } from './manifest.js';
import { saveInputs, type SetupInputs } from './state.js';
import { requireInput, type SetupStep } from './step.js';
import { writeConfigStep } from './write-config.js';
import { hasSiteFiles, writeSiteFiles } from './write-files.js';

const writeFilesStep: SetupStep = {
  id: 'write-files',
  done: ({ root }) => hasSiteFiles(root),
  async run(context) {
    const record = requireInput(context, 'record');
    const siteName = requireInput(context, 'siteName');
    await writeSiteFiles(context.root, { record, siteName });
  },
};

/** Every step, in order. */
const STEPS: readonly SetupStep[] = [writeFilesStep, installStep, manifestStep, writeConfigStep, commitStep];

/** How a run of setup is started and watched. */
export interface SetupOptions {
  /** The inputs. A run may leave out any that an earlier one gave, or add one that was missing. */
  readonly inputs?: Partial<SetupInputs>;
  /** Stops the run before its next step. */
  readonly signal?: AbortSignal;
  /** Called with a step's id as the step starts and finishes, or once when it's already done. */
  readonly onStep?: (id: string, state: 'running' | 'finished' | 'already done') => void;
}

/**
 * Makes a site in a folder, or goes on with one a stopped run left.
 * @param root - the site's folder
 * @param options - the inputs, and how the run is stopped and watched
 * @throws the signal's reason when it stopped the run, or a CairnError: `setup.state-unreadable` or
 *  `setup.inputs-invalid` before the first step, and `setup.folder-not-empty`, `setup.inputs-invalid`, or
 *  `setup.step-failed` from a step
 */
export async function runSetup(root: string, options: SetupOptions = {}): Promise<void> {
  const { inputs = {}, signal, onStep } = options;
  const known = await saveInputs(root, inputs);
  for (const step of STEPS) {
    signal?.throwIfAborted();
    const context = { root, inputs: known, step: step.id };
    if (await step.done(context)) {
      onStep?.(step.id, 'already done');
      continue;
    }
    onStep?.(step.id, 'running');
    try {
      await step.run(context);
    } catch (err) {
      // Ctrl+C ends the step's child too, so the stop is what happened and not the child's failure.
      signal?.throwIfAborted();
      throw err;
    }
    onStep?.(step.id, 'finished');
  }
}
