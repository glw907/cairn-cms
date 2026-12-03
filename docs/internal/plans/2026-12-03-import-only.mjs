// Counts the changed lines under the given paths that fall outside an import declaration, from
// <base> to HEAD, and prints each one. Usage: node import-only.mjs <base> <pathspec>...
import ts from 'typescript';
import { execFileSync } from 'node:child_process';

const [base, ...specs] = process.argv.slice(2);
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 26 });
const show = (rev, file) => {
  try {
    return git('show', `${rev}:${file}`);
  } catch {
    return null;
  }
};

// The 1-based line numbers inside an import declaration. A file that isn't TypeScript or
// JavaScript has none, so every changed line in it counts.
function importLines(text, file) {
  const lines = new Set();
  if (text === null || !/\.(ts|js|mjs)$/.test(file)) return lines;
  const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  for (const node of src.statements) {
    if (!ts.isImportDeclaration(node)) continue;
    const from = src.getLineAndCharacterOfPosition(node.getStart(src)).line + 1;
    const to = src.getLineAndCharacterOfPosition(node.getEnd()).line + 1;
    for (let n = from; n <= to; n++) lines.add(n);
  }
  return lines;
}

let outside = 0;
for (const file of git('diff', '--name-only', `${base}...HEAD`, '--', ...specs).split('\n').filter(Boolean)) {
  const before = importLines(show(base, file), file);
  const after = importLines(show('HEAD', file), file);
  const hunks = git('diff', '-U0', `${base}...HEAD`, '--', file).matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm);
  for (const [, a, b = '1', c, d = '1'] of hunks) {
    for (let n = +a; n < +a + +b; n++) if (!before.has(n)) (outside++, console.log(`${file}:-${n}`));
    for (let n = +c; n < +c + +d; n++) if (!after.has(n)) (outside++, console.log(`${file}:+${n}`));
  }
}
console.log(outside);
