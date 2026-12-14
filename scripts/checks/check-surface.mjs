// cairn-cms: the public-surface snapshot gate. A renamed or retyped field on a `*Data` interface is
// the developer's real upgrade guarantee, and a callable's signature or a non-callable export's
// declared SHAPE (an interface, a type alias, a const, the `fields` namespace object) can drift
// without any compile error in the engine itself. This gate catches that drift: it walks each
// exported subpath's built `.d.ts`, renders the FULL declared shape of every export (callable form
// through normalize-signature.mjs, non-callable shape from `checker.typeToString`), and
// compares the rendered surface against the committed golden file `scripts/checks/api-surface.md`.
// Any drift fails the gate; regenerating the golden file (`--update`) is the deliberate disclosure
// moment, and the diff a reviewer reads. The core (`diffSurface`, `findHomeViolations`) is pure of
// process state so the unit test drives it directly; the CLI reads `dist`, the golden file, and the
// argv flag.
import ts from 'typescript';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { enumerateExports, moduleExports, loadDts } from './dts-exports.mjs';
import { normalizeSignature } from './normalize-signature.mjs';
import { ROOT, runCheck } from './shared.mjs';
import { matchPattern } from './export-patterns.mjs';

const SNAPSHOT = 'scripts/checks/api-surface.md';
const BANNER = 'GENERATED — run `npm run check:surface -- --update` to regenerate';

// The exported subpaths the gate snapshots, drawn directly from package.json `exports`: every entry
// whose value carries a `types` field. The raw asset entries (`.txt`, `package.json`) have no
// `types` field and fall out. `./internal` is the engine's own entry, with no tier and no semver
// promise, so it falls out too. A wildcard key such as `./stock/*` stands for every built declaration
// its `types` pattern matches, one subpath each, so it needs `dist` built; one that matches none
// throws, since a gate that read nothing there would pass over a whole published folder.
/**
 * @param {string} [root] the package root whose `package.json` and `dist` are read
 * @returns {{ subpath: string, dts: string }[]}
 */
export function surfaceSubpaths(root = ROOT) {
  const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  /** @type {{ subpath: string, dts: string }[]} */
  const out = [];
  for (const [key, value] of Object.entries(pkg.exports)) {
    if (key === './internal') continue;
    if (value && typeof value === 'object' && typeof value.types === 'string') {
      // The package.json key is `.` or `./sveltekit`; the snapshot subpath drops the leading dot so
      // `.` and `/sveltekit` read the way the import specifier's tail does.
      const subpath = key === '.' ? '.' : key.replace(/^\./, '');
      if (key.includes('*')) out.push(...expandWildcard(root, subpath, value.types));
      else out.push({ subpath, dts: value.types });
    }
  }
  out.sort((a, b) => a.subpath.localeCompare(b.subpath));
  return out;
}

/**
 * Every built declaration a wildcard `types` pattern matches, as one subpath each.
 * @param {string} root the package root
 * @param {string} subpath the wildcard subpath, such as `/stock/*`
 * @param {string} types the `types` pattern, such as `./dist/stock/*.d.ts`
 * @returns {{ subpath: string, dts: string }[]}
 */
function expandWildcard(root, subpath, types) {
  const [before] = types.split('*');
  const dir = resolve(root, before);
  const found = [];
  for (const name of existsSync(dir) ? readdirSync(dir, { recursive: true, encoding: 'utf8' }) : []) {
    const dts = `${before}${name.split(sep).join('/')}`;
    const tail = matchPattern(types, dts);
    if (tail !== null) found.push({ subpath: subpath.replace('*', tail), dts });
  }
  if (found.length === 0) throw new Error(`exports pattern ${types} matches no built declaration; build dist first`);
  return found;
}

/**
 * Each snapshotted subpath with its declaration as an absolute path, for the gates that load it.
 * @param {string} [root] the package root
 * @returns {{ subpath: string, dts: string }[]}
 */
export function builtSubpaths(root = ROOT) {
  return surfaceSubpaths(root).map((entry) => ({ subpath: entry.subpath, dts: resolve(root, entry.dts) }));
}

// The TypeFormatFlags the callable rendering uses, so every callable renders in one form.
const CALLABLE_FLAGS =
  ts.TypeFormatFlags.NoTruncation |
  ts.TypeFormatFlags.WriteArrowStyleSignature |
  ts.TypeFormatFlags.UseFullyQualifiedType;

// The flags for a non-callable shape. `InTypeAlias` expands a type alias to its full structure (a
// union, an object literal) rather than printing its name, so a field change on the alias drifts the
// rendered string. An interface is expanded member-by-member instead (see `renderInterface`),
// because `InTypeAlias` does not expand an interface reference.
const SHAPE_FLAGS =
  ts.TypeFormatFlags.NoTruncation |
  ts.TypeFormatFlags.UseFullyQualifiedType |
  ts.TypeFormatFlags.InTypeAlias;

// Resolve a re-export alias symbol to its target so a type re-exported through a barrel resolves to
// its real declaration kind and type. A non-alias symbol is returned unchanged.
/**
 * @param {import('typescript').TypeChecker} checker
 * @param {import('typescript').Symbol} sym
 */
function resolveAlias(checker, sym) {
  return sym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(sym) : sym;
}

// Render an interface's index signatures (`[key: string]: T`, `readonly [index: number]: T`,
// `[key: symbol]: T`) as `[key: keyType]: valueType` strings, `readonly`-prefixed where the
// signature declares it. `getPropertiesOfType` never sees an index signature, so
// `renderInterface` folds this in separately; dropping one is exactly the class of drift a
// removed named field causes (a consumer loses dynamic indexing or `Record<K, V>` assignability),
// so it must snapshot the same as a named member. Sorted string, number, symbol so the rendering
// is deterministic across a TypeScript version that may reorder `getIndexInfosOfType`'s result.
/**
 * @param {import('typescript').TypeChecker} checker
 * @param {import('typescript').Type} type
 */
function renderIndexSignatures(checker, type) {
  /** @type {Record<string, number>} */
  const keyOrder = { string: 0, number: 1, symbol: 2 };
  return checker
    .getIndexInfosOfType(type)
    .map((info) => ({
      keyType: checker.typeToString(info.keyType),
      valueType: checker.typeToString(info.type, undefined, SHAPE_FLAGS),
      isReadonly: info.isReadonly,
    }))
    .sort(
      (a, b) => (keyOrder[a.keyType] ?? 3) - (keyOrder[b.keyType] ?? 3) || a.keyType.localeCompare(b.keyType),
    )
    .map((info) => `${info.isReadonly ? 'readonly ' : ''}[key: ${info.keyType}]: ${info.valueType}`);
}

// Render an interface's shape as `{ member: type; ... }` in declaration order, index signatures
// last. A bare `typeToString` of an interface prints only its name, and `InTypeAlias` does not
// expand it, so the members are expanded by hand. Each member's type renders with the shape flags;
// a referenced named type (for example `role: Role`) stays a name, which is correct because that
// type carries its snapshot entry and a change to IT drifts there.
/**
 * @param {import('typescript').TypeChecker} checker
 * @param {import('typescript').Type} type
 */
function renderInterface(checker, type) {
  const parts = checker.getPropertiesOfType(type).map((p) => {
    const decl = p.declarations?.[0];
    const memberType = decl
      ? checker.getTypeOfSymbolAtLocation(p, decl)
      : checker.getDeclaredTypeOfSymbol(p);
    const optional = p.flags & ts.SymbolFlags.Optional ? '?' : '';
    return `${p.name}${optional}: ${checker.typeToString(memberType, undefined, SHAPE_FLAGS)}`;
  });
  const indexParts = renderIndexSignatures(checker, type);
  return `{ ${[...parts, ...indexParts].join('; ')} }`;
}

// The type that carries an export's shape. A type-only symbol (an interface, a type alias, an enum
// with no value side) carries it on the declared type; a value symbol (a const, a function, the
// `fields` namespace object) carries it on the type at its declaration, falling back to the declared
// type when no declaration is reachable.
/**
 * @param {import('typescript').TypeChecker} checker
 * @param {import('typescript').Symbol} sym
 */
function shapeTypeOf(checker, sym) {
  const isType = (sym.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.TypeAlias | ts.SymbolFlags.Enum)) !== 0;
  if (isType && (sym.flags & ts.SymbolFlags.Value) === 0) {
    return checker.getDeclaredTypeOfSymbol(sym);
  }
  const decl = sym.valueDeclaration ?? sym.declarations?.[0];
  if (!decl) return checker.getDeclaredTypeOfSymbol(sym);
  return checker.getTypeOfSymbolAtLocation(sym, decl);
}

// Render one export's full declared shape, normalized. The symbol KIND is resolved before the
// callable check, on purpose: an interface expands member-by-member, and a type alias expands with
// the shape flags (so a callable alias like `type SiteRender = (input) => …` prints its full
// signature, not its name). Only a callable VALUE export (a function or const-function) takes
// the callable branch, which renders in the arrow-style form. A non-callable value
// (a const, the `fields` namespace object) falls through to the shape flags. The result passes
// through `normalizeSignature` so `import("…")` qualifiers, `| undefined` optional artifacts, and
// whitespace are canonical and a no-op regenerate is byte-identical.
/**
 * @param {import('typescript').TypeChecker} checker
 * @param {import('typescript').Symbol} exportSym
 */
export function renderExport(checker, exportSym) {
  const sym = resolveAlias(checker, exportSym);
  const type = shapeTypeOf(checker, sym);
  let rendered;
  if (sym.flags & ts.SymbolFlags.Interface) {
    // Before the callable check: a call-signature-bearing interface still records its members.
    rendered = renderInterface(checker, type);
  } else if (sym.flags & ts.SymbolFlags.TypeAlias) {
    // Before the callable check: `InTypeAlias` expands the alias to its structure. Without this a
    // callable alias would hit the callable branch, whose flags omit `InTypeAlias`, and typeToString
    // would print the alias name, recording the tautology `Name: Name` and hiding all signature drift.
    rendered = checker.typeToString(type, undefined, SHAPE_FLAGS);
  } else if (type.getCallSignatures().length > 0) {
    rendered = checker.typeToString(type, undefined, CALLABLE_FLAGS);
  } else {
    rendered = checker.typeToString(type, undefined, SHAPE_FLAGS);
  }
  return normalizeSignature(rendered);
}

// Render the `/ambient` subpath's surface. The module exports no names (`export {}`), so its real
// contract is the `declare global` augmentation of `App.Locals`. The augmentation's members are
// rendered the same way an interface's are, keyed by a synthetic `App.Locals` name, so a change to
// the ambient identity contract (the `cairnEditor`/`cairnBackend` fields) drifts the snapshot.
/** @param {string} dtsPath */
function renderAmbient(dtsPath) {
  const { checker, source } = loadDts(dtsPath);
  /** @type {Record<string, string>} */
  const exports = {};
  /** @param {import('typescript').Node} node */
  function visit(node) {
    if (ts.isInterfaceDeclaration(node) && node.name.text === 'Locals') {
      const type = checker.getTypeAtLocation(node);
      exports['App.Locals'] = normalizeSignature(renderInterface(checker, type));
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return exports;
}

// Render one subpath's exports to a name-to-shape record. The full raw `enumerateExports` set is
// used (re-exports included; no `excludeDts` dedup). The `/ambient` subpath has no named exports,
// so it falls to the `declare global` renderer.
/** @param {{ subpath: string, dts: string }} entry */
function renderSubpath(entry) {
  const dtsPath = resolve(ROOT, entry.dts);
  if (!existsSync(dtsPath)) throw new Error(`missing ${entry.dts}; run "npm run package" first`);
  const names = enumerateExports(dtsPath);
  if (names.length === 0) {
    // A zero-export subpath still contributes surface: today only `/ambient`, whose contract is its
    // `declare global` augmentation. A genuinely empty subpath returns `{}` and emits a bare header.
    return entry.subpath === '/ambient' ? renderAmbient(dtsPath) : {};
  }
  const { checker, symbols } = moduleExports(dtsPath);
  /** @type {Record<string, string>} */
  const exports = {};
  for (const sym of symbols) exports[sym.name] = renderExport(checker, sym);
  return exports;
}

// Render the full surface as a name-to-shape record per subpath. The structured form the snapshot
// serializes from and the diff parses back into, so the two stay in lockstep.
/** @returns {Record<string, Record<string, string>>} */
export function buildSurfaceModel() {
  /** @type {Record<string, Record<string, string>>} */
  const model = {};
  for (const entry of surfaceSubpaths()) model[entry.subpath] = renderSubpath(entry);
  return model;
}

// Serialize a surface model to the committed Markdown snapshot. One section per subpath (sorted),
// each export listed sorted by name as `` - `name`: shape ``. Deterministic: stable subpath order,
// stable name sort, normalized shapes, so a no-op regenerate is byte-identical.
/** @param {Record<string, Record<string, string>>} model */
export function serializeSurface(model) {
  const lines = [BANNER, ''];
  for (const subpath of Object.keys(model).sort((a, b) => a.localeCompare(b))) {
    lines.push(`## \`${subpath}\``, '');
    const exports = model[subpath];
    for (const name of Object.keys(exports).sort((a, b) => a.localeCompare(b))) {
      lines.push(`- \`${name}\`: ${exports[name]}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

// Parse a serialized snapshot back into a name-to-shape record per subpath. The banner and blank
// lines are ignored; a `## \`subpath\`` line opens a section and a `` - \`name\`: shape `` line adds
// an export. Lets the diff core compare two snapshot strings (the committed file and the live build,
// or two crafted strings in a test) without re-deriving the model.
/** @param {string} text */
export function parseSurface(text) {
  /** @type {Record<string, Record<string, string>>} */
  const model = {};
  let current = null;
  for (const line of text.split('\n')) {
    const section = line.match(/^## `([^`]+)`\s*$/);
    if (section) {
      current = section[1];
      model[current] = model[current] ?? {};
      continue;
    }
    const exp = line.match(/^- `([^`]+)`: (.*)$/);
    if (exp && current) model[current][exp[1]] = exp[2];
  }
  return model;
}

const PRINTER = ts.createPrinter({ removeComments: true, newLine: ts.NewLineKind.LineFeed });

/**
 * Rewrite a parsed type so every union, at any depth, lists its members in sorted printed order.
 * Members are canonicalized before they are sorted, so a union nested in a union member sorts too.
 * @param {import('typescript').Node} node
 * @param {import('typescript').SourceFile} source
 * @returns {import('typescript').Node}
 */
function sortUnions(node, source) {
  const walked = ts.visitEachChild(node, (child) => sortUnions(child, source), undefined);
  if (!ts.isUnionTypeNode(walked)) return walked;
  const members = walked.types
    .map((member) => ({ member, key: PRINTER.printNode(ts.EmitHint.Unspecified, member, source) }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .map(({ member }) => member);
  return ts.factory.updateUnionTypeNode(walked, ts.factory.createNodeArray(members));
}

/**
 * Parse one rendered shape as a TypeScript type. `renderInterface` writes a member name that is not
 * an identifier, such as `aria-expanded`, without quotes, so such a name is quoted first; the quoted
 * text is only ever compared, never written back.
 * @param {string} shape a shape as the snapshot records it
 * @returns {{ type: import('typescript').TypeNode, source: import('typescript').SourceFile } | null}
 *   null when the shape does not parse as one type
 */
export function parseShape(shape) {
  // WATCH: once renderInterface quotes a non-identifier name (ts.isIdentifierText) in a snapshot
  // regeneration, this quoting has nothing left to do and can go.
  const quoted = shape.replace(/([{;]\s*)([A-Za-z_$][\w$]*(?:-[\w$]+)+)(\??:)/g, '$1"$2"$3');
  const source = ts.createSourceFile('shape.ts', `type __Shape = ${quoted};`, ts.ScriptTarget.Latest, false, ts.ScriptKind.TS);
  // `parseDiagnostics` is the parser's own error list; TypeScript keeps it off the public typings.
  const parseErrors = /** @type {{ parseDiagnostics?: unknown[] }} */ (/** @type {unknown} */ (source)).parseDiagnostics;
  const [statement] = source.statements;
  if ((parseErrors?.length ?? 0) > 0 || source.statements.length !== 1 || !ts.isTypeAliasDeclaration(statement)) {
    return null;
  }
  return { type: statement.type, source };
}

/**
 * The order-free form of one rendered shape: the shape parsed as a TypeScript type, every union's
 * members sorted, and the result printed. Two shapes that differ only in union order share it. A
 * shape that does not parse as a type is returned unchanged, so it still compares byte for byte.
 * @param {string} shape a shape as the snapshot records it
 */
export function canonicalShape(shape) {
  const parsed = parseShape(shape);
  if (!parsed) return shape;
  return PRINTER.printNode(ts.EmitHint.Unspecified, sortUnions(parsed.type, parsed.source), parsed.source);
}

// Compare a committed snapshot against a freshly-emitted one. Returns `{ ok: true }` when they
// describe the same surface, or `{ ok: false, drift: [...] }` listing the per-subpath added,
// removed, and changed exports. A changed export covers a drifted callable signature AND a drifted
// field on a non-callable shape (a renamed or retyped `*Data` field), the central guarantee. Two
// shapes that differ only in the order of a union's members are the same shape: a dependency bump
// can reorder a union with no change in meaning, so a changed shape is judged by `canonicalShape`.
// The snapshot itself keeps the order the compiler printed. Pure: it takes the two snapshot
// strings, so the test drives it with crafted input.
/**
 * @param {string} committed
 * @param {string} emitted
 * @returns {{ ok: true } | { ok: false, drift: SubpathDrift[] }}
 */
export function diffSurface(committed, emitted) {
  const before = parseSurface(committed);
  const after = parseSurface(emitted);
  const subpaths = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort((a, b) =>
    a.localeCompare(b),
  );
  /** @type {SubpathDrift[]} */
  const drift = [];
  for (const subpath of subpaths) {
    const b = before[subpath] ?? {};
    const a = after[subpath] ?? {};
    const added = Object.keys(a).filter((n) => !(n in b)).sort();
    const removed = Object.keys(b).filter((n) => !(n in a)).sort();
    const changed = Object.keys(a)
      .filter((n) => n in b && a[n] !== b[n] && canonicalShape(a[n]) !== canonicalShape(b[n]))
      .sort()
      .map((name) => ({ name, before: b[name], after: a[name] }));
    if (added.length || removed.length || changed.length) {
      drift.push({ subpath, added, removed, changed });
    }
  }
  return drift.length === 0 ? { ok: true } : { ok: false, drift };
}

// Format a drift list as the actionable failure message: one block per drifted subpath naming the
// added, removed, and changed exports (each change showing the before and after shape).
/** @param {SubpathDrift[]} drift */
export function formatDrift(drift) {
  const blocks = drift.map((d) => {
    const lines = [`${d.subpath}:`];
    for (const name of d.added) lines.push(`  + added   ${name}`);
    for (const name of d.removed) lines.push(`  - removed ${name}`);
    for (const c of d.changed) {
      lines.push(`  ~ changed ${c.name}`);
      lines.push(`      was: ${c.before}`);
      lines.push(`      now: ${c.after}`);
    }
    return lines.join('\n');
  });
  return blocks.join('\n');
}

// The one-path rule: every public name imports from one subpath. A name on two subpaths is reported
// with the subpaths that export it, and no record can excuse it. A `default` export is left out: a
// consumer imports it by its module's path, never by a name, so each module's default is its own.
// Each theme under `/themes/<id>/` is its own namespace, because a site reaches a theme's files
// through that theme's path, picked by its record's `theme` key, and every theme exports the same
// contract names (`icons`, `renderers`, `siteIslands`). So one export of a name per theme passes,
// while a name twice in one theme, or a theme name that an engine subpath also exports, fails.
// Pure over the model so the unit test drives it directly.

/** The theme id a subpath sits under, or undefined for an engine subpath. */
const themeOf = (/** @type {string} */ subpath) => /^\/themes\/([^/]+)\//.exec(subpath)?.[1];

/**
 * @param {Record<string, Record<string, string>>} model
 * @returns {{ name: string, subpaths: string[] }[]} each name the rule refuses, with every subpath that exports it
 */
export function findHomeViolations(model) {
  /** @type {Record<string, string[]>} */
  const subpathsOf = {};
  for (const [subpath, exports] of Object.entries(model)) {
    for (const name of Object.keys(exports)) {
      if (name !== 'default') (subpathsOf[name] ??= []).push(subpath);
    }
  }
  const refused = (/** @type {string[]} */ subpaths) => {
    const themes = subpaths.map(themeOf);
    if (themes.includes(undefined)) return subpaths.length > 1;
    return new Set(themes).size < themes.length;
  };
  return Object.keys(subpathsOf)
    .sort()
    .filter((name) => refused(subpathsOf[name]))
    .map((name) => ({ name, subpaths: subpathsOf[name].sort() }));
}

// Format the one-path failure: one line per duplicate, naming its subpaths.
/** @param {{ name: string, subpaths: string[] }[]} duplicates */
export function formatHomeViolations(duplicates) {
  return duplicates.map((d) => `  + duplicate ${d.name} exports from ${d.subpaths.join(', ')}`).join('\n');
}

/**
 * A single subpath's surface drift between the committed and emitted snapshots.
 * @typedef {object} SubpathDrift
 * @property {string} subpath the import subpath that drifted
 * @property {string[]} added export names present only in the emitted surface
 * @property {string[]} removed export names present only in the committed surface
 * @property {{ name: string, before: string, after: string }[]} changed exports whose shape changed
 */

function main() {
  const update = process.argv.includes('--update');
  const snapshotPath = resolve(ROOT, SNAPSHOT);
  const model = buildSurfaceModel();
  const emitted = serializeSurface(model);
  // The one-path rule runs before the snapshot diff AND before the `--update` write, so regenerating
  // the snapshot cannot record a new duplicate as settled surface.
  const duplicates = findHomeViolations(model);
  if (duplicates.length) {
    return [
      'The one-path rule failed.',
      formatHomeViolations(duplicates),
      '\nEvery public name imports from one subpath. Drop the export from all but one barrel.',
    ];
  }
  if (update) {
    writeFileSync(snapshotPath, `${emitted}\n`);
    console.log(`check-surface: wrote ${SNAPSHOT}`);
    return [];
  }
  if (!existsSync(snapshotPath)) {
    return [`missing ${SNAPSHOT}; run "npm run check:surface -- --update" to generate it`];
  }
  // The file is written with a trailing newline; compare against the same form.
  const committed = readFileSync(snapshotPath, 'utf8');
  const result = diffSurface(committed, `${emitted}\n`);
  if (result.ok) {
    console.log('check-surface: surface matches the committed snapshot');
    return [];
  }
  return [
    'The public surface drifted from the committed snapshot.',
    formatDrift(result.drift),
    `\nIf this change is intended, run "npm run check:surface -- --update" and commit ${SNAPSHOT}.`,
  ];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await runCheck('check-surface', main);
}
