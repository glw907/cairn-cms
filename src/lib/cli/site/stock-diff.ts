// cairn-cms: the diff a site command prints between two versions of a text cairn wrote. `git`
// compares them, a file on the disk against a text on its standard input, so cairn needs no diff
// package and writes nothing.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { runChild } from './child.js';

/** A comparison: the diff to print, empty when the texts are the same. */
export type StockDiff =
  | { readonly ok: true; readonly diff: string }
  | { readonly ok: false; readonly problem: string };

/** The names a diff's header gives its two sides. */
interface DiffNames {
  readonly from: string;
  readonly to: string;
}

/**
 * Compares a file with a newer text.
 * @param root - the site's root folder
 * @param file - the older text's file, absolute or from the root
 * @param text - the newer text
 * @param names - what the diff's header calls the two sides
 * @returns the diff, or what `git` said when it couldn't compare
 */
export async function diffStockText(root: string, file: string, text: string, names: DiffNames): Promise<StockDiff> {
  // `git` exits 1 both for a difference and for a file it can't read, so a missing one fails here.
  await readFile(resolve(root, file));
  // The flags keep a site's color and diff drivers out of the output, a `-diff` attribute from
  // hiding a change, and a CRLF checkout from reading as one.
  const flags = ['--no-index', '--no-color', '--no-ext-diff', '--no-textconv', '--text', '--ignore-cr-at-eol'];
  const result = await runChild('git', ['diff', ...flags, '--', file, '-'], { cwd: root, input: text });
  if (result.code > 1 || (result.code === 1 && result.stdout === '')) return { ok: false, problem: result.stderr.trim() };
  // Git's header names standard input `-`, so the two sides are named here instead.
  const hunks = result.stdout.indexOf('\n@@ ');
  if (hunks === -1) return { ok: true, diff: '' };
  return { ok: true, diff: `--- ${names.from}\n+++ ${names.to}${result.stdout.slice(hunks)}` };
}
