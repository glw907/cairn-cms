// cairn-cms: the doctor check for a site-wide `Referrer-Policy: no-referrer`. Under that policy a
// browser strips the Origin from a same-origin form post. The post arrives as `Origin: null`, and
// SvelteKit's origin check refuses the site's forms. The check reads the server hook and the root
// `_headers` file, the one the Cloudflare adapter copies into the build. It reads text alone, and a
// policy set in a module the hook imports goes unseen.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CheckResult, DoctorCheck } from './check.js';

/** The server hook's paths, in the order the check reads them. */
const HOOK_PATHS = ['src/hooks.server.ts', 'src/hooks.server.js'];

/** The headers file the Cloudflare adapter reads from the project root. */
const HEADERS_PATH = '_headers';

/** How many lines above a hook's header write the check reads for a route test that scopes it. */
const SCOPE_WINDOW = 6;

/** A reference that scopes a header write to some routes. */
const SCOPE_GUARD = /pathname|route\.id|url\.href/i;

/** The fix both a failure and a skip carry. */
const REMEDY = "serve strict-origin-when-cross-origin or same-origin as the site's default policy";

/** Fails on a `Referrer-Policy: no-referrer` header that the server hook or `_headers` sends on every route. */
export const noReferrerBlanket: DoctorCheck = {
  id: 'config.no-referrer-blanket',
  condition: 'config.no-referrer-blanket',
  passTitle: 'No site-wide Referrer-Policy: no-referrer',
  skipTitle: 'Site-wide Referrer-Policy',
  needsSite: false,
  async run({ dir }): Promise<CheckResult> {
    const hookPath = HOOK_PATHS.find((path) => existsSync(join(dir, path)));
    const sources = [
      ...(hookPath ? [{ path: hookPath, blanket: hookSetsBlanketNoReferrer }] : []),
      ...(existsSync(join(dir, HEADERS_PATH)) ? [{ path: HEADERS_PATH, blanket: headersSetBlanketNoReferrer }] : []),
    ];
    if (sources.length === 0) {
      return { state: 'skip', detail: `found neither src/hooks.server.ts nor ${HEADERS_PATH}, so check by hand that the site sends no site-wide no-referrer policy, and ${REMEDY}` };
    }
    const found = sources.find(({ path, blanket }) => blanket(readFileSync(join(dir, path), 'utf8')));
    if (found) {
      return { state: 'fail', detail: `${found.path} sends Referrer-Policy: no-referrer on every route, so a same-origin form post arrives as Origin: null; ${REMEDY}` };
    }
    return { state: 'pass', detail: `read ${sources.map(({ path }) => path).join(' and ')}` };
  },
};

/** Whether a Referrer-Policy value ends in `no-referrer`. A browser applies the last policy of a list it knows. */
function endsInNoReferrer(value: string): boolean {
  return value.split(',').at(-1)?.trim().toLowerCase() === 'no-referrer';
}

/**
 * Whether a `_headers` file sends no-referrer on every route. The file is blocks of a path line at
 *  column 0 and the indented headers below it, ended by a blank line. A `#` line is a comment that
 *  neither starts nor ends a block. Only the catch-all path counts, written `/*` or as an absolute
 *  URL whose path is `/*`.
 */
function headersSetBlanketNoReferrer(text: string): boolean {
  let catchAll = false;
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed === '') catchAll = false;
    else if (trimmed.startsWith('#')) continue;
    else if (/^\s/.test(line)) {
      const header = /^referrer-policy\s*:\s*(.+)$/i.exec(trimmed);
      if (catchAll && header && endsInNoReferrer(header[1])) return true;
    } else catchAll = isCatchAllPath(trimmed);
  }
  return false;
}

/** Whether a `_headers` path line matches every route. */
function isCatchAllPath(path: string): boolean {
  if (path === '/*') return true;
  if (!URL.canParse(path)) return false;
  return new URL(path).pathname === '/*';
}

/**
 * Whether the hook writes a no-referrer policy with no route test above it. A write is a string
 *  literal naming the header followed by a comma or colon and a string literal holding the policy,
 *  as in `headers.set('Referrer-Policy', 'no-referrer')` or `{ 'Referrer-Policy': 'no-referrer' }`.
 *  Comments are masked and a string's contents are never read as code, so neither a comment nor
 *  one string that spells out the header counts. A write with `pathname`, `route.id`, or `url.href`
 *  in the lines above it is scoped to some routes and passes.
 */
function hookSetsBlanketNoReferrer(text: string): boolean {
  const { code, strings } = maskSource(text);
  for (const [i, name] of strings.entries()) {
    const policy = strings[i + 1];
    if (!policy || name.value.trim().toLowerCase() !== 'referrer-policy') continue;
    if (!/^\s*[,:]\s*$/.test(code.slice(name.end, policy.start))) continue;
    if (!endsInNoReferrer(policy.value)) continue;
    if (!SCOPE_GUARD.test(code.slice(windowStart(code, name.start), name.end))) return true;
  }
  return false;
}

/** The offset of the line `SCOPE_WINDOW` lines above the one holding `offset`, or 0 near the top. */
function windowStart(code: string, offset: number): number {
  let start = offset;
  for (let n = 0; n <= SCOPE_WINDOW && start > 0; n++) start = code.lastIndexOf('\n', start - 1);
  return Math.max(start, 0);
}

/** A string literal in the source, by its offsets and its contents. */
interface StringLiteral {
  /** The offset of its opening quote. */
  start: number;
  /** The offset just past its closing quote. */
  end: number;
  /** Its contents, with a backslash escape kept as the escaped character. */
  value: string;
}

/**
 * The source with every comment and every string's contents blanked, newlines kept so line numbers
 *  hold, and the string literals in source order. A template literal counts as one string, its
 *  substitutions included. A regular expression literal isn't recognized, as no hook needs one to
 *  set a header.
 */
function maskSource(text: string): { code: string; strings: StringLiteral[] } {
  const out = text.split('');
  const strings: StringLiteral[] = [];
  const blank = (from: number, to: number): void => {
    for (let k = from; k < to; k++) if (out[k] !== '\n') out[k] = ' ';
  };
  let i = 0;
  while (i < text.length) {
    const two = text.slice(i, i + 2);
    if (two === '//') {
      const end = text.indexOf('\n', i);
      const stop = end === -1 ? text.length : end;
      blank(i, stop);
      i = stop;
    } else if (two === '/*') {
      const end = text.indexOf('*/', i + 2);
      const stop = end === -1 ? text.length : end + 2;
      blank(i, stop);
      i = stop;
    } else if (text[i] === '"' || text[i] === "'" || text[i] === '`') {
      const quote = text[i];
      let value = '';
      let j = i + 1;
      while (j < text.length && text[j] !== quote) {
        if (text[j] === '\\') j++;
        value += text[j] ?? '';
        j++;
      }
      const end = Math.min(j + 1, text.length);
      strings.push({ start: i, end, value });
      blank(i + 1, end - 1);
      i = end;
    } else i++;
  }
  return { code: out.join(''), strings };
}
