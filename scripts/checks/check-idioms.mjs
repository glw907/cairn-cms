// cairn-cms: the code-idiom gate. Records the code-idiom charter's M4 rule (indentation is
// 2-space everywhere) as a running check rather than a one-time sweep; .editorconfig has
// declared `indent_size = 2` since the M4 pass, but nothing enforced it until this gate exists,
// so its claim becomes true only from here on. Eight rules, several scopes:
//
//   1. Leading-tab indentation is banned in src/lib and scripts (*.ts, *.svelte, *.mjs).
//   2. `process.exit` is banned in scripts/checks/*.mjs ONLY (never scripts/lab, build, or
//      test): every one of those gates converts a failure into `process.exitCode` plus a
//      `return`/flow guard, so a caller in the same process (a test, a sibling gate importing a
//      helper) never has the process killed out from under it.
//   3. A gate under scripts/checks names itself one way in its console output. A mismatch
//      (part of the file saying `check:foo`, another part saying `foo`, or `check-foo`) is the
//      exact drift a 2026-09 sweep found in check-chassis-boundary.mjs. A string the gate
//      returns, pushes, maps, or throws never opens with a check's name, since `runCheck` prints
//      the name on its verdict line and a failed run would print it twice.
//   4. A planning path (`docs/specs/`, `docs/plans/`, `docs/research/`, `docs/archive/`) is
//      banned in src/lib: those directories are planning-and-spec scaffolding the npm tarball
//      never ships, so a comment pointing there sends a package consumer to a 404, not a citation.
//   5. A pass-scoped process reference is banned in src/lib: `Task N`, `Phase N`/`phase N`,
//      `Pass A`/`pass A` (a single lettered pass), `Pass N`/`pass N`, `Plan N`/`plan N`,
//      `batch N`, `Round N`/`round-N`, `design-arc D2`/`Design ratchet D3` (a design-decision-log
//      citation naming its iteration), a `T<n>` marker sharing its comment line with
//      "adoption"/"sweep"/"task", a bare `R<n>`/`C<n>b?` round marker, `this pass`/`this phase`,
//      and a named-sweep parenthetical like `(env-genericity sweep)`. These all name the WORK
//      SESSION that produced a line rather than the durable reason the line is true, so they rot
//      the moment the session is over; the fix is always to keep the rationale and drop the
//      session label. Domain vocabulary is deliberately NOT this shape: "a validation pass", "the
//      constraints pass", `db.batch()`, and "did not pass" carry no numeric or letter suffix, so
//      none of these patterns fire on them. Cloudflare's `R2` binding and the `C0`/DEL
//      control-character pair are exempted because they are not round markers at all.
//   6. A consumer-site hostname is banned in src/lib, matched BY SHAPE (a bare
//      `label.tld`-shaped literal over a short list of real TLDs), never by enumerating
//      the private hostnames a consumer's site carries: this file is public, and printing a
//      customer's domain in a public gate would be the exact disclosure the rule exists to
//      prevent. `HOSTNAME_ALLOWED_HOSTS` names the public standards bodies and vendor APIs cairn's
//      code and docs legitimately cite (w3.org, github.com, cloudflare.com, and so on); a
//      hostname shape absent from that list fails the gate, so a future private mention is
//      caught without ever having been typed into this file. Accepted limitation: none of rules
//      4-6 enumerates a private repo NAME (a site's GitHub org or slug, e.g.
//      "aksailingclub-org") into this public gate's data; only the hostname shape is
//      structurally caught, so a bare mention of a private repo's name in prose is a manual sweep
//      finding, not something this gate can catch going forward.
//   7. An `as never` cast is banned in src/tests (*.ts, *.svelte): the internals-C `as never`
//      retirement replaced every bottom-type test cast with a real typed fixture (`testEvent`,
//      component-props builders) or an explained `as unknown as X`, so a fresh one reintroduces the
//      erased-type-safety hazard those casts posed (a hand-built literal that drifts from the real
//      type compiles clean, since `never` is assignable to and from anything). A per-line escape
//      hatch, `// idioms-allow: as-never  <reason>` (the literal prefix the gate matches on, then a
//      two-space separator before the free-text reason), covers the narrow legitimate case: a
//      negative-path test that feeds a runtime guard a value deliberately off the union it types,
//      where the cast is the point of the test, not a bypass of it. The scan strips backtick-quoted
//      spans before matching, so a comment that MENTIONS the phrase (`` `as never` ``) rather than
//      writing the cast is never flagged.
//   8. No tracked file sits in the retired planning folder (`docs/` plus the old plugin's name).
//      The 2026-10-19 layout move emptied it into the four directories rule 4 names, and a session
//      on an older skill would recreate it. The name is assembled from two literals
//      (RETIRED_PLANNING_DIR below) so this file never cites it.
//
// Rules 4-6 live in THIS gate, scoped to `src/lib`, rather than in the ESLint comment plugin
// (`eslint.config.js`, `check:comments`) for one structural reason: ESLint's TypeScript parser
// is wired for `.ts` only, so a rule living there is silently inert over every `.svelte` file,
// and the admin components carry the majority of this register's history. The comment register
// has to hold uniformly across both extensions, so the rule has to live somewhere that reads
// both, which today is a plain-text scan, not an AST-aware linter. Rules 4-6 scan each file's
// RAW TEXT rather than an extracted comment stream: a real comment-only extractor would need a
// second parser per extension (svelte/compiler for `.svelte`, a TS tokenizer for `.ts`) for a
// three-rule register whose real false-positive class is a dotted identifier or property access
// whose suffix collides with a register pattern (`state.app`, `import.meta.dev`, `node.io`), not
// a runtime hostname literal; the allowance sets below (HOSTNAME_ALLOWED_HOSTS and
// DOTTED_IDENTIFIER_ALLOWANCES) name every such collision the real tree turns up, rather than
// exempting every dotted identifier by shape.
//
// Self-exclusion: this file lives under scripts/checks and is itself in scope for rules 2 and 3,
// so its `process.exit` pattern is assembled from two literals (PROCESS_EXIT_PATTERN below)
// rather than written as the literal substring, and its console output uses exactly one
// spelling (`check-idioms`). Rules 4-6 scope to `src/lib` only, so this file and its header
// above (which quotes the banned shapes) are never in their scan. Every rule also excludes
// `scripts/checks/fixtures/`, where this gate's tests keep deliberately-violating sample
// files. Rule 7 additionally excludes its unit test file BY NAME (AS_NEVER_SELF_EXCLUSION
// below), which exercises real `as never` literals to prove the matcher's behavior. Wired as
// `npm run check:idioms`.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve, relative, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { walk } from '../walk-files.mjs';
import { ROOT, runCheck } from './shared.mjs';
const FIXTURES_PREFIX = 'scripts/checks/fixtures/';

// Assembled, not written as the literal substring, so this file never itself contains the exact
// text rule 2 bans (see the header note above).
const PROCESS_EXIT_PATTERN = 'process.' + 'exit(';

// The shape every rule below shares: scan a file's lines and collect the 1-based numbers of the
// ones a predicate accepts. Rule 5 is why the predicate also receives the whole line array, since
// its round-marker exemption has to read the next line for a wrapped comment.
/**
 * Every 1-based line number in `source` whose line `matches` accepts.
 * @param {string} source
 * @param {(line: string, index: number, lines: string[]) => boolean} matches
 * @returns {number[]}
 */
function findLines(source, matches) {
  const lines = source.split('\n');
  /** @type {number[]} */
  const hits = [];
  lines.forEach((line, i) => {
    if (matches(line, i, lines)) hits.push(i + 1);
  });
  return hits;
}

/**
 * Every 1-based line number in `source` whose first character is a tab.
 * @param {string} source
 * @returns {number[]}
 */
export function findLeadingTabIndentLines(source) {
  return findLines(source, (line) => line.startsWith('\t'));
}

/**
 * Every 1-based line number in `source` that calls `process.exit`.
 * @param {string} source
 * @returns {number[]}
 */
export function findProcessExitLines(source) {
  return findLines(source, (line) => line.includes(PROCESS_EXIT_PATTERN));
}

/**
 * The self-identity spellings a `check-<name>.mjs` gate could plausibly use for itself: the full
 * filename stem, the npm-script form (`check:<name>`), and the bare name with the `check-`
 * prefix dropped. A stem that does not start with `check-` (a shared helper like
 * dts-exports.mjs) has exactly one plausible spelling, itself.
 * @param {string} stem the `.mjs` filename without its extension
 * @returns {string[]}
 */
export function selfIdentityCandidates(stem) {
  if (!stem.startsWith('check-')) return [stem];
  const bare = stem.slice('check-'.length);
  return [stem, `check:${bare}`, bare];
}

// Extracts a string or template literal, quote characters included, that opens a console call or
// follows `(`, `[`, `,`, `?`, `:`, `+`, an assignment `=`, `=>`, `return`, or `throw`: every place a
// gate prints, returns, pushes, maps, assigns, or throws a message, a ternary branch or object
// value that holds one, and a piece concatenated onto one. A comparison operator is not a lead.
// Group 1 is the lead, which tells a console line from a problem string. Group 2 is the literal, whose static leading text (the part before
// any `${...}` hole) is where a self-identity prefix lives in this codebase.
const STRING_ARG =
  /(console\.\w+\(|[([,?:+]|(?<![=!<>])=(?![=>])|=>|\breturn\b|\bthrow\b)\s*(`(?:[^`\\]|\\.)*`|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g;

// A check's name and a colon at the head of a message, after an optional escaped newline. The
// name is `check-` or `check:` and a lowercase slug.
const NAMED_PROBLEM_LEADER = /^(?:\\n)?check[-:][\w-]+: /;

// A self-identity prefix: an identifier (letters, digits, hyphens, at most one internal colon for
// the `check:name` form) at the very start of a console message, followed by `: `.
const SELF_IDENTITY_LEADER = /^([a-zA-Z][\w-]*(?::[\w-]+)?):\s/;

/**
 * Every distinct self-identity spelling `source`'s console.log/console.error calls actually use,
 * restricted to the plausible candidates for `stem` (an unrelated leading word, like "OK" or
 * "Contrast check", is not a self-identity claim and is ignored). More than one distinct spelling
 * is the drift rule 3 bans.
 * @param {string} stem
 * @param {string} source
 * @returns {string[]}
 */
export function selfIdentityVariantsUsed(stem, source) {
  const candidates = new Set(selfIdentityCandidates(stem));
  const found = new Set();
  for (const m of source.matchAll(STRING_ARG)) {
    if (!m[1].startsWith('console')) continue;
    const leader = SELF_IDENTITY_LEADER.exec(m[2].slice(1, -1));
    if (leader && candidates.has(leader[1])) found.add(leader[1]);
  }
  return [...found];
}

/**
 * `source` with each comment line blanked, so a stray quote or paren in prose cannot start a
 * literal the scan then reads across lines. Line numbers are kept.
 * @param {string} source
 * @returns {string}
 */
function withoutCommentLines(source) {
  return source.replace(/^[ \t]*(?:\/\/|\/\*|\*).*$/gm, '');
}

/**
 * Every 1-based line number in `source` where a returned, pushed, mapped, or thrown string opens
 * with a check's name (rule 3). A console line may still name its check.
 * @param {string} source
 * @returns {number[]}
 */
export function findNamedProblemLines(source) {
  /** @type {number[]} */
  const hits = [];
  for (const m of withoutCommentLines(source).matchAll(STRING_ARG)) {
    if (m[1].startsWith('console') || !NAMED_PROBLEM_LEADER.test(m[2].slice(1))) continue;
    const literalStart = (m.index ?? 0) + m[0].length - m[2].length;
    hits.push(source.slice(0, literalStart).split('\n').length);
  }
  return hits;
}

// The three comment-register rules (4-6) walk `.ts`, `.svelte`, AND `.css`: a scoped CSS override
// under `src/lib` (e.g. `cairn-admin.css`) carries `/* */` comments in the same register as any
// other file here, and the raw-text scan rules 4-6 use do not care which comment syntax
// surrounds a match.
export const COMMENT_SCOPE_PATTERN = /\.(ts|svelte|css)$/;

const PLANNING_PATH_PATTERN = /\bdocs\/(?:specs|plans|research|archive)\//;

/**
 * Every 1-based line number in `source` that names a planning path (rule 4).
 * @param {string} source
 * @returns {number[]}
 */
export function findPlanningPathLines(source) {
  return findLines(source, (line) => PLANNING_PATH_PATTERN.test(line));
}

const RETIRED_PLANNING_DIR = 'docs/' + 'super' + 'powers/';

/**
 * Every repo-relative path in `paths` that sits in the retired planning folder (rule 8).
 * @param {string[]} paths
 * @returns {string[]}
 */
export function findRetiredFolderFiles(paths) {
  return paths.filter((path) => path.startsWith(RETIRED_PLANNING_DIR));
}

// Task N (a one- or two-letter suffix allowed, e.g. `Task 16b`): the original, narrowest shape,
// capitalized only.
const TASK_LABEL_PATTERN = /\bTask\s+\d+[a-z]?\b/;
// Phase N / phase-N, either case, space or hyphen before the number.
const PHASE_LABEL_PATTERN = /\b[Pp]hase[- ]\d+[a-z]?\b/;
// Pass A / pass A: a single capital letter naming a lettered pass (e.g. "Pass B is
// upload-new-only"). Never matches a lowercase letter or a bare word after "pass" (a domain verb:
// "did not pass", "a validation pass" carry no letter at all).
const PASS_LETTER_LABEL_PATTERN = /\b[Pp]ass [A-Z]\b/;
// Pass 3 / pass 3b: a numbered pass.
const PASS_NUMBER_LABEL_PATTERN = /\b[Pp]ass \d+[a-z]?\b/;
// Plan 2 / plan 05: a numbered plan (widened from the original two-digit-only shape).
const PLAN_LABEL_PATTERN = /\b[Pp]lan \d+[a-z]?\b/;
// batch 1a / Batch 12: a numbered batch.
const BATCH_LABEL_PATTERN = /\b[Bb]atch \d+[a-z]?\b/;
// Round 2 / round-3 / Round-1: a numbered round, space or hyphen, either case.
const ROUND_LABEL_PATTERN = /\b[Rr]ound[- ]\d+[a-z]?\b/;
// design-arc D2 / Design ratchet D3: a design-decision-log citation naming its iteration.
const DESIGN_ARC_LABEL_PATTERN = /[Dd]esign[- ](?:arc|ratchet) [A-Z]\d\b/;
// A `T<n>` marker (e.g. `T7`) is only a process reference when the same comment line also reads
// as an adoption/sweep/task citation; on its own, `T2` (a generic label, a CSS custom property
// name, a test id) is too common a shape to ban outright.
const T_MARKER_PATTERN = /\bT\d+\b/;
const T_MARKER_CONTEXT_PATTERN = /adoption|sweep|task/i;
// "this pass"/"this phase" naming the work session that produced the line, case-insensitive.
const THIS_PASS_OR_PHASE_PATTERN = /\bthis (?:pass|phase)\b/i;
// A named-sweep parenthetical, e.g. "(env-genericity sweep)".
const NAMED_SWEEP_PATTERN = /\([a-z][a-z0-9-]* sweep\)/i;
// A bare round marker: a letter (R or C) directly followed by digits and an optional trailing
// `b`. Exceptions are resolved per match in isExemptRoundMarker below.
const ROUND_MARKER_PATTERN = /\b([RC])(\d+)(b?)\b/g;

// The label-shaped rules that fire on a bare line test, independent of surrounding context.
const PROCESS_REF_LABEL_PATTERNS = [
  TASK_LABEL_PATTERN,
  PHASE_LABEL_PATTERN,
  PASS_LETTER_LABEL_PATTERN,
  PASS_NUMBER_LABEL_PATTERN,
  PLAN_LABEL_PATTERN,
  BATCH_LABEL_PATTERN,
  ROUND_LABEL_PATTERN,
  DESIGN_ARC_LABEL_PATTERN,
];

/**
 * Whether the round marker `letter+digits+suffix` is one of the two ruled exceptions: Cloudflare's
 * `R2` binding and the `C0`/DEL control-character pair (see the header note above).
 * @param {string} letter
 * @param {string} digits
 * @param {string} suffix
 * @returns {boolean}
 */
function isExemptRoundMarker(letter, digits, suffix) {
  const token = `${letter}${digits}${suffix}`;
  return token === 'R2' || token === 'C0';
}

/**
 * Whether `line` carries a round marker that {@link isExemptRoundMarker} does not excuse.
 * @param {string} line
 * @returns {boolean}
 */
function hasUnexemptRoundMarker(line) {
  ROUND_MARKER_PATTERN.lastIndex = 0;
  let m;
  while ((m = ROUND_MARKER_PATTERN.exec(line))) {
    if (!isExemptRoundMarker(m[1], m[2], m[3])) return true;
  }
  return false;
}

/**
 * Every 1-based line number in `source` carrying a pass-scoped process reference (rule 5).
 * @param {string} source
 * @returns {number[]}
 */
export function findProcessReferenceLines(source) {
  return findLines(
    source,
    (line) =>
      PROCESS_REF_LABEL_PATTERNS.some((pattern) => pattern.test(line)) ||
      THIS_PASS_OR_PHASE_PATTERN.test(line) ||
      NAMED_SWEEP_PATTERN.test(line) ||
      (T_MARKER_PATTERN.test(line) && T_MARKER_CONTEXT_PATTERN.test(line)) ||
      hasUnexemptRoundMarker(line),
  );
}

// A bare `label.tld`-shaped literal over a short list of real TLDs. The TLD list also collides
// with plain dotted identifiers and property accesses (`state.app`, `import.meta.dev`,
// `node.io`), which is why a match still has to clear one of the two allowance sets below rather
// than being treated as a hostname on shape alone.
const HOSTNAME_SHAPE_PATTERN = /\b[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.(?:com|org|net|io|dev|app|life|ski|club)\b/g;

// Public standards bodies and vendor APIs cairn's code and docs legitimately name. Never a
// private consumer hostname; see the header note above for why none is enumerated here instead.
const HOSTNAME_ALLOWED_HOSTS = new Set([
  'w3.org',
  'schema.org',
  'sitemaps.org',
  'jsonfeed.org',
  'purl.org',
  'commoncrawl.org',
  'github.com',
  'workers.dev',
  'cloudflare.com',
  'cloudflareaccess.com',
  'anthropic.com',
  'standardschema.dev',
  'example.com',
  'amazon.com',
  'apple.com',
  'claude.com',
  'google.com',
  'openai.com',
  'facebook.com',
  'gitmcp.io',
  // The video directive's two platforms, which its URL parser names and its preview links.
  'youtube.com',
  'www.youtube.com',
  'youtube-nocookie.com',
  'youtu.be',
  'vimeo.com',
  'player.vimeo.com',
]);

// Not hostnames: dotted identifiers or ids that happen to collide with the HOSTNAME_SHAPE_PATTERN
// TLD list. `github.app` is the diagnostic condition id declared at
// src/lib/diagnostics/conditions.ts (`id: 'github.app'`), and `setup.app` is the start of the
// setup condition ids such as `setup.app-key-lost`. Neither is a URL cairn's code or docs ever
// dereference.
const DOTTED_IDENTIFIER_ALLOWANCES = new Set(['github.app', 'setup.app']);

/**
 * Every 1-based line number in `source` naming a hostname shape absent from both
 * {@link HOSTNAME_ALLOWED_HOSTS} and {@link DOTTED_IDENTIFIER_ALLOWANCES} (rule 6).
 * @param {string} source
 * @returns {number[]}
 */
export function findConsumerHostnameLines(source) {
  return findLines(source, (line) => {
    HOSTNAME_SHAPE_PATTERN.lastIndex = 0;
    let m;
    while ((m = HOSTNAME_SHAPE_PATTERN.exec(line))) {
      const shape = m[0].toLowerCase();
      if (!HOSTNAME_ALLOWED_HOSTS.has(shape) && !DOTTED_IDENTIFIER_ALLOWANCES.has(shape)) return true;
    }
    return false;
  });
}

// The scope for rule 7: every .ts and .svelte file under src/tests.
const TEST_SCOPE_PATTERN = /\.(ts|svelte)$/;

// Self-exclusion: this gate's unit test exercises findAsNeverLines against literal `as never`
// strings (a real cast, an escaped one, a backtick mention) so it can assert the function's
// behavior, which would otherwise make the gate fail against itself the same way an unassembled
// exit-call literal would trip rule 2.
const AS_NEVER_SELF_EXCLUSION = 'src/tests/unit/check-idioms.test.ts';

// The literal escape-hatch prefix rule 7 matches on; the reason after it (a two-space separator,
// then free text) is never parsed, only the prefix's presence on the same line as the cast.
const AS_NEVER_ALLOW_PREFIX = '// idioms-allow: as-never';

// A backtick-quoted span, stripped before matching so a comment MENTIONING the phrase (rather
// than writing the cast) is never flagged.
const BACKTICK_SPAN_PATTERN = /`[^`]*`/g;

const AS_NEVER_PATTERN = /\bas never\b/;

/**
 * Every 1-based line number in `source` carrying an unescaped `as never` cast (rule 7): the line
 * matches {@link AS_NEVER_PATTERN} once backtick-quoted spans are stripped, and carries no
 * {@link AS_NEVER_ALLOW_PREFIX} escape hatch.
 * @param {string} source
 * @returns {number[]}
 */
export function findAsNeverLines(source) {
  return findLines(
    source,
    (line) =>
      !line.includes(AS_NEVER_ALLOW_PREFIX) &&
      AS_NEVER_PATTERN.test(line.replace(BACKTICK_SPAN_PATTERN, '')),
  );
}

/**
 * @typedef {{
 *   tabs: string[],
 *   exit: string[],
 *   identity: string[],
 *   namedProblems: string[],
 *   planningPaths: string[],
 *   processReferences: string[],
 *   hostnames: string[],
 *   asNever: string[],
 *   retiredFolder: string[],
 * }} IdiomViolations
 */

/**
 * A file's repo-relative path in forward-slash form, the spelling every violation is reported in
 * and the one the fixture and self-exclusion prefixes are written against.
 * @param {string} file
 * @returns {string}
 */
function relPath(file) {
  return relative(ROOT, file).split('\\').join('/');
}

/**
 * Scan the real tree for every rule. Exported so the unit test can assert the gate is born
 * green without shelling out.
 * @returns {IdiomViolations}
 */
export function scanIdioms() {
  /** @type {IdiomViolations} */
  const violations = {
    tabs: [],
    exit: [],
    identity: [],
    namedProblems: [],
    planningPaths: [],
    processReferences: [],
    hostnames: [],
    asNever: [],
    retiredFolder: [],
  };

  const tabScopeFiles = [
    ...walk(resolve(ROOT, 'src/lib'), (n) => /\.(ts|svelte)$/.test(n)),
    ...walk(resolve(ROOT, 'scripts'), (n) => /\.(ts|svelte|mjs)$/.test(n)),
  ];
  for (const file of tabScopeFiles) {
    const rel = relPath(file);
    if (rel.startsWith(FIXTURES_PREFIX)) continue;
    const source = readFileSync(file, 'utf8');
    for (const line of findLeadingTabIndentLines(source)) violations.tabs.push(`${rel}:${line}`);
  }

  const checksFiles = walk(resolve(ROOT, 'scripts/checks'), (n) => n.endsWith('.mjs'));
  for (const file of checksFiles) {
    const rel = relPath(file);
    if (rel.startsWith(FIXTURES_PREFIX)) continue;
    const source = readFileSync(file, 'utf8');
    for (const line of findProcessExitLines(source)) violations.exit.push(`${rel}:${line}`);
    const variants = selfIdentityVariantsUsed(basename(file, '.mjs'), source);
    if (variants.length > 1) violations.identity.push(`${rel}: mixes ${variants.join(', ')}`);
    for (const line of findNamedProblemLines(source)) violations.namedProblems.push(`${rel}:${line}`);
  }

  const commentScopeFiles = walk(resolve(ROOT, 'src/lib'), (n) => COMMENT_SCOPE_PATTERN.test(n));
  for (const file of commentScopeFiles) {
    const rel = relPath(file);
    const source = readFileSync(file, 'utf8');
    for (const line of findPlanningPathLines(source)) violations.planningPaths.push(`${rel}:${line}`);
    for (const line of findProcessReferenceLines(source)) violations.processReferences.push(`${rel}:${line}`);
    for (const line of findConsumerHostnameLines(source)) violations.hostnames.push(`${rel}:${line}`);
  }

  const testFiles = walk(resolve(ROOT, 'src/tests'), (n) => TEST_SCOPE_PATTERN.test(n));
  for (const file of testFiles) {
    const rel = relPath(file);
    if (rel === AS_NEVER_SELF_EXCLUSION) continue;
    const source = readFileSync(file, 'utf8');
    for (const line of findAsNeverLines(source)) violations.asNever.push(`${rel}:${line}`);
  }

  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0');
  violations.retiredFolder.push(...findRetiredFolderFiles(tracked));

  return violations;
}

// Each category's report heading, in report order: the count and the indented hit list around it
// are identical in shape across every category, so only the wording differs.
/** @type {[keyof IdiomViolations, string][]} */
const VIOLATION_HEADINGS = [
  ['tabs', 'leading-tab indentation hit(s) (repo convention is 2-space)'],
  ['exit', 'direct process.exit call(s) in scripts/checks (use process.exitCode plus a flow guard)'],
  ['identity', 'self-identity spelling mismatch(es)'],
  ['namedProblems', 'problem string(s) that open with a check name (runCheck already prints it on the verdict line)'],
  ['planningPaths', 'planning path reference(s) in src/lib (the npm tarball never ships docs/specs, docs/plans, docs/research, or docs/archive)'],
  ['processReferences', 'pass-scoped process reference(s) in src/lib (keep the rationale, drop the session label)'],
  ['hostnames', 'unrecognized hostname literal(s) in src/lib (add a real public host to HOSTNAME_ALLOWED_HOSTS, or generalize a consumer-site mention)'],
  ['asNever', 'unescaped "as never" cast(s) in src/tests (use a typed fixture, or annotate a deliberate negative-path cast with "// idioms-allow: as-never  <reason>")'],
  ['retiredFolder', 'tracked file(s) in the retired planning folder (a plan lives in the initiative plans/ directory or on its pass branch)'],
];

/**
 * Render every violation as one gate report.
 * @param {IdiomViolations} violations
 * @returns {string}
 */
export function formatViolations(violations) {
  const lines = [];
  for (const [key, heading] of VIOLATION_HEADINGS) {
    const hits = violations[key];
    if (hits.length === 0) continue;
    lines.push(`${hits.length} ${heading}:`);
    for (const hit of hits) lines.push(`  ${hit}`);
  }
  return lines.join('\n');
}

function main() {
  const violations = scanIdioms();
  const total = Object.values(violations).reduce((n, hits) => n + hits.length, 0);
  if (total === 0) {
    console.log('check-idioms: 2-space indentation, no direct process.exit calls in scripts/checks, one self-identity spelling per gate and none in a problem string, no planning paths, pass-scoped references, or consumer hostnames in src/lib, no unescaped as-never casts in src/tests, no files in the retired planning folder');
    return [];
  }
  return [formatViolations(violations)];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) runCheck('check-idioms', main);
