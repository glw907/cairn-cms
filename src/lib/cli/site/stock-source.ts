// cairn-cms: the stock text a site copies when it takes over a view or a part. The package ships
// each theme's source under `src/lib/themes/`, where a relative import names a file beside it in the
// library. A copy in the site can't reach that file, so each relative import is rewritten to the
// package path that publishes the same file, read from the package's `exports`. Svelte's parser
// finds the imports, so a path in a comment or a string is left alone, and nothing else in the text
// changes.
import { readFile } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { parse } from 'svelte/compiler';
import { CairnError } from '../../diagnostics/error.js';

/** The syntax nodes that name a module, each with the key that holds the module's path. */
const IMPORT_KEYS: Readonly<Record<string, string>> = {
  ImportDeclaration: 'source',
  ExportNamedDeclaration: 'source',
  ExportAllDeclaration: 'source',
  ImportExpression: 'source',
  TSImportType: 'argument',
};

/** A module path in the source, with the offsets of its text inside the quotes. */
interface ImportPath {
  readonly path: string;
  readonly start: number;
  readonly end: number;
}

/** Collects every module path under a syntax node, in the order the parser holds them. */
function collectImportPaths(node: unknown, found: ImportPath[]): void {
  if (Array.isArray(node)) {
    for (const child of node) collectImportPaths(child, found);
    return;
  }
  if (node === null || typeof node !== 'object') return;
  const fields = node as Record<string, unknown>;
  const key = IMPORT_KEYS[String(fields.type)];
  const named = key === undefined ? undefined : (fields[key] as { value?: unknown; start: number; end: number } | null);
  if (typeof named?.value === 'string') {
    found.push({ path: named.value, start: named.start + 1, end: named.end - 1 });
  }
  for (const child of Object.values(fields)) collectImportPaths(child, found);
}

/** Every string an `exports` value holds, however deeply its conditions nest. */
function exportTargets(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (value !== null && typeof value === 'object') return Object.values(value).flatMap(exportTargets);
  return [];
}

/** What a pattern's one `*` stands for in a path, or `undefined` when the path doesn't match it. */
function wildcardMatch(pattern: string, path: string): string | undefined {
  const [before, after] = pattern.split('*');
  if (before === undefined || after === undefined) return undefined;
  if (path.length <= before.length + after.length || !path.startsWith(before) || !path.endsWith(after)) return undefined;
  return path.slice(before.length, path.length - after.length);
}

/**
 * The `exports` key that publishes a built file. A key that names the file alone wins over a
 * wildcard key, as it does when Node resolves the key back to the file.
 */
function publishedKey(exportsMap: Readonly<Record<string, unknown>>, built: string): string | undefined {
  const entries = Object.entries(exportsMap).map(([key, value]) => ({ key, targets: exportTargets(value) }));
  const exact = entries.find(({ targets }) => targets.includes(built));
  if (exact !== undefined) return exact.key;
  for (const { key, targets } of entries) {
    for (const target of targets) {
      const matched = wildcardMatch(target, built);
      if (matched !== undefined) return key.replace('*', () => matched);
    }
  }
  return undefined;
}

/** The parts of the package's manifest a rewrite reads. */
interface PackageManifest {
  readonly name: string;
  readonly exports: Readonly<Record<string, unknown>>;
}

/**
 * The stock text of a theme's view or part as a site holds it: the package's source, with each
 * relative import rewritten to the package path that publishes the file.
 * @param packageRoot - the installed package's root folder
 * @param module - the file inside the package's library, such as `themes/waymark/Home.svelte`
 * @returns the whole text
 * @throws CairnError `site.import-unpublished` when no `exports` key publishes an imported file
 */
export async function readStockSource(packageRoot: string, module: string): Promise<string> {
  const [source, manifestText] = await Promise.all([
    readFile(join(packageRoot, 'src/lib', module), 'utf8'),
    readFile(join(packageRoot, 'package.json'), 'utf8'),
  ]);
  const manifest = JSON.parse(manifestText) as PackageManifest;
  const found: ImportPath[] = [];
  collectImportPaths(parse(source, { modern: true }), found);
  let text = '';
  let at = 0;
  for (const { path, start, end } of found.sort((a, b) => a.start - b.start)) {
    if (!path.startsWith('./') && !path.startsWith('../')) continue;
    // The package step builds each `.ts` file to `.js` and copies every other file as it is.
    const built = `./dist/${posix.join(posix.dirname(module), path).replace(/\.ts$/, '.js')}`;
    const key = publishedKey(manifest.exports, built);
    if (key === undefined) {
      throw new CairnError('site.import-unpublished', {
        message: `${module} imports ${path}, and ${manifest.name} publishes no path for that file`,
      });
    }
    text += source.slice(at, start) + manifest.name + key.slice(1);
    at = end;
  }
  return text + source.slice(at);
}
