// cairn-cms: the setup step that writes a new site's files. It reads the whole folder before its first
// write, and stops when the folder holds a file other than what a launcher leaves or this step
// writes, so it never replaces a person's file. Each file is written under `.cairn/` and renamed into
// place, so a stopped run leaves no half file at a site's path, and the next run accepts what the
// first one finished. The stock index goes last: a site that has one has every other file too.
import { mkdir, readdir, readFile, rename, rm, rmdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, posix } from 'node:path';
import { parseDocument } from 'yaml';
import { CairnError } from '../../diagnostics/error.js';
import { resolveInstalledVersion, resolveSourceRoot } from '../../guidance/install.js';
import { siteFiles } from '../../scaffold/site-files.js';
import type { SiteRecord } from '../../site/record.js';
import { firstStockIndex, formatStockIndex, INDEX_PATH, readStockIndex } from '../site/stock-index.js';
import { readSetPaths } from './starter-set.js';

/** The package a launcher installs to run setup. */
const ENGINE_PACKAGE = '@glw907/cairn-cms';

/** The folder setup keeps its working files in. A site's `.gitignore` names it. */
export const WORK_DIR = '.cairn';

/** The site's config, whose `siteName` setup writes. */
const CONFIG_PATH = 'src/site/site.config.yaml';

/** Every `package.json` key that lists dependencies. */
const DEPENDENCY_KEYS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];

/** What a new site's files are written from. */
export interface SiteFilesInput {
  /** The site's record, which picks the theme's shells and the kind's starter set. */
  readonly record: SiteRecord;
  /** The name the site shows its readers, which replaces the starter set's. */
  readonly siteName: string;
}

/** Returns a site config's text with its name replaced, and its comments and other keys kept. */
function nameSite(config: string, siteName: string): string {
  const doc = parseDocument(config);
  doc.set('siteName', siteName);
  // Without this, `yaml` folds a line longer than 80 characters.
  return doc.toString({ lineWidth: 0 });
}

/** Builds every file of the site by its path from the root, with the stock index last. */
async function buildFiles({ record, siteName }: SiteFilesInput): Promise<Map<string, Buffer>> {
  const files = new Map<string, Buffer>();
  for (const file of siteFiles(record, { set: await readSetPaths(record.kind) })) {
    const bytes = file.source === undefined ? Buffer.from(file.text) : await readFile(resolveSourceRoot(file.source));
    files.set(file.path, file.path === CONFIG_PATH ? Buffer.from(nameSite(bytes.toString('utf8'), siteName)) : bytes);
  }
  files.set(INDEX_PATH, Buffer.from(formatStockIndex(firstStockIndex(record, resolveInstalledVersion()))));
  return files;
}

/** Settles when no file is on its way into place. Each one takes its turn, since they share a temporary path. */
let lastPlaced: Promise<void> = Promise.resolve();

/**
 * Puts a file's whole new text at a site's path by a rename, so a stopped run never leaves half of it. A page can
 * open in the browser while the run file is saved, so a call waits for the one before it.
 */
export function placeFile(root: string, path: string, bytes: Buffer | string): Promise<void> {
  const placed = lastPlaced.then(() => replaceFile(root, path, bytes));
  lastPlaced = placed.catch(() => undefined);
  return placed;
}

/** Writes a file under setup's folder and renames it into place. */
async function replaceFile(root: string, path: string, bytes: Buffer | string): Promise<void> {
  const target = join(root, path);
  const unfinished = join(root, WORK_DIR, 'unfinished.tmp');
  await mkdir(root, { recursive: true });
  await mkdir(dirname(unfinished), { recursive: true, mode: 0o700 });
  await mkdir(dirname(target), { recursive: true });
  // A link left at this path would carry the bytes elsewhere, so the file is always a new one.
  await rm(unfinished, { force: true });
  await writeFile(unfinished, bytes, { flag: 'wx' });
  await rename(unfinished, target);
}

/** Whether a `package.json` is one a launcher writes: its only dependency is the engine. */
function isLauncherPackage(text: string): boolean {
  try {
    const pkg = JSON.parse(text) as Record<string, object | undefined>;
    const names = DEPENDENCY_KEYS.flatMap((key) => Object.keys(pkg[key] ?? {}));
    return names.length === 1 && names[0] === ENGINE_PACKAGE;
  } catch {
    return false;
  }
}

/** The error for a folder that holds things setup didn't write, naming each one's path. */
export function folderNotEmpty(root: string, paths: readonly string[]): CairnError {
  return new CairnError('setup.folder-not-empty', {
    message: [`${root} already holds:`, ...paths.map((path) => `  ${path}`)].join('\n'),
  });
}

/** What a folder holds before the first write, as paths from the root. */
interface FolderContents {
  /** Each site file that already holds the text setup would write. */
  readonly finished: Set<string>;
  /** Everything setup doesn't expect. A folder ends in `/`, and stands for all it holds. */
  readonly foreign: string[];
}

/**
 * Checks that a folder is fit for a new site, which holds nothing but what a package launcher leaves.
 * @throws CairnError `setup.folder-not-empty`, naming what else the folder holds
 */
export async function checkNewFolder(root: string): Promise<void> {
  // The name lets a launcher's own `package.json` pass. No site file is expected yet.
  const { foreign } = await readContents(root, new Map([['package.json', Buffer.alloc(0)]]));
  if (foreign.length > 0) throw folderNotEmpty(root, foreign);
}

/** What a folder or file read answers, or `undefined` when nothing stands at that path, or stands there no longer. */
async function unlessGone<T>(read: Promise<T>): Promise<T | undefined> {
  try {
    return await read;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw err;
  }
}

/**
 * Whether a folder holds nothing but folders, however deep they go. A link counts as something it holds, and so
 * does what this user can't read.
 */
async function holdsOnlyFolders(folder: string): Promise<boolean> {
  let entries;
  try {
    entries = (await unlessGone(readdir(folder, { withFileTypes: true }))) ?? [];
  } catch (err) {
    const { code } = err as NodeJS.ErrnoException;
    if (code === 'EACCES' || code === 'EPERM') return false;
    throw err;
  }
  if (!entries.every((entry) => entry.isDirectory())) return false;
  for (const { name } of entries) if (!(await holdsOnlyFolders(join(folder, name)))) return false;
  return true;
}

/**
 * Sorts what the folder holds into finished files and foreign ones, passing over what a launcher leaves. It also
 * passes over a folder with no file in it, which an agent such as Claude Code can leave where it works. One that
 * stands where a site's file goes is still foreign, since the file couldn't be renamed into place.
 */
async function readContents(root: string, files: ReadonlyMap<string, Buffer>): Promise<FolderContents> {
  const folders = new Set<string>();
  for (const path of files.keys()) {
    for (let folder = posix.dirname(path); folder !== '.'; folder = posix.dirname(folder)) folders.add(folder);
  }
  const contents: FolderContents = { finished: new Set(), foreign: [] };
  // Another program can remove what it made during this check, and the check still reads all the rest.
  const visit = async (folder: string): Promise<void> => {
    for (const entry of (await unlessGone(readdir(join(root, folder), { withFileTypes: true }))) ?? []) {
      const path = posix.join(folder, entry.name);
      if (path === 'node_modules') continue;
      if (path === 'package-lock.json' && entry.isFile()) continue;
      if (path === WORK_DIR && entry.isDirectory()) continue;
      if (entry.isDirectory()) {
        if (folders.has(path)) await visit(path);
        else if (files.has(path) || !(await holdsOnlyFolders(join(root, path)))) contents.foreign.push(`${path}/`);
        continue;
      }
      const want = files.get(path);
      // A link is never followed, since a write could land outside the folder.
      if (want === undefined || !entry.isFile()) {
        contents.foreign.push(path);
        continue;
      }
      const have = await unlessGone(readFile(join(root, path)));
      if (have === undefined) continue;
      if (have.equals(want)) contents.finished.add(path);
      else if (path === 'package.json' && isLauncherPackage(have.toString('utf8'))) continue;
      else contents.foreign.push(path);
    }
  };
  await visit('');
  contents.foreign.sort();
  return contents;
}

/**
 * Writes a new site's files into a folder: the shells and generated files, the owner's files, the
 * kind's starter set under the site's name, and the stock index last. Run again over a stopped run, it
 * writes the files that run didn't reach.
 * @param root - the site's folder, which may be absent, empty, as a launcher left it, or partly written
 * @param input - the record and the name to write the site from
 * @returns each path written, in order, without the ones that already held their text
 * @throws CairnError `setup.folder-not-empty`, before any write, naming each thing setup doesn't expect
 */
export async function writeSiteFiles(root: string, input: SiteFilesInput): Promise<string[]> {
  const files = await buildFiles(input);
  const { finished, foreign } = await readContents(root, files);
  if (foreign.length > 0) throw folderNotEmpty(root, foreign);
  const written: string[] = [];
  for (const [path, bytes] of files) {
    if (finished.has(path)) continue;
    await placeFile(root, path, bytes);
    written.push(path);
  }
  // The folder stays when it holds anything else.
  await rmdir(join(root, WORK_DIR)).catch(() => {});
  return written;
}

/**
 * Whether a folder holds a finished {@link writeSiteFiles} run: a valid stock index, and every file it
 * lists. An edited file still counts, since the site is the owner's once it's written.
 * @param root - the site's folder
 */
export async function hasSiteFiles(root: string): Promise<boolean> {
  try {
    const index = await readStockIndex(root);
    if (index === undefined) return false;
    const found = await Promise.all(Object.keys(index.files).map((path) => stat(join(root, path)).catch(() => undefined)));
    return found.every((file) => file?.isFile());
  } catch (err) {
    if (err instanceof CairnError && err.conditionId === 'site.index-unreadable') return false;
    throw err;
  }
}
