// cairn-cms: the steps that set up the owner's Cloudflare and GitHub accounts before the site is made: the
// database, the bucket, email, the GitHub App, and its install. Each step asks the provider what exists, so
// a stopped run goes on with what it made. What they learn completes setup's inputs, which are saved last.
import { CairnError } from '../../diagnostics/error.js';
import { resolveInstalledVersion } from '../../guidance/install.js';
import { bucket, database, emailSending, type EmailTarget } from './cloudflare/resources.js';
import type { CfCallOptions } from './cloudflare/run.js';
import { buildAuthor, createApp, readApp } from './github/app.js';
import { hasInstall, installApp, type InstallOptions } from './github/install.js';
import { APPROVAL_MS, startLocalServer, type LocalServer } from './github/server.js';
import { readAppKey } from './key-file.js';
import { deriveNames } from './names.js';
import { readRunFile, updateRunFile, type RunFile } from './run-file.js';
import { saveInputs, type SetupInputs } from './state.js';
import { runSteps, type LiveContext, type SetupStep, type StepsOptions } from './step.js';

type LiveStep = SetupStep<LiveContext>;

/** Gives the server the two GitHub steps share, and starts it on the first call. */
type GetServer = (siteName: string) => Promise<LocalServer>;

/**
 * Returns a value an earlier part of the run learned.
 * @throws CairnError `setup.inputs-invalid`, naming the value, when the run file doesn't hold it
 */
function requireLearned<T>(value: T | undefined, name: string): T {
  if (value === undefined) {
    throw new CairnError('setup.inputs-invalid', { message: `Setup's run file has no ${name}, which setup needs to go on` });
  }
  return value;
}

/** Reads what the owner settled on in Review. */
async function readAnswers(root: string): Promise<NonNullable<RunFile['answers']>> {
  return requireLearned((await readRunFile(root)).answers, 'answers');
}

const buildCall = ({ root, signal }: LiveContext): CfCallOptions => ({ cwd: root, signal });

const databaseStep: LiveStep = {
  id: 'database',
  async done(context) {
    const { answers, cloudflare } = await readRunFile(context.root);
    const name = deriveNames(requireLearned(answers, 'answers').siteName).database;
    const id = await database.done(context.cf, name, buildCall(context));
    return id !== undefined && id === cloudflare?.databaseId;
  },
  async run(context) {
    const { cf, root } = context;
    const name = deriveNames((await readAnswers(root)).siteName).database;
    const call = buildCall(context);
    // A run that stopped before it recorded the id left the database behind.
    const databaseId = (await database.done(cf, name, call)) ?? (await database.create(cf, name, call));
    await updateRunFile(root, (run) => ({ ...run, cloudflare: { ...run.cloudflare, databaseId } }));
  },
};

const readBucketName = async (root: string): Promise<string> => deriveNames((await readAnswers(root)).siteName).bucket;

const bucketStep: LiveStep = {
  id: 'bucket',
  done: async (context) => bucket.done(context.cf, await readBucketName(context.root), buildCall(context)),
  run: async (context) => bucket.create(context.cf, await readBucketName(context.root), buildCall(context)),
};

async function readEmailTarget(root: string): Promise<EmailTarget> {
  const { answers, cloudflare } = await readRunFile(root);
  return {
    zoneId: requireLearned(cloudflare?.zoneId, 'cloudflare.zoneId'),
    address: requireLearned(answers, 'answers').address,
  };
}

const emailStep: LiveStep = {
  id: 'email',
  done: async (context) => emailSending.done(context.cf, await readEmailTarget(context.root), buildCall(context)),
  run: async (context) => emailSending.create(context.cf, await readEmailTarget(context.root), buildCall(context)),
};

function createAppStep(getServer: GetServer): LiveStep {
  return {
    id: 'app',
    // An app whose key is gone isn't done, and `createApp` then says so.
    done: async ({ root }) => (await readApp(root)) !== undefined && (await readAppKey(root)) !== undefined,
    async run(context) {
      const { root, endpoints, scrubber, signal, report } = context;
      const { siteName, address } = await readAnswers(root);
      const server = await getServer(siteName);
      const open = (link: string) => {
        const sentence = `Waiting for you in the browser. If no page opened, go to ${link}.`;
        report({ kind: 'waiting', sentence, link, until: new Date(Date.now() + APPROVAL_MS) });
        context.open(link);
      };
      await createApp({ root, siteName, siteOrigin: `https://${address}`, endpoints, server, scrubber, open, signal });
    },
  };
}

async function readInstallOptions({ root, endpoints, scrubber, signal }: LiveContext): Promise<InstallOptions> {
  const { siteName } = await readAnswers(root);
  return { root, siteName, app: requireLearned(await readApp(root), 'github.appId'), endpoints, scrubber, signal };
}

function createInstallStep(getServer: GetServer): LiveStep {
  return {
    id: 'app-install',
    done: async (context) => hasInstall(await readInstallOptions(context)),
    async run(context) {
      const { report, open } = context;
      const options = await readInstallOptions(context);
      const server = await getServer(options.siteName);
      const sentence = `Waiting for you to install the app on ${deriveNames(options.siteName).repository} only.`;
      await installApp({
        ...options,
        server,
        open,
        onWait: (until) => report({ kind: 'waiting', sentence, link: server.address, until: new Date(until) }),
        onNotice: (line) => report({ kind: 'notice', line }),
      });
    },
  };
}

/**
 * Builds setup's inputs from what the run learned.
 * @param run - the run file, after the install check
 * @param engine - the engine version the site's record names
 * @throws CairnError `setup.inputs-invalid`, naming the first value the run file lacks
 */
export function buildInputs(run: RunFile, engine: string): SetupInputs {
  const { answers, cloudflare, github } = run;
  const { siteName, kind, theme, themeOptions, aiPosture, address } = requireLearned(answers, 'answers');
  const { worker, database: databaseName, bucket: mediaBucket } = deriveNames(siteName);
  const ownerId = requireLearned(github?.ownerId, 'github.ownerId');
  const ownerLogin = requireLearned(github?.ownerLogin, 'github.ownerLogin');
  return {
    siteName,
    record: {
      kind,
      features: [],
      theme,
      themeOptions,
      aiPosture,
      scaffold: { engine },
      deploy: {
        publicOrigin: `https://${address}`,
        emailFrom: `no-reply@${address}`,
        github: {
          owner: ownerLogin,
          repo: requireLearned(github?.repositoryName, 'github.repositoryName'),
          branch: 'main',
          appId: String(requireLearned(github?.appId, 'github.appId')),
          installationId: String(requireLearned(github?.installationId, 'github.installationId')),
        },
      },
    },
    author: buildAuthor({ ownerId, ownerLogin }),
    resources: {
      workerName: worker,
      authDatabase: { name: databaseName, id: requireLearned(cloudflare?.databaseId, 'cloudflare.databaseId') },
      mediaBucket,
      accountId: requireLearned(cloudflare?.accountId, 'cloudflare.accountId'),
    },
  };
}

/** Saves setup's inputs, which stay as they are when an earlier run saved them. */
async function saveLearnedInputs(root: string): Promise<void> {
  const { record } = await saveInputs(root, {});
  // A newer engine can finish the site, and the record keeps the version that started it.
  const engine = record?.scaffold.engine ?? resolveInstalledVersion();
  await saveInputs(root, buildInputs(await readRunFile(root), engine));
}

/**
 * Sets up the owner's accounts, or goes on where a stopped run left off, and then saves setup's inputs for
 * `runSetup`. The run file already holds the answers, the account, and the domain.
 * @param context - what the steps read. Its signal stops the run
 * @param onStep - called as each step starts and finishes
 * @throws the signal's reason when it stopped the run, or a CairnError: `setup.inputs-invalid` when the run
 *  file lacks a value or a saved input has changed, or the error of the step that failed
 */
export async function runAccountSteps(context: Omit<LiveContext, 'step'>, onStep?: StepsOptions['onStep']): Promise<void> {
  const { root, scrubber, signal } = context;
  let server: LocalServer | undefined;
  // A run that goes on from an earlier one can start at the install, so either step may be the first.
  const getServer: GetServer = async (siteName) => (server ??= await startLocalServer({ siteName, scrub: scrubber.scrub, signal }));
  const steps = [databaseStep, bucketStep, emailStep, createAppStep(getServer), createInstallStep(getServer)];
  try {
    await runSteps(steps, context, { signal, onStep });
  } finally {
    // The install closes the server itself. A failure before it would leave the port open.
    await server?.close();
  }
  await saveLearnedInputs(root);
}
