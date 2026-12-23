// cairn-cms: what `cairn take-over` does to a site. It copies one of the theme's views or parts to
// `src/theme/`, saves the same stock text under `.cairn-stock/`, points each shell that draws the
// page at the copy, and records all of it in the stock index. Every refusal comes before the first
// write. The index is written last, so an index never names a copy that isn't there.
import { lstat, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { CairnError } from '../../diagnostics/error.js';
import { resolveInstalledVersion, resolveSourceRoot } from '../../guidance/install.js';
import { shellFor, themePages, type ThemePage } from '../../scaffold/shell.js';
import type { SiteRecord } from '../../site/record.js';
import { guardStockFiles, loadStockIndex, STOCK_DIR, writeShells, writeStockIndex, type StockIndex } from './stock-index.js';
import { readStockSource } from './stock-source.js';

/** The installed package a page is copied from. */
export interface InstalledPackage {
  /** The package's root folder. */
  readonly root: string;
  /** The installed version. */
  readonly version: string;
}

/** What a take-over wrote, each path from the site's root. */
export interface TakeOverReport {
  /** The view or part, by its file's stem. */
  readonly name: string;
  /** The site's copy. */
  readonly copy: string;
  /** The saved stock text. */
  readonly pristine: string;
  /** The shells that now import the copy. */
  readonly shells: readonly string[];
}

/** Whether anything sits at a path, a link that points nowhere included. */
async function isOccupied(path: string): Promise<boolean> {
  try {
    await lstat(path);
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw err;
  }
}

/**
 * The view or part a command was given, as the record's theme offers it.
 * @param record - the site's record
 * @param name - the name typed after the command
 * @returns the view or part
 * @throws CairnError `site.unknown-page` when the theme offers none by that name
 */
export function requirePage(record: SiteRecord, name: string): ThemePage {
  const offered = themePages(record);
  const page = offered.find((candidate) => candidate.name === name);
  if (page !== undefined) return page;
  const names = offered.map((candidate) => candidate.name).join(', ');
  throw new CairnError('site.unknown-page', {
    message: `The ${record.theme} theme has no page or part named ${name}${names === '' ? '' : `. It has ${names}`}`,
  });
}

/**
 * Refuses a view or part the site hasn't taken over, which leaves no copy to work on.
 * @param index - the index the command works from
 * @param name - the view or part
 * @throws CairnError `site.page-not-taken-over`
 */
export function requireTakenOver(index: StockIndex, name: string): void {
  if (index.takenOver[name] !== undefined) return;
  throw new CairnError('site.page-not-taken-over', { message: `${name} isn't taken over, so the site has no copy of it` });
}

/** The installed package a command copies and compares from. */
export function installedPackage(): InstalledPackage {
  return { root: resolveSourceRoot('.'), version: resolveInstalledVersion() };
}

/** Where a page's copy and its saved stock text sit, each from the site's root. */
export function copyPaths(name: string): { readonly copy: string; readonly pristine: string } {
  const copy = `src/theme/${name}.svelte`;
  return { copy, pristine: `${STOCK_DIR}/${copy}` };
}

/** Each page with its copy, as the indented lines of a message. */
export function copyLines(names: readonly string[]): string[] {
  return names.map((name) => `  ${name}, at ${copyPaths(name).copy}`);
}

/** A view or part's stock file inside the package's library, in the record's theme. */
export function stockModule(record: SiteRecord, name: string): string {
  return `themes/${record.theme}/${name}.svelte`;
}

/** Each shell that draws a page, with the text it holds when the site has taken over `takenOver`. */
export function pageShells(page: ThemePage, record: SiteRecord, takenOver: readonly string[]) {
  return page.routes.map((path) => ({ path, text: shellFor(path, record, { takenOver }) }));
}

/**
 * Takes over a view or a part of the site's theme.
 * @param root - the site's root folder
 * @param record - the site's valid record
 * @param name - the view or part, by the name `cairn pages` lists
 * @param installed - the installed package the copy comes from
 * @returns what it wrote
 * @throws CairnError `site.unknown-page`, `site.page-taken-over`, `site.import-unpublished`,
 *  `site.path-taken`, or `site.shell-edited`, each before anything is written
 */
export async function takeOverPage(
  root: string,
  record: SiteRecord,
  name: string,
  installed: InstalledPackage,
): Promise<TakeOverReport> {
  const page = requirePage(record, name);
  const index = await loadStockIndex(root, record, installed.version);
  const existing = index.takenOver[name];
  if (existing !== undefined) {
    throw new CairnError('site.page-taken-over', { message: `${name} is already taken over. The site's copy is ${existing.copy}` });
  }

  const module = stockModule(record, name);
  const { copy, pristine } = copyPaths(name);
  const text = await readStockSource(installed.root, module);
  if (await isOccupied(join(root, copy))) {
    throw new CairnError('site.path-taken', { message: `The copy of ${name} belongs at ${copy}, but that file already exists` });
  }
  const before = Object.keys(index.takenOver);
  await guardStockFiles(root, index, pageShells(page, record, before));

  const shells = pageShells(page, record, [...before, name]);
  // The copy goes first, and its exclusive flag stops the run at a file that appeared since the check.
  await mkdir(dirname(join(root, copy)), { recursive: true });
  await writeFile(join(root, copy), text, { flag: 'wx' });
  await mkdir(dirname(join(root, pristine)), { recursive: true });
  await writeFile(join(root, pristine), text);
  const files = await writeShells(root, index, shells);
  const entry = { copy, module, engine: installed.version, pristine };
  await writeStockIndex(root, { engine: installed.version, files, takenOver: { ...index.takenOver, [name]: entry } });
  return { name, copy, pristine, shells: page.routes };
}

/** The report as the lines a person reads: the copy, the shells that import it, and what to commit. */
export function formatTakeOver(report: TakeOverReport): string {
  const lines = [`Took over ${report.name}. Edit the site's copy at ${report.copy}.`, '', 'Now importing the copy:'];
  for (const path of report.shells) lines.push(`  ${path}`);
  lines.push('', `The stock text is saved at ${report.pristine}. Commit ${STOCK_DIR}/ with the copy and the shells.`);
  return `${lines.join('\n')}\n`;
}
