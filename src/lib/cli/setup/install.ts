// cairn-cms: the setup step that installs a new site's packages. An install that was killed leaves
// package folders and can leave both of npm's lockfiles, so neither proves it finished. A finished one
// is told by a row for every direct dependency in both lockfiles.
import { join } from 'node:path';
import { CairnError } from '../../diagnostics/error.js';
import { readIfExists } from '../../guidance/install.js';
import { INSTALL_FLAGS } from '../site/child.js';
import { runStepNpm, type SetupStep } from './step.js';

/** The site's lockfile, from the site's root. */
export const LOCKFILE_PATH = 'package-lock.json';

/** That lockfile, and the one npm writes last inside `node_modules`. */
const LOCKFILES = [LOCKFILE_PATH, 'node_modules/.package-lock.json'];

/** Reads a JSON file npm or setup wrote, or `undefined` when it's absent or cut short. */
async function readJson(path: string): Promise<Record<string, Record<string, unknown>> | undefined> {
  const text = await readIfExists(path);
  try {
    return text === null ? undefined : JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Whether both lockfiles hold every direct dependency of the site's `package.json`. */
async function hasInstalled(root: string): Promise<boolean> {
  const pkg = await readJson(join(root, 'package.json'));
  if (pkg === undefined) return false;
  const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  const locks = await Promise.all(LOCKFILES.map((path) => readJson(join(root, path))));
  return locks.every((lock) => names.every((name) => lock?.packages?.[`node_modules/${name}`] !== undefined));
}

/** Installs the site's packages, dev packages included, and runs no package's install script. */
export const installStep: SetupStep = {
  id: 'install',
  done: ({ root }) => hasInstalled(root),
  async run(context) {
    await runStepNpm(context, ['install', ...INSTALL_FLAGS]);
    // npm exits 0 without a lockfile when a person's npm settings turn lockfiles off.
    if (!(await hasInstalled(context.root))) {
      throw new CairnError('setup.step-failed', {
        message:
          `The ${context.step} step failed. npm finished, but ${LOCKFILES.join(' or ')} is missing or incomplete. ` +
          "Check that your npm settings don't turn lockfiles off (package-lock=false)",
      });
    }
  },
};
