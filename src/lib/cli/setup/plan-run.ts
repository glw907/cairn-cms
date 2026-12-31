// cairn-cms: `cairn new --plan`. It signs the owner in to Cloudflare, puts the answers through the checks the
// screens run, and writes the plan file. It creates nothing on Cloudflare and never reaches GitHub.
import { CairnError } from '../../diagnostics/error.js';
import { API_TOKENS_SWITCH, STOPPED_CODE } from '../term/index.js';
import { isOnDomain } from './address.js';
import type { KindChoice } from './choices.js';
import { checkAddress, checkNames, type Domain } from './cloudflare/resources.js';
import type { CfCallOptions, CfRunner } from './cloudflare/run.js';
import {
  canCreateTokens,
  findSession,
  hasProfile,
  listAccountDomains,
  readSession,
  requireAccounts,
  startSignIn,
  type CfSession,
} from './cloudflare/session.js';
import { createEventPrinter, type EventStreams, type RunEvent } from './events.js';
import { describePlanFailure } from './failures.js';
import { makePrivateDir } from './key-file.js';
import { deriveNames } from './names.js';
import type { CheckedPlan } from './plan-file.js';
import { makePlan } from './plan.js';
import { readRunFile, type SetupAnswers } from './run-file.js';
import { cleanText, dropUnseen, type Scrubber } from './scrub.js';
import { createServices, type LiveEndpoints, type Services } from './services.js';
import { refuseOverSsh } from './ssh.js';
import { checkNewFolder, placeFile, WORK_DIR } from './write-files.js';

/** The plan file, from the site's folder. */
const PLAN_PATH = `${WORK_DIR}/plan.json`;

/** How many codes one run asks Cloudflare for. Each lasts as long as Cloudflare says. */
const CODES = 3;

/** What one run of `--plan` reads. */
export interface PlanOptions {
  /** The site's folder, as an absolute path. */
  readonly root: string;
  readonly streams: EventStreams;
  readonly env: NodeJS.ProcessEnv;
  readonly answers: SetupAnswers;
  /** The Cloudflare account to use. A sign-in that sees only one needs none. */
  readonly accountId?: string;
  /** The kinds of site the answers were chosen from. */
  readonly kinds: readonly KindChoice[];
  /** The engine's version. */
  readonly engine: string;
  /** Where the services are. Only a test gives one. */
  readonly endpoints?: LiveEndpoints;
  /** Stops the run. */
  readonly signal?: AbortSignal;
}

/** How a plan ended. */
export interface PlanEnd {
  /** 0 for a plan that was written, 1 for a failure the last event explains, 2 for a refused command, 130 for a stop. */
  readonly exitCode: number;
  /** What is wrong with the command, for a refused one. No event says it. */
  readonly usage?: string;
}

/** What a sign-in that prints events reads. */
interface SignInRun extends Pick<PlanOptions, 'root' | 'signal'>, Pick<Services, 'opener'> {
  readonly print: (event: RunEvent) => void;
  /** The step that waits for the owner's approval. */
  readonly step: string;
}

/** What every part of one plan shares. */
interface PlanRun extends Omit<PlanOptions, 'endpoints' | 'streams'>, Services {
  readonly print: (event: RunEvent) => void;
}

/** Checks the answers against the owner's Cloudflare account and writes `.cairn/plan.json`. */
export async function runPlan({ endpoints, streams, ...options }: PlanOptions): Promise<PlanEnd> {
  const { root, env, signal } = options;
  const services = createServices(root, env, endpoints);
  const { scrubber, opener, createRunner } = services;
  const print = createEventPrinter(streams, scrubber);
  const run: PlanRun = { ...options, ...services, print };
  const runner = createRunner();
  let step = 'check';
  const start = (next: string): void => {
    step = next;
    print({ kind: 'step_started', step });
  };
  try {
    // A supplied token opens no page, so it matters less which computer this is.
    if (runner.source === 'profile') refuseOverSsh(env);
    if ((await readRunFile(root)).answers !== undefined) {
      const usage = 'Setup has already started in this folder. To continue that run, use `npx cairn new` in a terminal, or `npx cairn new --apply` with the plan it started from. To plan another site, use a new folder.';
      return { exitCode: 2, usage };
    }
    // The answers go into the plan file and to Cloudflare, so the supplied token pasted into one stops here.
    if (holdsSecret(scrubber, options.answers)) {
      return { exitCode: 2, usage: 'An answer has part of the token from CAIRN_CF_SETUP_TOKEN in it. Setup saves the answers, so leave the token out of them.' };
    }
    await checkNewFolder(root);

    start('sign-in');
    const { accounts } = requireAccounts((await findSession(runner, { cwd: root, signal })) ?? (await signIn({ ...run, step }, runner)));
    print({ kind: 'step_done', step });
    const account = chooseAccount(accounts, options.accountId);
    if (account === undefined) return { exitCode: 2, usage: cleanText(scrubber, listAccounts(accounts, options.accountId)) };

    start('check');
    const plan = await checkPlan(run, account);
    await makePrivateDir(root);
    signal?.throwIfAborted();
    await placeFile(root, PLAN_PATH, `${JSON.stringify(plan, null, 2)}\n`);
    print({ kind: 'step_done', step });
    print({ kind: 'planned', path: PLAN_PATH, review: plan.review, sentence: 'The plan is ready. Setup has created nothing.' });
    return { exitCode: 0 };
  } catch (err) {
    if (signal?.aborted) return { exitCode: STOPPED_CODE };
    // A sign-in can be there however the run failed, and the owner is told how to end it.
    const signedIn = runner.source === 'profile' && (await hasProfile(runner, { cwd: root }).catch(() => false));
    print({ kind: 'step_failed', step, failure: describePlanFailure(err, { signedIn, scrubber }) });
    return { exitCode: 1 };
  } finally {
    await opener.close();
  }
}

/**
 * Has the owner sign in, with a new code for each one that ran out or was approved without the API token switch.
 * @throws CairnError `setup.approval-timed-out` when the last code ran out, and `setup.sign-in-failed` when its
 *   approval left the switch off
 */
export async function signIn({ root, signal, opener, print, step }: SignInRun, runner: CfRunner): Promise<CfSession> {
  const call: CfCallOptions = { cwd: root, signal };
  let isExpired = false;
  for (let asked = 0; asked < CODES; asked += 1) {
    const { link, code, deadline, outcome } = await startSignIn(runner, call);
    opener.open(link);
    print({
      kind: 'waiting',
      step,
      waiting: 'approve-cloudflare',
      sentence: `Sign in to Cloudflare in the page that opened, check that the code is ${code}, turn on ${API_TOKENS_SWITCH}, and approve. If no page opened, go to ${link}.`,
      link,
      until: deadline,
      code,
    });
    isExpired = (await outcome) === 'expired';
    const session = isExpired ? undefined : await readSession(runner, call);
    if (session !== undefined && canCreateTokens(session)) return session;
  }
  if (isExpired) throw new CairnError('setup.approval-timed-out', { message: `Nobody approved the Cloudflare sign-in before ${CODES} codes ran out` });
  const message = `This sign-in can't create API tokens. Before you approve, turn on ${API_TOKENS_SWITCH}`;
  throw new CairnError('setup.sign-in-failed', { message });
}

/** Tells whether an answer has part of a secret in it, even one split by characters no one can see. */
export function holdsSecret(scrubber: Scrubber, { themeOptions, ...answers }: SetupAnswers): boolean {
  const texts = [...Object.values(answers), ...Object.values(themeOptions)].map(dropUnseen);
  return texts.some((text) => scrubber.scrub(text) !== text);
}

/** Finds the account that was named, or the only one when none was. */
function chooseAccount(accounts: CfSession['accounts'], accountId?: string): CfSession['accounts'][number] | undefined {
  if (accountId === undefined) return accounts.length === 1 ? accounts[0] : undefined;
  return accounts.find(({ id }) => id === accountId);
}

/** Says which accounts `--account` can name. */
function listAccounts(accounts: CfSession['accounts'], accountId?: string): string {
  const problem = accountId === undefined ? 'This sign-in can use more than one Cloudflare account.' : "This sign-in can't use the account that --account names.";
  return [`${problem} Name one with --account:`, ...accounts.map(({ id, name }) => `  ${id}  ${name}`)].join('\n');
}

/** Runs the checks of the address and the names, and makes the plan they allow. */
export async function checkPlan(
  run: Omit<PlanOptions, 'endpoints' | 'streams' | 'env' | 'accountId'> & Pick<Services, 'scrubber' | 'createRunner'>,
  account: CfSession['accounts'][number],
): Promise<CheckedPlan> {
  const { root, signal, scrubber, answers, kinds, engine } = run;
  const call: CfCallOptions = { cwd: root, signal };
  const runner = run.createRunner(account.id);
  const domain = findDomain(await listAccountDomains(runner, account.id, call), answers.address);
  const address = await checkAddress(runner, domain, answers.address, call);
  await checkNames(runner, deriveNames(answers.siteName), call);
  // The name only helps a person know the account. Cloudflare sent it, and the plan is a file.
  const cloudflare = { accountId: account.id, accountName: cleanText(scrubber, account.name), ...domain };
  const plan = makePlan({
    answers: { ...answers, address },
    kinds,
    engine,
    folder: root,
    hasToken: runner.source === 'token',
    cloudflare,
  });
  return { ...plan, cloudflare };
}

/**
 * Finds the domain an address is on. The longest wins, since one domain can be a name under another.
 * @throws CairnError `setup.inputs-invalid` when the account has no domain that holds it
 */
function findDomain(domains: readonly Domain[], address: string): Domain {
  const [found] = domains.filter(({ zoneName }) => isOnDomain(address, zoneName)).sort((a, b) => b.zoneName.length - a.zoneName.length);
  if (found !== undefined) return found;
  const names = domains.map(({ zoneName }) => zoneName).join(', ');
  throw new CairnError('setup.inputs-invalid', { message: `${address} isn't on an active domain in this Cloudflare account. Its domains: ${names}` });
}
