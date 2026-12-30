// cairn-cms: how setup puts the site live from the owner's computer. It builds the site, sets up the database's
// tables, and deploys the Worker with the GitHub App's key as its secret. Each command runs in the site's folder,
// which is the `cwd` of every call here. `cf` gets the key as a file's path, so no argument ever holds it.
import { join } from 'node:path';
import { CairnError } from '../../../diagnostics/error.js';
import { lstatOrNull } from '../../../guidance/install.js';
import { MIGRATIONS_DIR } from '../../../scaffold/owner.js';
import { APP_KEY_PATH, readAppKey } from '../key-file.js';
import { readRunFile, updateRunFile } from '../run-file.js';
import type { Scrubber } from '../scrub.js';
import { runStepGit, type SetupContext } from '../step.js';
import { hasText, hasWorker, isListOf } from './resources.js';
import type { CfCallOptions, CfRunner, CfRunOptions } from './run.js';

/** The last file a build writes, in the folder `cf deploy --prebuilt` reads. A build empties that folder first. */
const BUILD_RESULT = '.cloudflare/output/v1/config.json';

/** How `cf` marks a migration it applied. */
const APPLIED = '✅';

const isPendingList = isListOf((value: unknown): value is Record<'Name', string> => hasText(value, 'Name'));
const isAppliedList = isListOf((value: unknown): value is Record<'name' | 'status', string> =>
  hasText(value, 'name', 'status'),
);

/** The build of the site that a deploy uploads. */
export const build = {
  /**
   * Whether a finished build is newer than the last commit. Git keeps whole seconds, so a build that ended in
   * the commit's own second counts as older and runs again.
   */
  async done(context: Pick<SetupContext, 'root' | 'step'>): Promise<boolean> {
    const result = await lstatOrNull(join(context.root, BUILD_RESULT));
    if (result === null) return false;
    // The owner's git config can add signature lines to a log, which would hide the time.
    const committed = await runStepGit(context, ['log', '-1', '--no-show-signature', '--format=%ct']);
    return Math.floor(result.mtimeMs / 1000) > Number(committed);
  },
  /** Builds the site. */
  async run(cf: CfRunner, call: CfRunOptions): Promise<void> {
    await cf.run(['build'], call);
  },
};

/** The tables of the database that holds who can sign in. */
export const migrate = {
  /** Whether the live database has every migration of the installed engine. */
  async done(cf: CfRunner, databaseId: string, call: CfCallOptions): Promise<boolean> {
    const args = ['d1', 'migrations', 'list', databaseId, '--dir', MIGRATIONS_DIR];
    const pending = await cf.runJson(args, { ...call, isExpected: isPendingList });
    return pending.length === 0;
  },
  /**
   * Applies the migrations the live database doesn't have yet.
   * @throws CairnError `setup.provider-refused`, naming the migration, when one didn't apply
   */
  async run(cf: CfRunner, databaseId: string, call: CfCallOptions): Promise<void> {
    const args = ['d1', 'migrations', 'apply', databaseId, '--dir', MIGRATIONS_DIR];
    const migrations = await cf.runJson(args, { ...call, isExpected: isAppliedList });
    // `cf` can exit 0 after a migration the database refused, and says so only in its reply.
    const failed = migrations.find(({ status }) => status !== APPLIED);
    if (failed) {
      throw new CairnError('setup.provider-refused', {
        message: `Cloudflare didn't apply the database migration ${failed.name}. Cloudflare gave no reason`,
      });
    }
  },
};

/** The site's Worker. */
export const deploy = {
  /** Whether the first deploy finished: the run file records it, and the account still has the Worker. */
  async done(cf: CfRunner, worker: string, call: CfCallOptions): Promise<boolean> {
    const { cloudflare } = await readRunFile(call.cwd);
    return cloudflare?.deployed === true && (await hasWorker(cf, worker, call));
  },
  /**
   * Deploys the finished build with the GitHub App's key as the Worker's secret, and records the deploy. Give it
   * the scrubber that `cf` scrubs with. The scrubber learns the key here, before `cf` starts, since a run that
   * goes on from an earlier one has the key only on disk.
   * @throws CairnError `setup.step-failed` when the key file is missing, and `setup.key-file-refused` when it
   *  isn't private
   */
  async run(cf: CfRunner, scrubber: Pick<Scrubber, 'add'>, call: CfRunOptions): Promise<void> {
    const key = await readAppKey(call.cwd);
    if (key === undefined) {
      // On the next run, the step that creates the app finds the same gap and names the app to delete.
      throw new CairnError('setup.step-failed', {
        message: `The deploy step failed. ${APP_KEY_PATH} is missing. The site needs the GitHub App's private key from that file`,
      });
    }
    scrubber.add(key);
    scrubber.add(Buffer.from(key, 'base64').toString());
    await cf.run(['deploy', '--prebuilt', '--secrets-file', APP_KEY_PATH], call);
    await updateRunFile(call.cwd, (run) => ({ ...run, cloudflare: { ...run.cloudflare, deployed: true } }));
  },
};
