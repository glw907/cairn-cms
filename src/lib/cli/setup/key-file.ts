// cairn-cms: the file that holds the GitHub App's private key while setup runs, in the form that
// `cf deploy --secrets-file` reads. GitHub returns the key once, so a stopped run needs it on disk. This
// module is its one reader and writer. It keeps the file where only its owner can open it and Git ignores
// it, and no error here quotes what the file holds. On Windows a mode has no effect, and the access list
// of the user's folder protects the file instead.
import { constants, type Stats } from 'node:fs';
import { chmod, mkdir, open, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { CairnError } from '../../diagnostics/error.js';
import { lstatOrNull } from '../../guidance/install.js';
import { placeFile, WORK_DIR } from './write-files.js';

/** The key file's path from the site's root. */
export const APP_KEY_PATH = `${WORK_DIR}/app-key.json`;

/** The Worker's secret that the file sets, and the file's one key. */
const SECRET_NAME = 'GITHUB_APP_PRIVATE_KEY_B64';

/** The error for a file or folder setup won't keep the key in. */
function refuse(path: string, problem: string, cause?: unknown): CairnError {
  return new CairnError('setup.key-file-refused', { message: `${path} ${problem}`, cause });
}

/** Stops when a path belongs to another user. */
function checkOwner(path: string, stats: Stats): void {
  if (process.platform !== 'win32' && stats.uid !== process.geteuid?.()) throw refuse(path, 'belongs to another user');
}

/** Whether anyone but the owner may open a file. On Windows a mode says nothing of that. */
function isWide(stats: Stats): boolean {
  return process.platform !== 'win32' && (stats.mode & 0o177) !== 0;
}

/** Whether setup's folder exists. A link is refused, since it can lead to a folder others can open. */
async function hasWorkDir(root: string): Promise<boolean> {
  const stats = await lstatOrNull(join(root, WORK_DIR));
  if (stats === null) return false;
  if (!stats.isDirectory()) throw refuse(WORK_DIR, 'must be a regular folder, not a file or a link');
  checkOwner(WORK_DIR, stats);
  return true;
}

/**
 * Makes setup's folder the owner's alone, with a rule that has Git ignore everything in it.
 * @param root - the site's folder, which exists
 * @throws CairnError `setup.key-file-refused` when the folder is a link or another user's
 */
export async function makePrivateDir(root: string): Promise<void> {
  const folder = join(root, WORK_DIR);
  try {
    await mkdir(folder, { mode: 0o700 });
  } catch (err) {
    // The folder of an earlier run stays, unless it's a link or another user's.
    if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
    await hasWorkDir(root);
    if (process.platform !== 'win32') await chmod(folder, 0o700);
  }
  await placeFile(root, `${WORK_DIR}/.gitignore`, '*\n');
}

/**
 * Saves the app's private key. Setup's folder is made private first, so the key is never on disk in a folder
 * that others can open or that Git reads.
 * @param root - the site's folder, which exists
 * @param pem - the key as GitHub returns it
 * @throws CairnError `setup.key-file-refused` when anything is already at the key's path, when setup's
 *  folder is a link or another user's, or when the disk can't keep a file private. What was there is
 *  left untouched
 */
export async function writeAppKey(root: string, pem: string): Promise<void> {
  await makePrivateDir(root);

  const path = join(root, APP_KEY_PATH);
  const text = `${JSON.stringify({ [SECRET_NAME]: Buffer.from(pem).toString('base64') })}\n`;
  // `wx` creates the file or fails, and never follows a link.
  const file = await open(path, 'wx', 0o600).catch((err: NodeJS.ErrnoException) => {
    throw err.code === 'EEXIST' ? refuse(APP_KEY_PATH, "already exists, and setup won't replace it", err) : err;
  });
  try {
    // Some disks, such as a Windows drive under WSL, ignore the mode, so it's read back while the file is empty.
    if (isWide(await file.stat())) {
      throw refuse(APP_KEY_PATH, "can't be kept private on this disk, which ignores file permissions. Set the site up in a folder on another disk");
    }
    await file.writeFile(text);
  } catch (err) {
    // Half a key is of no use, and it would stop the next write.
    await rm(path, { force: true }).catch(() => undefined);
    throw err;
  } finally {
    await file.close();
  }
}

/**
 * Reads the app's private key.
 * @param root - the site's folder
 * @returns the key as the engine's signer takes it, base64 of the PEM, or nothing when there is no file
 * @throws CairnError `setup.key-file-refused` when the file or its folder is a link or another user's,
 *  when others can open the file, or when it doesn't hold a key
 */
export async function readAppKey(root: string): Promise<string | undefined> {
  if (!(await hasWorkDir(root))) return undefined;
  const path = join(root, APP_KEY_PATH);
  const found = await lstatOrNull(path);
  if (found === null) return undefined;
  if (!found.isFile()) throw refuse(APP_KEY_PATH, 'must be a regular file, not a link or a folder');
  // Another user's file may not open at all, so its owner is checked before that too.
  checkOwner(APP_KEY_PATH, found);
  const text = await readPrivateFile(path);
  try {
    const key: unknown = (JSON.parse(text) as Record<string, unknown>)[SECRET_NAME];
    if (typeof key === 'string' && key !== '') return key;
  } catch {
    // The parser's error can quote the file, so it goes no further.
  }
  throw refuse(APP_KEY_PATH, "doesn't hold the GitHub App's private key");
}

/** Reads the key file's text once the open file itself, and not only its path, is the owner's alone. */
async function readPrivateFile(path: string): Promise<string> {
  // Windows has no `O_NOFOLLOW`, and the caller has already refused a link.
  const file = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const stats = await file.stat();
    checkOwner(APP_KEY_PATH, stats);
    if (isWide(stats)) {
      throw refuse(APP_KEY_PATH, `must have the permissions 0600, so that only you can open it. Run chmod 600 ${APP_KEY_PATH}`);
    }
    return await file.readFile('utf8');
  } finally {
    await file.close();
  }
}

/**
 * Deletes the key file, if there is one. The key still works, since the site's Worker holds a copy.
 * @param root - the site's folder
 * @throws CairnError `setup.key-file-refused` when setup's folder is a link or another user's
 */
export async function deleteAppKey(root: string): Promise<void> {
  if (await hasWorkDir(root)) await rm(join(root, APP_KEY_PATH), { force: true });
}

/** Whether anything is where the key file goes, readable or not. */
export async function hasAppKey(root: string): Promise<boolean> {
  return (await hasWorkDir(root)) && (await lstatOrNull(join(root, APP_KEY_PATH))) !== null;
}
