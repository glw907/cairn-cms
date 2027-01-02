// cairn-cms: `cairn new --apply`. It runs a plan the owner approved through the same steps as the screens, asks
// nothing, and prints an event for each step and each approval. The same command goes on with a run that stopped.
// The link that signs the owner in goes to their browser and into no event.
import { isDeepStrictEqual } from 'node:util';
import { CairnError } from '../../diagnostics/error.js';
import { STOPPED_CODE } from '../term/index.js';
import type { KindChoice } from './choices.js';
import type { CfRunner } from './cloudflare/run.js';
import { checkSuppliedToken, findSession, isLeftSignedIn, requireAccounts } from './cloudflare/session.js';
import { createEventPrinter, type EventStreams, type RunEvent, type RunSummary } from './events.js';
import { describeReason } from './failures.js';
import { listFinished } from './left.js';
import { readPlanFile, type CheckedPlan } from './plan-file.js';
import { checkPlan, holdsSecret, signIn, type PlanEnd } from './plan-run.js';
import { readRunFile, readRunFileNow, updateRunFile, type RunFile, type SetupAnswers } from './run-file.js';
import { BROWSER_GRACE_MS, findLocalState, runRows, type RowEvent } from './rows.js';
import { cleanText } from './scrub.js';
import { createServices, type LiveEndpoints, type Services } from './services.js';
import { refuseOverSsh } from './ssh.js';
import { STEP_ROWS } from './step-rows.js';
import { checkNewFolder } from './write-files.js';

/** What one run of `--apply` reads. */
export interface ApplyOptions {
  /** The site's folder, as an absolute path. */
  readonly root: string;
  /** The plan file, from the site's folder or absolute. */
  readonly planPath: string;
  readonly streams: EventStreams;
  readonly env: NodeJS.ProcessEnv;
  /** The kinds of site this engine offers. */
  readonly kinds: readonly KindChoice[];
  /** The engine's version. */
  readonly engine: string;
  /** Where the services are. Only a test gives one. */
  readonly endpoints?: LiveEndpoints;
  /** Stops the run. */
  readonly signal?: AbortSignal;
}

/** What every part of one run shares. */
interface ApplyRun extends Omit<ApplyOptions, 'endpoints' | 'streams' | 'planPath'>, Services {
  readonly print: (event: RunEvent) => void;
  readonly plan: CheckedPlan;
  /** Runs commands that name no account. */
  readonly runner: CfRunner;
}

/** How a refusal names each answer. */
const ANSWER_NAMES: Readonly<Record<keyof SetupAnswers, string>> = {
  siteName: "site's name",
  kind: 'kind of site',
  theme: 'theme',
  themeOptions: "theme's choices",
  aiPosture: 'answer about AI training',
  address: "site's address",
  email: 'email address of the person who signs in first',
};

/** Runs a plan to a live site, or goes on with a run of it that stopped. */
export async function runApply({ endpoints, streams, planPath, ...options }: ApplyOptions): Promise<PlanEnd> {
  const { root, env, kinds, engine, signal } = options;
  const services = createServices(root, env, endpoints);
  const { scrubber, opener } = services;
  const runner = services.createRunner();
  const print = createEventPrinter(streams, scrubber);
  const say = (text: string): unknown => streams.error.write(`${cleanText(scrubber, text)}\n`);
  const refuse = (usage: string): PlanEnd => ({ exitCode: 2, usage: cleanText(scrubber, usage) });
  const fail = async (failed: string, error: unknown): Promise<void> => {
    // A sign-in can be there however the run failed, and the owner is told how to end it.
    const signedIn = await isLeftSignedIn(runner, root);
    const failure = describeReason(error, { run: readRunFileNow(root), scrubber, ...findLocalState(root, signedIn) });
    print({ kind: 'step_failed', step: failed, failure });
  };
  let step: string = STEP_ROWS[0].id;
  try {
    refuseOverSsh(env);
    const saved = await readRunFile(root);
    const isStarted = saved.answers !== undefined;
    const read = await readPlanFile({ root, planPath, kinds, engine, isStarted });
    if ('refusal' in read) return refuse(read.refusal);
    const { plan } = read;
    if (holdsSecret(scrubber, plan.answers)) {
      return refuse('An answer in the plan has part of the token from CAIRN_CF_SETUP_TOKEN in it. Make the plan again without it.');
    }
    const different = isStarted ? findDifference(plan, saved) : undefined;
    if (different !== undefined) {
      return refuse(`Setup started in this folder with other answers. The ${different} in this plan is different. To continue that run, use \`npx cairn new\` in a terminal. To make another site, use a new folder.`);
    }
    const run: ApplyRun = { ...options, ...services, print, plan, runner };
    // A run that was killed left no count, so it goes on from the first step, and the finished ones pass at once.
    const start = isStarted ? Math.min(saved.finishedRows ?? 0, STEP_ROWS.length - 1) : 0;
    step = STEP_ROWS[start].id;
    if (isStarted) print({ kind: 'resumed', step, sentence: `Setup goes on with ${plan.answers.siteName}.` });
    else {
      await checkNewFolder(root);
      print({ kind: 'step_started', step });
    }
    await openAccount(run, step, isStarted);

    const report = createRowReporter({ print, say, start, started: isStarted ? undefined : step });
    const outcome = await runRows({ ...services, root, signal, report, fail });
    if (outcome === undefined) return { exitCode: 1 };
    const opened = (await opener.close(BROWSER_GRACE_MS)) && outcome.signInLink !== undefined;
    const summary = summarize(run, opened);
    const { admin, ownerEmail } = summary;
    const askForLink = `go to ${admin} and ask for a sign-in link with ${ownerEmail}.`;
    const sentence = opened
      ? `Setup opened a sign-in page in your browser. Select Confirm sign-in there to open your site's admin. If the page didn't open, ${askForLink}`
      : `Your site is live. To sign in to its admin, ${askForLink}`;
    // No sign-in link is on this stream, so the facts leave it out and no line points at one.
    const hasSignIn = runner.source === 'profile';
    const { attention, left } = listFinished(await readRunFile(root), { workflowLink: outcome.workflowLink, hasSignIn });
    for (const line of [...attention, ...left]) say(line);
    print({ kind: 'summary', summary, sentence });
    return { exitCode: 0 };
  } catch (err) {
    if (signal?.aborted) return { exitCode: STOPPED_CODE };
    await fail(step, err);
    return { exitCode: 1 };
  } finally {
    await opener.close();
  }
}

/** Names the first thing a plan says otherwise than the run it would go on with. */
function findDifference({ answers, cloudflare }: CheckedPlan, run: RunFile): string | undefined {
  const keys = Object.keys(ANSWER_NAMES) as (keyof SetupAnswers)[];
  const key = keys.find((each) => !isDeepStrictEqual(answers[each], run.answers?.[each]));
  if (key !== undefined) return ANSWER_NAMES[key];
  if (cloudflare.accountId !== run.cloudflare?.accountId) return 'Cloudflare account';
  return cloudflare.zoneId === run.cloudflare.zoneId ? undefined : 'domain';
}

/**
 * Gets a credential that works in the plan's account. For a new run it also repeats the plan's checks, since a plan
 * can be days old and a name taken since then belongs to something else. It then saves the answers.
 * @throws CairnError `setup.sign-in-failed` when the sign-in can't use the account, and what the checks throw
 */
async function openAccount(run: ApplyRun, step: string, isStarted: boolean): Promise<void> {
  const { root, signal, plan, runner } = run;
  const { accountId, accountName, zoneId, zoneName } = plan.cloudflare;
  const call = { cwd: root, signal };
  if (isStarted && runner.source === 'token') {
    await checkSuppliedToken(run.createRunner(accountId), call);
    return;
  }
  const { accounts } = requireAccounts((await findSession(runner, call)) ?? (await signIn({ ...run, step }, runner)));
  const account = accounts.find(({ id }) => id === accountId);
  if (account === undefined) {
    throw new CairnError('setup.sign-in-failed', { message: `This sign-in can't use the plan's Cloudflare account, ${accountName} (${accountId})` });
  }
  if (isStarted) return;
  const { answers, cloudflare } = await checkPlan({ ...run, answers: plan.answers }, account);
  if (cloudflare.zoneId !== zoneId) {
    throw new CairnError('setup.inputs-invalid', { message: `${zoneName} isn't the domain the plan was checked with. Make the plan again` });
  }
  signal?.throwIfAborted();
  await updateRunFile(root, (saved) => ({ ...saved, answers, cloudflare }));
}

/** What the reporter of a run's rows writes to, and where the run starts. */
interface ReporterOptions {
  readonly print: (event: RunEvent) => void;
  /** Says a sentence to a person. */
  readonly say: (text: string) => void;
  /** How many rows an earlier run finished. */
  readonly start: number;
  /** The row whose start is printed already. */
  readonly started?: string;
}

/** Turns what the rows report into events: one start and one end for each row, and one wait for each approval. */
function createRowReporter({ print, say, start, started }: ReporterOptions): (event: RowEvent) => void {
  const ids = STEP_ROWS.map(({ id }): string => id);
  const begun = new Set(started === undefined ? [] : [started]);
  const begin = (step: string): void => {
    if (begun.has(step)) return;
    begun.add(step);
    print({ kind: 'step_started', step });
  };
  return (event) => {
    const { step } = event;
    if (event.kind !== 'waiting') {
      if (event.kind === 'step_started') return begin(step);
      const at = ids.indexOf(step);
      if (at >= start || begun.has(step)) {
        begin(step);
        print({ kind: 'step_done', step });
      }
      // A row looks at what is there before it reports a start, and that look can take minutes.
      if (at + 1 >= start && at + 1 < ids.length) begin(ids[at + 1]);
      return;
    }
    if (event.approvals === undefined) return say(event.sentence);
    const { until } = event;
    // The page's whole address holds the key that keeps other users of the computer out of it.
    const { origin: link } = new URL(event.link);
    for (const { waiting, sentence } of event.approvals) print({ kind: 'waiting', step, waiting, sentence, link, until });
  };
}

/** Says what the finished run made. */
function summarize({ root, plan, kinds, runner }: ApplyRun, opened: boolean): RunSummary {
  const { siteName, kind, theme, address, email, aiPosture } = plan.answers;
  const { deployToken: _, ...names } = plan.creates;
  const chosen = kinds.find(({ id }) => id === kind)?.themes.find(({ id }) => id === theme);
  return {
    ...names,
    siteName,
    folder: root,
    zone: plan.cloudflare.zoneName,
    addresses: [`https://${address}`],
    ownerEmail: email,
    posture: aiPosture,
    theme,
    themeDescription: chosen?.description ?? '',
    admin: `https://${address}/admin`,
    opened,
    credential: runner.source === 'token' ? 'token' : 'approval',
  };
}
