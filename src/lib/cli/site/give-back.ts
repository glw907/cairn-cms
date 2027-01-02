// cairn-cms: what `cairn give-back` does to a site. It points each shell that draws a taken-over
// page back at the package, drops the page from the stock index, and deletes the site's copy and the
// saved stock text. `cairn update` keeps a route the new version dropped while its shell imports the
// copy, so the route's files go here, with the copy. So do those of a feature the site turned off,
// when no update has deleted them yet. Every refusal comes before the first write. The
// copy is deleted last, so no shell or index ever names a copy that is gone.
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { CairnError } from '../../diagnostics/error.js';
import { readIfExists } from '../../guidance/install.js';
import { siteFiles } from '../../scaffold/site-files.js';
import type { SiteRecord } from '../../site/record.js';
import { findThemePage } from '../../scaffold/shell.js';
import { droppedPaths, importedPages, isSameRoute, offFeature, UNUSED_HEADING } from './dropped-files.js';
import { removeEmptyFolders } from './saved-files.js';
import { copyPaths, guardStockFiles, hashText, loadStockIndex, readFileState, STOCK_DIR, writeShells, writeStockIndex, type StockIndex } from './stock-index.js';
import { pageShells, requireCopiedPage, requireTakenOver } from './take-over.js';

/** What a give-back wrote and deleted, each path from the site's root. */
export interface GiveBackReport {
  /** The view or part, by its file's stem. */
  readonly name: string;
  /** The site's copy, now deleted. */
  readonly copy: string;
  /** The saved stock text, now deleted. */
  readonly pristine: string;
  /** The shells rewritten without the copy. */
  readonly shells: readonly string[];
  /** The files deleted from routes the installed version no longer writes. */
  readonly dropped: readonly string[];
  /** The files deleted from routes of a feature the site has off. */
  readonly unused: readonly string[];
  /** The feature the view belongs to, when the site has it off. */
  readonly off?: string;
}

/**
 * Stops a give-back that would delete an edit. A copy that is already gone holds none; one whose
 * saved text is gone can't be checked, so it counts as edited.
 */
async function guardCopy(root: string, name: string): Promise<void> {
  const { copy, pristine } = copyPaths(name);
  const [mine, saved] = await Promise.all([readIfExists(join(root, copy)), readIfExists(join(root, pristine))]);
  if (mine === null || (saved !== null && hashText(mine) === hashText(saved))) return;
  const what = saved === null ? `can't be checked, since ${pristine} is gone` : 'was edited';
  throw new CairnError('site.copy-edited', { message: `site.copy-edited: the copy of ${name} at ${copy} ${what}` });
}

/**
 * The files that go with a copy: each dropped shell that imports it, and the dropped files beside
 * that shell in its route. One already gone needs nothing.
 * @throws CairnError `site.shell-edited`, naming each of them that someone edited
 */
async function requireDroppedFiles(root: string, record: SiteRecord, index: StockIndex, name: string): Promise<string[]> {
  const dropped = droppedPaths(index, siteFiles(record));
  const importers: string[] = [];
  for (const path of dropped) if ((await importedPages(root, index, path)).includes(name)) importers.push(path);
  const going: string[] = [];
  const edited: string[] = [];
  for (const path of dropped) {
    if (!importers.some((importer) => path === importer || isSameRoute(path, importer))) continue;
    const state = await readFileState(root, path, index.files[path].sha256);
    if (state === 'untouched') going.push(path);
    else if (state === 'edited') edited.push(`  ${path}`);
  }
  if (edited.length > 0) {
    const why = `Giving ${name} back would delete these files, which cairn no longer writes for this site, but they don't hold the text cairn wrote:`;
    throw new CairnError('site.shell-edited', { message: [why, ...edited].join('\n') });
  }
  return going;
}

/**
 * Gives a taken-over view or part back to the package.
 * @param root - the site's root folder
 * @param record - the site's valid record
 * @param name - the view or part, by the name `cairn pages` lists
 * @param engine - the installed version
 * @param force - delete a copy that was edited
 * @returns what it wrote and deleted
 * @throws CairnError `site.unknown-page`, `site.page-not-taken-over`, `site.copy-edited`, or
 *  `site.shell-edited`, each before anything is written
 */
export async function giveBackPage(
  root: string,
  record: SiteRecord,
  name: string,
  engine: string,
  force = false,
): Promise<GiveBackReport> {
  const page = requireCopiedPage(record, name);
  const index = await loadStockIndex(root, record, engine);
  requireTakenOver(index, name);
  if (!force) await guardCopy(root, name);
  const before = Object.keys(index.takenOver);
  await guardStockFiles(root, index, pageShells(page, record, before));
  const dropped = await requireDroppedFiles(root, record, index, name);

  const takenOver = Object.fromEntries(Object.entries(index.takenOver).filter(([taken]) => taken !== name));
  const files = { ...(await writeShells(root, index, pageShells(page, record, Object.keys(takenOver)))) };
  for (const path of dropped) {
    await rm(join(root, path), { force: true });
    await removeEmptyFolders(root, path);
    delete files[path];
  }
  await writeStockIndex(root, { engine, files, takenOver });
  // These paths come from the name, as take-over made them, never from the index's strings: a
  // hand-edited index can't point a delete at another file.
  const { copy, pristine } = copyPaths(name);
  await rm(join(root, copy), { force: true });
  await rm(join(root, pristine), { force: true });
  const unused = dropped.filter((path) => offFeature(path, record) !== undefined);
  const feature = findThemePage(record, name)?.feature;
  return {
    name,
    copy,
    pristine,
    shells: page.routes,
    dropped: dropped.filter((path) => !unused.includes(path)),
    unused,
    ...(feature !== undefined && !record.features.includes(feature) && { off: feature }),
  };
}

/** The report as the lines a person reads: the shells rewritten, each file deleted, and what to commit. */
export function formatGiveBack(report: GiveBackReport): string {
  const now = report.off === undefined ? 'The site uses the stock one again.' : `No page uses it while the ${report.off} feature is off.`;
  const lines = [`Gave back ${report.name}. ${now}`];
  if (report.shells.length > 0) lines.push('', 'Rewritten without the copy:', ...report.shells.map((path) => `  ${path}`));
  lines.push('', 'Deleted:', `  ${report.copy}`, `  ${report.pristine}`);
  if (report.dropped.length > 0) {
    lines.push('', 'Also deleted, because the installed version no longer writes them:');
    for (const path of report.dropped) lines.push(`  ${path}`);
  }
  if (report.unused.length > 0) lines.push('', `Also deleted, ${UNUSED_HEADING}`, ...report.unused.map((path) => `  ${path}`));
  lines.push('', `Commit these changes with ${STOCK_DIR}/index.json.`);
  return `${lines.join('\n')}\n`;
}
