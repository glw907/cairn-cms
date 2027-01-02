// cairn-cms: a site's stock index, `.cairn-stock/index.json`. It records, per shell and generated
// file, the hash of the text cairn last wrote, so a command tells a file nobody touched from one
// someone edited without a marker in the file. A site with no index gets a first one in memory from
// the installed version's `siteFiles`: a file equal to that text reads as stock, and one that
// differs reads as edited, so no command ever overwrites it. Only a command that writes files saves
// the index; reading one never writes. A command that rewrites a page's shells calls
// `guardStockFiles` first, so a file someone edited stops it before it writes anything.
// `cairn update` reads the same states, and leaves such a file as it is.
import { lstat, mkdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Ajv2020, type ValidateFunction } from 'ajv/dist/2020.js';
import { CairnError } from '../../diagnostics/error.js';
import { hashContent, resolveSourceRoot } from '../../guidance/install.js';
import { findThemePage } from '../../scaffold/shell.js';
import { siteFiles } from '../../scaffold/site-files.js';
import type { SiteRecord } from '../../site/record.js';

/** The folder that holds the index and each saved stock copy, from the site's root. */
export const STOCK_DIR = '.cairn-stock';

/** The index's path from the site's root. */
export const INDEX_PATH = `${STOCK_DIR}/index.json`;

/** One file cairn wrote, and the hash of the text it wrote. */
interface IndexedFile {
  readonly kind: 'shell' | 'generated';
  readonly sha256: string;
}

/** One view or part the site took over. */
interface TakenOverEntry {
  /** The site's copy, from the site's root. */
  readonly copy: string;
  /** The stock file inside the package. */
  readonly module: string;
  /** The version the copy was taken from. */
  readonly engine: string;
  /** The saved stock text, from the site's root. */
  readonly pristine: string;
}

/** The index's whole content, as `schema/cairn-stock-index.schema.json` describes it. */
export interface StockIndex {
  /** The version that last wrote the index. */
  readonly engine: string;
  /** Each shell and generated file, by its path from the site's root. */
  readonly files: Readonly<Record<string, IndexedFile>>;
  /** Each view or part the site took over, by its file's stem. */
  readonly takenOver: Readonly<Record<string, TakenOverEntry>>;
}

/** Where a page's copy and its saved stock text sit, each from the site's root. */
export function copyPaths(name: string): { readonly copy: string; readonly pristine: string } {
  const copy = `src/theme/${name}.svelte`;
  return { copy, pristine: `${STOCK_DIR}/${copy}` };
}

/** The SHA-256 of a file's text with each CRLF folded to LF, so a Windows checkout reads as unchanged. */
export function hashText(text: string): string {
  return hashContent(text.replace(/\r\n/g, '\n'));
}

let validator: ValidateFunction | undefined;

/** The index schema's validator, compiled once per process from the installed package. */
async function validateIndex(): Promise<ValidateFunction> {
  if (validator === undefined) {
    const schema = JSON.parse(await readFile(join(resolveSourceRoot('schema'), 'cairn-stock-index.schema.json'), 'utf8'));
    validator = new Ajv2020({ strict: false }).compile(schema);
  }
  return validator;
}

/**
 * Reads the site's index.
 * @param root - the site's root folder
 * @returns the index, or `undefined` when the site has none
 * @throws CairnError `site.index-unreadable` when the file isn't JSON or breaks its schema
 */
export async function readStockIndex(root: string): Promise<StockIndex | undefined> {
  // Compiled even for a site with no index: `cairn update` reads the index again after its install
  // replaced the package, and must hold it to the schema of the version that runs.
  const validate = await validateIndex();
  let text: string;
  try {
    text = await readFile(join(root, INDEX_PATH), 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw new CairnError('site.index-unreadable', { cause: err, message: `${INDEX_PATH} can't be read` });
  }
  let index: unknown;
  try {
    index = JSON.parse(text);
  } catch (err) {
    throw new CairnError('site.index-unreadable', { cause: err, message: `${INDEX_PATH} isn't valid JSON` });
  }
  if (!validate(index)) {
    const first = validate.errors?.[0];
    const where = first === undefined || first.instancePath === '' ? 'the top level' : first.instancePath;
    const why = first?.message === undefined ? '' : `: ${first.message}`;
    throw new CairnError('site.index-unreadable', { message: `${INDEX_PATH} doesn't match its schema at ${where}${why}` });
  }
  return index as StockIndex;
}

/**
 * The index a site with none starts from: every shell and generated file the installed version's
 * `siteFiles` writes for the record, hashed as that version writes it, with nothing taken over.
 * @param record - the site's record
 * @param engine - the installed version
 * @returns the index, which the caller saves only when it writes files
 */
export function firstStockIndex(record: SiteRecord, engine: string): StockIndex {
  const files: Record<string, IndexedFile> = {};
  for (const file of siteFiles(record)) {
    if (file.kind === 'owner') continue;
    files[file.path] = { kind: file.kind, sha256: hashText(file.text) };
  }
  return { engine, files, takenOver: {} };
}

/**
 * The index a command works from: the site's, or the first index built in memory when it has none.
 * @param root - the site's root folder
 * @param record - the site's record
 * @param engine - the installed version
 * @returns the index, whose every taken-over name is a view or part of the record's theme, each at its own
 *  paths. A view stays taken over while its feature is off
 * @throws CairnError `site.index-unreadable` when the index can't be read, names a page the theme
 *  doesn't have, or puts a page's copy or saved text at a path {@link copyPaths} doesn't give it
 */
export async function loadStockIndex(root: string, record: SiteRecord, engine: string): Promise<StockIndex> {
  const index = (await readStockIndex(root)) ?? firstStockIndex(record, engine);
  const unknown = Object.keys(index.takenOver).find((name) => findThemePage(record, name) === undefined);
  if (unknown !== undefined) {
    throw new CairnError('site.index-unreadable', {
      message: `${INDEX_PATH} records ${unknown} as taken over, which the ${record.theme} theme doesn't offer`,
    });
  }
  for (const [name, entry] of Object.entries(index.takenOver)) {
    const own = copyPaths(name);
    for (const [key, what] of [['copy', 'copy'], ['pristine', 'saved stock text']] as const) {
      if (entry[key] === own[key]) continue;
      throw new CairnError('site.index-unreadable', {
        message: `${INDEX_PATH} records the ${what} of ${name} at ${entry[key]}, but it belongs at ${own[key]}`,
      });
    }
  }
  return index;
}

/** A shell or generated file, with the text the installed version writes for it. */
interface StockFile {
  readonly path: string;
  readonly text: string;
}

/** What a site did with a file cairn wrote: nothing, an edit, or a deletion. */
type StockState = 'untouched' | 'edited' | 'missing';

/**
 * Compares one file of the site with the text that belongs there.
 * @param root - the site's root folder
 * @param path - the file, from the root
 * @param sha256 - the hash of the text it should hold
 * @returns `missing` only when a file could be written at the path. Anything there that cairn never
 *  writes, such as a link or a folder, reads as edited, even a link to a file that holds the text.
 */
export async function readFileState(root: string, path: string, sha256: string): Promise<StockState> {
  const file = join(root, path);
  try {
    if (!(await lstat(file)).isFile()) return 'edited';
  } catch (err) {
    const { code } = err as NodeJS.ErrnoException;
    if (code === 'ENOENT') return 'missing';
    // A file sits where the path needs a folder.
    if (code === 'ENOTDIR') return 'edited';
    throw err;
  }
  return hashText(await readFile(file, 'utf8')) === sha256 ? 'untouched' : 'edited';
}

/**
 * Compares one file of the site with what cairn last wrote there: the index's hash, or the installed
 * version's text for a path the index doesn't list yet.
 * @param root - the site's root folder
 * @param index - the index the command works from
 * @param file - the file, with the text the installed version writes for it
 */
export async function readStockState(root: string, index: StockIndex, file: StockFile): Promise<StockState> {
  return readFileState(root, file.path, index.files[file.path]?.sha256 ?? hashText(file.text));
}

/**
 * Stops a command that would rewrite a shell or generated file someone edited or deleted. A command
 * calls it with every such file it will write, before its first write.
 * @param root - the site's root folder
 * @param index - the index the command works from
 * @param files - the files the command will rewrite, each with the text it should hold now
 * @throws CairnError `site.shell-edited`, naming each file that no longer holds what cairn wrote
 */
export async function guardStockFiles(root: string, index: StockIndex, files: readonly StockFile[]): Promise<void> {
  const states = await Promise.all(files.map((file) => readStockState(root, index, file)));
  const changed = files.flatMap((file, at) => (states[at] === 'untouched' ? [] : [`  ${file.path} (${states[at]})`]));
  if (changed.length > 0) {
    throw new CairnError('site.shell-edited', { message: ["Files that don't hold the text cairn expects:", ...changed].join('\n') });
  }
}

/**
 * Rewrites shells and records what it wrote, so a shell's text and its index hash change together.
 * The caller has passed `guardStockFiles` for them, and saves the returned entries.
 * @param root - the site's root folder
 * @param index - the index the command works from
 * @param shells - each shell, with the text to write
 * @returns the index's file entries, the written shells' hashes among them
 */
export async function writeShells(root: string, index: StockIndex, shells: readonly StockFile[]): Promise<StockIndex['files']> {
  const files: Record<string, IndexedFile> = { ...index.files };
  for (const shell of shells) {
    await writeFile(join(root, shell.path), shell.text);
    files[shell.path] = { kind: 'shell', sha256: hashText(shell.text) };
  }
  return files;
}

/** The index as the text of its file. */
export function formatStockIndex(index: StockIndex): string {
  return `${JSON.stringify(index, null, 2)}\n`;
}

/**
 * Saves the index. It writes a temporary file and renames it, so a run that stops midway leaves the
 * old index whole. An index that is a link keeps the link, and its target takes the new text.
 * @param root - the site's root folder
 * @param index - the index's whole content
 */
export async function writeStockIndex(root: string, index: StockIndex): Promise<void> {
  await mkdir(join(root, STOCK_DIR), { recursive: true });
  const linked = join(root, INDEX_PATH);
  const path = await realpath(linked).catch(() => linked);
  try {
    await writeFile(`${path}.tmp`, formatStockIndex(index));
    await rename(`${path}.tmp`, path);
  } catch (err) {
    await rm(`${path}.tmp`, { force: true });
    throw err;
  }
}
