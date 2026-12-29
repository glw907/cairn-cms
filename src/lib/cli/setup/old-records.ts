// cairn-cms: the records an earlier version of cairn kept, one JSON file for each site it set up. They hold
// secrets and nothing reads them now, so setup offers to delete them.
import { readdir, rm, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

/** The old records found on this computer. */
export interface FoundRecords {
  /** The folder setup looked in, which may be absent. */
  readonly folder: string;
  /** Each record's whole path, in order. */
  readonly paths: readonly string[];
}

/** Returns the folder where this platform keeps a person's settings. */
function findConfigDir(home: string, env: NodeJS.ProcessEnv): string {
  if (process.platform === 'win32') return env.APPDATA || join(home, 'AppData', 'Roaming');
  if (process.platform === 'darwin') return join(home, 'Library', 'Application Support');
  return env.XDG_CONFIG_HOME || join(home, '.config');
}

/** Returns the one folder the earlier version used: the first that applies, and never two. */
async function findFolder(env: NodeJS.ProcessEnv): Promise<string> {
  if (env.CAIRN_STATE_DIR) return env.CAIRN_STATE_DIR;
  const home = (process.platform === 'win32' ? env.USERPROFILE : env.HOME) || homedir();
  const shared = join(home, '.config', 'cairn', 'sites');
  const stats = await stat(shared).catch(() => undefined);
  return stats?.isDirectory() ? shared : join(findConfigDir(home, env), 'cairn', 'sites');
}

/**
 * Finds the records an earlier version of cairn left. Only a `.json` file counts: the folder a person
 * named in `CAIRN_STATE_DIR` can hold other files, such as `tripwire.env`.
 * @param env - the environment that says where the folder is
 */
export async function findOldRecords(env: NodeJS.ProcessEnv): Promise<FoundRecords> {
  const folder = await findFolder(env);
  try {
    const entries = await readdir(folder, { withFileTypes: true });
    const records = entries.filter((entry) => entry.isFile() && entry.name.endsWith('.json'));
    return { folder, paths: records.map((entry) => join(folder, entry.name)).sort() };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return { folder, paths: [] };
    throw err;
  }
}

/**
 * Deletes old records, and nothing else in their folder.
 * @param paths - the records, as {@link findOldRecords} found them
 */
export async function deleteOldRecords(paths: readonly string[]): Promise<void> {
  await Promise.all(paths.map((path) => rm(path, { force: true })));
}
