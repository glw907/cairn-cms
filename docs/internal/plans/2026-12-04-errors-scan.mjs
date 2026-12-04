// Reads every script under src/lib, tests aside, and reports each way the code raises a failure or
// writes to the console. Round `errors` goals call it for a count that doesn't rest on the check a
// task is building. It reads the syntax tree, so a plain error counts whether it is thrown, built on
// one line and thrown on another, returned, or passed to Promise.reject.
//
// Usage, from the repo root or a worktree root:
//   node docs/internal/plans/2026-12-04-errors-scan.mjs <mode> [path-prefix...]
// Modes:
//   plain      one line per construction of Error or a built-in error class, then the count
//   typed      one line per `new CairnError(...)` with its condition ids, then the count that
//              name no registered condition
//   classes    one line per error class declared or constructed, CairnError aside, with its count
//   console    one line per `console.<method>(` call, then the count
//   summary    the four counts on one line
//   json       every record, for a script to read
//   status     five counts over sveltekit, auth, github, and auth-crypto: the lines holding
//              `error(4`, `error(5`, `fail(4`, `redirect(3`, and `status: ` before a 4xx or 5xx code
//   words <base>  each plain message at commit <base> that no error in the same file carries now,
//              then their count: 0 means no thrown words changed. It compares each message's
//              whole text, with every substitution as a placeholder, one construction against
//              one. Two remedies that move into their condition this round are taken out of the
//              old text first: the GitHub next-step sentence and the manifest's regenerate
//              sentence.
// A path prefix keeps only files whose path starts with it; several prefixes are a union.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();
const LIBRARY = 'src/lib';
const BUILT_IN = new Set(['Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError', 'EvalError', 'URIError', 'AggregateError']);
const CONSOLE = new Set(['log', 'warn', 'error', 'info', 'debug', 'trace']);

const [mode = 'summary', ...rest] = process.argv.slice(2);
const base = mode === 'words' ? rest[0] : undefined;
const prefixes = mode === 'words' ? rest.slice(1) : rest;

function listFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(path));
    else out.push(relative(ROOT, path).split(sep).join('/'));
  }
  return out.sort();
}

// A component's script blocks, each padded with the newlines before it so line numbers hold.
function scripts(path, text) {
  if (!path.endsWith('.svelte')) return [text];
  return [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(
    (m) => '\n'.repeat(text.slice(0, m.index + m[0].indexOf(m[1])).split('\n').length - 1) + m[1],
  );
}

// The fixed text a message opens with: a string, or a template up to its first substitution.
function head(node) {
  if (!node) return '';
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isTemplateExpression(node)) return node.head.text;
  if (ts.isBinaryExpression(node)) return head(node.left);
  if (ts.isParenthesizedExpression(node)) return head(node.expression);
  return '';
}

// A substitution's placeholder: a constant keeps its name, anything else is anonymous.
function slot(node) {
  return ts.isIdentifier(node) && /^[A-Z][A-Z0-9_]*$/.test(node.text) ? `\${${node.text}}` : '${}';
}

// A message's whole text, with each substitution as a placeholder.
function template(node) {
  if (!node) return '';
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isTemplateExpression(node)) {
    return node.head.text + node.templateSpans.map((span) => slot(span.expression) + span.literal.text).join('');
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    return template(node.left) + template(node.right);
  }
  if (ts.isParenthesizedExpression(node)) return template(node.expression);
  return slot(node);
}

// The remedies this round moves from a message into its condition.
const MOVED = ['. ${GITHUB_NEXT_STEP}', '${REGEN}', '\nRegenerate it (npx cairn-manifest) and commit the result.'];

// The condition ids a first argument can name: a string, or both arms of a conditional.
function ids(node) {
  if (!node) return null;
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (ts.isParenthesizedExpression(node)) return ids(node.expression);
  if (ts.isConditionalExpression(node)) {
    const a = ids(node.whenTrue);
    const b = ids(node.whenFalse);
    return a && b ? [...a, ...b] : null;
  }
  return null;
}

// The keys of the REGISTRY object in the conditions file.
function registered() {
  const path = `${LIBRARY}/diagnostics/conditions.ts`;
  const src = ts.createSourceFile(path, readFileSync(join(ROOT, path), 'utf8'), ts.ScriptTarget.Latest, true);
  const keys = new Set();
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && node.name.getText(src) === 'REGISTRY' && node.initializer && ts.isObjectLiteralExpression(node.initializer)) {
      for (const p of node.initializer.properties) if (p.name && ts.isStringLiteralLike(p.name)) keys.add(p.name.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(src);
  return keys;
}

// The `message` a typed error is given in its options object.
function messageOption(node) {
  if (!node || !ts.isObjectLiteralExpression(node)) return undefined;
  const prop = node.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText() === 'message');
  return prop?.initializer;
}

// Every plain and typed construction in one script text.
function read(file, text, plain, typed, each) {
  const src = ts.createSourceFile(file.replace(/\.svelte$/, '.svelte.ts'), text, ts.ScriptTarget.Latest, true);
  const line = (node) => src.getLineAndCharacterOfPosition(node.getStart(src)).line + 1;
  const visit = (node) => {
    if ((ts.isNewExpression(node) || ts.isCallExpression(node)) && ts.isIdentifier(node.expression)) {
      const name = node.expression.text;
      const args = node.arguments ?? [];
      if (BUILT_IN.has(name)) {
        plain.push({ file, line: line(node), name, thrown: ts.isThrowStatement(node.parent), head: head(args[0]), text: template(args[0]) });
      } else if (name === 'CairnError' && ts.isNewExpression(node)) {
        typed.push({ file, line: line(node), ids: ids(args[0]), head: head(messageOption(args[1])), text: template(messageOption(args[1])) });
      }
    }
    each?.(node, src, line);
    ts.forEachChild(node, visit);
  };
  visit(src);
}

const plain = [];
const typed = [];
const classes = new Map();
const consoles = [];
const bump = (name, key) => {
  const row = classes.get(name) ?? { declared: 0, constructed: 0 };
  row[key]++;
  classes.set(name, row);
};

const files = listFiles(join(ROOT, LIBRARY)).filter(
  (f) => /\.(ts|js|svelte)$/.test(f) && !/\.test\.|\.d\.ts$/.test(f) && (prefixes.length === 0 || prefixes.some((p) => f.startsWith(p))),
);
for (const file of files) {
  for (const text of scripts(file, readFileSync(join(ROOT, file), 'utf8'))) {
    read(file, text, plain, typed, (node, src, line) => {
      if (ts.isNewExpression(node) && ts.isIdentifier(node.expression)) {
        const name = node.expression.text;
        if (/Error$/.test(name) && name !== 'CairnError' && !BUILT_IN.has(name)) bump(name, 'constructed');
      }
      if (ts.isClassDeclaration(node) && node.name && node.heritageClauses?.some((h) => h.types.some((t) => /Error$/.test(t.expression.getText(src))))) {
        if (node.name.text !== 'CairnError') bump(node.name.text, 'declared');
      }
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        ts.isIdentifier(node.expression.expression) &&
        node.expression.expression.text === 'console' &&
        CONSOLE.has(node.expression.name.text)
      ) {
        consoles.push({ file, line: line(node), method: node.expression.name.text });
      }
    });
  }
}

if (mode === 'words') {
  const before = [];
  const listed = execFileSync('git', ['ls-tree', '-r', '--name-only', base, '--', LIBRARY], { encoding: 'utf8', maxBuffer: 1 << 26 });
  for (const file of listed.split('\n').filter((f) => /\.(ts|js|svelte)$/.test(f) && !/\.test\.|\.d\.ts$/.test(f))) {
    if (prefixes.length > 0 && !prefixes.some((p) => file.startsWith(p))) continue;
    const text = execFileSync('git', ['show', `${base}:${file}`], { encoding: 'utf8', maxBuffer: 1 << 26 });
    for (const part of scripts(file, text)) read(file, part, before, []);
  }
  // Each message now, counted per file, so one old message is matched against one construction.
  const now = new Map();
  for (const e of [...plain, ...typed]) now.set(`${e.file}\t${e.text}`, (now.get(`${e.file}\t${e.text}`) ?? 0) + 1);
  const lost = [];
  for (const e of before) {
    const text = MOVED.reduce((t, remedy) => t.replace(remedy, ''), e.text);
    const key = `${e.file}\t${text}`;
    const left = now.get(key) ?? 0;
    if (left > 0) now.set(key, left - 1);
    else lost.push({ ...e, text });
  }
  for (const e of lost) console.log(`${e.file}:${e.line}\t${e.text.replace(/\s+/g, ' ').slice(0, 90)}`);
  console.log(lost.length);
  process.exit(0);
}

if (mode === 'status') {
  const guarded = listFiles(join(ROOT, LIBRARY)).filter(
    (f) => /^src\/lib\/(sveltekit|auth|github|auth-crypto)\//.test(f) && /\.(ts|svelte)$/.test(f) && !/\.test\./.test(f),
  );
  const lines = guarded.flatMap((f) => readFileSync(join(ROOT, f), 'utf8').split('\n'));
  const count = (test) => lines.filter(test).length;
  console.log(
    [
      count((l) => l.includes('error(4')),
      count((l) => l.includes('error(5')),
      count((l) => l.includes('fail(4')),
      count((l) => l.includes('redirect(3')),
      count((l) => /status: [45][0-9][0-9]/.test(l)),
    ].join(' '),
  );
  process.exit(0);
}

const known = registered();
const unregistered = typed.filter((t) => t.ids === null || t.ids.some((id) => !known.has(id)));

if (mode === 'plain') {
  for (const p of plain) console.log(`${p.file}:${p.line}\t${p.thrown ? 'throw' : 'built'}\t${p.name}\t${p.head.replace(/\s+/g, ' ').slice(0, 70)}`);
  console.log(plain.length);
} else if (mode === 'typed') {
  for (const t of typed) console.log(`${t.file}:${t.line}\t${t.ids ? t.ids.join(',') : '(not a string)'}`);
  console.log(unregistered.length);
} else if (mode === 'classes') {
  for (const [name, row] of [...classes].sort()) console.log(`${name}\tdeclared ${row.declared}\tconstructed ${row.constructed}`);
  console.log(classes.size);
} else if (mode === 'console') {
  for (const c of consoles) console.log(`${c.file}:${c.line}\tconsole.${c.method}`);
  console.log(consoles.length);
} else if (mode === 'json') {
  console.log(JSON.stringify({ plain, typed, classes: Object.fromEntries(classes), console: consoles }, null, 1));
} else {
  console.log(`plain ${plain.length} typed ${typed.length} unregistered ${unregistered.length} classes ${classes.size} console ${consoles.length}`);
}
