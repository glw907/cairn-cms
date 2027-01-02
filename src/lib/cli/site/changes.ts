// cairn-cms: what `cairn changes` shows a site about a taken-over page: how the installed version's
// stock text differs from the text saved when the site took the page over. The site's own copy takes
// no part, so the site's edits never read as the package's changes, and nothing in the site changes.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SiteRecord } from '../../site/record.js';
import { diffStockText, type StockDiff } from './stock-diff.js';
import { copyPaths, loadStockIndex } from './stock-index.js';
import { readStockSource } from './stock-source.js';
import { requireCopiedPage, requireTakenOver, stockModule, type InstalledPackage } from './take-over.js';

/**
 * Compares a taken-over page's saved stock text with the installed version's text.
 * @param root - the site's root folder
 * @param record - the site's valid record
 * @param name - the view or part, by the name `cairn pages` lists
 * @param installed - the installed package
 * @returns the diff, or what `git` said when it couldn't compare
 * @throws CairnError `site.unknown-page` or `site.page-not-taken-over`
 */
export async function pageChanges(
  root: string,
  record: SiteRecord,
  name: string,
  installed: InstalledPackage,
): Promise<StockDiff> {
  requireCopiedPage(record, name);
  const index = await loadStockIndex(root, record, installed.version);
  requireTakenOver(index, name);
  // The paths come from the name, as take-over made them, never from the index's strings.
  const { pristine } = copyPaths(name);
  const module = stockModule(record, name);
  const saved = await readFile(join(root, pristine), 'utf8');
  const current = await readStockSource(installed.root, module);
  return diffStockText(saved, current, { from: pristine, to: `${module}, cairn ${installed.version}` });
}
