// cairn-cms: the typed-error check. A failure an owner or a site developer can fix is a `CairnError`
// with a registered condition; a mistake in engine code is a plain `Error` whose message opens
// `cairn: ` or a command's own prefix, and `errors.json` lists it by file, a fragment of its
// message, and a reason. The check reads the syntax tree of every `.ts`, `.js`, and `.svelte`
// script under the library, tests aside, so a plain error counts in every form: thrown, built and
// thrown later, returned, passed to `Promise.reject`, a built-in class, or called without `new`.
//
// It fails on a plain error no list allows; a `CairnError` whose condition is no registered string;
// an error class `errors.json` doesn't name; a `console` call outside the kept files; a kept throw
// whose message opens with no prefix, unless its entry carries `until`; a list entry or a pending
// count nothing matches; and a kept list of more than 55. While a round converts throws, each task
// keeps a file in `errors-pending/` with the plain errors, classes, and console calls it still
// owes, counted per file, and the counts must match the tree exactly. The registry is the one
// `const REGISTRY` object literal the library declares. Wired as `npm run check:errors`.
//
// Interface:
//   node scripts/checks/check-errors.mjs
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { ROOT, runCheck } from './shared.mjs';

/** The kept list, relative to the repo root. */
const LIST_PATH = 'scripts/checks/errors.json';

/** The folder of pending files, relative to the repo root. */
const PENDING_PATH = 'scripts/checks/errors-pending';

/** The library the check reads, relative to the root it is given. */
const LIBRARY = 'src/lib';

/** The most plain errors the kept list may hold. */
const CAP = 55;

/** The extensions of a file the check reads as a script. */
const SCRIPT = /\.(ts|js|svelte)$/;

/** A file the check skips: a test or a declaration file. */
const SKIPPED = /\.test\.|\.d\.ts$/;

/** The language's own error classes; building one is a plain error. */
const BUILT_IN = new Set(['Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError', 'EvalError', 'URIError', 'AggregateError']);

/** The prefix a kept message opens with: `cairn: ` or a command's, such as `cairn-media-seed: `. */
const PREFIX = /^cairn(-[a-z]+)*: /;

/**
 * One kept plain error, or `count` of them in one file.
 * @typedef {object} PlainEntry
 * @property {string} file - The file, relative to the root.
 * @property {string} message - A fragment of the message, with each substitution as `${}` or `${NAME}`.
 * @property {string} reason - Why an owner or a site developer can't fix it.
 * @property {number} [count] - How many constructions the entry covers; one when absent.
 * @property {string} [until] - The round that replaces the code, which excuses the prefix.
 */

/**
 * The kept list.
 * @typedef {object} ErrorList
 * @property {PlainEntry[]} plain - The plain errors that stay plain.
 * @property {{ name: string, reason: string }[]} classes - The error classes that stay classes.
 * @property {{ file: string, reason: string }[]} console - The files whose `console` calls stay.
 */

/**
 * One task's pending file: what it still owes, counted per file.
 * @typedef {object} Pending
 * @property {string} name - The file's name.
 * @property {Record<string, number>} [plain] - Plain errors not yet listed, by file.
 * @property {string[]} [classes] - Error classes not yet folded.
 * @property {Record<string, number>} [console] - `console` calls not yet removed, by file.
 */

/**
 * One construction of a plain error.
 * @typedef {{ file: string, line: number, name: string, text: string }} Plain
 */

/**
 * List every file under a directory, as paths relative to the root with `/` separators.
 * @param {string} root - The root the paths are relative to.
 * @param {string} dir - The directory to walk.
 * @returns {string[]} The files, sorted.
 */
function listFiles(root, dir) {
  /** @type {string[]} */
  const out = [];
  const walk = (/** @type {string} */ at) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const path = join(at, entry.name);
      if (entry.isDirectory()) walk(path);
      else out.push(relative(root, path).split(sep).join('/'));
    }
  };
  walk(dir);
  return out.sort();
}

/**
 * The script blocks of a file: the whole file, or each `<script>` block of a component, padded with
 * the newlines before it so a line number holds.
 * @param {string} path - The file's path.
 * @param {string} text - Its contents.
 * @returns {string[]} The texts to parse.
 */
function scriptBlocks(path, text) {
  if (!path.endsWith('.svelte')) return [text];
  return [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => {
    const start = /** @type {number} */ (m.index) + m[0].indexOf(m[1]);
    return '\n'.repeat(text.slice(0, start).split('\n').length - 1) + m[1];
  });
}

/**
 * A substitution's placeholder: a constant keeps its name, anything else is anonymous.
 * @param {ts.Node} node - The substituted expression.
 * @returns {string} The placeholder.
 */
function slot(node) {
  return ts.isIdentifier(node) && /^[A-Z][A-Z0-9_]*$/.test(node.text) ? `\${${node.text}}` : '${}';
}

/**
 * A message's whole text, with each substitution as a placeholder.
 * @param {ts.Node | undefined} node - The message argument.
 * @returns {string} The text, or an empty string with no argument.
 */
function messageText(node) {
  if (!node) return '';
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isTemplateExpression(node)) {
    return node.head.text + node.templateSpans.map((span) => slot(span.expression) + span.literal.text).join('');
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    return messageText(node.left) + messageText(node.right);
  }
  if (ts.isParenthesizedExpression(node)) return messageText(node.expression);
  return slot(node);
}

/**
 * The condition ids a first argument names: a string, or each arm of a conditional.
 * @param {ts.Node | undefined} node - The argument.
 * @returns {string[] | null} The ids, or null when any part is no string.
 */
function conditionIds(node) {
  if (!node) return null;
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (ts.isParenthesizedExpression(node)) return conditionIds(node.expression);
  if (ts.isConditionalExpression(node)) {
    const a = conditionIds(node.whenTrue);
    const b = conditionIds(node.whenFalse);
    return a && b ? [...a, ...b] : null;
  }
  return null;
}

/**
 * The name a class extends, when it is a plain identifier or a property access.
 * @param {ts.ClassLikeDeclaration} node - The class.
 * @returns {string | null} The name, or null with no `extends`.
 */
function extendsName(node) {
  const clause = node.heritageClauses?.find((h) => h.token === ts.SyntaxKind.ExtendsKeyword);
  const type = clause?.types[0]?.expression;
  if (!type) return null;
  if (ts.isIdentifier(type)) return type.text;
  if (ts.isPropertyAccessExpression(type)) return type.name.text;
  return null;
}

/**
 * Everything the check reads from the library.
 * @typedef {object} Reading
 * @property {Plain[]} plain - Each plain error built.
 * @property {{ file: string, line: number, ids: string[] | null }[]} typed - Each `CairnError` built.
 * @property {Map<string, string>} classes - Each error class declared or built, mapped to the first place it appears.
 * @property {{ file: string, line: number, method: string }[]} consoles - Each `console` call.
 * @property {{ file: string, keys: Set<string> }[]} registries - Each `const REGISTRY` object literal.
 */

/**
 * Read every script under the library.
 * @param {string} root - The root the library sits under.
 * @returns {Reading} What the scripts build and call.
 */
function readLibrary(root) {
  /** @type {Reading} */
  const reading = { plain: [], typed: [], classes: new Map(), consoles: [], registries: [] };
  const files = listFiles(root, join(root, LIBRARY)).filter((path) => SCRIPT.test(path) && !SKIPPED.test(path));
  for (const file of files) {
    for (const text of scriptBlocks(file, readFileSync(join(root, file), 'utf8'))) {
      const source = ts.createSourceFile(`${file}.ts`, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
      const lineOf = (/** @type {ts.Node} */ node) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
      const noteClass = (/** @type {string} */ name, /** @type {ts.Node} */ node) => {
        if (!reading.classes.has(name)) reading.classes.set(name, `${file}:${lineOf(node)}`);
      };
      const visit = (/** @type {ts.Node} */ node) => {
        if ((ts.isNewExpression(node) || ts.isCallExpression(node)) && ts.isIdentifier(node.expression)) {
          const name = node.expression.text;
          const args = node.arguments ?? ts.factory.createNodeArray();
          if (BUILT_IN.has(name)) {
            reading.plain.push({ file, line: lineOf(node), name, text: messageText(args[0]) });
          } else if (name === 'CairnError') {
            reading.typed.push({ file, line: lineOf(node), ids: conditionIds(args[0]) });
          } else if (ts.isNewExpression(node) && /Error$/.test(name)) {
            noteClass(name, node);
          }
        }
        if (ts.isClassLike(node) && node.name && node.name.text !== 'CairnError' && /Error$/.test(extendsName(node) ?? '')) {
          noteClass(node.name.text, node);
        }
        if (
          ts.isCallExpression(node) &&
          ts.isPropertyAccessExpression(node.expression) &&
          ts.isIdentifier(node.expression.expression) &&
          node.expression.expression.text === 'console'
        ) {
          reading.consoles.push({ file, line: lineOf(node), method: node.expression.name.text });
        }
        if (
          ts.isVariableDeclaration(node) &&
          ts.isIdentifier(node.name) &&
          node.name.text === 'REGISTRY' &&
          node.initializer &&
          ts.isObjectLiteralExpression(node.initializer)
        ) {
          const keys = new Set();
          for (const property of node.initializer.properties) {
            if (property.name && (ts.isStringLiteralLike(property.name) || ts.isIdentifier(property.name))) {
              keys.add(property.name.text);
            }
          }
          reading.registries.push({ file, keys });
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
  }
  return reading;
}

/**
 * Read every pending file in a folder. A folder that doesn't exist holds none.
 * @param {string} dir - The folder's absolute path.
 * @returns {Pending[]} The files, by name.
 */
export function readPending(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => ({ name, ...JSON.parse(readFileSync(join(dir, name), 'utf8')) }));
}

/**
 * Add each file's count from every pending file.
 * @param {Pending[]} pending - The pending files.
 * @param {'plain' | 'console'} key - Which counts to add.
 * @returns {Map<string, { count: number, from: string[] }>} The total per file, with the files that name it.
 */
function pendingCounts(pending, key) {
  const totals = new Map();
  for (const file of pending) {
    for (const [path, count] of Object.entries(file[key] ?? {})) {
      const row = totals.get(path) ?? { count: 0, from: [] };
      row.count += count;
      row.from.push(file.name);
      totals.set(path, row);
    }
  }
  return totals;
}

/**
 * Add a line to a file's list, making the list on first use.
 * @param {Map<string, string[]>} map - The lists, by file.
 * @param {string} file - The file.
 * @param {string} line - The line to add.
 */
function append(map, file, line) {
  const lines = map.get(file);
  if (lines) lines.push(line);
  else map.set(file, [line]);
}

/**
 * Compare what a file holds against what the pending files allow there.
 * @param {object} options - The comparison.
 * @param {string} options.what - What is counted, for the problem text.
 * @param {Map<string, string[]>} options.held - Each file's unlisted items, as the lines that name them.
 * @param {Map<string, { count: number, from: string[] }>} options.allowed - The pending count per file.
 * @param {(line: string) => string} options.lone - The problem for one unlisted item when nothing is pending there.
 * @returns {string[]} The problems.
 */
function comparePending({ what, held, allowed, lone }) {
  /** @type {string[]} */
  const problems = [];
  for (const path of [...new Set([...held.keys(), ...allowed.keys()])].sort()) {
    const lines = held.get(path) ?? [];
    const allow = allowed.get(path);
    const count = allow?.count ?? 0;
    if (lines.length === count) continue;
    if (!allow) {
      problems.push(...lines.map(lone));
    } else if (lines.length > count) {
      problems.push(`${path} holds ${lines.length} ${what} no list allows, and ${allow.from.join(', ')} allows ${count}: ${lines.join(', ')}`);
    } else {
      problems.push(`pending count the file does not hold: ${allow.from.join(', ')} allows ${count} ${what} in ${path}, which holds ${lines.length}`);
    }
  }
  return problems;
}

/**
 * Check the library against the kept list and the pending files.
 * @param {object} options - What the check reads.
 * @param {string} options.root - The root the library and the list's paths sit under.
 * @param {ErrorList} options.list - The kept list.
 * @param {Pending[]} options.pending - The pending files.
 * @returns {string[]} One line per problem; none is a pass.
 */
export function checkErrors({ root, list, pending }) {
  const reading = readLibrary(root);
  /** @type {string[]} */
  const problems = [];

  const kept = list.plain.reduce((sum, entry) => sum + (entry.count ?? 1), 0);
  if (kept > CAP) problems.push(`the kept list holds ${kept} plain errors, more than ${CAP}`);

  // Each entry takes the constructions in its file whose message holds its fragment, up to its count.
  /** @type {Map<Plain, PlainEntry>} */
  const taken = new Map();
  for (const entry of list.plain) {
    const want = entry.count ?? 1;
    const matches = reading.plain.filter((p) => p.file === entry.file && !taken.has(p) && p.text.includes(entry.message));
    for (const p of matches.slice(0, want)) taken.set(p, entry);
    if (matches.length < want) {
      problems.push(`list entry no throw matches: ${entry.file} "${entry.message}" (${matches.length} of ${want})`);
    }
  }

  /** @type {Map<string, string[]>} */
  const unlisted = new Map();
  /** @type {Set<string>} */
  const unprefixed = new Set();
  for (const p of reading.plain) {
    const entry = taken.get(p);
    if (entry && (entry.until !== undefined || PREFIX.test(p.text))) continue;
    const line = `${p.file}:${p.line}`;
    if (entry) unprefixed.add(line);
    append(unlisted, p.file, line);
  }
  problems.push(
    ...comparePending({
      what: 'plain errors',
      held: unlisted,
      allowed: pendingCounts(pending, 'plain'),
      lone: (line) =>
        unprefixed.has(line)
          ? `${line}: a kept throw whose message opens with no cairn: prefix`
          : `${line}: a plain error no list allows; type it with a CairnError, or list it with its reason`,
    }),
  );

  if (reading.registries.length !== 1) {
    problems.push(`the library declares ${reading.registries.length} REGISTRY object literals; the check reads exactly one`);
  } else {
    const keys = reading.registries[0].keys;
    for (const t of reading.typed) {
      if (t.ids === null) problems.push(`${t.file}:${t.line}: a CairnError whose condition is not a string`);
      else for (const id of t.ids.filter((id) => !keys.has(id))) problems.push(`${t.file}:${t.line}: a CairnError whose condition ${id} is not registered`);
    }
  }

  const keptClasses = new Set(list.classes.map((c) => c.name));
  /** @type {Map<string, string>} */
  const pendingClasses = new Map();
  for (const file of pending) for (const name of file.classes ?? []) pendingClasses.set(name, file.name);
  for (const [name, where] of [...reading.classes].sort()) {
    if (!keptClasses.has(name) && !pendingClasses.has(name)) problems.push(`${where}: an error class no list names: ${name}`);
  }
  for (const name of keptClasses) if (!reading.classes.has(name)) problems.push(`list entry no class matches: ${name}`);
  for (const [name, from] of pendingClasses) {
    if (!reading.classes.has(name)) problems.push(`pending class the library does not hold: ${from} names ${name}`);
  }

  const keptConsole = new Set(list.console.map((c) => c.file));
  /** @type {Map<string, string[]>} */
  const loose = new Map();
  for (const c of reading.consoles) {
    if (keptConsole.has(c.file)) continue;
    append(loose, c.file, `${c.file}:${c.line}`);
  }
  problems.push(
    ...comparePending({
      what: 'console calls',
      held: loose,
      allowed: pendingCounts(pending, 'console'),
      lone: (line) => `${line}: a console call outside the kept files; log it through createLogger`,
    }),
  );
  for (const file of keptConsole) {
    if (!reading.consoles.some((c) => c.file === file)) problems.push(`list entry no console call matches: ${file}`);
  }

  return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCheck('check-errors', () =>
    checkErrors({
      root: ROOT,
      list: JSON.parse(readFileSync(join(ROOT, LIST_PATH), 'utf8')),
      pending: readPending(join(ROOT, PENDING_PATH)),
    }),
  );
}
