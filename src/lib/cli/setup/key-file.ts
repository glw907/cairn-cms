// cairn-cms: the file that holds the GitHub App's private key while setup runs, in the form that
// `cf deploy --secrets-file` reads. GitHub returns the key once, so a stopped run needs it on disk. This
// module is its one reader and writer. It keeps the file where only its owner can open it and Git ignores
// it, and no error here quotes what the file holds. On Windows a mode has no effect, and the access list
// of the user's folder protects the file instead.
import { constants, type Stats } from 'node:fs';
import { chmod, lstat, mkdir, open, rm, type FileHandle } from 'node:fs/promises';
import { join } from 'node:path';
import { CairnError } from '../../diagnostics/error.js';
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

/** Reads what is at a path, without following a link, or nothing when the path is free. */
async function lstatIfExists(path: string): Promise<Stats | undefined> {
  try {
    return await lstat(path);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw err;
  }
}

/** Whether setup's folder exists. A link is refused, since it can lead to a folder others can open. */
async function hasWorkDir(root: string): Promise<boolean> {
  const stats = await lstatIfExists(join(root, WORK_DIR));
  if (stats === undefined) return false;
  if (!stats.isDirectory()) throw refuse(WORK_DIR, "isn't a folder");
  checkOwner(WORK_DIR, stats);
  return true;
}

/**
 * Saves the app's private key. It makes setup's folder the owner's alone and puts the ignore rule there
 * first, so the key is never on disk without either.
 * @param root - the site's folder, which exists
 * @param pem - the key as GitHub returns it
 * @throws CairnError `setup.key-file-refused` when anything is already at the key's path, or when
 *  setup's folder is a link or another user's. What was there is left untouched
 */
export async function writeAppKey(root: string, pem: string): Promise<void> {
  const folder = join(root, WORK_DIR);
  if (!(await hasWorkDir(root))) await mkdir(folder, { mode: 0o700 });
  else if (process.platform !== 'win32') await chmod(folder, 0o700);
  await placeFile(root, `${WORK_DIR}/.gitignore`, '*\n');

  const path = join(root, APP_KEY_PATH);
  let file: FileHandle;
  try {
    // `wx` creates the file or fails, and never follows a link.
    file = await open(path, 'wx', 0o600);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'EEXIST') throw refuse(APP_KEY_PATH, 'is already there', err);
    throw err;
  }
  try {
    await file.writeFile(`${JSON.stringify({ [SECRET_NAME]: Buffer.from(pem).toString('base64') })}\n`);
  } catch (err) {
    // Half a key is of no use, and it would stop the next write.
    await rm(path, { force: true });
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
  const found = await lstatIfExists(path);
  if (found === undefined) return undefined;
  if (!found.isFile()) throw refuse(APP_KEY_PATH, "is a link or a folder, and setup's own key file is neither");
  const text = await readPrivateFile(path);
  try {
    const key: unknown = (JSON.parse(text) as Record<string, unknown>)[SECRET_NAME];
    if (typeof key === 'string' && key !== '') return key;
  } catch {
    // The parser's error can quote the file, so it goes no further.
  }
  throw refuse(APP_KEY_PATH, "doesn't hold an app's key");
}

/** Reads the key file's text once the open file itself, and not only its path, is the owner's alone. */
async function readPrivateFile(path: string): Promise<string> {
  // Windows has no `O_NOFOLLOW`, and the caller has already refused a link.
  const file = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const stats = await file.stat();
    checkOwner(APP_KEY_PATH, stats);
    if (process.platform !== 'win32' && (stats.mode & 0o177) !== 0) {
      throw refuse(APP_KEY_PATH, 'has a mode wider than 0600, so others may be able to open it');
    }
    return await file.readFile('utf8');
  } finally {
    await file.close();
  }
}

/**
 * Deletes the key file, or does nothing when there is none. The key itself still works, since the
 * site's Worker holds a copy.
 * @param root - the site's folder
 */
export async function deleteAppKey(root: string): Promise<void> {
  await rm(join(root, APP_KEY_PATH), { force: true });
}
