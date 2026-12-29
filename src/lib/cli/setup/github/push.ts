// cairn-cms: the site's first push, and the wait for the deploy it starts. The push is the one git command
// that carries a token. Any config git reads could send that token elsewhere or run a program beside it, and
// the site's folder has a config of its own. So the push runs from an empty repository made for it, which
// borrows only the site's objects, and no config file is read. The token travels in that one command's
// environment, never in an argument, an address, or a file.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { stripVTControlCharacters } from 'node:util';
import { CairnError } from '../../../diagnostics/error.js';
import { githubHeaders } from '../../../github/http.js';
import { childOutput, runChild } from '../../site/child.js';
import { createClient, type ProviderResponse } from '../http.js';
import { noteAttention } from '../run-file.js';
import type { Scrubber } from '../scrub.js';
import { runStepGit } from '../step.js';
import { isId, refuse, type GithubEndpoints } from './app.js';

/** How long the wait for the first deploy lasts. */
const WAIT_MS = 10 * 60_000;

/** The pause between two looks at the deploy. */
const PAUSE_MS = 10_000;

/** What the screen drops or shows at no width, other than line breaks and tabs. */
export const UNSEEN = /(?![\n\t])[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]/gu;

/** What the push needs. */
export interface PushOptions {
  /** The site's folder, whose repository holds the commit. */
  readonly root: string;
  /** The repository on GitHub, as `owner/name`. */
  readonly repository: string;
  readonly branch: string;
  /** An installation token for that repository. */
  readonly token: string;
  /** The origin git pushes to, such as `https://github.com`. */
  readonly remoteBase: string;
  readonly scrubber: Scrubber;
  /** The run's signal, which ends git. */
  readonly signal?: AbortSignal;
}

/** Reads the id of a branch's newest commit in the site's folder. */
export async function readHead(step: Parameters<typeof runStepGit>[0], branch: string): Promise<string> {
  return (await runStepGit(step, ['rev-parse', '--verify', `refs/heads/${branch}`])).trim();
}

/**
 * Pushes the site's branch to its repository, and sets `origin` to the repository's plain address. Pushing
 * a branch that GitHub already has changes nothing, and a push never overwrites a commit GitHub has.
 * @returns the id of the commit pushed
 * @throws CairnError `setup.step-failed` when git refuses, with the token taken out of what it printed. The
 *  reason the run's signal gives comes through as it is
 */
export async function pushSite(options: PushOptions): Promise<string> {
  const { root, repository, branch, token, remoteBase, scrubber, signal } = options;
  scrubber.add(token);
  const address = `${remoteBase}/${repository}.git`;
  const step = { root, step: 'push' };
  const commit = await readHead(step, branch);
  const scratch = await mkdtemp(join(tmpdir(), 'cairn-push-'));

  const runIsolated = async (args: readonly string[], env: Readonly<Record<string, string>> = {}): Promise<void> => {
    const result = await runChild('git', args, {
      cwd: scratch,
      signal,
      env: {
        GIT_DIR: scratch,
        GIT_CONFIG_GLOBAL: '/dev/null',
        GIT_CONFIG_NOSYSTEM: '1',
        GIT_TERMINAL_PROMPT: '0',
        // An empty name stops git from opening the program in `SSH_ASKPASS` when GitHub refuses the token.
        GIT_ASKPASS: '',
        // Git also reads sign-ins from `.netrc` in the home folder.
        HOME: scratch,
        // Git 2.31 doesn't know `GIT_CONFIG_GLOBAL`, and reads the user's config from here.
        XDG_CONFIG_HOME: scratch,
        // Git's HTTP library writes each connection's keys to the file this names.
        SSLKEYLOGFILE: '',
        ...env,
      },
    });
    if (result.code === 0) return;
    // GitHub's reply is in this text. An unseen character inside a token would hide it from the scrubber, and
    // the owner would still see the whole token.
    const text = stripVTControlCharacters(childOutput(result)).replace(UNSEEN, '');
    const output = scrubber.scrub(text);
    throw new CairnError('setup.step-failed', {
      message: `Setup couldn't push the site to ${repository} on GitHub. git ${args[0]} stopped with exit code ${result.code}${output && `:\n${output}`}`,
    });
  };

  try {
    // The empty template keeps the hooks a computer's git install adds out of the repository.
    await runIsolated(['init', '--quiet', '--bare', '--template=']);
    await runIsolated(['push', '--quiet', address, `${commit}:refs/heads/${branch}`], {
      GIT_OBJECT_DIRECTORY: join(root, '.git', 'objects'),
      GIT_CONFIG_COUNT: '4',
      GIT_CONFIG_KEY_0: `http.${remoteBase}/.extraheader`,
      GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${token}`).toString('base64')}`,
      // Git otherwise follows a redirect on its first request, and pushes wherever that leads.
      GIT_CONFIG_KEY_1: 'http.followRedirects',
      GIT_CONFIG_VALUE_1: 'false',
      // A connection silent for a minute ends. The program git starts for it holds the token, and outlives a
      // git that an abort ends.
      GIT_CONFIG_KEY_2: 'http.lowSpeedLimit',
      GIT_CONFIG_VALUE_2: '1',
      GIT_CONFIG_KEY_3: 'http.lowSpeedTime',
      GIT_CONFIG_VALUE_3: '60',
    });
  } catch (err) {
    throw signal?.aborted ? signal.reason : err;
  } finally {
    await rm(scratch, { recursive: true, force: true, maxRetries: 3 });
  }
  await runStepGit(step, ['config', '--local', '--replace-all', 'remote.origin.url', address]);
  await runStepGit(step, ['config', '--local', '--replace-all', 'remote.origin.fetch', '+refs/heads/*:refs/remotes/origin/*']);
  return commit;
}

/** Which commit to look for on GitHub, and what a look needs. */
export interface CommitOptions {
  /** The repository on GitHub, as `owner/name`. */
  readonly repository: string;
  /** The commit's id. */
  readonly commit: string;
  /** Gives a token that can read the repository's files and workflow runs. */
  readonly takeToken: () => Promise<string>;
  readonly endpoints: GithubEndpoints;
  readonly scrubber: Scrubber;
  readonly signal?: AbortSignal;
}

/** What the wait for the first deploy needs. */
export interface WorkflowOptions extends CommitOptions {
  /** The site's folder, which holds the run file. */
  readonly root: string;
  /** A clock in milliseconds. Only a test passes one. */
  readonly now?: () => number;
  /** Waits that many milliseconds. Only a test passes one. */
  readonly sleep?: (ms: number) => Promise<void>;
}

/** How the first deploy went, and GitHub's page about it. */
export interface WorkflowOutcome {
  readonly result: 'passed' | 'workflow-failed' | 'workflow-slow';
  readonly link: string;
}

/** A workflow run, as far as the wait reads it. */
interface WorkflowRun {
  readonly id: number;
  readonly status: unknown;
  readonly conclusion: unknown;
}

/** Takes the commit's runs out of GitHub's answer, or returns `undefined` for an answer that holds no list. */
function parseRuns(json: unknown, commit: string): WorkflowRun[] | undefined {
  const runs = (json as { workflow_runs?: unknown } | null | undefined)?.workflow_runs;
  if (!Array.isArray(runs)) return undefined;
  return runs.filter((run) => run?.head_sha === commit && isId(run.id));
}

/** Asks GitHub for something in the commit's repository. */
async function askAbout({ repository, takeToken, endpoints, scrubber, signal }: CommitOptions, path: string): Promise<ProviderResponse> {
  const token = await takeToken();
  scrubber.add(token);
  const request = createClient(endpoints.api, { scrub: scrubber.scrub, signal });
  return request('GET', `/repos/${repository}/${path}`, { headers: githubHeaders(token) });
}

/**
 * Whether a branch on GitHub holds a commit, as its newest or an earlier one.
 * @throws CairnError `setup.provider-refused` for an answer that doesn't say
 */
export async function isPushed(options: CommitOptions & { readonly branch: string }): Promise<boolean> {
  const { repository, commit, branch } = options;
  const answer = await askAbout(options, `compare/${commit}...${branch}`);
  // GitHub answers this way for a commit or a branch it doesn't have, and for an empty repository.
  if (answer.status === 404 || answer.status === 409) return false;
  const status = (answer.json as { status?: unknown } | null | undefined)?.status;
  if (answer.status !== 200 || typeof status !== 'string') throw refuse(`say whether ${repository} has your site's newest commit`, answer);
  return status === 'identical' || status === 'ahead';
}

/** Asks GitHub for a commit's runs. It returns none when GitHub is busy or out of reach. */
async function readRuns(options: CommitOptions): Promise<WorkflowRun[]> {
  const { repository, commit, signal } = options;
  try {
    const answer = await askAbout(options, `actions/runs?head_sha=${commit}`);
    const runs = answer.status === 200 ? parseRuns(answer.json, commit) : undefined;
    if (runs) return runs;
    // GitHub can be busy for a moment, and the next look asks again.
    if (answer.status === 429 || answer.status >= 500) return [];
    throw refuse(`show its first deploy of ${repository}`, answer);
  } catch (err) {
    signal?.throwIfAborted();
    if (err instanceof CairnError && err.conditionId === 'setup.provider-unreachable') return [];
    throw err;
  }
}

/** The page of a repository's workflow runs, or of one run. An address in GitHub's answer could lead anywhere. */
export const buildRunsUrl = ({ web }: GithubEndpoints, repository: string, run?: WorkflowRun): string =>
  `${web}/${repository}/actions${run ? `/runs/${run.id}` : ''}`;

/** Judges a commit's runs once every one has finished. */
function judge(runs: readonly WorkflowRun[], { endpoints, repository }: CommitOptions): WorkflowOutcome | undefined {
  if (runs.length === 0 || runs.some(({ status }) => status !== 'completed')) return undefined;
  const failed = runs.find(({ conclusion }) => conclusion !== 'success');
  return { result: failed ? 'workflow-failed' : 'passed', link: buildRunsUrl(endpoints, repository, failed ?? runs[0]) };
}

/**
 * Looks once at the workflow runs of a pushed commit, and notes nothing.
 * @returns how the deploy went, or nothing while no run has finished
 * @throws CairnError as `waitForWorkflow` does
 */
export async function checkWorkflow(options: CommitOptions): Promise<WorkflowOutcome | undefined> {
  return judge(await readRuns(options), options);
}

/**
 * Waits for GitHub to finish the workflow runs of the pushed commit. It looks every 10 seconds for 10
 * minutes. A run that failed or hasn't finished never stops setup, since the site is already live. It goes
 * into the run file's `attention` instead, in place of what an earlier wait left there.
 * @returns how the deploy went, with the address of the run, or of the repository's runs when there is none
 * @throws CairnError `setup.provider-refused` for an answer setup can't use. The reason the run's signal
 *  gives comes through as it is
 */
export async function waitForWorkflow(options: WorkflowOptions): Promise<WorkflowOutcome> {
  const { root, repository, endpoints, signal } = options;
  // An abort ends the pause early, and the next look then throws the signal's reason.
  const { now = () => performance.now(), sleep = (ms) => pause(ms, undefined, { signal }).catch(() => {}) } = options;
  const finish = async (outcome: WorkflowOutcome): Promise<WorkflowOutcome> => {
    await noteAttention(root, ['workflow-failed', 'workflow-slow'], outcome.result === 'passed' ? [] : [outcome.result]);
    return outcome;
  };

  const end = now() + WAIT_MS;
  for (;;) {
    signal?.throwIfAborted();
    const runs = await readRuns(options);
    const outcome = judge(runs, options);
    if (outcome) return finish(outcome);
    if (now() >= end) {
      const unfinished = runs.find(({ status }) => status !== 'completed');
      return finish({ result: 'workflow-slow', link: buildRunsUrl(endpoints, repository, unfinished) });
    }
    await sleep(PAUSE_MS);
  }
}
