// cairn-cms: the thin-route gate. Every server route file under the showcase's `src/routes` (a file
// that ends `.server.ts` or `+server.ts`) holds only re-exports and literal page options, so a
// site's routes stay one-line shells over stock loaders or the site's own modules. The request hook
// and the admin layout are exempt: both read `#chassis/cairn.server.ts` until the request hook
// moves into the package.
import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { walk } from '../walk-files.mjs';
import { ROOT, runCheck } from './shared.mjs';

const ROUTES = 'examples/showcase/src/routes';

/** The route files the gate leaves alone, relative to the repo root. */
const EXEMPT = new Set([`${ROUTES}/admin/+layout.server.ts`]);

/** The page options SvelteKit reads from a route file. Each one is set to a literal in the file. */
const PAGE_OPTIONS = new Set(['prerender', 'ssr', 'csr', 'trailingSlash']);

/**
 * The names a route file may re-export: a load, its actions and prerender entries, and the HTTP
 * handlers. A page option never arrives by re-export, so a reader of the route file sees it.
 */
const HANDLERS = new Set([
  'load',
  'actions',
  'entries',
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'OPTIONS',
  'HEAD',
  'fallback',
]);

/**
 * Whether an expression is a literal: a string, a number, `true`, or `false`.
 * @param {ts.Expression} node
 * @returns {boolean}
 */
function isLiteral(node) {
  return (
    ts.isStringLiteral(node) ||
    ts.isNoSubstitutionTemplateLiteral(node) ||
    ts.isNumericLiteral(node) ||
    node.kind === ts.SyntaxKind.TrueKeyword ||
    node.kind === ts.SyntaxKind.FalseKeyword
  );
}

/**
 * Whether one top-level statement is a named re-export of handlers (`export { x as load } from
 * '...'`) or a page option set to a literal (`export const prerender = true`).
 * @param {ts.Statement} statement
 * @returns {boolean}
 */
function isAllowed(statement) {
  if (ts.isExportDeclaration(statement)) {
    // WATCH: Kit's static page-option analysis reads a re-exported `load` as unanalysable, which is
    // harmless while no route under these files adds a universal `+page.ts` that sets `ssr`.
    const clause = statement.exportClause;
    return (
      statement.moduleSpecifier !== undefined &&
      clause !== undefined &&
      ts.isNamedExports(clause) &&
      clause.elements.every((element) => HANDLERS.has(element.name.text))
    );
  }
  if (!ts.isVariableStatement(statement)) return false;
  const exported = statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  const isConst = (statement.declarationList.flags & ts.NodeFlags.Const) !== 0;
  if (!exported || !isConst) return false;
  return statement.declarationList.declarations.every(
    (d) =>
      ts.isIdentifier(d.name) &&
      PAGE_OPTIONS.has(d.name.text) &&
      d.type === undefined &&
      d.initializer !== undefined &&
      isLiteral(d.initializer),
  );
}

/**
 * One problem line per statement in a route file's source that is neither a re-export nor a
 * literal page option. Comments are not statements, so they pass.
 * @param {string} label The path to report a problem under.
 * @param {string} source
 * @returns {string[]}
 */
export function routeFileProblems(label, source) {
  const file = ts.createSourceFile(label, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const problems = [];
  for (const statement of file.statements) {
    if (isAllowed(statement)) continue;
    const { line } = file.getLineAndCharacterOfPosition(statement.getStart(file));
    const text = statement.getText(file).split('\n')[0];
    problems.push(`${label}:${line + 1}: holds more than re-exports and literal page options: ${text}`);
  }
  return problems;
}

function main() {
  const files = walk(resolve(ROOT, ROUTES), (name) => name.endsWith('.server.ts') || name === '+server.ts')
    .map((full) => relative(ROOT, full))
    .filter((path) => !EXEMPT.has(path));
  const problems = files.flatMap((path) => routeFileProblems(path, readFileSync(resolve(ROOT, path), 'utf8')));
  if (problems.length === 0) {
    console.log(`check-route-reexports: ${files.length} server route files, each re-exports only`);
  }
  return problems.map((p) => `  ${p}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await runCheck('check-route-reexports', main);
}
