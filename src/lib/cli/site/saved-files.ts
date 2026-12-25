// cairn-cms: the files a run changes, so it can put each one back. A run saves a file just before it
// changes it, and records what it left there. Putting a file back touches it only when it differs
// from what was saved, so a file the run never managed to change can't fail the restore.
import { chmod, mkdir, readFile, rm, rmdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, posix } from 'node:path';

/** A file's bytes and mode at one moment, or `null` when nothing was there. */
export type SavedFile = { readonly bytes: Buffer; readonly mode: number } | null;

/** What a run did to the site's files, each by its path from the root. */
export interface FileLedger {
  /** Each file as it was before the run changed it. */
  readonly saved: Map<string, SavedFile>;
  /** The bytes the run left in each file it finished with, or `null` for one it deleted. */
  readonly written: Map<string, Buffer | null>;
}

/** Reads a file so that {@link putBackFile} can restore it. */
export async function saveFile(root: string, path: string): Promise<SavedFile> {
  const file = join(root, path);
  try {
    return { bytes: await readFile(file), mode: (await stat(file)).mode };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
}

/** Returns a file to its saved bytes and mode, or removes one that wasn't there. */
export async function putBackFile(root: string, path: string, was: SavedFile): Promise<void> {
  const file = join(root, path);
  if (was === null) {
    await rm(file, { force: true });
    await removeEmptyFolders(root, path);
    return;
  }
  const now = await saveFile(root, path);
  if (now === null || !now.bytes.equals(was.bytes)) {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, was.bytes);
  }
  // A file that was deleted, or replaced by a rename, has a new mode.
  if ((await stat(file)).mode !== was.mode) await chmod(file, was.mode);
}

/** What a failure says, for a message. */
export function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** A file that couldn't be put back, and why. */
export interface PutBackFailure {
  readonly path: string;
  readonly why: string;
}

/**
 * Puts back every saved file. One that can't be put back never stops the others.
 * @param root - the site's root folder
 * @param saved - each file as it was, by its path from the root
 * @param before - runs just before each file is put back. When it throws, that file is left alone and reported
 * @returns the files left as the run had them
 */
export async function putBackFiles(
  root: string,
  saved: ReadonlyMap<string, SavedFile>,
  before?: (path: string) => Promise<void>,
): Promise<PutBackFailure[]> {
  const failures: PutBackFailure[] = [];
  for (const [path, was] of saved) {
    try {
      await before?.(path);
      await putBackFile(root, path, was);
    } catch (err) {
      failures.push({ path, why: messageOf(err) });
    }
  }
  return failures;
}

/** Deletes each folder above a deleted file that is now empty, up to the site's root. */
export async function removeEmptyFolders(root: string, path: string): Promise<void> {
  try {
    for (let folder = posix.dirname(path); folder !== '.'; folder = posix.dirname(folder)) await rmdir(join(root, folder));
  } catch {
    // The first folder that still holds something ends the climb.
  }
}
