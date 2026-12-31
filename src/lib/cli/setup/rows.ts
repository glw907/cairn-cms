// cairn-cms: the one run of setup's steps, whether a person watches it on the Progress screen or an agent follows
// it as events. It goes through the rows of `STEP_ROWS` in order, and skips what an earlier run finished.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { APP_KEY_PATH } from './key-file.js';
import type { LocalState } from './left.js';
import { readRunFile, requireLearned, updateRunFile } from './run-file.js';
import { runSetup } from './run.js';
import type { Services } from './services.js';
import type { StepReport, StepsOptions, StepWait } from './step.js';
import { STEP_ROWS } from './step-rows.js';
import { runAccountSteps } from './steps-accounts.js';
import { isPastGithub, runDeploySteps, type DeployOutcome } from './steps-deploy.js';

/** How long a finished run waits for a browser that is still starting, in milliseconds. */
export const BROWSER_GRACE_MS = 5000;

/** The rows of the account steps. Those steps need the app's key, which the last row deletes. */
const ACCOUNT_ROWS = STEP_ROWS.slice(0, 3);

/** What the rows report as they move. A row can start again after a wait, which ends the wait. */
export type RowEvent =
  | { readonly kind: 'step_started' | 'step_done'; readonly step: string }
  | ({ readonly kind: 'waiting'; readonly step: string } & StepWait);

/** What a run of the rows reads. */
export interface RowsOptions extends Services {
  /** The site's folder. Its run file already holds the answers, the account, and the domain. */
  readonly root: string;
  readonly report: (event: RowEvent) => void;
  /** Says why the named row failed. */
  readonly fail: (step: string, error: unknown) => void | Promise<void>;
  /** Stops the run. */
  readonly signal?: AbortSignal;
}

/** Reads what the run file doesn't say about this computer. */
export function findLocalState(root: string, signedIn: boolean): LocalState {
  return { keyFileExists: existsSync(join(root, APP_KEY_PATH)), signedIn };
}

/**
 * Runs the three groups of steps in order and reports each row as it moves.
 * @returns the links of the finished site, or nothing when a step failed
 * @throws the signal's reason when it stopped the run
 */
export async function runRows(options: RowsOptions): Promise<DeployOutcome | undefined> {
  const { root, endpoints, scrubber, opener, createRunner, report, fail, signal } = options;
  let finished = 0;
  // The rows run in order, so the first one that isn't finished is the one under way.
  const getRow = (): string => STEP_ROWS[Math.min(finished, STEP_ROWS.length - 1)].id;
  const onStep: StepsOptions['onStep'] = (id, state) => {
    if (state === 'running') return report({ kind: 'step_started', step: getRow() });
    if (STEP_ROWS[finished]?.lastStep !== id) return;
    report({ kind: 'step_done', step: getRow() });
    finished += 1;
  };
  const tell = (told: StepReport): void => {
    const wait: StepWait = told.kind === 'notice' ? { sentence: told.line } : told;
    report({ ...wait, kind: 'waiting', sentence: scrubber.scrub(wait.sentence), step: getRow() });
  };
  try {
    const { cloudflare } = await readRunFile(root);
    const cf = createRunner(requireLearned(cloudflare?.accountId, 'cloudflare.accountId'));
    const context = { root, cf, endpoints, scrubber, report: tell, open: opener.open, signal };
    if (await isPastGithub(root)) {
      // Without its key, the account steps would take the working app for a lost one.
      for (const { lastStep } of ACCOUNT_ROWS) onStep(lastStep, 'already done');
    } else await runAccountSteps(context, onStep);
    await runSetup(root, { signal, onStep });
    return await runDeploySteps(context, onStep);
  } catch (err) {
    signal?.throwIfAborted();
    await fail(getRow(), err);
    return undefined;
  } finally {
    // Only what a later run says first reads the count, so losing it stops nothing.
    await updateRunFile(root, (run) => ({ ...run, finishedRows: finished })).catch(() => undefined);
  }
}
