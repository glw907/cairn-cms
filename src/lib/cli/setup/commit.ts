// cairn-cms: the setup step that commits the new site, as one commit in the folder's own repository. It
// names each path it commits, so a file a person added meanwhile stays out, and forces each past ignore
// rules, since a person's global ignore file can name a file the site needs. The owner's Git hooks and
// signing are off: a hook could stop the commit, and signing can wait for a passphrase.
import { lstat } from 'node:fs/promises';
import { join } from 'node:path';
import { CairnError } from '../../diagnostics/error.js';
import { siteFiles } from '../../scaffold/site-files.js';
import { INDEX_PATH } from '../site/stock-index.js';
import { LOCKFILE_PATH } from './install.js';
import { APP_KEY_PATH } from './key-file.js';
import { MANIFEST_PATH } from './manifest.js';
import { readSetPaths } from './starter-set.js';
import { requireInput, runStepGit, type SetupContext, type SetupStep } from './step.js';

/** Lists each path setup wrote that the folder still holds. The owner may have deleted some since. */
async function readWrittenPaths(context: SetupContext): Promise<string[]> {
  const record = requireInput(context, 'record');
  const resources = requireInput(context, 'resources');
  const files = siteFiles(record, { set: await readSetPaths(record.kind), resources });
  const paths = [...files.map((file) => file.path), INDEX_PATH, MANIFEST_PATH, LOCKFILE_PATH];
  const found = await Promise.all(paths.map((path) => lstat(join(context.root, path)).catch(() => undefined)));
  return paths.filter((_, i) => found[i] !== undefined);
}

/** Commits the site's files on the branch its record names, by the author given. */
export const commitStep: SetupStep = {
  id: 'commit',
  async done(context) {
    try {
      await runStepGit(context, ['cat-file', '-e', `HEAD:${INDEX_PATH}`]);
      return true;
    } catch {
      // When it's git that can't start, the run says so.
      return false;
    }
  },
  async run(context) {
    const { branch } = requireInput(context, 'record').deploy.github;
    const { name, email } = requireInput(context, 'author');
    const input = (await readWrittenPaths(context)).join('\0');

    // Over a repository that a stopped run made, this changes nothing.
    await runStepGit(context, ['init', '--quiet', `--initial-branch=${branch}`]);
    const current = (await runStepGit(context, ['symbolic-ref', 'HEAD'])).trim().replace(/^refs\/heads\//, '');
    if (current !== branch) {
      throw new CairnError('setup.step-failed', {
        message:
          `The ${context.step} step failed. The folder's Git repository is on the branch ${current}, but setup commits to the branch ${branch}. ` +
          `Run git switch ${branch}, or git switch -c ${branch} if that branch doesn't exist`,
      });
    }

    // The key file is never among the paths below. This also keeps it from a commit the owner makes later.
    // `check-ignore` takes no literal paths. A rule in the user's settings doesn't count, only the folder's do.
    try {
      await runStepGit(context, ['--no-literal-pathspecs', '-c', 'core.excludesFile=/dev/null', 'check-ignore', '--quiet', APP_KEY_PATH]);
    } catch (cause) {
      throw new CairnError('setup.key-file-refused', {
        cause,
        message:
          `Git doesn't ignore ${APP_KEY_PATH}, so a commit could include the app's private key. ` +
          `Add the line /.cairn/ to the end of .gitignore. If Git already tracks the file, run git rm --cached ${APP_KEY_PATH}`,
      });
    }
    // A push sends every earlier commit too, so none is passed over: not one behind a merge, nor a replaced one.
    if ((await runStepGit(context, ['--no-replace-objects', 'rev-list', '--all', '--full-history', '--max-count=1', '--', APP_KEY_PATH])) !== '') {
      const problem = `A commit in this folder already holds ${APP_KEY_PATH}, so a push would publish the app's private key`;
      const repair = `Take the file out of every commit, since git rm --cached leaves it in the earlier ones. If you pushed that commit, delete the key at GitHub too`;
      throw new CairnError('setup.key-file-refused', { message: `${problem}. ${repair}` });
    }

    const fromInput = ['--pathspec-from-file=-', '--pathspec-file-nul'];
    await runStepGit(context, ['add', '--force', ...fromInput], { input });
    // Git reads a person's name from these before any setting, so one set in the shell can't replace the author.
    const env = { GIT_AUTHOR_NAME: name, GIT_AUTHOR_EMAIL: email, GIT_COMMITTER_NAME: name, GIT_COMMITTER_EMAIL: email };
    const commit = ['commit', '--quiet', '--no-verify', '--no-gpg-sign', '--message', 'Create the site with cairn'];
    await runStepGit(context, [...commit, '--only', ...fromInput], { input, env });
  },
};
