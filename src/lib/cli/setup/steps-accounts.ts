// cairn-cms: the steps that set up the owner's Cloudflare and GitHub accounts before the site is made: the
// database, the bucket, email, the GitHub App, and its install. Each step asks the provider what exists, so
// a stopped run goes on with what it made. What they learn completes setup's inputs, which are saved last.
import { isDeepStrictEqual } from 'node:util';
import { CairnError } from '../../diagnostics/error.js';
import { resolveInstalledVersion } from '../../guidance/install.js';
import { bucket, database, emailSending, type EmailTarget } from './cloudflare/resources.js';
import { buildAuthor, createApp, readApp, requireApp, type GithubApp } from './github/app.js';
import { hasInstall, installApp, type InstallOptions } from './github/install.js';
import { APPROVAL_MS, startLocalServer, type LocalServer } from './github/server.js';
import { readAppKey } from './key-file.js';
import { deriveNames, SITE_BRANCH } from './names.js';
import { readRunFile, requireLearned, updateRunFile, type RunFile, type SetupAnswers } from './run-file.js';
import { saveInputs, type SetupInputs } from './state.js';
import { buildCall, runSteps, type Approval, type LiveContext, type SetupStep, type StepsOptions } from './step.js';
import { hasSiteFiles } from './write-files.js';

type LiveStep = SetupStep<LiveContext>;

/** Gives the server the two GitHub steps share, and starts it on the first call. */
type GetServer = () => Promise<LocalServer>;

function createDatabaseStep(name: string): LiveStep {
  return {
    id: 'database',
    async done(context) {
      const id = await database.done(context.cf, name, buildCall(context));
      return id !== undefined && id === (await readRunFile(context.root)).cloudflare?.databaseId;
    },
    async run(context) {
      const { cf, root } = context;
      const call = buildCall(context);
      // A run that stopped before it recorded the id left the database behind.
      const create = async (): Promise<string> => {
        await updateRunFile(root, (run) => ({ ...run, cloudflare: { ...run.cloudflare, databaseStarted: true } }));
        return database.create(cf, name, call);
      };
      const databaseId = (await database.done(cf, name, call)) ?? (await create());
      await updateRunFile(root, (run) => ({ ...run, cloudflare: { ...run.cloudflare, databaseId } }));
    },
  };
}

function createBucketStep(name: string): LiveStep {
  return {
    id: 'bucket',
    done: (context) => bucket.done(context.cf, name, buildCall(context)),
    run: (context) => bucket.create(context.cf, name, buildCall(context)),
  };
}

function createEmailStep(target: EmailTarget): LiveStep {
  return {
    id: 'email',
    done: (context) => emailSending.done(context.cf, target, buildCall(context)),
    run: (context) => emailSending.create(context.cf, target, buildCall(context)),
  };
}

function createAppStep({ siteName, address }: SetupAnswers, getServer: GetServer): LiveStep {
  return {
    id: 'app',
    // An app whose key is gone isn't done, and `createApp` then says so.
    done: async ({ root }) => (await readApp(root)) !== undefined && (await readAppKey(root)) !== undefined,
    async run(context) {
      const { root, endpoints, scrubber, signal, report } = context;
      const server = await getServer();
      const { repository, app } = deriveNames(siteName);
      const approvals: Approval[] = [
        {
          waiting: 'approve-create-repository',
          sentence: `On the page that opened, make the empty repository ${repository}. If no page opened, go to ${server.origin}.`,
        },
        { waiting: 'approve-create-app', sentence: `On the same page, create the GitHub app ${app}.` },
      ];
      const open = (link: string) => {
        const sentence = `Waiting for you in the browser. If no page opened, go to ${link}.`;
        report({ kind: 'waiting', sentence, link, until: new Date(Date.now() + APPROVAL_MS), approvals });
        context.open(link);
      };
      await createApp({ root, siteName, siteOrigin: `https://${address}`, endpoints, server, scrubber, open, signal });
    },
  };
}

function createInstallStep({ siteName }: SetupAnswers, getServer: GetServer): LiveStep {
  const readOptions = async ({ root, endpoints, scrubber, signal }: LiveContext): Promise<InstallOptions> => ({
    root,
    siteName,
    app: await requireApp(root),
    endpoints,
    scrubber,
    signal,
  });
  return {
    id: 'app-install',
    done: async (context) => hasInstall(await readOptions(context)),
    async run(context) {
      const { report, open } = context;
      const options = await readOptions(context);
      const server = await getServer();
      const { repository } = deriveNames(siteName);
      const sentence = `Waiting for you to install the app on ${repository} only.`;
      const approvals: Approval[] = [{ waiting: 'approve-install-repo', sentence: `Install the app on ${repository} only.` }];
      await installApp({
        ...options,
        server,
        open,
        onWait: (until) => report({ kind: 'waiting', sentence, link: server.address, until: new Date(until), approvals }),
        onNotice: (line) => report({ kind: 'notice', line }),
      });
    },
  };
}

/** Builds setup's inputs from what the run learned. The site's record names the engine version. */
function buildInputs(answers: SetupAnswers, { cloudflare, github }: RunFile, app: GithubApp, engine: string): SetupInputs {
  const { siteName, kind, theme, themeOptions, aiPosture, address } = answers;
  const { worker, database: databaseName, bucket: mediaBucket } = deriveNames(siteName);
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
          owner: app.ownerLogin,
          repo: requireLearned(github?.repositoryName, 'github.repositoryName'),
          branch: SITE_BRANCH,
          appId: String(app.appId),
          installationId: String(requireLearned(github?.installationId, 'github.installationId')),
        },
      },
    },
    author: buildAuthor(app),
    resources: {
      workerName: worker,
      authDatabase: { name: databaseName, id: requireLearned(cloudflare?.databaseId, 'cloudflare.databaseId') },
      mediaBucket,
      accountId: requireLearned(cloudflare?.accountId, 'cloudflare.accountId'),
    },
  };
}

/**
 * Builds the refusal for site files that hold a value setup has since replaced. `node_modules` stays in the
 * folder because it can hold the `cairn` command.
 */
function refuseSiteFiles(problem: string): CairnError {
  const message = `${problem}. Setup has to make them again, without any edits. Move everything except .cairn and node_modules out of the site's folder, including hidden items such as .git`;
  return new CairnError('setup.step-failed', { message });
}

/**
 * Refuses to go on when the site's files name an app that setup no longer has. They could never use a new
 * app, so the owner isn't asked for one.
 */
async function checkSiteApp(root: string, { github }: RunFile): Promise<void> {
  const appId = (await saveInputs(root, {})).record?.deploy.github.appId;
  if (appId === undefined || appId === String(github?.appId) || !(await hasSiteFiles(root))) return;
  throw refuseSiteFiles(`The site's files were made for the GitHub App with the id ${appId}, which setup no longer uses`);
}

/**
 * Saves setup's inputs. A step can replace what an earlier run saved, such as an app whose key was lost, and
 * the new value counts until the site's files are written.
 */
async function saveLearnedInputs(root: string, answers: SetupAnswers): Promise<void> {
  const saved = await saveInputs(root, {});
  // A newer engine can finish the site, and the record keeps the version that started it.
  const engine = saved.record?.scaffold.engine ?? resolveInstalledVersion();
  const inputs = buildInputs(answers, await readRunFile(root), await requireApp(root), engine);
  const written = await hasSiteFiles(root);
  if (written && saved.record !== undefined && !isDeepStrictEqual(saved, { ...saved, ...inputs })) {
    throw refuseSiteFiles("The site's files were made for a database, a repository, or a GitHub App installation that has since changed");
  }
  await saveInputs(root, inputs, !written);
}

/**
 * Sets up the owner's accounts, or goes on where a stopped run left off, and then saves setup's inputs for
 * `runSetup`. The run file already holds the answers, the account, and the domain.
 * @param context - what the steps read. Its signal stops the run
 * @param onStep - called as each step starts and finishes
 * @throws the signal's reason when it stopped the run, or a CairnError: `setup.state-unreadable` when
 *  the run file lacks a value, `setup.step-failed` when the site's files hold a value that has since
 *  changed, or the error of the step that failed
 */
export async function runAccountSteps(context: Omit<LiveContext, 'step'>, onStep?: StepsOptions['onStep']): Promise<void> {
  const { root, scrubber, signal } = context;
  const run = await readRunFile(root);
  // Checked before the first step, so a run that can't finish creates nothing.
  const answers = requireLearned(run.answers, 'answers');
  const zoneId = requireLearned(run.cloudflare?.zoneId, 'cloudflare.zoneId');
  requireLearned(run.cloudflare?.accountId, 'cloudflare.accountId');
  await checkSiteApp(root, run);
  const names = deriveNames(answers.siteName);
  let server: LocalServer | undefined;
  // A run that goes on from an earlier one can start at the install, so either step may be the first.
  const getServer: GetServer = async () => (server ??= await startLocalServer({ siteName: answers.siteName, scrub: scrubber.scrub, signal }));
  const steps = [
    createDatabaseStep(names.database),
    createBucketStep(names.bucket),
    createEmailStep({ zoneId, address: answers.address }),
    createAppStep(answers, getServer),
    createInstallStep(answers, getServer),
  ];
  try {
    await runSteps(steps, context, { signal, onStep });
  } finally {
    // The install closes the server itself. A failure before it would leave the port open.
    await server?.close();
  }
  await saveLearnedInputs(root, answers);
}
