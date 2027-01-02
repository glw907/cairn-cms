// cairn-cms: what `cairn update` does to a site's shells and generated files. The new version's
// texts come from a child process, since this process still holds the modules of the version it
// replaced. The stock index then decides each file: one that still holds what cairn last wrote takes
// the new text, or goes with a route the new version dropped, and any other is kept and named. The
// files of a feature the site turned off go the same way. A feature's route is written only where no
// file of the owner's answers its address. The
// decision for every file is made before the first write, and checked again at the write, so an edit
// saved in between is kept too.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, posix } from 'node:path';
import { CairnError } from '../../diagnostics/error.js';
import { GENERATED_FILES } from '../../scaffold/generated.js';
import { filesAtAddress, readRouteFiles, routeAddress } from '../../scaffold/route-files.js';
import { findThemePage } from '../../scaffold/shell.js';
import type { SiteFile } from '../../scaffold/site-files.js';
import type { SiteRecord } from '../../site/record.js';
import { childOutput, runChild } from './child.js';
import { droppedPaths, importedPages, isSameRoute, offFeature, UNUSED_HEADING } from './dropped-files.js';
import { removeEmptyFolders, saveFile, type FileLedger } from './saved-files.js';
import { diffStockText } from './stock-diff.js';
import { copyPaths, hashText, readFileState, readStockState, type StockIndex } from './stock-index.js';
import { copyLines, stockModule } from './take-over.js';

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
 * @param index - what the site has taken over, among the rest
 * @param version - what a message calls the installed version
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
    throw new CairnError('site.view-dropped', {
      message: [`site.view-dropped: cairn ${version} no longer ships the stock files for these pages and parts that the site took over:`, ...copyLines(dropped)].join('\n'),
    });
  }
  return files;
}

/** What the index records for a file. */
type IndexEntry = StockIndex['files'][string];

/**
 * One write or deletion an update makes. `entry` is what the index then records, and `was` the hash
 * the file must still have for the change to be made. `unused` marks a file of a feature the site
 * turned off, as against one the new version drops.
 */
export type FileChange =
  | { readonly kind: 'added'; readonly path: string; readonly text: string; readonly entry: IndexEntry }
  | { readonly kind: 'rewritten'; readonly path: string; readonly text: string; readonly entry: IndexEntry; readonly was: string }
  | { readonly kind: 'deleted'; readonly path: string; readonly was: string; readonly unused?: boolean };

/** Why a file someone changed is kept. */
const EDITED = 'edited';

/** Why a file at a path the new version adds is kept. */
const OCCUPIED = 'the new version writes a file here, but the site already has one';

/** A file the update left as it was, and why. */
interface KeptFile {
  readonly path: string;
  readonly why: string;
}

/** What an update will do to the site's shells and generated files. Making the changes completes it. */
export interface FilesPlan {
  readonly changes: FileChange[];
  readonly kept: KeptFile[];
  /** For each kept generated file whose stock text changed, that change as a diff. */
  readonly diffs: string[];
  /** The index's file entries, which each change updates as it is made. */
  readonly files: Record<string, IndexEntry>;
}

/** What an update did to the site's files so far, or left for a person to do. */
export interface FilesReport {
  readonly changed: readonly FileChange[];
  readonly kept: readonly KeptFile[];
  readonly diffs: readonly string[];
}

/** What a plan is made from. */
interface PlanInput {
  /** The site's root folder. */
  readonly root: string;
  /** The site's record, whose `features` says which dropped files the site turned off. */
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

/** Adds the change between the two versions' texts of a generated file someone edited. */
async function planDiff(plan: FilesPlan, { from, to }: PlanInput, path: string, text: string): Promise<void> {
  const before = GENERATED_FILES.get(path);
  if (before === undefined) return;
  const result = await diffStockText(before, text, { from: `${path}, cairn ${from}`, to: `${path}, cairn ${to}` });
  if (!result.ok) plan.diffs.push(`git couldn't compare the two versions of ${path}: ${result.problem}\n`);
  else if (result.diff !== '') plan.diffs.push(result.diff);
}

/** Decides one file the new version writes: added, rewritten, or left as it is. */
async function planWritten(plan: FilesPlan, input: PlanInput, file: SiteFile): Promise<void> {
  const { root, index } = input;
  const { path, kind, text } = file;
  if (kind === 'owner') {
    // The new version leaves this file to the site, whatever the old one did with it.
    delete plan.files[path];
    return;
  }
  const entry = { kind, sha256: hashText(text) };
  const written = index.files[path]?.sha256;
  const state = await readStockState(root, index, { path, text });
  if (state === 'missing' && written !== undefined) {
    plan.kept.push({ path, why: 'deleted from the site, so not written again' });
    return;
  }
  // A file that already holds the new text is cairn's from here on, whoever wrote it there.
  if (state === 'edited' && (await readFileState(root, path, entry.sha256)) !== 'untouched') {
    plan.kept.push({ path, why: written === undefined ? OCCUPIED : EDITED });
    if (written !== undefined) await planDiff(plan, input, path, text);
    return;
  }
  if (state === 'missing') plan.changes.push({ kind: 'added', path, text, entry });
  else if (state === 'untouched' && written !== undefined && written !== entry.sha256) {
    plan.changes.push({ kind: 'rewritten', path, text, entry, was: written });
  } else plan.files[path] = entry;
}

/** Why a dropped file stays because of a kept file beside it in its route. */
function besideKept(path: string, reasons: ReadonlyMap<string, string>): string | undefined {
  const beside = [...reasons].find(([other]) => isSameRoute(path, other));
  return beside && `${posix.basename(beside[0])} beside it ${beside[1]}`;
}

/** The files of one address that a feature adds. */
interface FeatureRoute {
  readonly feature: string;
  readonly address: string;
  readonly files: readonly SiteFile[];
}

/** The routes the new version writes for the site's features, one for each address. */
function featureRoutes(next: readonly SiteFile[]): FeatureRoute[] {
  const routes = new Map<string, { feature: string; address: string; files: SiteFile[] }>();
  for (const file of next) {
    if (file.feature === undefined || !file.path.startsWith('src/routes/')) continue;
    const address = routeAddress(file.path);
    const key = `${file.feature} ${address}`;
    const route = routes.get(key) ?? { feature: file.feature, address, files: [] };
    route.files.push(file);
    routes.set(key, route);
  }
  return [...routes.values()];
}

/**
 * The first file of the owner's at a feature's address: one that answers the address from any
 * folder, or one that sits where cairn writes. A file the index lists is cairn's while nobody has
 * edited it, and one at cairn's own path stays cairn's after an edit.
 */
async function ownersFile({ root, index }: PlanInput, files: readonly SiteFile[], answering: readonly string[]): Promise<string | undefined> {
  const own = new Map(files.map((file) => [file.path, file.text]));
  for (const path of new Set([...own.keys(), ...answering])) {
    const written = index.files[path]?.sha256;
    if (written !== undefined && own.has(path)) continue;
    const text = own.get(path);
    const expected = written ?? (text === undefined ? undefined : hashText(text));
    if (expected === undefined || (await readFileState(root, path, expected)) === 'edited') return path;
  }
  return undefined;
}

/**
 * Decides the routes of the site's features, whose files wait on what answers the address already.
 * An address the owner's file answers gets none of them, since SvelteKit builds only one route for
 * it. An address nothing answers gets all of them, even those the index lists as deleted, since the
 * build fails on a feature with no route and sends the owner here.
 * @returns the paths this decided, which `planWritten` then skips
 */
async function planFeatureRoutes(plan: FilesPlan, input: PlanInput): Promise<ReadonlySet<string>> {
  const decided = new Set<string>();
  const routes = featureRoutes(input.next);
  if (routes.length === 0) return decided;
  const present = await readRouteFiles(input.root);
  for (const { feature, address, files } of routes) {
    const answering = filesAtAddress(present, address);
    const occupier = await ownersFile(input, files, answering);
    if (occupier !== undefined) {
      plan.kept.push({ path: occupier, why: `this file answers ${address}, so the ${feature} feature's files for ${address} were not written` });
    } else if (answering.length > 0) continue;
    for (const { path, kind, text } of files) {
      if (kind === 'owner') continue;
      if (occupier === undefined) {
        if ((await readFileState(input.root, path, hashText(text))) !== 'missing') continue;
        plan.changes.push({ kind: 'added', path, text, entry: { kind, sha256: hashText(text) } });
      }
      decided.add(path);
    }
  }
  return decided;
}

/** Names each copy that only a turned-off feature's deleted files drew. */
function reportUnusedCopies(plan: FilesPlan, record: SiteRecord, names: ReadonlySet<string>): void {
  for (const name of names) {
    const feature = findThemePage(record, name)?.feature;
    if (feature === undefined || record.features.includes(feature)) continue;
    plan.kept.push({ path: copyPaths(name).copy, why: `your copy of ${name}; no page uses it while the ${feature} feature is off` });
  }
}

/**
 * Decides every file cairn no longer writes for the site: deleted, or left as it is. A route the new
 * version drops stays while it draws the owner's copy. One the site turned off goes all the same,
 * and the copy stays for the day the feature is on again.
 */
async function planDropped(plan: FilesPlan, { root, record, index, next }: PlanInput): Promise<void> {
  const present: string[] = [];
  const unused = new Set<string>();
  // Why a file stays on its own account, worded to follow `it`.
  const reasons = new Map(plan.kept.filter(({ why }) => why === EDITED).map(({ path }) => [path, 'was edited']));
  for (const path of droppedPaths(index, next)) {
    const state = await readFileState(root, path, index.files[path].sha256);
    if (state === 'missing') {
      delete plan.files[path];
      continue;
    }
    present.push(path);
    const off = offFeature(path, record) !== undefined;
    const copies = off ? [] : (await importedPages(root, index, path)).map((name) => copyPaths(name).copy);
    if (copies.length > 0) reasons.set(path, `uses ${copies.join(' and ')}`);
    else if (state === 'edited') reasons.set(path, 'was edited');
  }
  for (const path of present) {
    const own = reasons.get(path);
    const why = own === undefined ? besideKept(path, reasons) : `it ${own}`;
    const off = offFeature(path, record) !== undefined;
    if (why === undefined) {
      plan.changes.push({ kind: 'deleted', path, was: index.files[path].sha256, ...(off && { unused: true }) });
      if (off) for (const name of await importedPages(root, index, path)) unused.add(name);
    } else {
      plan.kept.push({ path, why: `${off ? 'the site' : 'cairn'} no longer ${off ? 'uses' : 'writes'} it; kept because ${why}` });
    }
  }
  reportUnusedCopies(plan, record, unused);
}

/** Decides what an update does with every shell and generated file. It writes nothing in the site. */
export async function planSiteFiles(input: PlanInput): Promise<FilesPlan> {
  const plan: FilesPlan = { changes: [], kept: [], diffs: [], files: { ...input.index.files } };
  const decided = await planFeatureRoutes(plan, input);
  for (const file of input.next) if (!decided.has(file.path)) await planWritten(plan, input, file);
  await planDropped(plan, input);
  return plan;
}

/** Makes one change, or returns `false` when someone changed the file since the plan was made. */
async function makeChange(root: string, change: FileChange, { saved, written }: FileLedger): Promise<boolean> {
  const { path } = change;
  const file = join(root, path);
  if (change.kind !== 'added' && (await readFileState(root, path, change.was)) !== 'untouched') return false;
  saved.set(path, change.kind === 'added' ? null : await saveFile(root, path));
  if (change.kind === 'deleted') {
    await rm(file);
    await removeEmptyFolders(root, path);
    written.set(path, null);
    return true;
  }
  await mkdir(dirname(file), { recursive: true });
  try {
    await writeFile(file, change.text, { flag: change.kind === 'added' ? 'wx' : 'w' });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
    saved.delete(path);
    return false;
  }
  written.set(path, Buffer.from(change.text));
  return true;
}

/**
 * Makes a plan's changes, and records each as it is made, so a run that stops partway can say what
 * it had done and put it back. A file someone changed since the plan was made joins the kept ones.
 * @param root - the site's root folder
 * @param plan - the plan, whose index entries and kept files this completes
 * @param done - the list each change joins once it is made
 * @param ledger - where each file is saved before its change
 */
export async function applyFileChanges(root: string, plan: FilesPlan, done: FileChange[], ledger: FileLedger): Promise<void> {
  for (const change of plan.changes) {
    if (!(await makeChange(root, change, ledger))) {
      plan.kept.push({ path: change.path, why: change.kind === 'added' ? OCCUPIED : EDITED });
      continue;
    }
    if (change.kind === 'deleted') delete plan.files[change.path];
    else plan.files[change.path] = change.entry;
    done.push(change);
  }
}

/** How a report heads each kind of change, a turned-off feature's deletions apart from a version's. */
const CHANGE_HEADINGS: readonly { readonly heading: string; readonly covers: (change: FileChange) => boolean }[] = [
  { heading: "Rewritten with the new version's text:", covers: ({ kind }) => kind === 'rewritten' },
  { heading: 'Added:', covers: ({ kind }) => kind === 'added' },
  { heading: 'Deleted, because the new version no longer writes them:', covers: (change) => change.kind === 'deleted' && change.unused !== true },
  { heading: `Deleted, ${UNUSED_HEADING}`, covers: (change) => change.kind === 'deleted' && change.unused === true },
];

/** The report as the lines a person reads, or an empty string when no file changed or was kept. */
export function formatFiles(report: FilesReport): string {
  const blocks: string[] = [];
  for (const { heading, covers } of CHANGE_HEADINGS) {
    const paths = report.changed.filter(covers).map((change) => `  ${change.path}\n`);
    if (paths.length > 0) blocks.push(`${heading}\n${paths.join('')}`);
  }
  if (report.kept.length > 0) {
    blocks.push(`Not changed:\n${report.kept.map(({ path, why }) => `  ${path} (${why})\n`).join('')}`);
  }
  if (report.diffs.length > 0) {
    blocks.push('The new version has new text for these edited files. Make each change by hand:\n', ...report.diffs);
  }
  return blocks.join('\n');
}
