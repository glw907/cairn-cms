// cairn-cms: what `cairn update` does to a site. It installs the engine and the dev package at one
// exact version, brings each shell and generated file nobody edited to that version, runs the site's
// type check and the new version's `cairn doctor`, and records the version in the stock index. The
// install replaces the package this process runs from, and Node keeps the modules it already loaded,
// so everything `update` calls after the install is imported before it, and the new version's code
// runs only in a child process.
//
// A run that fails puts back what it changed and nothing else: the npm files, the index, and each
// file it wrote or deleted, from the bytes it read first, then a reinstall. It never runs
// `git clean` or a checkout of the whole tree, so an ignored file such as `.dev.vars` is out of its
// reach.
import { chmod, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';
import { CairnError } from '../../diagnostics/error.js';
import { readIfExists } from '../../guidance/install.js';
import type { SiteRecord } from '../../site/record.js';
import { childOutput, runChild, type ChildResult } from './child.js';
import { INDEX_PATH, loadStockIndex, readStockIndex, writeStockIndex, type StockIndex } from './stock-index.js';
import { copyLines, copyPaths } from './take-over.js';
import {
  applyFileChanges,
  formatFiles,
  planSiteFiles,
  readNewSiteFiles,
  removeEmptyFolders,
  type FileChange,
  type FilesPlan,
  type FilesReport,
} from './update-files.js';

/** The engine's package name. */
const ENGINE_PACKAGE = '@glw907/cairn-cms';

/** The two packages a site installs at one version. */
const PACKAGES = [ENGINE_PACKAGE, '@glw907/cairn-cms-dev'] as const;

/** The lockfiles npm reads and writes. */
const LOCKFILES: readonly string[] = ['package-lock.json', 'npm-shrinkwrap.json'];

/** The files every update can change: the ones npm writes for an install, and the stock index. */
const CHANGED_FILES = ['package.json', ...LOCKFILES, INDEX_PATH];

/**
 * The flags of both installs. The checks need the site's dev packages, so a shell that sets
 * `NODE_ENV=production` must not leave them out.
 */
const INSTALL_FLAGS = ['--include=dev', '--no-audit', '--no-fund'] as const;

/** The signals that ask a running update to stop: Ctrl+C, a closed terminal, and a plain `kill`. */
const STOP_SIGNALS = ['SIGINT', 'SIGHUP', 'SIGTERM'] as const;

/** What a failed update restored. */
interface RestoreReport {
  /** The engine version the site started with. */
  readonly version: string | undefined;
  /** What is still not as it was, one line each; empty when the site is back where it started. */
  readonly problems: readonly string[];
  /** Where each file someone edited during the update went, by the file's path in the site. */
  readonly edits: ReadonlyMap<string, string>;
}

/** How an update ended, once its install began. */
export type UpdateReport = {
  /** What it did to the shells and generated files, up to the failure for one that failed. */
  readonly files: FilesReport;
} & (
  | { readonly ok: true; readonly from: string | undefined; readonly to: string }
  | { readonly ok: false; readonly problem: string; readonly restored: RestoreReport }
);

/** The installed version of each package in {@link PACKAGES}, `undefined` for one that isn't there. */
async function readInstalledVersions(root: string): Promise<(string | undefined)[]> {
  // Read from the disk each time, since `require` would keep the manifest it read first.
  return Promise.all(
    PACKAGES.map(async (name) => {
      const manifest = await readIfExists(join(root, 'node_modules', name, 'package.json'));
      return manifest === null ? undefined : (JSON.parse(manifest) as { version: string }).version;
    }),
  );
}

/** Lists the site's uncommitted changes, as `git status --porcelain` prints them. */
function runGitStatus(root: string): Promise<ChildResult> {
  // The flag overrides a site's `status.showUntrackedFiles`, which can hide an untracked file.
  return runChild('git', ['status', '--porcelain', '--untracked-files=normal'], { cwd: root });
}

/** Refuses a site whose working tree has a change, or isn't in Git, before anything is written. */
async function requireCleanTree(root: string): Promise<void> {
  const status = await runGitStatus(root);
  if (status.code !== 0) {
    throw new CairnError('site.tree-not-clean', {
      message: `site.tree-not-clean: Git can't read the site's working tree:\n${childOutput(status)}`,
    });
  }
  if (status.stdout === '') return;
  throw new CairnError('site.tree-not-clean', {
    message: `site.tree-not-clean: the site's Git working tree has uncommitted changes:\n${status.stdout}`,
  });
}

/** Installs both packages at the version or tag given, and returns the one version they resolved to. */
async function installVersion(root: string, spec: string): Promise<string> {
  const wanted = PACKAGES.map((name) => `${name}@${spec}`);
  const result = await runChild('npm', ['install', '--save', '--save-exact', ...INSTALL_FLAGS, ...wanted], { cwd: root });
  if (result.code !== 0) {
    throw new CairnError('site.update-install-failed', {
      message: `site.update-install-failed: npm couldn't install cairn ${spec}:\n${childOutput(result)}`,
    });
  }
  const versions = await readInstalledVersions(root);
  const [engine] = versions;
  if (engine === undefined || versions.some((version) => version !== engine)) {
    const found = PACKAGES.map((name, at) => `  ${name} ${versions[at] ?? '(not installed)'}`);
    throw new CairnError('site.update-versions-differ', {
      message: [`site.update-versions-differ: cairn ${spec} didn't install both packages at one version:`, ...found].join('\n'),
    });
  }
  return engine;
}

/** Runs one of the site's checks through npm, and fails with what it printed. */
async function runSiteCheck(root: string, index: StockIndex, version: string, name: string, args: readonly string[]): Promise<void> {
  const result = await runChild('npm', args, { cwd: root });
  if (result.code === 0) return;
  const output = childOutput(result);
  const lines = [`site.update-check-failed: ${name} failed with cairn ${version} installed:`, output];
  // A copy taken from an older version is the likeliest thing a new one breaks, so it is named.
  const copies = Object.keys(index.takenOver).filter((page) => output.includes(copyPaths(page).copy));
  if (copies.length > 0) lines.push('', 'The output names these taken-over copies:', ...copyLines(copies));
  throw new CairnError('site.update-check-failed', { message: lines.join('\n') });
}

/** Each file's bytes and mode at one moment, or `null` for a file that wasn't there. */
type SavedFiles = ReadonlyMap<string, { readonly bytes: Buffer; readonly mode: number } | null>;

async function saveFiles(root: string, paths: Iterable<string>): Promise<SavedFiles> {
  const saved: Map<string, { bytes: Buffer; mode: number } | null> = new Map();
  for (const path of paths) {
    const file = join(root, path);
    try {
      saved.set(path, { bytes: await readFile(file), mode: (await stat(file)).mode });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
      saved.set(path, null);
    }
  }
  return saved;
}

async function putBackFiles(root: string, saved: SavedFiles): Promise<void> {
  for (const [path, was] of saved) {
    const file = join(root, path);
    if (was === null) {
      await rm(file, { force: true });
      await removeEmptyFolders(root, path);
    } else {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, was.bytes);
      // A file that was deleted, or replaced by a rename as the index is, comes back with a new mode.
      await chmod(file, was.mode);
    }
  }
}

/**
 * Copies each file that changed since the update last wrote it to a new temporary folder, so putting
 * the old text back never loses what someone typed while the checks ran.
 */
async function keepEdits(root: string, installed: SavedFiles): Promise<Map<string, string>> {
  const edits = new Map<string, string>();
  for (const [path, now] of await saveFiles(root, installed.keys())) {
    const written = installed.get(path) ?? null;
    if (now === null || (written !== null && now.bytes.equals(written.bytes))) continue;
    const kept = join(await mkdtemp(join(tmpdir(), 'cairn-update-')), basename(path));
    await writeFile(kept, now.bytes);
    edits.set(path, kept);
  }
  return edits;
}

/** What a restore needs to know about the site before and after the install. */
interface RestoreInput {
  readonly root: string;
  /** The bytes from before the update of each file it can have changed. */
  readonly saved: SavedFiles;
  /** The bytes the update left in the files it finished with, or `undefined` when the install failed. */
  readonly installed: SavedFiles | undefined;
  /** The installed versions before it. */
  readonly before: readonly (string | undefined)[];
}

/** Returns a site to where it was before the install, and reports anything that isn't. Never throws. */
async function restoreSite({ root, saved, installed, before }: RestoreInput): Promise<RestoreReport> {
  const problems: string[] = [];
  let edits = new Map<string, string>();
  try {
    if (installed !== undefined) edits = await keepEdits(root, installed);
    await putBackFiles(root, saved);
    const install = await runChild('npm', ['install', ...INSTALL_FLAGS], { cwd: root });
    // npm can write the lockfile again, or a first one, so the lockfiles alone go back a second time.
    await putBackFiles(root, new Map([...saved].filter(([path]) => LOCKFILES.includes(path))));
    const versions = await readInstalledVersions(root);
    if (install.code !== 0) problems.push(`npm install failed: ${childOutput(install)}`);
    PACKAGES.forEach((name, at) => {
      if (versions[at] !== before[at]) problems.push(`${name} is ${versions[at] ?? 'not installed'}, and was ${before[at] ?? 'not installed'}`);
    });
    const status = await runGitStatus(root);
    if (status.code !== 0 || status.stdout !== '') problems.push(`git status prints:\n${childOutput(status)}`);
  } catch (err) {
    problems.push(err instanceof Error ? err.message : String(err));
  }
  return { version: before[0], problems, edits };
}

/**
 * Updates a site to another version of cairn, or leaves it as it was.
 * @param root - the site's root folder
 * @param record - the site's valid record
 * @param spec - the version or npm tag to install
 * @param engine - the version this process runs
 * @returns the version installed, or what failed and what was restored
 * @throws CairnError `site.update-install-failed`, `site.tree-not-clean`, or `site.index-unreadable`,
 *  each before anything is installed or written
 */
export async function updateSite(root: string, record: SiteRecord, spec: string, engine: string): Promise<UpdateReport> {
  // A colon or a slash makes npm read a path, a URL, or another package's name.
  if (/[:/\\]/.test(spec)) {
    throw new CairnError('site.update-install-failed', {
      message: `site.update-install-failed: ${spec} isn't a version or an npm tag`,
    });
  }
  await requireCleanTree(root);
  const index = await loadStockIndex(root, record, engine);
  const before = await readInstalledVersions(root);
  const saved = new Map(await saveFiles(root, CHANGED_FILES));
  let plan: FilesPlan | undefined;
  const changed: FileChange[] = [];
  const report = (): FilesReport => ({ changed, kept: plan?.kept ?? [], diffs: plan?.diffs ?? [] });

  // A signal's default is to end this process with the site half updated. Instead the run stops after
  // the current child, which a terminal's signal reaches too, and restores the site.
  const stop = new AbortController();
  const onSignal = (signal: NodeJS.Signals): void => stop.abort(`cairn update was stopped by ${signal}.`);
  for (const signal of STOP_SIGNALS) process.on(signal, onSignal);
  let installed: SavedFiles | undefined;
  try {
    const version = await installVersion(root, spec);
    installed = await saveFiles(root, CHANGED_FILES);
    stop.signal.throwIfAborted();
    const next = await readNewSiteFiles(root, record, index, version);
    plan = await planSiteFiles({ root, index, next, from: engine, to: version });
    for (const [path, was] of await saveFiles(root, plan.changes.map((change) => change.path))) saved.set(path, was);
    stop.signal.throwIfAborted();
    await applyFileChanges(root, plan.changes, changed);
    const written = { ...index, files: plan.files };
    await writeStockIndex(root, written);
    installed = await saveFiles(root, saved.keys());
    stop.signal.throwIfAborted();
    await runSiteCheck(root, index, version, 'npm run check', ['run', 'check']);
    stop.signal.throwIfAborted();
    await runSiteCheck(root, index, version, 'cairn doctor', ['exec', '--no', '--', 'cairn', 'doctor']);
    stop.signal.throwIfAborted();
    // Read again, since another command can have saved the index while the checks ran.
    await writeStockIndex(root, { ...((await readStockIndex(root)) ?? written), engine: version });
    return { ok: true, from: before[0], to: version, files: report() };
  } catch (err) {
    // A file that appeared where the update was about to add one is someone's, so it stays.
    const { code, path } = err as NodeJS.ErrnoException;
    if (code === 'EEXIST' && path !== undefined) saved.delete(relative(root, path));
    // A child that a signal ended reads as a failed check, so the signal is the problem to report.
    const cause: unknown = stop.signal.aborted ? stop.signal.reason : err;
    const problem = cause instanceof Error ? cause.message : String(cause);
    return { ok: false, problem, files: report(), restored: await restoreSite({ root, saved, installed, before }) };
  } finally {
    for (const signal of STOP_SIGNALS) process.off(signal, onSignal);
  }
}

/** A finished update as the lines a person reads: the versions, each file, and what to commit. */
export function formatUpdate(from: string | undefined, to: string, files: FilesReport): string {
  const first = from === to ? `The site already had cairn ${to}.` : `Updated cairn${from === undefined ? '' : ` from ${from}`} to ${to}.`;
  const details = formatFiles(files);
  return `${first} The type check and cairn doctor passed.\n\n${details === '' ? '' : `${details}\n`}Run git status, then commit any changes it lists, including ${INDEX_PATH}.\n`;
}

/**
 * A failed update as the lines a person reads: what it had done to the site's files, what failed,
 * and what was restored.
 */
export function formatFailure(problem: string, files: FilesReport, restored: RestoreReport): string {
  // The site is back on the old version, so the changes to make by hand for the new one are left out.
  const details = formatFiles({ ...files, diffs: [] });
  const before = details === '' ? '' : `Before it failed, the update handled the site's files as follows:\n\n${details}\n`;
  return `${before}${problem}\n\n${formatRestore(restored)}`;
}

/** What a failed update restored. */
function formatRestore({ version, problems, edits }: RestoreReport): string {
  const kept = [...edits].map(([path, copy]) => `${path} was edited during the update. The edited text is at ${copy}.\n`).join('');
  if (problems.length === 0) {
    const first = version === undefined ? 'Every file is as it was.' : `Every file is as it was, and cairn ${version} is installed again.`;
    return `${first}\n${kept}`;
  }
  const lines = problems.map((problem) => `  ${problem.replace(/\n/g, '\n  ')}`);
  return `The update stopped, and the site isn't fully restored:\n${lines.join('\n')}\nRun git status to see which files changed, and restore them. Then run npm ci to reinstall.\n${kept}`;
}
