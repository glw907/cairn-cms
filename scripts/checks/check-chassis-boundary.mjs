// cairn-cms: the chassis no-reach-ins gate. A file under examples/showcase/src that is not itself
// inside its src/chassis may reach the chassis only through one of the files SEAMS names: the
// #chassis subpath import in a .ts/.svelte import, or a relative @import in a .css file. This script
// walks the showcase's own src and fails on any import that resolves into its chassis/ but names
// another file, the same way a reach past a package's public exports would fail. It says nothing
// about WHICH symbols a seam exports; svelte-check already fails an import of a name a module does
// not export.
//
// Wired as `npm run check:chassis-boundary`.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, relative, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { repoRoot } from '../repo-root.mjs';

const ROOT = repoRoot(import.meta.url);
const EXAMPLES_DIR = resolve(ROOT, 'examples');
const CANONICAL_SRC = resolve(EXAMPLES_DIR, 'showcase/src');

/** The chassis files a showcase file may import: the admin composition and the dev-backend gate. */
export const SEAMS = new Set(['cairn.server', 'dev-gate']);

// Matches a static import's source, a dynamic import(), or a CSS @import, whichever a given file uses.
const IMPORT_SPEC =
  /from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|@import\s+['"]([^'"]+)['"]/g;

/**
 * The basename of an import specifier or a table filename, with its extension stripped once. Both
 * sides of the comparison run through this, so `#chassis/cairn.server.js` (the NodeNext import
 * form) and `cairn.server.ts` (a chassis filename) normalize to the same `cairn.server`.
 * @param {string} spec
 * @returns {string}
 */
export function seamBaseName(spec) {
  const base = spec.split('/').pop() ?? spec;
  return base.replace(/\.(ts|js|css|svelte)$/, '');
}

/**
 * Whether an import specifier resolves into src/chassis/: the `#chassis` subpath import, or a relative path
 * with a `chassis/` path segment.
 * @param {string} spec
 * @returns {boolean}
 */
export function referencesChassis(spec) {
  return spec.startsWith('#chassis/') || /(^|\/)chassis\//.test(spec);
}

/**
 * Every file under `dir`, recursive, whose name ends in one of `exts`.
 * @param {string} dir
 * @param {string[]} exts
 * @returns {string[]}
 */
function walkExts(dir, exts) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walkExts(full, exts));
    else if (exts.some((ext) => name.endsWith(ext))) out.push(full);
  }
  return out;
}

/**
 * Every reach-in in one file's already-read source: a chassis-referencing import whose named file
 * is not in `seams`. Pure (no I/O), so it is unit-testable directly on a source string, without a
 * fixture file the root project's type-check would otherwise pick up as real TypeScript.
 * @param {string} label The file path to report a violation under.
 * @param {string} source
 * @param {Set<string>} seams
 * @returns {{ file: string, spec: string }[]}
 */
export function reachInsInSource(label, source, seams) {
  const violations = [];
  for (const m of source.matchAll(IMPORT_SPEC)) {
    const spec = m[1] ?? m[2] ?? m[3];
    if (!spec || !referencesChassis(spec)) continue;
    if (!seams.has(seamBaseName(spec))) violations.push({ file: label, spec });
  }
  return violations;
}

/**
 * Every reach-in across every theme file (every file under `srcDir` except `chassisDir` itself).
 * @param {string} srcDir
 * @param {string} chassisDir
 * @param {Set<string>} seams
 * @returns {{ file: string, spec: string }[]}
 */
export function findReachIns(srcDir, chassisDir, seams) {
  const violations = [];
  for (const file of walkExts(srcDir, ['.ts', '.svelte', '.css'])) {
    if (file === chassisDir || file.startsWith(chassisDir + '/')) continue;
    const text = readFileSync(file, 'utf8');
    violations.push(...reachInsInSource(relative(ROOT, file), text, seams));
  }
  return violations;
}

function main() {
  const seams = SEAMS;
  const roots = [CANONICAL_SRC];
  const violations = roots.flatMap((src) => findReachIns(src, resolve(src, 'chassis'), seams));
  if (violations.length === 0) {
    console.log(`chassis-boundary: PASS (${seams.size} seams, ${roots.length} chassis roots, no reach-ins)`);
    return;
  }
  console.error('chassis-boundary: FAIL');
  for (const v of violations) console.error(`  ${v.file}: reaches into chassis via "${v.spec}", which is not one of the seams (${[...seams].join(', ')})`);
  process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
