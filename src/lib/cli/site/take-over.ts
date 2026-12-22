// cairn-cms: what `cairn take-over` does to a site. It copies one of the theme's views or parts to
// `src/theme/`, saves the same stock text under `.cairn-stock/`, points each shell that draws the
// page at the copy, and records all of it in the stock index. Every refusal comes before the first
// write. The index is written last, so an index never names a copy that isn't there.
import { lstat, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { CairnError } from '../../diagnostics/error.js';
import { shellFor, themePages } from '../../scaffold/shell.js';
import type { SiteRecord } from '../../site/record.js';
import { guardStockFiles, hashText, loadStockIndex, STOCK_DIR, writeStockIndex, type StockIndex } from './stock-index.js';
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
  const offered = themePages(record);
  const page = offered.find((candidate) => candidate.name === name);
  if (page === undefined) {
    const names = offered.map((candidate) => candidate.name).join(', ');
    throw new CairnError('site.unknown-page', {
      message: `The ${record.theme} theme has no page or part named ${name}${names === '' ? '' : `. It has ${names}`}`,
    });
  }
  const index = await loadStockIndex(root, record, installed.version);
  const existing = index.takenOver[name];
  if (existing !== undefined) {
    throw new CairnError('site.page-taken-over', { message: `${name} is already taken over. The site's copy is ${existing.copy}` });
  }

  const module = `themes/${record.theme}/${name}.svelte`;
  const copy = `src/theme/${name}.svelte`;
  const pristine = `${STOCK_DIR}/${copy}`;
  const text = await readStockSource(installed.root, module);
  if (await isOccupied(join(root, copy))) {
    throw new CairnError('site.path-taken', { message: `${copy} already exists, and the copy of ${name} goes there` });
  }
  const before = Object.keys(index.takenOver);
  await guardStockFiles(
    root,
    index,
    page.routes.map((path) => ({ path, text: shellFor(path, record, { takenOver: before }) })),
  );

  const takenOver = [...before, name];
  const shells = page.routes.map((path) => ({ path, text: shellFor(path, record, { takenOver }) }));
  await mkdir(dirname(join(root, pristine)), { recursive: true });
  await mkdir(dirname(join(root, copy)), { recursive: true });
  await writeFile(join(root, pristine), text);
  // The exclusive flag keeps a file that appeared since the check above.
  await writeFile(join(root, copy), text, { flag: 'wx' });
  for (const shell of shells) await writeFile(join(root, shell.path), shell.text);
  const files: Record<string, StockIndex['files'][string]> = { ...index.files };
  for (const shell of shells) files[shell.path] = { kind: 'shell', sha256: hashText(shell.text) };
  const entry = { copy, module, engine: installed.version, pristine };
  await writeStockIndex(root, { engine: installed.version, files, takenOver: { ...index.takenOver, [name]: entry } });
  return { name, copy, pristine, shells: page.routes };
}

/** The report as the lines a person reads: the copy, the shells that import it, and what to commit. */
export function formatTakeOver(report: TakeOverReport): string {
  const lines = [`Took over ${report.name}. Edit the site's copy at ${report.copy}.`, '', 'These shells now import the copy:'];
  for (const path of report.shells) lines.push(`  ${path}`);
  lines.push('', `The stock text is saved at ${report.pristine}. Commit ${STOCK_DIR}/ with the copy and the shells.`);
  return `${lines.join('\n')}\n`;
}
