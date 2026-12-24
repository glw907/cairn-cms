// cairn-cms: the setup step that writes a new site's content manifest, which its first build reads. It
// runs the site's own `cairn manifest`. The manifest's modified time tells whether it's current, and
// that command leaves a manifest alone when no row changed, so this step sets the time itself.
import { readdir, stat, utimes } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { CairnError } from '../../diagnostics/error.js';
import { runStepNpm, type SetupStep } from './step.js';

/** The site's content folder. */
const CONTENT_DIR = 'src/content';

/** The folder inside it that holds the manifest, which is no content. */
const MANIFEST_DIR = '.cairn';

/** The manifest's path from the site's root. */
export const MANIFEST_PATH = `${CONTENT_DIR}/${MANIFEST_DIR}/index.json`;

/** Whether the manifest exists and nothing in the content folder changed after it. */
async function isCurrent(root: string): Promise<boolean> {
  const manifest = await stat(join(root, MANIFEST_PATH)).catch(() => undefined);
  if (!manifest?.isFile()) return false;
  const content = join(root, CONTENT_DIR);
  // Folders count too, since deleting a file changes only its folder's time.
  const paths = (await readdir(content, { recursive: true })).filter((path) => path.split(sep)[0] !== MANIFEST_DIR);
  const times = await Promise.all(['', ...paths].map(async (path) => (await stat(join(content, path))).mtimeMs));
  return times.every((time) => time <= manifest.mtimeMs);
}

/** Sets the manifest's modified time. */
async function setManifestTime(root: string, time: Date): Promise<void> {
  await utimes(join(root, MANIFEST_PATH), time, time);
}

/** Writes the content manifest through the site's own `cairn`. */
export const manifestStep: SetupStep = {
  id: 'manifest',
  done: ({ root }) => isCurrent(root),
  async run(context) {
    try {
      await runStepNpm(context, ['exec', '--no', '--', 'cairn', 'manifest']);
    } catch (err) {
      // An invalid entry fails the command after it wrote the manifest, which must not read as done.
      await setManifestTime(context.root, new Date(0)).catch(() => {});
      throw err;
    }
    try {
      await setManifestTime(context.root, new Date());
    } catch (err) {
      throw new CairnError('setup.step-failed', {
        cause: err,
        message: `The ${context.step} step failed. cairn manifest finished, but ${MANIFEST_PATH} is missing`,
      });
    }
  },
};
