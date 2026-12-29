// cairn-cms: the steps that put a finished site live: its build, its database, its first deploy, its address,
// the deploy that GitHub takes over, and the owner's way in. The first deploy runs from the owner's computer
// before the push, so the site is live even when GitHub's own deploy fails. The last step deletes what gave
// setup its access.
import { build, deploy, migrate } from './cloudflare/deploy.js';
import { hasUnusedSignIn, seedOwner, sendFirstMail } from './cloudflare/seed.js';
import { hasProfile, signOut } from './cloudflare/session.js';
import { createDeployToken, deleteDeployTokens, hasDeployToken } from './cloudflare/token.js';
import { requireApp, type GithubEndpoints } from './github/app.js';
import { createInstallationToken } from './github/install.js';
import { buildRunsUrl, checkWorkflow, isPushed, pushSite, readHead, waitForWorkflow, type CommitOptions } from './github/push.js';
import { storeSecret } from './github/secret.js';
import { createClient } from './http.js';
import { tryHttps, waitForHttps, type HttpsTryOptions } from './https-wait.js';
import { deleteAppKey, hasAppKey } from './key-file.js';
import { deriveNames, SITE_BRANCH } from './names.js';
import { noteAttention, readRunFile, requireLearned, updateRunFile, type AttentionId, type RunFile } from './run-file.js';
import { buildCall, runSteps, type LiveContext, type SetupStep, type StepsOptions } from './step.js';

/** The secret the site's workflow signs in to Cloudflare with. */
const SECRET_NAME = 'CLOUDFLARE_API_TOKEN';

/** Where the steps find each service beyond Cloudflare's own. Only an argument points them at a stand-in. */
export interface DeployEndpoints extends GithubEndpoints, Pick<HttpsTryOptions, 'lookupUrl' | 'testServer'> {
  /** The address the push goes to, without the repository's name. */
  readonly remoteBase: string;
}

/** What the deploy steps read. */
export interface DeployContext extends LiveContext {
  readonly endpoints: DeployEndpoints;
}

/** What the finished screen shows that no file keeps. */
export interface DeployOutcome {
  /** The owner's link, which works once. Absent when a sign-in from an earlier run still works. */
  readonly signInLink?: string;
  /** GitHub's page about its first deploy, or about all of the repository's workflow runs. */
  readonly workflowLink: string;
}

type DeployStep = SetupStep<DeployContext>;

/** The site's repository, and the way to a token for it. */
type Remote = Pick<CommitOptions, 'repository' | 'takeToken'>;

/** The site's host, its database, and the address the owner signs in with. */
interface Site {
  readonly host: string;
  readonly databaseId: string;
  readonly email: string;
}

const buildTry = ({ endpoints, signal }: DeployContext): HttpsTryOptions => ({
  lookupUrl: endpoints.lookupUrl,
  testServer: endpoints.testServer,
  signal: signal ?? new AbortController().signal,
});

/**
 * Whether an earlier run already got past the push and GitHub's first deploy. Once the key file is deleted,
 * nothing here can ask GitHub, and the sign-in is written only after both.
 */
export async function isPastGithub(root: string): Promise<boolean> {
  return (await readRunFile(root)).signIn !== undefined && !(await hasAppKey(root));
}

/** Names the site's newest commit on GitHub. */
async function findCommit(context: DeployContext, remote: Remote): Promise<CommitOptions> {
  const { endpoints, scrubber, signal } = context;
  return { ...remote, commit: await readHead(context, SITE_BRANCH), endpoints, scrubber, signal };
}

const buildStep: DeployStep = {
  id: 'build',
  done: (context) => build.done(context),
  run: (context) => build.run(context.cf, buildCall(context)),
};

function createMigrateStep(databaseId: string): DeployStep {
  return {
    id: 'migrate',
    done: (context) => migrate.done(context.cf, databaseId, buildCall(context)),
    run: (context) => migrate.run(context.cf, databaseId, buildCall(context)),
  };
}

function createFirstDeployStep(worker: string): DeployStep {
  return {
    id: 'deploy',
    done: (context) => deploy.done(context.cf, worker, buildCall(context)),
    run: (context) => deploy.run(context.cf, context.scrubber, buildCall(context)),
  };
}

function createHttpsStep(host: string): DeployStep {
  return {
    id: 'https',
    done: (context) => tryHttps(host, buildTry(context)),
    async run(context) {
      const wait = (rest: string): void => context.report({ kind: 'waiting', sentence: `Waiting for ${host} to answer. ${rest}` });
      wait('This can take a few minutes.');
      const onFallback = (): void => wait("Setup can't reach its lookup service, so this can take up to 30 minutes longer.");
      await waitForHttps(host, { ...buildTry(context), onFallback });
    },
  };
}

/**
 * Creates the token GitHub deploys with and stores it as the repository's secret. Both happen in one step,
 * since Cloudflare shows the value once and setup writes it nowhere else.
 */
function createDeployTokenStep(name: string, accountId: string, { repository, takeToken }: Remote): DeployStep {
  return {
    id: 'deploy-token',
    async done(context) {
      const { deployToken } = await readRunFile(context.root);
      return deployToken?.id !== undefined && deployToken.stored && hasDeployToken(context.cf, deployToken.id, buildCall(context));
    },
    async run(context) {
      const { root, cf, endpoints, scrubber, signal } = context;
      const call = buildCall(context);
      const record = (deployToken: RunFile['deployToken']) => updateRunFile(root, (run) => ({ ...run, deployToken }));
      // GitHub can refuse this one, so it comes before anything is made at Cloudflare.
      const token = await takeToken();
      // A token whose value is lost is of no use, so any that an earlier run made goes first.
      await deleteDeployTokens(cf, { id: (await readRunFile(root)).deployToken?.id, name }, call);
      // A stop or a lost answer can hide a token that Cloudflare made, so the run file names it beforehand.
      await record({ stored: false });
      const { id, value } = await createDeployToken(cf, { name, accountId, scrubber }, call);
      await record({ id, stored: false });
      const client = createClient(endpoints.api, { scrub: scrubber.scrub, signal });
      await storeSecret(client, { repository, name: SECRET_NAME, value, token });
      await record({ id, stored: true });
    },
  };
}

function createPushStep(remote: Remote): DeployStep {
  return {
    id: 'push',
    done: async (context) => (await isPastGithub(context.root)) || isPushed({ ...(await findCommit(context, remote)), branch: SITE_BRANCH }),
    async run({ root, endpoints, scrubber, signal }) {
      const token = await remote.takeToken();
      const { remoteBase } = endpoints;
      await pushSite({ root, repository: remote.repository, branch: SITE_BRANCH, token, remoteBase, scrubber, signal });
    },
  };
}

function createWorkflowStep(remote: Remote, onLink: (link: string) => void): DeployStep {
  return {
    id: 'workflow',
    async done(context) {
      if (await isPastGithub(context.root)) return true;
      const outcome = await checkWorkflow(await findCommit(context, remote));
      if (outcome === undefined) return false;
      onLink(outcome.link);
      // The step isn't done while the run file says something else of the deploy than GitHub does.
      const { attention = [] } = await readRunFile(context.root);
      const isNotedFailed = attention.includes('workflow-failed');
      return isNotedFailed === (outcome.result === 'workflow-failed') && !attention.includes('workflow-slow');
    },
    async run(context) {
      context.report({ kind: 'waiting', sentence: 'Waiting for GitHub to finish its first deploy.' });
      const { link } = await waitForWorkflow({ ...(await findCommit(context, remote)), root: context.root });
      onLink(link);
    },
  };
}

function createOwnerStep({ host, databaseId, email }: Site, onLink: (link: string) => void): DeployStep {
  return {
    id: 'owner',
    async done(context) {
      const expiresAt = (await readRunFile(context.root)).signIn?.expiresAt ?? 0;
      return expiresAt > Date.now() && hasUnusedSignIn(context.cf, { databaseId, email, expiresAt }, buildCall(context));
    },
    async run(context) {
      const { root, cf, scrubber, report, open } = context;
      const call = buildCall(context);
      const { signIn, attention = [] } = await readRunFile(root);
      const { link, expiresAt } = await seedOwner(cf, { host, email, databaseId, scrubber }, call);
      onLink(link);
      open(link);
      // A run that only renews the sign-in doesn't send the mail again.
      if (signIn === undefined || attention.includes('mail-refused')) {
        report({ kind: 'waiting', sentence: `Waiting for Cloudflare to accept mail from ${host}.` });
        await sendFirstMail(cf, { host, email }, call);
      }
      await updateRunFile(root, (run) => ({ ...run, signIn: { expiresAt } }));
    },
  };
}

/** Whether nothing is left to sign out of. A run with a supplied token never signed in. */
const isSignedOut = async (context: LiveContext): Promise<boolean> =>
  context.cf.source === 'token' || !(await hasProfile(context.cf, buildCall(context)));

/** What the last step can fail to do. */
const LEFT_OPEN: readonly AttentionId[] = ['key-file-kept', 'sign-out-failed'];

/** Deletes the key file and signs out. The site is live by now, so a failure is noted and never thrown. */
const cleanupStep: DeployStep = {
  id: 'cleanup',
  async done(context) {
    const { attention = [] } = await readRunFile(context.root);
    if (attention.some((id) => LEFT_OPEN.includes(id)) || (await hasAppKey(context.root))) return false;
    return isSignedOut(context);
  },
  async run(context) {
    const { root, cf, signal } = context;
    const left: AttentionId[] = [];
    try {
      await deleteAppKey(root);
    } catch {
      left.push('key-file-kept');
    }
    try {
      await signOut(cf, buildCall(context));
    } catch {
      signal?.throwIfAborted();
      // Deleting a sign-in that is already gone can fail too.
      if (!(await isSignedOut(context).catch(() => false))) left.push('sign-out-failed');
    }
    signal?.throwIfAborted();
    // A run with a supplied token can't tell whether an earlier run's sign-in is gone, so that note stays.
    await noteAttention(root, cf.source === 'token' ? ['key-file-kept'] : LEFT_OPEN, left);
  },
};

/**
 * Puts the site live, or goes on where a stopped run left off. The run file already holds what the account
 * steps learned, and the folder holds the committed site.
 * @param context - what the steps read. Its signal stops the run
 * @param onStep - called as each step starts and finishes
 * @returns the links the finished screen shows
 * @throws the signal's reason when it stopped the run, or a CairnError: `setup.state-unreadable` when the run
 *  file lacks a value, or the error of the step that failed
 */
export async function runDeploySteps(context: Omit<DeployContext, 'step'>, onStep?: StepsOptions['onStep']): Promise<DeployOutcome> {
  const { root, endpoints, scrubber, signal } = context;
  const { answers, cloudflare, github } = await readRunFile(root);
  // Checked before the first step, so a run that can't finish changes nothing.
  const { siteName, address: host, email } = requireLearned(answers, 'answers');
  const accountId = requireLearned(cloudflare?.accountId, 'cloudflare.accountId');
  const databaseId = requireLearned(cloudflare?.databaseId, 'cloudflare.databaseId');
  const app = await requireApp(root);
  const install = {
    installationId: requireLearned(github?.installationId, 'github.installationId'),
    repositoryId: requireLearned(github?.repositoryId, 'github.repositoryId'),
    repositoryName: requireLearned(github?.repositoryName, 'github.repositoryName'),
  };
  const names = deriveNames(siteName);
  const remote: Remote = {
    repository: `${app.ownerLogin}/${install.repositoryName}`,
    takeToken: createInstallationToken({ root, siteName, app, endpoints, scrubber, signal }, install),
  };

  let signInLink: string | undefined;
  let workflowLink = buildRunsUrl(endpoints, remote.repository);
  const steps: DeployStep[] = [
    buildStep,
    createMigrateStep(databaseId),
    createFirstDeployStep(names.worker),
    createHttpsStep(host),
    createDeployTokenStep(names.deployToken, accountId, remote),
    createPushStep(remote),
    createWorkflowStep(remote, (link) => {
      workflowLink = link;
    }),
    createOwnerStep({ host, databaseId, email }, (link) => {
      signInLink = link;
    }),
    cleanupStep,
  ];
  await runSteps(steps, context, { signal, onStep });
  return { signInLink, workflowLink };
}
