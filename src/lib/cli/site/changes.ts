// cairn-cms: what `cairn changes` shows a site about a taken-over page: how the installed version's
// stock text differs from the text saved when the site took the page over. The site's own copy takes
// no part, so the site's edits never read as the package's changes. `git` compares the two texts,
// the saved file against the installed text on its standard input, and nothing is written.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CairnError } from '../../diagnostics/error.js';
import type { SiteRecord } from '../../site/record.js';
import { runChild } from './child.js';
import { loadStockIndex } from './stock-index.js';
import { readStockSource } from './stock-source.js';
import { copyPaths, requirePage, stockModule, type InstalledPackage } from './take-over.js';

/** A comparison: the diff to print, empty when the installed version didn't change the page. */
export type ChangesReport =
  | { readonly ok: true; readonly diff: string }
  | { readonly ok: false; readonly problem: string };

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
): Promise<ChangesReport> {
  requirePage(record, name);
  const index = await loadStockIndex(root, record, installed.version);
  if (index.takenOver[name] === undefined) {
    throw new CairnError('site.page-not-taken-over', { message: `${name} isn't taken over, so the site has no copy of it` });
  }
  // The paths come from the name, as take-over made them, never from the index's strings.
  const { pristine } = copyPaths(name);
  const module = stockModule(record, name);
  // `git` exits 1 both for a difference and for a file it can't read, so a missing one fails here.
  await readFile(join(root, pristine));
  const current = await readStockSource(installed.root, module);
  // The flags keep a site's Git settings from changing the output, and a CRLF checkout from reading
  // as a change.
  const flags = ['--no-index', '--no-color', '--no-ext-diff', '--no-textconv', '--ignore-cr-at-eol'];
  const result = await runChild('git', ['diff', ...flags, '--', pristine, '-'], { cwd: root, input: current });
  if (result.code > 1 || (result.code === 1 && result.stdout === '')) return { ok: false, problem: result.stderr.trim() };
  // Git's header names standard input `-`, so the two sides are named here instead.
  const hunks = result.stdout.indexOf('\n@@ ');
  if (hunks === -1) return { ok: true, diff: '' };
  const header = `--- ${pristine}\n+++ ${module}, cairn ${installed.version}`;
  return { ok: true, diff: header + result.stdout.slice(hunks) };
}
