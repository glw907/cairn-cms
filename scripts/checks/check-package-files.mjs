// cairn-cms: the packed-files gate. publint and attw check the export map and the emitted types,
// never an arbitrary file set, so a `files` array that dropped the D1 migrations would ship a
// package a registry consumer cannot provision the auth store from, with nothing to catch it. This
// asserts the tarball npm would publish carries the migrations directory. The core is a pure
// function the test drives; the CLI runs `npm pack --dry-run` and feeds it the real file list.
// It also gates the one exports-map property publint and attw do not check: that a subpath with a
// `browser` stub declares `worker` ahead of it, so a Cloudflare Workers build resolves the real
// module. And it holds the shipped source to its purpose: every `exports` target is in the tarball,
// a wildcard one matching at least one packed file; no test file under `src/` is packed; and a
// declaration map ships only where its source ships.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, sep, posix as posixPath } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, runCheck } from './shared.mjs';
import { keepsMap } from '../build/prune-declaration-maps.mjs';
import { exportLeaves, matchPattern } from './export-patterns.mjs';

// One .sql migration under migrations/ is the floor. The auth store cannot be provisioned without
// them, and they reach a registry consumer only through the packed tarball (no repo checkout).
const MIGRATION_RE = /^migrations\/.+\.sql$/;

/**
 * Check a packed file list for at least one migrations/*.sql entry.
 * @param {string[]} filePaths the paths npm would include in the tarball
 * @returns {{ ok: true, count: number } | { ok: false, error: string }}
 */
export function checkPackageFiles(filePaths) {
  const migrations = filePaths.filter((p) => MIGRATION_RE.test(p));
  if (migrations.length === 0) {
    return {
      ok: false,
      error:
        'the packed tarball carries no migrations/*.sql; add "migrations" to package.json "files" so a registry consumer can provision the auth store',
    };
  }
  return { ok: true, count: migrations.length };
}

// The per-version record a consumer reads to take an upgrade. It ships at the package root.
const MIGRATION_NOTES_PATH = 'MIGRATION-NOTES.md';

// The published JSON schemas the `cairn` command's `--json` payloads declare by `$id`, packed from schema/.
const SCHEMA_DIR = 'schema';

// The front door's two files: the evaluator's page and the architecture page.
const FRONT_DOOR_PAGES = ['docs/why-cairn.md', 'docs/architecture.md'];

// Each published docs directory and the index it must pack once it holds any page.
const ARM_INDEX_PATHS = {
  'docs/admin': 'docs/admin/README.md',
  'docs/editors': 'docs/editors/README.md'
};

/**
 * Whether a directory under `root` holds any Markdown page, at any depth.
 * @param {string} root
 * @param {string} dir repo-relative
 * @returns {boolean}
 */
function holdsPage(root, dir) {
  const abs = resolve(root, dir);
  if (!existsSync(abs)) return false;
  return readdirSync(abs, { recursive: true, encoding: 'utf8' }).some((name) => name.endsWith('.md'));
}

/**
 * The record and docs paths the tarball must carry, given the tree under `root`: the migration
 * notes and every schema on disk always; a docs directory's index once it holds any page; and both
 * front-door files once either exists. Throws when `schema/` holds no schema, since an empty
 * directory cannot be told apart from a moved one.
 * @param {string} root the repo root
 * @returns {string[]}
 */
export function requiredDocsPaths(root) {
  const schemaAbs = resolve(root, SCHEMA_DIR);
  const schemas = existsSync(schemaAbs)
    ? readdirSync(schemaAbs)
        .filter((name) => name.endsWith('.schema.json'))
        .sort()
        .map((name) => `${SCHEMA_DIR}/${name}`)
    : [];
  if (schemas.length === 0) {
    throw new Error(`${SCHEMA_DIR}/ holds no *.schema.json; the published schemas live there`);
  }
  const required = [MIGRATION_NOTES_PATH, ...schemas];
  for (const [dir, index] of Object.entries(ARM_INDEX_PATHS)) {
    if (holdsPage(root, dir)) required.push(index);
  }
  if (FRONT_DOOR_PAGES.some((page) => existsSync(resolve(root, page)))) required.push(...FRONT_DOOR_PAGES);
  return required;
}

// The starter sets a made site's files come from. `siteFiles` names a set's files by their package
// paths and the setup command copies them out of node_modules, so every file under `sets/` must
// reach the tarball.
const SETS_DIR = 'sets';

/**
 * Every file under `sets/` in the tree under `root`, as repo-relative paths. Throws when the
 * directory holds no set, since an empty one cannot be told apart from a moved one.
 * @param {string} root the repo root
 * @returns {string[]}
 */
export function requiredSetPaths(root) {
  const abs = resolve(root, SETS_DIR);
  const paths = existsSync(abs)
    ? readdirSync(abs, { recursive: true, encoding: 'utf8' })
        .filter((name) => statSync(resolve(abs, name)).isFile())
        .map((name) => `${SETS_DIR}/${name.split(sep).join('/')}`)
        .sort()
    : [];
  if (!paths.some((path) => path.endsWith('/cairn-set.json'))) {
    throw new Error(`${SETS_DIR}/ holds no cairn-set.json; the starter sets live there`);
  }
  return paths;
}

/**
 * Check a packed file list for every starter set file.
 * @param {string[]} filePaths the paths npm would include in the tarball
 * @param {string[]} required the set files that must be packed ({@link requiredSetPaths})
 * @returns {{ ok: true, count: number } | { ok: false, error: string }}
 */
export function checkSetsPacked(filePaths, required) {
  const packed = new Set(filePaths);
  const missing = required.filter((path) => !packed.has(path));
  if (missing.length > 0) {
    return {
      ok: false,
      error: `the packed tarball is missing ${missing.join(', ')}; add "sets" to package.json "files" so the setup command can copy a kind's starter set`,
    };
  }
  return { ok: true, count: required.length };
}

// The published docs allowlist. A registry consumer's site build reads the published docs only,
// so any other docs/ path (the write-only planning trees, the rolling status file, or a future
// tree nobody has named yet) fails by construction instead of by an ever-growing denylist.
export const DOCS_ALLOWED_ARM_PREFIXES = ['docs/admin/', 'docs/editors/'];

// The docs/ paths that ship as bare files rather than inside an allowed directory.
export const DOCS_ROOT_FILES = FRONT_DOOR_PAGES;

/**
 * Check a packed file list for the required record and docs paths, present, and every docs/ path
 * outside the published allowlist, absent.
 * @param {string[]} filePaths the paths npm would include in the tarball
 * @param {string[]} required the docs paths that must be packed ({@link requiredDocsPaths})
 * @returns {{ ok: true, count: number } | { ok: false, error: string }}
 */
export function checkDocsPacked(filePaths, required) {
  const packed = new Set(filePaths);
  const missing = required.filter((path) => !packed.has(path));
  if (missing.length > 0) {
    return {
      ok: false,
      error: `the packed tarball is missing ${missing.join(', ')}; add each to package.json "files" so a registry consumer gets the version records, the schemas, and the published docs`
    };
  }
  const leaked = filePaths.filter(
    (path) =>
      path.startsWith('docs/') &&
      !DOCS_ROOT_FILES.includes(path) &&
      !DOCS_ALLOWED_ARM_PREFIXES.some((prefix) => path.startsWith(prefix))
  );
  if (leaked.length > 0) {
    return {
      ok: false,
      error: `the packed tarball carries docs paths outside the published allowlist: ${leaked.join(', ')}; check package.json "files" for an overly broad docs entry`
    };
  }
  return { ok: true, count: filePaths.filter((path) => path.startsWith('docs/')).length };
}

// The packaged skill's always-loaded core. Its presence in the tarball is the floor: without it,
// `cairn guidance install` would install nothing into a consumer's `.claude/skills/`.
const SKILL_ENTRY_PATH = 'skills/cairn-building-admin-screens/SKILL.md';

/**
 * Check a packed file list for the packaged skill's SKILL.md.
 * @param {string[]} filePaths the paths npm would include in the tarball
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function checkSkillPacked(filePaths) {
  if (!filePaths.includes(SKILL_ENTRY_PATH)) {
    return {
      ok: false,
      error: `the packed tarball is missing ${SKILL_ENTRY_PATH}; add "skills" to package.json "files" so cairn guidance can install the packaged skill`
    };
  }
  return { ok: true };
}

// The claude/ tree `cairn guidance` installs into a consumer's .claude/: the CLAUDE.md fragment,
// the read-only review agent, and at least one gate-wiring snippet. Without these in the
// tarball, `cairn guidance install` would write an empty fragment and no agent.
const CLAUDE_TREE_ENTRY_PATHS = [
  'claude/CLAUDE.md',
  'claude/agents/cairn-extension-reviewer.md',
  'claude/snippets/check-cairn.json'
];

/**
 * Check a packed file list for the packaged `claude/` tree's floor entries.
 * @param {string[]} filePaths the paths npm would include in the tarball
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function checkClaudeTreePacked(filePaths) {
  const missing = CLAUDE_TREE_ENTRY_PATHS.filter((path) => !filePaths.includes(path));
  if (missing.length > 0) {
    return {
      ok: false,
      error: `the packed tarball is missing ${missing.join(', ')}; add "claude" to package.json "files" so cairn guidance can install the fragment, the review agent, and its snippets`
    };
  }
  return { ok: true };
}

// The Workers-runtime resolver defect that shipped in 0.94.0-rc.1. The deploy step re-bundles
// the adapter's output with esbuild for workerd, and that pass activates the "browser" condition on
// the SERVER bundle, so a subpath whose "browser" target is a client-only stub ships that stub
// into the Worker and the Worker never starts. A "worker" condition declared ahead of "browser",
// pointing where "default" points, is what wins the resolution back.

/**
 * Check an exports map: every entry declaring "browser" also declares "worker" ahead of it,
 * resolving to something other than the browser stub.
 *
 * @remarks
 * Scope: the top level of each entry in the package's "exports" map. A "browser" nested inside
 * another condition object, or a second map under "publishConfig", is out of reach and neither
 * shape exists here today.
 * @param {Record<string, Record<string, string> | string>} exportsMap the package.json "exports" map
 * @returns {{ ok: true, count: number } | { ok: false, error: string }}
 */
export function checkWorkerCondition(exportsMap) {
  const issues = [];
  let checked = 0;
  for (const [subpath, entry] of Object.entries(exportsMap)) {
    if (typeof entry !== 'object' || entry === null) continue;

    const conditions = Object.keys(entry);
    if (!conditions.includes('browser')) continue;
    checked++;

    if (!conditions.includes('worker')) {
      issues.push(
        `${subpath} declares "browser" with no "worker" condition; a Workers build resolves "browser" and gets the browser-only stub`
      );
      continue;
    }

    if (conditions.indexOf('worker') > conditions.indexOf('browser')) {
      issues.push(
        `${subpath} declares "worker" after "browser"; conditions resolve in declaration order, so "worker" must come first`
      );
    }

    // The invariant is that a Workers build must not reach the stub, which leaves an entry free to
    // ship a workerd-specific build distinct from its Node "default" later.
    if (typeof entry.worker !== 'string') {
      issues.push(
        `${subpath} declares a "worker" condition that is not a path; this check compares condition targets as strings`
      );
    } else if (entry.worker === entry.browser) {
      issues.push(
        `${subpath} points "worker" at the same file as "browser" (${entry.worker}); a Workers build must resolve the real module, not the browser stub`
      );
    }
  }

  if (issues.length > 0) {
    return { ok: false, error: issues.join('; ') };
  }
  return { ok: true, count: checked };
}

/**
 * Check that every `exports` target is in the packed tarball. A wildcard target passes when at least
 * one packed file matches its pattern, since a site can only import what the tarball carries.
 * @param {Record<string, unknown>} exportsMap the package.json "exports" map
 * @param {string[]} filePaths the paths npm would include in the tarball
 * @returns {{ ok: true, count: number } | { ok: false, error: string }}
 */
export function checkExportTargetsPacked(exportsMap, filePaths) {
  const packed = new Set(filePaths);
  const missing = [];
  let count = 0;
  for (const [key, value] of Object.entries(exportsMap)) {
    for (const leaf of exportLeaves(value)) {
      count += 1;
      const target = leaf.replace(/^\.\//, '');
      const shipped = target.includes('*')
        ? filePaths.some((path) => matchPattern(target, path) !== null)
        : packed.has(target);
      if (!shipped) missing.push(`${key} -> ${leaf}`);
    }
  }
  if (missing.length > 0) {
    return {
      ok: false,
      error: `the packed tarball does not ship these exports targets: ${missing.join(', ')}; build dist, or fix the target or package.json "files"`,
    };
  }
  return { ok: true, count };
}

/**
 * Check that no test file under `src/` is packed. The tarball ships some source folders whole, so a
 * test written beside its module would ship with it.
 * @param {string[]} filePaths the paths npm would include in the tarball
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function checkNoPackedTests(filePaths) {
  const tests = filePaths.filter((path) => path.startsWith('src/') && /\.test\.[cm]?[jt]s$/.test(path));
  if (tests.length > 0) {
    return { ok: false, error: `the packed tarball carries test files: ${tests.join(', ')}; tests live under src/tests, which never ships` };
  }
  return { ok: true };
}

/**
 * Check that a declaration map is packed only under the `dist` folders whose source ships, since
 * any other map points at a file the tarball lacks.
 * @param {string[]} filePaths the paths npm would include in the tarball
 * @returns {{ ok: true, count: number } | { ok: false, error: string }}
 */
export function checkDeclarationMapsPacked(filePaths) {
  const maps = filePaths.filter((path) => path.startsWith('dist/') && path.endsWith('.d.ts.map'));
  const stray = maps.filter((path) => !keepsMap(path.slice('dist/'.length)));
  if (stray.length > 0) {
    return {
      ok: false,
      error: `the packed tarball carries declaration maps whose source does not ship: ${stray.join(', ')}; the package step prunes them (scripts/build/prune-declaration-maps.mjs)`,
    };
  }
  return { ok: true, count: maps.length };
}

// The anti-leak gate. `vertical-metrics` is the worked example: nothing named it in a registry, and
// it shipped anyway at 66.6 KB of dist, because svelte-package emits everything reachable under
// src/lib whether or not an export subpath names it. The registry index (rules/static/index.ts)
// is the one place a rule module opts into shipping, so a module the walk
// below cannot reach from it is either an unregistered rule (add it to the registry) or
// engine apparatus that has no business under src/lib at all (move it out).
const RULE_REGISTRIES = {
  static: { indexPath: 'src/lib/audit/rules/static/index.ts', distPrefix: 'dist/audit/rules/static/' },
};

// NodeNext specifiers name the emitted `.js`, never the `.ts` source they resolve to, so the walk
// below rewrites the extension. A bare package specifier (no leading `./` or `../`) is never
// followed: node_modules is not this walk's concern, and a bare specifier could collide with a
// relative path that happens to share a basename.
const IMPORT_SPECIFIER_RE = /from\s+['"](\.\.?\/[^'"]+)['"]/g;

/**
 * The relative import specifiers one TypeScript source names, verbatim (NodeNext `.js` suffix and
 * all). A destructured import spanning several lines still matches, since `from '...'` itself is
 * always on one line.
 * @param {string} source a file's text
 * @returns {string[]}
 */
export function parseRelativeImportSpecifiers(source) {
  return [...source.matchAll(IMPORT_SPECIFIER_RE)].map((match) => match[1]);
}

/**
 * Walk a module graph from one entry file, following relative imports, and return every file
 * reached, the entry included. `readSource` is injected so the traversal is pure over whatever
 * graph it is handed: a synthetic file map in a test, the real filesystem from {@link main}. Cycle-
 * safe (a `seen` set), and silent on a path `readSource` cannot resolve, since a type-only import of
 * an ambient `.d.ts` or a path this walk mis-resolves should not crash the gate.
 * @param {string} entryPath a posix-style path relative to the repo root
 * @param {(path: string) => string | null} readSource a file's text, or null if it has none
 * @returns {Set<string>} every file path reached, in entryPath's relative form
 */
export function walkModuleGraph(entryPath, readSource) {
  const seen = new Set();
  const stack = [entryPath];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined || seen.has(current)) continue;
    const source = readSource(current);
    if (source === null) continue;
    seen.add(current);
    const dir = posixPath.dirname(current);
    for (const specifier of parseRelativeImportSpecifiers(source)) {
      const jsPath = posixPath.normalize(posixPath.join(dir, specifier));
      stack.push(jsPath.replace(/\.js$/, '.ts'));
    }
  }
  return seen;
}

/**
 * The basenames of a walked graph's files that sit directly inside `dirPrefix` (no further
 * subdirectory), stripped of their `.ts` extension. This is the set a packed `dist/.../<name>.js`
 * is checked against, since the packed rule directories are flat.
 * @param {Set<string>} seen every path {@link walkModuleGraph} reached
 * @param {string} dirPrefix e.g. `'src/lib/audit/rules/static/'`
 * @returns {Set<string>}
 */
function reachableBasenamesUnder(seen, dirPrefix) {
  const basenames = new Set();
  for (const path of seen) {
    if (!path.startsWith(dirPrefix) || !path.endsWith('.ts')) continue;
    const rest = path.slice(dirPrefix.length, -'.ts'.length);
    if (!rest.includes('/')) basenames.add(rest);
  }
  return basenames;
}

/**
 * Check a packed file list: every module under `dist/audit/rules/static/` must be reachable
 * from its registry (the basenames
 * {@link reachableBasenamesUnder} computed by walking that registry's index.ts). A registry index
 * and any helper a registered rule imports, transitively, pass by construction; a module nothing in
 * the registry reaches fails.
 * @param {string[]} filePaths the paths npm would include in the tarball
 * @param {Set<string>} reachableStaticBasenames basenames reachable from rules/static/index.ts
 * @returns {{ ok: true, count: number } | { ok: false, error: string }}
 */
export function checkRuleReachability(filePaths, reachableStaticBasenames) {
  const staticRe = new RegExp(`^${RULE_REGISTRIES.static.distPrefix}([^/]+)\\.js$`);
  const offenders = [];
  let checked = 0;
  for (const path of filePaths) {
    const staticMatch = staticRe.exec(path);
    if (staticMatch) {
      checked += 1;
      if (!reachableStaticBasenames.has(staticMatch[1])) offenders.push(path);
    }
  }
  if (offenders.length > 0) {
    return {
      ok: false,
      error:
        `the packed tarball ships ${offenders.join(', ')} from a rule directory with nothing in its ` +
        'registry (rules/static/index.ts) reaching it; register the rule ' +
        'there, or move the module out of src/lib if it is lab apparatus rather than a shipped rule',
    };
  }
  return { ok: true, count: checked };
}

/**
 * {@link checkRuleReachability}'s reachable-basename set, computed by walking the real
 * filesystem from the registry's index.ts.
 * @param {string} root the repo root
 * @returns {{ static: Set<string> }}
 */
function reachableRuleBasenames(root) {
  /** @param {string} relPath */
  const readSource = (relPath) => {
    try {
      return readFileSync(resolve(root, relPath), 'utf8');
    } catch {
      return null;
    }
  };
  /** @type {Record<string, Set<string>>} */
  const result = {};
  for (const [name, { indexPath, distPrefix }] of Object.entries(RULE_REGISTRIES)) {
    const srcPrefix = distPrefix.replace(/^dist\//, 'src/lib/');
    const seen = walkModuleGraph(indexPath, readSource);
    result[name] = reachableBasenamesUnder(seen, srcPrefix);
  }
  return /** @type {{ static: Set<string> }} */ (result);
}

// The generated export-signature snapshot. A consumer's agent reads it from node_modules to get the
// exact signature of every export, so a tarball without it leaves the skill's pointer dangling.
const API_SURFACE_PATH = 'scripts/checks/api-surface.md';

/**
 * Check a packed file list for the export-signature snapshot.
 * @param {string[]} filePaths the paths npm would include in the tarball
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function checkApiSurfacePacked(filePaths) {
  if (!filePaths.includes(API_SURFACE_PATH)) {
    return {
      ok: false,
      error: `the packed tarball is missing ${API_SURFACE_PATH}; add it to package.json "files" so a consumer can read the exact signature of every export`
    };
  }
  return { ok: true };
}

/**
 * Extract the packed file paths from `npm pack --json` stdout. The `prepare` lifecycle
 * (svelte-package, which prints `src/lib -> dist`) can leak onto stdout ahead of the JSON on some
 * npm versions even under --ignore-scripts, so parse from the first array bracket, not the raw
 * stream.
 * @param {string} stdout the raw stdout of `npm pack --dry-run --json`
 * @returns {string[]} the paths npm would include in the tarball
 */
export function parsePackFilePaths(stdout) {
  const jsonStart = stdout.indexOf('[');
  if (jsonStart === -1) {
    throw new Error(`npm pack --json produced no JSON array; got: ${stdout.slice(0, 200)}`);
  }
  /** @type {{ files?: { path: string }[] }[]} */
  const parsed = JSON.parse(stdout.slice(jsonStart));
  const files = parsed[0]?.files ?? [];
  return files.map((f) => f.path);
}

function packedFilePaths() {
  const out = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  return parsePackFilePaths(out);
}

function main() {
  const files = packedFilePaths();

  const migrationsResult = checkPackageFiles(files);
  if (!migrationsResult.ok) {
    return [migrationsResult.error];
  }

  const docsResult = checkDocsPacked(files, requiredDocsPaths(ROOT));
  if (!docsResult.ok) {
    return [docsResult.error];
  }

  const setsResult = checkSetsPacked(files, requiredSetPaths(ROOT));
  if (!setsResult.ok) {
    return [setsResult.error];
  }

  const skillResult = checkSkillPacked(files);
  if (!skillResult.ok) {
    return [skillResult.error];
  }

  const claudeTreeResult = checkClaudeTreePacked(files);
  if (!claudeTreeResult.ok) {
    return [claudeTreeResult.error];
  }

  const reachable = reachableRuleBasenames(ROOT);
  const reachabilityResult = checkRuleReachability(files, reachable.static);
  if (!reachabilityResult.ok) {
    return [reachabilityResult.error];
  }

  // The only check here that reads the exports map rather than the packed file list.
  const packageJson = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'));
  const workerResult = checkWorkerCondition(packageJson.exports);
  if (!workerResult.ok) {
    return [workerResult.error];
  }

  const apiSurfaceResult = checkApiSurfacePacked(files);
  if (!apiSurfaceResult.ok) {
    return [apiSurfaceResult.error];
  }

  const targetsResult = checkExportTargetsPacked(packageJson.exports, files);
  if (!targetsResult.ok) {
    return [targetsResult.error];
  }

  const testsResult = checkNoPackedTests(files);
  if (!testsResult.ok) {
    return [testsResult.error];
  }

  const mapsResult = checkDeclarationMapsPacked(files);
  if (!mapsResult.ok) {
    return [mapsResult.error];
  }

  console.log(`check-package-files: ${migrationsResult.count} migration file(s), ${docsResult.count} docs file(s), ${setsResult.count} starter set file(s), the migration notes and schemas packed, the packaged skill packed, the API surface snapshot packed, ${reachabilityResult.count} rule module(s) registry-reachable, ${workerResult.count} browser-conditioned export(s) worker-gated, ${targetsResult.count} exports target(s) packed, no test file packed, ${mapsResult.count} declaration map(s) beside shipped source`);
  return [];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCheck('check-package-files', main);
}
