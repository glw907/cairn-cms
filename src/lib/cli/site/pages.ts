// cairn-cms: the list `cairn pages` prints. It joins three readings of a site: the views and parts
// its theme offers, the shells and generated files the installed version writes, and the stock
// index that says what cairn last wrote. A file that hashes to its index entry holds what cairn
// wrote; one that doesn't was edited. A path the index doesn't list yet, such as a route a newer
// version added, is held to the text the installed version writes for it. The module reads files
// and writes none.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { shellFor, themePages } from '../../scaffold/shell.js';
import { siteFiles } from '../../scaffold/site-files.js';
import type { SiteRecord } from '../../site/record.js';
import { firstStockIndex, hashText, readStockIndex } from './stock-index.js';

/** One view or part, and whether the site took it over. */
interface PageRow {
  readonly name: string;
  readonly kind: 'view' | 'part';
  readonly state: 'stock' | 'taken-over';
  readonly routes: readonly string[];
  /** The site's copy, for a taken-over page. */
  readonly copy?: string;
}

/** One shell or generated file, and whether it still holds what cairn wrote. */
interface FileRow {
  readonly path: string;
  readonly kind: 'shell' | 'generated';
  readonly state: 'stock' | 'taken-over' | 'edited' | 'missing';
}

/** The list, as `schema/cairn-pages.schema.json` describes it. */
export interface PagesReport {
  readonly schemaVersion: 1;
  readonly kind: 'pages';
  readonly engine: string;
  readonly theme: string;
  readonly pages: readonly PageRow[];
  readonly files: readonly FileRow[];
}

/** A file's text, or `undefined` when the site has no file at the path. */
async function readIfPresent(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw err;
  }
}

/**
 * Lists a site's pages and the files cairn writes into it.
 * @param root - the site's root folder
 * @param record - the site's valid record
 * @param engine - the installed version
 * @returns the list; with no index, the first index built in memory, never saved
 */
export async function listPages(root: string, record: SiteRecord, engine: string): Promise<PagesReport> {
  const index = (await readStockIndex(root)) ?? firstStockIndex(record, engine);
  const takenOver = Object.keys(index.takenOver);
  const pages = themePages(record).map((page): PageRow => {
    const entry = index.takenOver[page.name];
    return entry === undefined
      ? { name: page.name, kind: page.kind, state: 'stock', routes: page.routes }
      : { name: page.name, kind: page.kind, state: 'taken-over', routes: page.routes, copy: entry.copy };
  });
  const files: FileRow[] = [];
  for (const file of siteFiles(record, { takenOver })) {
    if (file.kind === 'owner') continue;
    const text = await readIfPresent(join(root, file.path));
    const expected = index.files[file.path]?.sha256 ?? hashText(file.text);
    let state: FileRow['state'];
    if (text === undefined) state = 'missing';
    else if (hashText(text) !== expected) state = 'edited';
    else if (file.kind === 'shell' && takenOver.length > 0 && file.text !== shellFor(file.path, record)) state = 'taken-over';
    else state = 'stock';
    files.push({ path: file.path, kind: file.kind, state });
  }
  return { schemaVersion: 1, kind: 'pages', engine, theme: record.theme, pages, files };
}

/** A state as the help text words it: `taken-over` reads as "taken over". */
function words(state: string): string {
  return state.replace('-', ' ');
}

/** The list as the lines a person reads: the pages first, then the files, each with its state. */
export function formatPages(report: PagesReport): string {
  const width = Math.max(...report.pages.map((page) => page.name.length));
  const lines = [`Pages and parts of the ${report.theme} theme, cairn ${report.engine}:`];
  for (const page of report.pages) {
    const where = page.copy === undefined ? '' : `, copy at ${page.copy}`;
    lines.push(`  ${page.name.padEnd(width)}  ${page.kind.padEnd(4)}  ${words(page.state)}${where}`);
  }
  lines.push('', 'Shells and generated files cairn writes:');
  for (const file of report.files) lines.push(`  ${words(file.state).padEnd(10)}  ${file.kind.padEnd(9)}  ${file.path}`);
  return `${lines.join('\n')}\n`;
}
