// cairn-cms: what `cairn update` does to a site's shells and generated files. The new version's
// texts come from a child process, since this process still holds the modules of the version it
// replaced. The stock index then decides each file: one that still holds what cairn last wrote takes
// the new text, or goes with a route the new version dropped, and any other is kept and named. The
// decision for every file is made before the first write, so the caller can save what a write
// changes and put it back.
import { mkdir, mkdtemp, rm, rmdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { CairnError } from '../../diagnostics/error.js';
import { readIfExists } from '../../guidance/install.js';
import { themePages } from '../../scaffold/shell.js';
import { siteFiles, type SiteFile } from '../../scaffold/site-files.js';
import type { SiteRecord } from '../../site/record.js';
import { childOutput, runChild } from './child.js';
import { diffStockText } from './stock-diff.js';
import { hashText, type StockIndex } from './stock-index.js';
import { copyPaths, isOccupied, stockModule } from './take-over.js';

/**
 * The child that reads the installed version. It takes the record and the taken-over pages as JSON
 * on standard input, and prints the pages whose stock file the package no longer has, and, when it
 * has them all, every file the published `./scaffold` entry writes for the site.
 */
const READ_NEW_FILES = `
import { existsSync, readFileSync } from 'node:fs';
const { record, pages } = JSON.parse(readFileSync(0, 'utf8'));
const manifest = import.meta.resolve('@glw907/cairn-cms/package.json');
const dropped = pages.filter(({ module }) => !existsSync(new URL('src/lib/' + module, manifest))).map(({ name }) => name);
let files = [];
if (dropped.length === 0) {
  const { siteFiles } = await import('@glw907/cairn-cms/scaffold');
  files = siteFiles(record, { takenOver: pages.map(({ name }) => name) });
}
process.stdout.write(JSON.stringify({ dropped, files }));
`;

/**
 * Reads every file the version just installed writes for the site.
 * @param root - the site's root folder
 * @param record - the site's record
 * @param index - the index the update works from
 * @param version - the version just installed, for a message
 * @returns the files, as that version's `siteFiles` lists them
 * @throws CairnError `site.view-dropped` when the version has no stock file for a taken-over page, or
 *  `site.update-check-failed` when it can't list its files
 */
export async function readNewSiteFiles(
  root: string,
  record: SiteRecord,
  index: StockIndex,
  version: string,
): Promise<SiteFile[]> {
  // The module comes from the name and the record's theme, never from the index's strings.
  const pages = Object.keys(index.takenOver).map((name) => ({ name, module: stockModule(record, name) }));
  const input = JSON.stringify({ record, pages });
  const result = await runChild(process.execPath, ['--input-type=module', '-e', READ_NEW_FILES], { cwd: root, input });
  if (result.code !== 0) {
    throw new CairnError('site.update-check-failed', {
      message: `site.update-check-failed: cairn ${version} couldn't list the files it writes for this site:\n${childOutput(result)}`,
    });
  }
  const { dropped, files } = JSON.parse(result.stdout) as { dropped: string[]; files: SiteFile[] };
  if (dropped.length > 0) {
    const copies = dropped.map((name) => `  ${name}, at ${copyPaths(name).copy}`);
    throw new CairnError('site.view-dropped', {
      message: [`site.view-dropped: cairn ${version} no longer has these pages and parts the site took over:`, ...copies].join('\n'),
    });
  }
  return files;
}

/** One write or deletion an update makes. */
export type FileChange =
  | { readonly kind: 'rewritten' | 'added'; readonly path: string; readonly text: string }
  | { readonly kind: 'deleted'; readonly path: string };

/** A file the update left as it was, and why. */
interface KeptFile {
  readonly path: string;
  readonly why: string;
}

/** What an update will do to the site's shells and generated files. */
export interface FilesPlan {
  readonly changes: readonly FileChange[];
  readonly kept: readonly KeptFile[];
  /** For each kept generated file whose stock text changed, that change as a diff. */
  readonly diffs: readonly string[];
  /** The index's file entries once every change is made. */
  readonly files: StockIndex['files'];
}

/** What an update did to the site's files so far, or left for a person to do. */
export interface FilesReport {
  readonly changed: readonly FileChange[];
  readonly kept: readonly KeptFile[];
  readonly diffs: readonly string[];
}

/**
 * Why each file of the dropped routes stays, for those that do. A page and its load type-check only
 * as a pair, so one file that stays keeps every file cairn wrote beside it.
 * @param dropped - the files the new version no longer writes
 * @param reasons - why a file stays on its own account, worded to follow `it` or `which`
 */
function keptWithRoutes(dropped: readonly string[], reasons: ReadonlyMap<string, string>): KeptFile[] {
  return dropped.flatMap((path) => {
    const own = reasons.get(path);
    if (own !== undefined) return [{ path, why: `cairn no longer writes it, and it ${own}` }];
    if (!path.startsWith('src/routes/')) return [];
    const beside = dropped.find((other) => reasons.has(other) && posix.dirname(other) === posix.dirname(path));
    if (beside === undefined) return [];
    return [{ path, why: `cairn no longer writes it, and it goes with ${posix.basename(beside)}, which ${reasons.get(beside)}` }];
  });
}

/** What a plan is made from. */
interface PlanInput {
  /** The site's root folder. */
  readonly root: string;
  readonly record: SiteRecord;
  /** The index the update works from. */
  readonly index: StockIndex;
  /** Every file the version just installed writes for the site. */
  readonly next: readonly SiteFile[];
  /** The version this process runs, which the update replaced. */
  readonly from: string;
  /** The version just installed. */
  readonly to: string;
}

/** The change between the two versions' texts of a generated file, or an empty string when there is none. */
async function stockChange({ root, from, to }: PlanInput, path: string, before: string, after: string): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'cairn-stock-'));
  try {
    const old = join(folder, 'stock');
    await writeFile(old, before);
    const result = await diffStockText(root, old, after, { from: `${path}, cairn ${from}`, to: `${path}, cairn ${to}` });
    return result.ok ? result.diff : `git couldn't compare the two versions of ${path}: ${result.problem}\n`;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

/** Decides what an update does with every shell and generated file. It writes nothing in the site. */
export async function planSiteFiles(input: PlanInput): Promise<FilesPlan> {
  const { root, record, index, next } = input;
  const files = { ...index.files };
  const changes: FileChange[] = [];
  const kept: KeptFile[] = [];
  const diffs: string[] = [];
  const takenOver = Object.keys(index.takenOver);
  const running = new Map(siteFiles(record, { takenOver }).map((file) => [file.path, file.text]));

  for (const file of next) {
    if (file.kind === 'owner') {
      // The new version leaves this file to the site, whatever the old one did with it.
      delete files[file.path];
      continue;
    }
    const { path, kind, text } = file;
    const entry = { kind, sha256: hashText(text) };
    const written = index.files[path]?.sha256;
    if (!(await isOccupied(join(root, path)))) {
      if (written === undefined) {
        changes.push({ kind: 'added', path, text });
        files[path] = entry;
      } else {
        kept.push({ path, why: 'deleted from the site, so not written again' });
      }
      continue;
    }
    const current = await readIfExists(join(root, path));
    const hash = current === null ? undefined : hashText(current);
    if (hash === entry.sha256) {
      files[path] = entry;
    } else if (written !== undefined && hash === written) {
      changes.push({ kind: 'rewritten', path, text });
      files[path] = entry;
    } else {
      kept.push({ path, why: written === undefined ? 'cairn now writes this file, and the site already has one' : 'edited' });
      const before = running.get(path);
      if (kind !== 'generated' || written === undefined || before === undefined) continue;
      const diff = await stockChange(input, path, before, text);
      if (diff !== '') diffs.push(diff);
    }
  }

  const listed = new Set(next.map((file) => file.path));
  const present: string[] = [];
  const reasons = new Map<string, string>();
  for (const [path, { sha256 }] of Object.entries(index.files)) {
    // A path that climbs out of the site can only come from a hand-edited index.
    if (listed.has(path) || posix.normalize(path).startsWith('..')) continue;
    if (!(await isOccupied(join(root, path)))) {
      delete files[path];
      continue;
    }
    present.push(path);
    const copies = themePages(record).filter((page) => takenOver.includes(page.name) && page.routes.includes(path));
    const current = await readIfExists(join(root, path));
    if (copies.length > 0) reasons.set(path, `uses ${copies.map((page) => copyPaths(page.name).copy).join(' and ')}`);
    else if (current === null || hashText(current) !== sha256) reasons.set(path, 'was edited');
  }
  const staying = keptWithRoutes(present, reasons);
  kept.push(...staying);
  for (const path of present) {
    if (staying.some((file) => file.path === path)) continue;
    changes.push({ kind: 'deleted', path });
    delete files[path];
  }
  return { changes, kept, diffs, files };
}

/** Deletes each folder above a deleted file that is now empty, up to the site's root. */
export async function removeEmptyFolders(root: string, path: string): Promise<void> {
  try {
    for (let folder = posix.dirname(path); folder !== '.'; folder = posix.dirname(folder)) await rmdir(join(root, folder));
  } catch {
    // The first folder that still holds something ends the climb.
  }
}

/**
 * Makes a plan's changes, and records each as it is made, so a run that stops partway can say what
 * it had done.
 * @param root - the site's root folder
 * @param changes - the changes to make
 * @param done - the list each change joins once it is made
 */
export async function applyFileChanges(root: string, changes: readonly FileChange[], done: FileChange[]): Promise<void> {
  for (const change of changes) {
    const file = join(root, change.path);
    if (change.kind === 'deleted') {
      await rm(file);
      await removeEmptyFolders(root, change.path);
    } else {
      await mkdir(dirname(file), { recursive: true });
      // The exclusive flag stops the run at a file that appeared since the plan was made.
      await writeFile(file, change.text, { flag: change.kind === 'added' ? 'wx' : 'w' });
    }
    done.push(change);
  }
}

/** How a report heads each kind of change. */
const CHANGE_HEADINGS: readonly (readonly [FileChange['kind'], string])[] = [
  ['rewritten', "Rewritten with the new version's text:"],
  ['added', 'Written for the first time:'],
  ['deleted', 'Deleted, since the new version no longer writes them:'],
];

/** The report as the lines a person reads, or an empty string when no file changed or was kept. */
export function formatFiles(report: FilesReport): string {
  const blocks: string[] = [];
  for (const [kind, heading] of CHANGE_HEADINGS) {
    const paths = report.changed.filter((change) => change.kind === kind).map((change) => `  ${change.path}\n`);
    if (paths.length > 0) blocks.push(`${heading}\n${paths.join('')}`);
  }
  if (report.kept.length > 0) {
    blocks.push(`Left as they are:\n${report.kept.map(({ path, why }) => `  ${path} (${why})\n`).join('')}`);
  }
  if (report.diffs.length > 0) {
    blocks.push('The new version changes these edited files. Make each change by hand:\n', ...report.diffs);
  }
  return blocks.join('\n');
}
