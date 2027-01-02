// cairn-cms: what `cairn take-over` does to a site. It copies one of the theme's views or parts to
// `src/theme/`, saves the same stock text under `.cairn-stock/`, points each shell that draws the
// page at the copy, and records all of it in the stock index. Every refusal comes before the first
// write. The index is written last, so an index never names a copy that isn't there, and a run that
// fails before then puts each file back, so the next run starts from the site as it was.
import { lstat, mkdir, open, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { CairnError } from '../../diagnostics/error.js';
import { resolveInstalledVersion, resolveSourceRoot } from '../../guidance/install.js';
import { findThemePage, shellFor, themePages, type ThemePage } from '../../scaffold/shell.js';
import type { SiteRecord } from '../../site/record.js';
import { messageOf, putBackFiles, saveFile, type SavedFile } from './saved-files.js';
import { copyPaths, guardStockFiles, loadStockIndex, STOCK_DIR, writeShells, writeStockIndex, type StockIndex } from './stock-index.js';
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

/** What came of a take-over that passed every refusal. */
export type TakeOverResult =
  | { readonly ok: true; readonly report: TakeOverReport }
  | {
      readonly ok: false;
      /** What stopped the run. */
      readonly problem: string;
      /** Each file the run couldn't put back, and why. Empty when the site is as it was. */
      readonly left: readonly string[];
    };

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
 * The view or part a command was given, as the site can take it over.
 * @param record - the site's record
 * @param name - the name typed after the command
 * @returns the view or part
 * @throws CairnError `site.unknown-page` when the theme has none by that name, or its feature is off
 */
export function requirePage(record: SiteRecord, name: string): ThemePage {
  const offered = themePages(record);
  const page = offered.find((candidate) => candidate.name === name);
  if (page !== undefined) return page;
  const feature = findThemePage(record, name)?.feature;
  if (feature !== undefined) {
    throw new CairnError('site.unknown-page', { message: `${name} belongs to the ${feature} feature, which is off for this site` });
  }
  const names = offered.map((candidate) => candidate.name).join(', ');
  throw new CairnError('site.unknown-page', {
    message: `The ${record.theme} theme has no page or part named ${name}${names === '' ? '' : `. It has ${names}`}`,
  });
}

/**
 * The view or part a command on a site's copy was given. The site keeps a copy of a view whose
 * feature it turned off, so that view is found too, with no route.
 * @param record - the site's record
 * @param name - the name typed after the command
 * @returns the view or part
 * @throws CairnError `site.unknown-page` when the theme has none by that name
 */
export function requireCopiedPage(record: SiteRecord, name: string): ThemePage {
  return findThemePage(record, name) ?? requirePage(record, name);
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
 * @returns what it wrote, or what stopped it after its first write and which files it couldn't put back
 * @throws CairnError `site.unknown-page`, `site.index-unreadable`, `site.page-taken-over`,
 *  `site.import-unpublished`, `site.path-taken`, or `site.shell-edited`, each before anything is written
 */
export async function takeOverPage(
  root: string,
  record: SiteRecord,
  name: string,
  installed: InstalledPackage,
): Promise<TakeOverResult> {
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
  // The shells come first, so an undo that is killed partway never leaves one importing a deleted copy.
  const saved = new Map<string, SavedFile>();
  for (const path of [...page.routes, pristine]) saved.set(path, await saveFile(root, path));
  saved.set(copy, null);

  await mkdir(dirname(join(root, copy)), { recursive: true });
  // The exclusive flag stops the run at a file that appeared since the check. The open sits outside
  // the `try` because an undo would delete that file.
  const file = await open(join(root, copy), 'wx');
  try {
    await file.writeFile(text).finally(() => file.close());
    await mkdir(dirname(join(root, pristine)), { recursive: true });
    await writeFile(join(root, pristine), text);
    const files = await writeShells(root, index, shells);
    const entry = { copy, module, engine: installed.version, pristine };
    await writeStockIndex(root, { engine: installed.version, files, takenOver: { ...index.takenOver, [name]: entry } });
  } catch (err) {
    const failures = await putBackFiles(root, saved);
    const left = failures.map(({ path, why }) => `${path} couldn't be ${saved.get(path) === null ? 'deleted' : 'restored'}: ${why}`);
    return { ok: false, problem: messageOf(err), left };
  }
  return { ok: true, report: { name, copy, pristine, shells: page.routes } };
}

/** The report as the lines a person reads: the copy, the shells that import it, and what to commit. */
export function formatTakeOver(report: TakeOverReport): string {
  const lines = [`Took over ${report.name}. Edit the site's copy at ${report.copy}.`, '', 'Now importing the copy:'];
  for (const path of report.shells) lines.push(`  ${path}`);
  lines.push('', `The stock text is saved at ${report.pristine}. Commit ${STOCK_DIR}/ with the copy and the shells.`);
  return `${lines.join('\n')}\n`;
}

/** A take-over that stopped after its first write, as the lines a person reads. */
export function formatTakeOverFailure(name: string, problem: string, left: readonly string[]): string {
  const first = `The take-over of ${name} stopped: ${problem}`;
  if (left.length === 0) return `${first}\nEvery file is as it was. Fix the problem, then run the command again.\n`;
  const lines = left.map((line) => `  ${line}`);
  return [
    first,
    "These files couldn't be put back:",
    ...lines,
    "Delete each file that couldn't be deleted, and restore each of the others. Fix the problem that stopped the take-over, then run the command again.",
    '',
  ].join('\n');
}
