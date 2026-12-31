// cairn-cms: one run of setup, from the first screen to the last. It joins the screens to the steps: it asks
// the questions, saves the answers once the owner accepts Review, and then runs the three groups of steps under
// the Progress screen. A run that was stopped goes on from the run file and asks no question again.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { condition } from '../../diagnostics/conditions.js';
import { CairnError } from '../../diagnostics/error.js';
import {
  openTerminal,
  showChoose,
  showFailure,
  showFinished,
  showProgress,
  showResume,
  showReview,
  showSignIn,
  showSite,
  STOPPED_CODE,
  type AccountChoice,
  type ChooseOptions,
  type Result,
  type SiteAnswers,
  type Terminal,
  type TerminalStreams,
} from '../term/index.js';
import type { SetupEvent, StepFailure } from '../term/progress-state.js';
import { readKindChoices } from './choices.js';
import { checkAddress, checkNames, type Domain } from './cloudflare/resources.js';
import {
  canCreateTokens,
  checkSuppliedToken,
  findSession,
  hasProfile,
  listAccountDomains,
  readSession,
  requireAccounts,
  startSignIn,
  type CfSession,
} from './cloudflare/session.js';
import { describeFailure } from './failures.js';
import { APP_KEY_PATH } from './key-file.js';
import { leftInPlace, listFinished, readNames } from './left.js';
import { deriveNames } from './names.js';
import { deleteOldRecords, findOldRecords } from './old-records.js';
import { readRunFile, readRunFileNow, requireLearned, RUN_PATH, updateRunFile } from './run-file.js';
import { runSetup } from './run.js';
import { dropUnseen } from './scrub.js';
import { createServices, type LiveEndpoints, type Services } from './services.js';
import type { StepReport, StepsOptions } from './step.js';
import { STEP_ROWS } from './step-rows.js';
import { runAccountSteps } from './steps-accounts.js';
import { isPastGithub, runDeploySteps, type DeployOutcome } from './steps-deploy.js';
import { checkNewFolder } from './write-files.js';

/** What one run of setup reads. */
export interface LiveSetupOptions {
  /** The site's folder, as an absolute path. */
  readonly root: string;
  readonly streams: Pick<TerminalStreams, 'input' | 'output'>;
  /** The environment that says how to draw, where old records are, and whether a Cloudflare token was supplied. */
  readonly env: NodeJS.ProcessEnv;
  /** Never read from a flag or a variable, since whoever sets it receives the owner's credentials. */
  readonly endpoints?: LiveEndpoints;
  readonly signal?: AbortSignal;
}

/** The rows of the account steps. Those steps need the app's key, which the last row deletes. */
const ACCOUNT_ROWS = STEP_ROWS.slice(0, 3);

const STOP_LINE = 'Run `npx cairn new` in this folder to continue.';
/** The exit code when the run ends early and the screen says why. */
const FAILED = 1;
/** How long a finished run waits for a browser that is still starting, in milliseconds. */
const BROWSER_GRACE_MS = 5000;

/** What every part of one run shares. */
interface LiveRun extends Omit<LiveSetupOptions, 'endpoints' | 'streams'>, Services {
  readonly streams: TerminalStreams;
  readonly terminal: Terminal;
  /** Whether this computer holds the owner's Cloudflare sign-in, as far as the run knows. */
  isSignedIn: boolean;
  /** Whether this run or an earlier one in the folder got as far as the sign-in. */
  mayBeSignedIn: boolean;
}

/**
 * Runs setup in a folder, or goes on with a run that was stopped there, and draws every screen of it.
 * @returns the exit code: 0 for a live site, 1 for a failure the screen explains, and 130 when the owner stopped
 */
export async function runLiveSetup(options: LiveSetupOptions): Promise<number> {
  const { root, env, endpoints, signal } = options;
  const streams = { ...options.streams, env };
  const terminal = await openTerminal(streams);
  if (terminal === undefined) {
    const { title, remediation } = condition('setup.no-terminal');
    process.stderr.write(`${title}. ${remediation.replaceAll('`', '')}\n`);
    return 1;
  }
  const services = createServices(root, env, endpoints);
  const { opener } = services;
  const live: LiveRun = { ...services, root, env, signal, streams, terminal, isSignedIn: false, mayBeSignedIn: false };
  try {
    const ended = await openRun(live);
    if (ended !== undefined) {
      await learnSignIn(live);
      const run = readRunFileNow(root);
      // Until Review is accepted there is nothing to continue.
      const lines = [...(run.answers ? [STOP_LINE] : []), ...leftInPlace(run, findLocalState(live))];
      if (lines.length > 0) streams.output.write(`\n${dropUnseen(lines.join('\n')).replace(/\*\*|`/g, '')}\n`);
      return ended;
    }
    const code = await build(live);
    if (code === 0) await opener.close(BROWSER_GRACE_MS);
    return code;
  } catch (err) {
    if (signal?.aborted) return STOPPED_CODE;
    await learnSignIn(live);
    const shown = await showFailure(terminal, describeRunFailure(live, err));
    return shown.kind === 'stopped' ? shown.code : FAILED;
  } finally {
    await opener.close();
  }
}

/**
 * Gets the run to where the steps can start: answers in the run file, and a credential that works.
 * @returns the exit code when the run ends here instead
 */
async function openRun(live: LiveRun): Promise<number | undefined> {
  const { root, terminal, createRunner, signal } = live;
  live.mayBeSignedIn = existsSync(join(root, RUN_PATH));
  const { answers, cloudflare, finishedRows } = await readRunFile(root);
  if (answers === undefined) return askEverything(live);
  // A run that was killed left no count, and a finished one has nothing left to go on with.
  if (finishedRows !== undefined && finishedRows < STEP_ROWS.length) {
    const resumed = await showResume(terminal, { siteName: answers.siteName, steps: STEP_ROWS, finished: finishedRows });
    if (resumed.kind === 'stopped') return resumed.code;
  }
  const runner = createRunner(requireLearned(cloudflare?.accountId, 'cloudflare.accountId'));
  if (runner.source === 'token') {
    await checkSuppliedToken(runner, { cwd: root, signal });
    return undefined;
  }
  const signedIn = await signIn(live);
  return signedIn.kind === 'stopped' ? signedIn.code : undefined;
}

/**
 * Asks for everything setup needs, and saves it once the owner accepts Review. Nothing is created before that.
 * @returns the exit code when the run ends here instead
 */
async function askEverything(live: LiveRun): Promise<number | undefined> {
  const { root, env, terminal, createRunner, signal, streams } = live;
  await checkNewFolder(root);
  const kinds = await readKindChoices();
  const { folder, paths } = await findOldRecords(env);
  const oldRecords = paths.length > 0 ? { count: paths.length, folder, remove: () => deleteOldRecords(paths) } : undefined;
  const asked = await showSite(terminal, { kinds, oldRecords });
  if (asked.kind === 'stopped') return asked.code;
  const site = asked.answer;
  const signedIn = await signIn(live);
  if (signedIn.kind === 'stopped') return signedIn.code;
  const session = signedIn.answer;
  const chosen = await chooseAddress(live, site, session);
  if (chosen.kind === 'stopped') return chosen.code;
  if (chosen.answer === undefined) {
    const { remediation } = condition('setup.no-domain');
    streams.output.write(`\nSetup stopped. Nothing was created.\nThis Cloudflare account has no active domain. ${remediation.replace('the command', 'setup')}\n`);
    return FAILED;
  }

  const { account, address, domain } = chosen.answer;
  const names = deriveNames(site.name);
  const accounts = { ...names, domain: domain.zoneName, address, email: session.email ?? '', folder: root };
  const reviewed = await showReview(terminal, { kinds, answers: site, accounts, deriveNames: readNames });
  if (reviewed.kind === 'stopped') return reviewed.code;
  const { name: siteName, ...settled } = reviewed.answer;
  const settledNames = deriveNames(siteName);
  if (settledNames.slug !== names.slug) await checkNames(createRunner(account.id), settledNames, { cwd: root, signal });
  await updateRunFile(root, (run) => ({
    ...run,
    answers: { siteName, ...settled, address },
    cloudflare: { accountId: account.id, accountName: account.name, ...domain },
  }));
  return undefined;
}

/**
 * Finds who is signed in to Cloudflare, and has the owner sign in when no one is or the sign-in can't create the
 * deploy token.
 */
async function signIn(live: LiveRun): Promise<Result<CfSession>> {
  const { root, terminal, opener, createRunner } = live;
  live.mayBeSignedIn = true;
  const runner = createRunner();
  let session = await findSession(runner, { cwd: root, signal: live.signal });
  if (session === undefined) {
    const granted = await showSignIn(terminal, {
      async start(signal) {
        const code = await startSignIn(runner, { cwd: root, signal });
        opener.open(code.link);
        return code;
      },
      async check(signal) {
        const found = await readSession(runner, { cwd: root, signal });
        return canCreateTokens(found) ? found : undefined;
      },
    });
    if (granted.kind === 'stopped') return granted;
    session = granted.answer;
  }
  live.isSignedIn = runner.source === 'profile';
  return { kind: 'finished', answer: requireAccounts(session) };
}

/**
 * Finds whether a run that ends before the steps leaves the owner signed in. The run may have stopped before it
 * asked, or between the owner's approval and Cloudflare's answer. A lookup that fails changes nothing.
 */
async function learnSignIn(live: LiveRun): Promise<void> {
  const runner = live.createRunner();
  if (!live.mayBeSignedIn || runner.source !== 'profile') return;
  live.isSignedIn = await hasProfile(runner, { cwd: live.root }).catch(() => live.isSignedIn);
}

/**
 * Asks where the site will live. The names it will take are looked up along with the address.
 * @returns the owner's choice, or nothing when the account has no active domain
 */
async function chooseAddress(
  { root, terminal, createRunner }: LiveRun,
  site: SiteAnswers,
  { accounts }: CfSession,
): Promise<Result<{ account: AccountChoice['account']; address: string; domain: Domain } | undefined>> {
  const domains = new Map<string, Domain>();
  const lookups: Omit<ChooseOptions, 'accounts'> = {
    async listDomains(account, signal) {
      const listed = listAccountDomains(createRunner(account.id), account.id, { cwd: root, signal });
      const found = await listed.catch(readCondition('setup.no-domain', []));
      for (const domain of found) domains.set(domain.zoneName, domain);
      return found.map(({ zoneName }) => zoneName);
    },
    async checkAddress({ account, domain, address }, signal) {
      const call = { cwd: root, signal };
      const runner = createRunner(account.id);
      const checked = checkAddress(runner, requireLearned(domains.get(domain), 'domain'), address, call);
      const found = await checked.catch(readCondition('setup.address-in-use', undefined));
      if (found === undefined) return 'in-use';
      await checkNames(runner, deriveNames(site.name), call);
      return 'free';
    },
  };
  const chosen = await showChoose(terminal, { accounts, ...lookups });
  if (chosen.kind === 'stopped') return chosen;
  const { answer: choice } = chosen;
  if (choice.domain === undefined) return { kind: 'finished', answer: undefined };
  const domain = requireLearned(domains.get(choice.domain), 'domain');
  return { kind: 'finished', answer: { account: choice.account, address: choice.address, domain } };
}

/** Makes a handler that turns one condition into a value, and throws any other error again. */
function readCondition<Value>(id: string, value: Value): (err: unknown) => Value {
  return (err) => {
    if (err instanceof CairnError && err.conditionId === id) return value;
    throw err;
  };
}

/**
 * Runs every step that isn't done under the Progress screen, and then shows how to use the site.
 * @returns the exit code
 */
async function build(live: LiveRun): Promise<number> {
  const { root, terminal } = live;
  const { siteName, address } = requireLearned((await readRunFile(root)).answers, 'answers');
  const startedAt = Date.now();
  let running: Promise<DeployOutcome | undefined> = Promise.resolve(undefined);
  const result = await showProgress(terminal, {
    siteName,
    steps: STEP_ROWS,
    stopLine: STOP_LINE,
    listLeft: () => leftInPlace(readRunFileNow(root), findLocalState(live)),
    async run(report, signal) {
      running = runRows(live, report, live.signal ? AbortSignal.any([signal, live.signal]) : signal);
      await running;
    },
  });
  // The screen doesn't wait for a run it stopped, and the run may still be saving what it learned.
  const outcome = await running.catch(() => undefined);
  if (result.kind === 'stopped') return result.code;
  if (result.answer !== undefined || outcome === undefined) return FAILED;

  const hasSignIn = live.createRunner().source === 'profile';
  const shown = await showFinished(terminal, {
    siteName,
    address: `https://${address}`,
    signInLink: outcome.signInLink,
    ...listFinished(await readRunFile(root), { ...outcome, hasSignIn }),
    elapsed: Date.now() - startedAt,
  });
  return shown.kind === 'stopped' ? shown.code : 0;
}

/**
 * Runs the three groups of steps in order and reports each row as it moves.
 * @returns the links for the finished screen, or nothing when a step failed
 * @throws the signal's reason when it stopped the run
 */
async function runRows(live: LiveRun, report: (event: SetupEvent) => void, signal: AbortSignal): Promise<DeployOutcome | undefined> {
  const { root, endpoints, scrubber, opener, createRunner } = live;
  const { scrub } = scrubber;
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
    const wait = told.kind === 'notice' ? { sentence: told.line } : told;
    report({ ...wait, kind: 'waiting', sentence: scrub(wait.sentence), step: getRow() });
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
    const outcome = await runDeploySteps(context, onStep);
    live.isSignedIn = false;
    return outcome;
  } catch (err) {
    signal.throwIfAborted();
    report({ kind: 'step_failed', step: getRow(), failure: describeRunFailure(live, err) });
    return undefined;
  } finally {
    // Only the resumed screen reads the count, so losing it stops nothing.
    await updateRunFile(root, (run) => ({ ...run, finishedRows: finished })).catch(() => undefined);
  }
}

/** Reads what the run file doesn't say about this computer. */
function findLocalState({ root, isSignedIn }: LiveRun): { keyFileExists: boolean; signedIn: boolean } {
  return { keyFileExists: existsSync(join(root, APP_KEY_PATH)), signedIn: isSignedIn };
}

/** Words an error for the screen. */
function describeRunFailure(live: LiveRun, error: unknown): StepFailure {
  return describeFailure(error, { run: readRunFileNow(live.root), scrubber: live.scrubber, ...findLocalState(live) });
}
