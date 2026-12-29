// cairn-cms: the part of setup that makes the site in its folder. It's an ordered table of steps, and each
// step reads from the folder whether it's done, so running it again after a stop goes on from the first step
// that isn't. No step writes the state file: the inputs are saved before the first one.
import { commitStep } from './commit.js';
import { installStep } from './install.js';
import { manifestStep } from './manifest.js';
import { saveInputs, type SetupInputs } from './state.js';
import { requireInput, runSteps, type SetupStep, type StepsOptions } from './step.js';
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
export interface SetupOptions extends StepsOptions {
  /** The inputs. A run may leave out any that an earlier one gave, or add one that was missing. */
  readonly inputs?: Partial<SetupInputs>;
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
  await runSteps(STEPS, { root, inputs: known }, { signal, onStep });
}
