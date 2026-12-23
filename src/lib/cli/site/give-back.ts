// cairn-cms: what `cairn give-back` does to a site. It points each shell that draws a taken-over
// page back at the package, drops the page from the stock index, and deletes the site's copy and the
// saved stock text. Every refusal comes before the first write. The copy is deleted after the shells
// and the index, so no shell or index ever names a file that is gone.
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { CairnError } from '../../diagnostics/error.js';
import { readIfExists } from '../../guidance/install.js';
import type { SiteRecord } from '../../site/record.js';
import { guardStockFiles, hashText, loadStockIndex, STOCK_DIR, writeShells, writeStockIndex } from './stock-index.js';
import { copyPaths, pageShells, requirePage } from './take-over.js';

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
 * Gives a taken-over view or part back to the package.
 * @param root - the site's root folder
 * @param record - the site's valid record
 * @param name - the view or part, by the name `cairn pages` lists
 * @param engine - the installed version
 * @param options - what the command line asked for
 * @param options.force - delete a copy that was edited
 * @returns what it wrote and deleted
 * @throws CairnError `site.unknown-page`, `site.page-not-taken-over`, `site.copy-edited`, or
 *  `site.shell-edited`, each before anything is written
 */
export async function giveBackPage(
  root: string,
  record: SiteRecord,
  name: string,
  engine: string,
  options: { readonly force?: boolean } = {},
): Promise<GiveBackReport> {
  const page = requirePage(record, name);
  const index = await loadStockIndex(root, record, engine);
  if (index.takenOver[name] === undefined) {
    throw new CairnError('site.page-not-taken-over', { message: `${name} isn't taken over, so the site has no copy of it` });
  }
  if (!options.force) await guardCopy(root, name);
  const before = Object.keys(index.takenOver);
  await guardStockFiles(root, index, pageShells(page, record, before));

  const takenOver = Object.fromEntries(Object.entries(index.takenOver).filter(([taken]) => taken !== name));
  const files = await writeShells(root, index, pageShells(page, record, Object.keys(takenOver)));
  await writeStockIndex(root, { engine, files, takenOver });
  // The paths come from the name, as take-over made them, never from the index's strings: a
  // hand-edited index can't point a delete at another file.
  const { copy, pristine } = copyPaths(name);
  await rm(join(root, copy), { force: true });
  await rm(join(root, pristine), { force: true });
  return { name, copy, pristine, shells: page.routes };
}

/** The report as the lines a person reads: the shells rewritten, the files deleted, and what to commit. */
export function formatGiveBack(report: GiveBackReport): string {
  const lines = [`Gave back ${report.name}. The site uses the stock one again.`, '', 'Rewritten without the copy:'];
  for (const path of report.shells) lines.push(`  ${path}`);
  lines.push('', 'Deleted:', `  ${report.copy}`, `  ${report.pristine}`);
  lines.push('', `Commit these changes with ${STOCK_DIR}/index.json.`);
  return `${lines.join('\n')}\n`;
}
