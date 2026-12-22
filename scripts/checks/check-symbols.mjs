// cairn-cms: the docs symbol sweep. Pass D's review methodology (stage 0) names this the
// near-total defense against the hallucinated-symbol class: a name that reads plausibly in a
// doc page and does not exist. It is a grep, not a judgment. Every code-voice token (an inline
// `code span` or a fenced code block) a page in scope names is extracted, classified, and
// resolved against the source tree; a token the code does not carry fails the gate, naming the
// file, line, and token.
//
// Extraction is deliberately restricted to code voice. A word in ordinary prose is prose, not a
// symbol claim, and lifting the restriction is the main defense this gate has against
// over-firing on a page thick with narrative text that happens to mention a real word in
// passing.
//
// Four token classes, each resolved against a different ground truth, chosen because each
// resolves reliably without guessing:
//   - an environment variable (SCREAMING_SNAKE_CASE), resolved against the source tree
//   - an exported identifier named in an `import ... from '@glw907/cairn-cms...'` line inside a
//     fenced block, resolved against the generated `api-surface.md` snapshot, exactly against the
//     subpath the import specifier names (a name that only exists under a different subpath still
//     fails, since the written specifier is itself a claim a reader copies verbatim)
//   - a repository file path (a token carrying both `/` and a file extension), resolved against
//     the filesystem
//   - a log event name, a doctor condition id, or a doctor check id (dotted lowercase, hyphens
//     allowed), resolved against the union of three registries: `src/lib/log/`'s event union,
//     `src/lib/diagnostics/conditions.ts`'s condition-id registry (the same one
//     `check-readiness.mjs` already loads), and the committed `tool-check-ids.mjs` vocabulary of
//     every check id `cairn doctor` raises. All three share the exact
//     dotted-lowercase shape and often the same area
//     (`auth`, `config`, `admin`, `github`), and a doctor table cites a
//     check id and its condition id side by side (`config.bindings` fails as
//     `config.bindings-missing`, a different string), so resolving against only one or two of
//     these turned the others into a wall of false positives; resolving against the union
//     instead catches a hallucinated name in any of the three vocabularies with no recall traded
//     away.
//
// A class this script cannot resolve without guessing is left out entirely, per the standing
// rule that a narrower sweep that genuinely bites beats a wide one that does not. In particular:
// a property path on a config or data object (`auth.branding`, `entry.frontmatter.image.src`,
// `admin.load`), and a fictional site-local import specifier (`./cairn.config.js`), share
// surface shape with a real class here without being one; genuine collisions found while
// building this gate are dispositioned in `check-symbols-allowlist.mjs`, each with a reason.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, execSync } from 'node:child_process';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import { runnerImport } from 'vite';
import { ALLOWLIST } from './check-symbols-allowlist.mjs';
import { LINE } from './check-consumers-must.mjs';
import { TOOL_CHECK_IDS, RETIRED_TOOL_CHECK_IDS } from './tool-check-ids.mjs';
import { ROOT, runCheck } from './shared.mjs';

// The published docs this gate covers. An `optional` entry is skipped while it does not exist, since
// a track being rebuilt can hold no page. Every other entry must exist: a missing root README or
// migration notes throws rather than shrinking the sweep, since a scan over nothing finds nothing.
const SCOPE = [
  { path: 'docs/admin', optional: true },
  { path: 'docs/editors', optional: true },
  { path: 'docs/why-cairn.md', optional: true },
  { path: 'docs/architecture.md', optional: true },
  { path: 'MIGRATION-NOTES.md' },
  { path: 'README.md' },
];

// File extensions a repository-path candidate must end in. Chosen from what this repo's
// tree actually carries; add to it only when a real path with a new extension needs covering.
const PATH_EXTENSIONS = new Set([
  'ts',
  'tsx',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'svelte',
  'json',
  'jsonc',
  'sql',
  'css',
  'yaml',
  'yml',
  'toml',
  'md',
  'html',
  'txt',
]);

// Collect every `.md` file under a directory, repo-relative paths sorted.
/** @param {string} dir @returns {string[]} */
function walkMarkdown(dir) {
  /** @type {string[]} */
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkMarkdown(full));
    else if (entry.name.endsWith('.md')) out.push(full);
  }
  return out;
}

/**
 * Every file in scope, repo-relative, sorted. Throws when a required scope entry is missing.
 * @param {string} root
 */
export function filesInScope(root = ROOT) {
  const out = [];
  for (const { path, optional } of SCOPE) {
    const abs = join(root, path);
    if (!existsSync(abs)) {
      if (optional) continue;
      throw new Error(`scope entry ${path} does not exist`);
    }
    if (statSync(abs).isDirectory()) out.push(...walkMarkdown(abs));
    else out.push(abs);
  }
  return out.map((p) => relative(root, p)).sort();
}

/**
 * @typedef {{ line: number, text: string, fenced: boolean, lang: string | null }} CodeVoiceSegment
 */

/**
 * Every inline code span and fenced code block's content in a Markdown text, each tagged with
 * its 1-based line number, whether it came from a fence, and the fence's language (null for an
 * inline span, or a fence with no language tag).
 * @param {string} text
 * @returns {CodeVoiceSegment[]}
 */
export function codeVoiceSegments(text) {
  /** @type {CodeVoiceSegment[]} */
  const segments = [];
  let fenceChar = /** @type {string | null} */ (null);
  let fenceLang = /** @type {string | null} */ (null);
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const open = line.match(/^(\s*)(```+|~~~+)\s*([a-zA-Z0-9_-]*)/);
    if (fenceChar) {
      if (open && open[2][0] === fenceChar) {
        fenceChar = null;
        fenceLang = null;
      } else {
        segments.push({ line: i + 1, text: line, fenced: true, lang: fenceLang });
      }
      continue;
    }
    if (open) {
      fenceChar = open[2][0];
      fenceLang = open[3] || null;
      continue;
    }
    // Inline spans: double-backtick first (so a single backtick inside, e.g. `` `foo` ``, does
    // not truncate it), then single-backtick. The double-backtick content group is a lazy `.*?`,
    // not `[^`]*`: a content class that excludes backtick entirely could never reach a closing
    // `` past an embedded single backtick, which is the whole reason a writer reaches for the
    // double-backtick form.
    for (const m of line.matchAll(/``(.*?)``|`([^`]+)`/g)) {
      const content = m[1] ?? m[2];
      segments.push({ line: i + 1, text: content, fenced: false, lang: null });
    }
  }
  return segments;
}

// Strip an `import`/`export ... from` or dynamic `import(...)` specifier string from a line
// before file-path extraction runs over it, so a fictional local specifier
// (`'./cairn.config.js'`, `'$lib/foo.ts'`) is never mistaken for a repository path claim; that
// class is a doc snippet's imagined project, not this repo's tree (the same stance `check:snippets`
// documents at length).
/** @param {string} text */
function stripImportSpecifiers(text) {
  return text
    .replace(/from\s*['"][^'"]*['"]/g, 'from')
    .replace(/import\s*\(\s*['"][^'"]*['"]\s*\)/g, 'import()');
}

/**
 * @typedef {{ line: number, token: string }} SymbolCandidate one extractor's hit: the token it read
 * and the 1-based line that carries it.
 */

/** @param {CodeVoiceSegment[]} segments */
export function extractEnvVars(segments) {
  /** @type {SymbolCandidate[]} */
  const out = [];
  for (const seg of segments) {
    for (const m of seg.text.matchAll(/\b([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)\b/g)) {
      out.push({ line: seg.line, token: m[1] });
    }
  }
  return out;
}

/** @param {CodeVoiceSegment[]} segments */
export function extractImportedIdentifiers(segments) {
  /** @type {(SymbolCandidate & { subpath: string })[]} */
  const out = [];
  for (const seg of segments) {
    if (!seg.fenced) continue;
    const m = seg.text.match(
      /import\s+(?:type\s+)?\{([^}]+)\}\s+from\s+['"]@glw907\/cairn-cms((?:\/[^'"]*)?)['"]/,
    );
    if (!m) continue;
    const [, names, suffix] = m;
    const subpath = suffix === '' ? '.' : suffix;
    for (const raw of names.split(',')) {
      const name = raw.replace(/^\s*type\s+/, '').trim();
      if (!name) continue;
      const [original] = name.split(/\s+as\s+/);
      out.push({ line: seg.line, token: original.trim(), subpath });
    }
  }
  return out;
}

/** @param {CodeVoiceSegment[]} segments */
export function extractFilePaths(segments) {
  /** @type {SymbolCandidate[]} */
  const out = [];
  // A maximal run of path-shaped characters, checked afterward for a `/` and a recognized
  // extension, rather than an anchored per-segment pattern: an anchored pattern mistook the `/`
  // before a dot-directory (`.cairn/index.json`) for a boundary and silently truncated the path.
  const pattern = /[\w./@-]+/g;
  for (const seg of segments) {
    const text = seg.fenced ? stripImportSpecifiers(seg.text) : seg.text;
    if (text.includes('://')) continue;
    for (const m of text.matchAll(pattern)) {
      // `#lib/x.js` is a package import specifier (the tokenizer never includes `#`), not a path.
      if (m.index > 0 && text[m.index - 1] === '#') continue;
      const token = m[0].replace(/^(?:\.{0,2}\/)+|[./]+$/g, '');
      if (!token.includes('/')) continue;
      const ext = token.slice(token.lastIndexOf('.') + 1).toLowerCase();
      if (!PATH_EXTENSIONS.has(ext)) continue;
      out.push({ line: seg.line, token });
    }
  }
  return out;
}

/**
 * A log-event-or-condition-id candidate: dotted lowercase segments (letters, digits, underscore,
 * and hyphen, so a hyphenated condition id like `auth.role-wiring-missing` qualifies the same as
 * a plain log event), 2 to 4 segments, whose first segment is a real area in one of the three
 * vocabularies below.
 *
 * Resolved against the union of three registries (`findUnresolvedSymbols` resolves against all
 * three and passes their combined area set in here): `src/lib/log/`'s event union,
 * `src/lib/diagnostics/conditions.ts`'s condition-id registry, and the committed
 * `tool-check-ids.mjs` check-id vocabulary. All three share the exact dotted-lowercase shape and,
 * often, the same area
 * (`auth`, `config`, `admin`, `github`), which is why an earlier version of this extractor that
 * resolved against log events alone produced roughly ninety false positives across fifteen pages,
 * overwhelmingly real condition and check ids it had no way to recognize. An earlier attempt to
 * quiet those by requiring three or more segments was the wrong fix and is recorded here so it is
 * not retried: 40 of the 74 real events carry exactly two segments, so that floor silently turned
 * the class off for most of the vocabulary, including every `commit.*`, `entry.*`, and `media.*`
 * event a diagnostics page cites. Resolving against the union keeps full recall over all three
 * vocabularies (the admin checklist page is built entirely out of condition ids) and turns two
 * further classes of hallucination into caught errors, since an invented condition id or check id
 * now fails here too. Requiring a real first-segment area still cuts the remaining collision
 * class, an unrelated dotted property path sharing an area name with one of the vocabularies
 * (`auth.branding`), without hiding a wrong verb or suffix under a right area
 * (`auth.session.expired` and `config.bindings-absent` both still fail, since neither is in any of
 * the three). A
 * candidate whose last segment is a recognized file extension (`audit.config.json`) is dropped
 * too: neither a log event nor a condition id ends a segment in a bare filename suffix.
 * @param {CodeVoiceSegment[]} segments
 * @param {Set<string>} areas
 */
export function extractEventOrConditionCandidates(segments, areas) {
  /** @type {SymbolCandidate[]} */
  const out = [];
  for (const seg of segments) {
    for (const m of seg.text.matchAll(/\b([a-z][a-z0-9_-]*(?:\.[a-z][a-z0-9_-]*){1,3})\b/g)) {
      const area = m[1].slice(0, m[1].indexOf('.'));
      if (!areas.has(area)) continue;
      const lastSegment = m[1].slice(m[1].lastIndexOf('.') + 1);
      if (PATH_EXTENSIONS.has(lastSegment)) continue;
      out.push({ line: seg.line, token: m[1] });
    }
  }
  return out;
}

/** Parse `scripts/checks/api-surface.md` into a Map from subpath (e.g. `.`, `/sveltekit`) to the
 * set of names it exports. @param {string} root */
export function parseApiSurface(root = ROOT) {
  return parseSurfaceNames(readFileSync(join(root, 'scripts/checks/api-surface.md'), 'utf8'));
}

/** Parse a snapshot's text into a Map from subpath to the set of names it exports.
 * @param {string} text */
function parseSurfaceNames(text) {
  /** @type {Map<string, Set<string>>} */
  const bySubpath = new Map();
  let current = /** @type {string | null} */ (null);
  for (const line of text.split('\n')) {
    const heading = line.match(/^## `(.+)`$/);
    if (heading) {
      current = heading[1];
      bySubpath.set(current, new Set());
      continue;
    }
    const entry = line.match(/^- `([^`]+)`:/);
    if (entry && current) bySubpath.get(current)?.add(entry[1]);
  }
  return bySubpath;
}

/** Parse `src/lib/log/events.ts`'s `CAIRN_LOG_EVENTS` table into its literal set. @param {string} root */
export function logEventNames(root = ROOT) {
  const text = readFileSync(join(root, 'src/lib/log/events.ts'), 'utf8');
  const table = text.match(/CAIRN_LOG_EVENTS = Object\.freeze\(\[([^\]]*)\]/);
  if (!table) throw new Error('no CAIRN_LOG_EVENTS table in src/lib/log/events.ts');
  const names = new Set();
  for (const m of table[1].matchAll(/'([a-z][a-z0-9_.]*)'/g)) names.add(m[1]);
  return names;
}

/**
 * Parse `src/lib/diagnostics/conditions.ts`'s `REGISTRY` into its `id` set: `id: 'edge.https-...'`
 * fields, the same registry `check-readiness.mjs` loads (`allConditions()`) to pin the readiness
 * checklist. A condition id and a log event share the same dotted-lowercase shape and often the
 * same first segment (`auth`, `config`, `admin`, `github`), so resolving a dotted-lowercase
 * candidate against this set too, not only the event union, is what actually distinguishes a
 * hallucinated name from a real one sharing an area with a real event.
 * @param {string} root
 */
export function conditionIds(root = ROOT) {
  const text = readFileSync(join(root, 'src/lib/diagnostics/conditions.ts'), 'utf8');
  const ids = new Set();
  for (const m of text.matchAll(/\bid:\s*'([a-z][a-z0-9_.-]*)'/g)) ids.add(m[1]);
  return ids;
}

/**
 * The committed check-id vocabulary from `tool-check-ids.mjs`: every id `cairn doctor`
 * raises, plus every id a published doc still cites that no live check
 * raises (deferred or dropped), so a page quoting one of those resolves as history rather than a
 * hallucination. A check id and the condition id it maps to are two different values in the same
 * dotted-lowercase shape, a doctor table's "Check" / "Condition" columns:
 * `config.bindings` (the check) fails as `config.bindings-missing` (the condition), not as
 * itself.
 */
export function toolCheckIds() {
  return new Set([...TOOL_CHECK_IDS, ...RETIRED_TOOL_CHECK_IDS]);
}

// A published tarball ships a subset of the repo verbatim (`package.json`'s `files`), so a
// doc's `node_modules/@glw907/cairn-cms/<rest>` or bare `@glw907/cairn-cms/<rest>` path, naming
// where the installed package lands in a site's tree, resolves against `<rest>` in this
// repo's root rather than failing as a phantom path.
const PACKAGE_PATH_PREFIXES = ['node_modules/@glw907/cairn-cms/', '@glw907/cairn-cms/'];

/**
 * Every path `siteFiles` writes into a made site, read from the package source for the showcase's
 * record. Vite's module runner loads the TypeScript, so the check needs no built package.
 * @returns {Promise<Set<string>>}
 */
async function readMadeSitePaths() {
  const { module } = await runnerImport(join(ROOT, 'src/lib/scaffold/index.ts'), { configFile: false, logLevel: 'silent' });
  const record = JSON.parse(readFileSync(join(ROOT, 'examples/showcase/cairn-site.json'), 'utf8'));
  return new Set(module.siteFiles(record).map((/** @type {{ path: string }} */ file) => file.path));
}

/** The paths a made site holds, whatever the root a lookup resolves against. */
const MADE_SITE_PATHS = await readMadeSitePaths();

/**
 * Whether a literal repository-relative path exists on disk, resolving an installed-package
 * path against its source first. A site-relative path (`src/access.ts`) also resolves against
 * the showcase in `examples/showcase/` and against the paths `siteFiles` writes into a made site,
 * since the pages describe a reader's fresh site and the showcase is the site a fresh one equals.
 * @param {string} path
 * @param {string} root
 */
export function pathExists(path, root = ROOT) {
  if (existsSync(join(root, path))) return true;
  if (existsSync(join(root, 'examples/showcase', path))) return true;
  if (MADE_SITE_PATHS.has(path)) return true;
  for (const prefix of PACKAGE_PATH_PREFIXES) {
    if (path.startsWith(prefix)) return existsSync(join(root, path.slice(prefix.length)));
  }
  return false;
}

// One env var name is cited on many pages (33 distinct names across 116 citations at the time this
// landed), and every miss costs a grep subprocess, so the answer is memoized for the run. The
// searched tree cannot change between two lookups in one sweep, so the cached answer is the same
// answer. Keyed by root as well as token, since the root is a parameter.
/** @type {Map<string, boolean>} */
const ENV_VAR_HITS = new Map();

// Directory names grep skips while walking for an env var: dependencies and generated output.
const GENERATED_TREE_EXCLUDES = ['node_modules', '.wrangler', '.svelte-kit', 'test-results']
  .map((dir) => `--exclude-dir=${dir}`)
  .join(' ');

/**
 * Whether a SCREAMING_SNAKE_CASE token appears anywhere in the source tree (excluding docs and
 * generated output), the ground truth for the environment-variable class.
 *
 * The walk skips `node_modules` (installed dependencies), `.wrangler` (the bundles a local Worker run
 * leaves behind), `.svelte-kit` (build output), and `test-results` (Playwright artifacts). None of
 * them is source, so a token found only there is not a declared environment variable. Excluding at
 * the walk, rather than filtering afterward, keeps the scan from reading those trees at all, and a
 * `.wrangler` directory grows with every local run.
 * @param {string} token
 * @param {string} root
 */
export function envVarInSourceTree(token, root = ROOT) {
  const key = `${root}\0${token}`;
  const cached = ENV_VAR_HITS.get(key);
  if (cached !== undefined) return cached;

  let found = false;
  try {
    const out = execSync(
      `grep -rl ${GENERATED_TREE_EXCLUDES} -- "\\b${token}\\b" src packages migrations examples/showcase scripts .github 2>/dev/null || true`,
      { cwd: root },
    )
      .toString()
      .trim();
    found = out.length > 0;
  } catch {
    // The command ends in `|| true`, so reaching here means the shell itself failed rather than
    // the token being absent. Fall through as "not found" and let the resulting finding surface it.
  }
  ENV_VAR_HITS.set(key, found);
  return found;
}

/**
 * Every unresolved symbol across the files in scope. Each entry names the file, the line, the
 * class, and the offending token.
 * @param {string} root
 */
export function findUnresolvedSymbols(root = ROOT) {
  const apiSurface = parseApiSurface(root);
  const logEvents = logEventNames(root);
  const conditions = conditionIds(root);
  const checkIds = toolCheckIds();
  const eventOrConditionAreas = new Set(
    [...logEvents, ...conditions, ...checkIds].map((e) => e.slice(0, e.indexOf('.'))),
  );

  /** @type {{ file: string, line: number, class: string, token: string }[]} */
  const findings = [];

  /**
   * Record every candidate of one class that neither the code nor the allowlist accounts for. The
   * order is load-bearing: `resolves` runs first, so an allowlist entry can never mask a token the
   * code already carries. The allowlist key is `<class>:<token>` for all four classes, spelled here
   * once rather than four times, since a typo in that key would quietly excuse nothing.
   * @param {string} file
   * @param {string} cls the class the finding reports, which is also the allowlist key's prefix
   * @param {SymbolCandidate[]} candidates
   * @param {(candidate: any) => boolean} resolves whether the code carries this candidate
   * @param {(candidate: any) => string} [describe] how the finding names the token, for a class
   *   whose bare token does not say enough to act on
   */
  function recordUnresolved(file, cls, candidates, resolves, describe = (candidate) => candidate.token) {
    for (const candidate of candidates) {
      if (resolves(candidate)) continue;
      if (ALLOWLIST.has(`${cls}:${candidate.token}`)) continue;
      findings.push({ file, line: candidate.line, class: cls, token: describe(candidate) });
    }
  }

  // One line per class: what it extracts, and the ground truth it resolves against.
  for (const file of filesInScope(root)) {
    const text = readFileSync(join(root, file), 'utf8');
    const segments = codeVoiceSegments(text);

    recordUnresolved(file, 'env-var', extractEnvVars(segments), ({ token }) =>
      envVarInSourceTree(token, root),
    );
    recordUnresolved(
      file,
      'export',
      extractImportedIdentifiers(segments),
      ({ token, subpath }) => apiSurface.get(subpath)?.has(token) === true,
      ({ token, subpath }) => `${token} (from '@glw907/cairn-cms${subpath === '.' ? '' : subpath}')`,
    );
    recordUnresolved(file, 'file-path', extractFilePaths(segments), ({ token }) =>
      pathExists(token, root),
    );
    recordUnresolved(
      file,
      'log-event',
      extractEventOrConditionCandidates(segments, eventOrConditionAreas),
      ({ token }) => logEvents.has(token) || conditions.has(token) || checkIds.has(token),
    );
  }

  return findings;
}

// The files whose `## Unreleased` section the next release carries to its readers.
const UNRELEASED_FILES = ['CHANGELOG.md', 'MIGRATION-NOTES.md'];

/**
 * The export names a released snapshot has and the current snapshot lacks on every subpath. A name
 * that moved from one subpath to another is still published, so it is not removed.
 * @param {string} releasedText the snapshot at the release
 * @param {string} currentText the working tree's snapshot
 * @returns {Set<string>}
 */
export function removedSurfaceNames(releasedText, currentText) {
  const namesOf = (/** @type {string} */ text) => [...parseSurfaceNames(text).values()].flatMap((s) => [...s]);
  const current = new Set(namesOf(currentText));
  return new Set(namesOf(releasedText).filter((name) => !current.has(name)));
}

// The words that mark a sentence as a removal note.
const REMOVAL_NOTE = /\b(?:remov|renam|replac)/i;
// A line that opens or closes a fenced code block.
const FENCE_LINE = /^\s*(?:`{3,}|~{3,})/;
// The gap after a sentence's end, past any closing emphasis, bracket, quote, or code mark.
const SENTENCE_GAP = /(?<=[.!?][*_)"'`]*)\s+/;

/**
 * @typedef {{ line: number, text: string }} SourceText
 * @typedef {{ prose: SourceText[], code: SourceText[] }} UnreleasedBlock
 *   one list item or paragraph: its lines outside code blocks, and the text of each code span
 *   and code-block line in it, at the line the text starts on
 */

/**
 * Split the `## Unreleased` section of a changelog-shaped text into its list items and
 * paragraphs. A fenced block counts as part of the paragraph that introduces it, such as the
 * "Before:" line above an example of the old form, even with an HTML comment between them. The
 * section ends at the next heading of level two or above.
 * @param {string} text
 * @returns {UnreleasedBlock[]}
 */
function unreleasedBlocks(text) {
  const all = text.split('\n');
  const tree = unified().use(remarkParse).parse(text);
  const start = tree.children.findIndex(
    (node) => node.type === 'heading' && node.depth === 2 && /^## Unreleased\b/.test(all[lineOf(node, 'start') - 1]),
  );
  if (start === -1) return [];
  /** @type {UnreleasedBlock[]} */
  const blocks = [];
  /** @type {UnreleasedBlock | null} */
  let paragraph = null;
  for (const node of tree.children.slice(start + 1)) {
    if (node.type === 'heading' && node.depth <= 2) break;
    if (node.type === 'html') continue;
    if (node.type === 'code' && paragraph) {
      const { prose, code } = blockOf(node, all);
      paragraph.prose.push(...prose);
      paragraph.code.push(...code);
      continue;
    }
    const nodes = node.type === 'list' ? node.children : [node];
    for (const block of nodes) blocks.push(blockOf(block, all));
    paragraph = node.type === 'paragraph' ? blocks[blocks.length - 1] : null;
  }
  return blocks;
}

/**
 * @param {import('mdast').Nodes} node
 * @param {'start' | 'end'} edge
 */
const lineOf = (node, edge) => node.position?.[edge].line ?? 0;

/**
 * One node's lines outside code blocks, and its code text. A code span that wraps onto a second
 * line is read whole, at the line it starts on.
 * @param {import('mdast').Nodes} node
 * @param {string[]} all the file's lines
 * @returns {UnreleasedBlock}
 */
function blockOf(node, all) {
  /** @type {SourceText[]} */
  const code = [];
  /** @type {Set<number>} */
  const codeLines = new Set();
  const walk = (/** @type {import('mdast').Nodes} */ n) => {
    if (n.type === 'inlineCode') code.push({ line: lineOf(n, 'start'), text: n.value });
    if (n.type === 'code') {
      for (let line = lineOf(n, 'start'); line <= lineOf(n, 'end'); line++) {
        codeLines.add(line);
        if (!FENCE_LINE.test(all[line - 1])) code.push({ line, text: all[line - 1] });
      }
    }
    if ('children' in n) n.children.forEach(walk);
  };
  walk(node);
  /** @type {SourceText[]} */
  const prose = [];
  for (let line = lineOf(node, 'start'); line <= lineOf(node, 'end'); line++) {
    if (!codeLines.has(line)) prose.push({ line, text: all[line - 1] });
  }
  return { prose, code };
}

/**
 * Every removed name the `## Unreleased` section of a changelog-shaped text still teaches: a name
 * written in code voice in a list item or paragraph, unless the item carries a `Consumers must:`
 * line or one of its sentences names it beside the word removed, renamed, or replaced. A sentence
 * that notes one name says nothing about another name in the same item, and a code example in the
 * item is covered by the note for each name it notes. A name reached through a dot
 * (`site.themeOverride`) is a member, not the export, and a name inside a hyphenated word
 * (`manifest-schema`) is another word, so both are left alone.
 * @param {string} text the whole file
 * @param {Set<string>} removed the names the published surface dropped
 * @returns {SymbolCandidate[]}
 */
export function findStaleRemovedNames(text, removed) {
  if (removed.size === 0) return [];
  const names = [...removed].map((name) => ({
    name,
    pattern: new RegExp(`(?<![\\w$.-])${name.replace(/[$]/g, '\\$&')}(?![\\w$-])`),
  }));
  /** @type {Map<string, SymbolCandidate>} */
  const out = new Map();
  for (const { prose, code } of unreleasedBlocks(text)) {
    if (prose.some((l) => LINE.test(l.text.trimStart()))) continue;
    const notes = prose
      .map((l) => l.text)
      .join(' ')
      .split(SENTENCE_GAP)
      .filter((sentence) => REMOVAL_NOTE.test(sentence));
    for (const { name, pattern } of names) {
      if (notes.some((sentence) => pattern.test(sentence))) continue;
      for (const { line, text: span } of code) {
        if (pattern.test(span)) out.set(`${line} ${name}`, { line, token: name });
      }
    }
  }
  return [...out.values()].sort((a, b) => a.line - b.line || a.token.localeCompare(b.token));
}

/**
 * The newest release tag reachable from `HEAD`. A release cut sets `package.json` to a version
 * whose tag does not exist yet, so the tag comes from git, not from the version.
 * @param {string} root
 * @returns {string}
 * @throws {Error} When git finds no release tag, as in a clone without its tags.
 */
export function newestReleaseTag(root = ROOT) {
  try {
    return execFileSync('git', ['describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*', 'HEAD'], {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
      .toString()
      .trim();
  } catch {
    throw new Error('no release tag reachable from HEAD; fetch the release tags with "git fetch --tags"');
  }
}

/**
 * Every removed name an unreleased entry in this repository still teaches, against the snapshot
 * at the newest release tag.
 * @param {string} root
 */
export function findStaleRemovedNamesInRepo(root = ROOT) {
  const tag = newestReleaseTag(root);
  const released = execFileSync('git', ['show', `${tag}:scripts/checks/api-surface.md`], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).toString();
  const current = readFileSync(join(root, 'scripts/checks/api-surface.md'), 'utf8');
  const removed = removedSurfaceNames(released, current);
  return UNRELEASED_FILES.flatMap((file) =>
    findStaleRemovedNames(readFileSync(join(root, file), 'utf8'), removed).map((finding) => ({
      file,
      line: finding.line,
      class: 'removed-name',
      token: `${finding.token} (removed since ${tag}; say it is removed, renamed, or replaced)`,
    })),
  );
}

function main() {
  const findings = [...findUnresolvedSymbols(), ...findStaleRemovedNamesInRepo()];
  if (findings.length === 0) {
    console.log(`check-symbols: ${filesInScope().length} files, no unresolved symbol, no stale removed name`);
    return [];
  }
  return findings.map(({ file, line, class: cls, token }) => `  ${file}:${line}  [${cls}]  ${token}`);
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) await runCheck('check-symbols', main);
