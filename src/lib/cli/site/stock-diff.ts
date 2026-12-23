// cairn-cms: the diff a site command prints between two versions of a text cairn wrote. `git`
// compares them, so cairn needs no diff package. `git` takes one text on its standard input, and the
// other from a temporary file outside the site.
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

// The flags keep a person's color and diff drivers out of the output, a `-diff` attribute from hiding
// a change, and a CRLF checkout from reading as one.
const FLAGS = ['--no-index', '--no-color', '--no-ext-diff', '--no-textconv', '--text', '--ignore-cr-at-eol'];

/**
 * Compares two versions of a text.
 * @param before - the older text
 * @param after - the newer text
 * @param names - what the diff's header calls the two sides
 * @returns the diff, or what `git` said when it couldn't compare
 */
export async function diffStockText(before: string, after: string, names: DiffNames): Promise<StockDiff> {
  const folder = await mkdtemp(join(tmpdir(), 'cairn-diff-'));
  try {
    await writeFile(join(folder, 'before'), before);
    const result = await runChild('git', ['diff', ...FLAGS, '--', 'before', '-'], { cwd: folder, input: after });
    // `git` exits 1 for a difference, and also when it can't compare, which prints no diff.
    if (result.code > 1 || (result.code === 1 && result.stdout === '')) return { ok: false, problem: result.stderr.trim() };
    // Git's header names the file and standard input, so the two sides are named here instead.
    const hunks = result.stdout.indexOf('\n@@ ');
    if (hunks === -1) return { ok: true, diff: '' };
    return { ok: true, diff: `--- ${names.from}\n+++ ${names.to}${result.stdout.slice(hunks)}` };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
