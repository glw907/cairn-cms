// cairn-cms: the home for entry-permalink URL shaping. `permalink` resolves an entry's canonical
// path from its concept's pattern. The date is read straight from the YYYY-MM-DD string, so a
// permalink never shifts across a timezone.
import { CairnError } from '../diagnostics/error.js';
import type { ConceptDescriptor } from './types.js';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function dateParts(date?: string): { year: string; month: string; day: string } | null {
  const match = date?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? { year: match[1], month: match[2], day: match[3] } : null;
}

/** The date-bearing permalink tokens. */
const DATE_TOKENS = new Set(['year', 'month', 'day']);

/**
 * Whether a permalink pattern uses any date token (`:year`/`:month`/`:day`). Shared by
 * `normalizeConcepts`' declaration-time enforcement and `saveToBranch`'s belt-and-braces guard,
 * so both read the same token vocabulary as `resolvePermalink`.
 */
export function hasPermalinkDateToken(pattern: string): boolean {
  for (const match of pattern.matchAll(/:(\w+)/g)) {
    if (DATE_TOKENS.has(match[1])) return true;
  }
  return false;
}

/**
 * Resolve an entry's canonical path from its concept's permalink pattern. Throws when the
 * pattern uses a date token and the entry has no valid date, or when a token is unknown, so
 * a misconfiguration fails at build rather than emitting a broken path.
 */
export function resolvePermalink(
  descriptor: ConceptDescriptor,
  entry: { id: string; slug: string; date?: string },
): string {
  return descriptor.permalink.replace(/:(\w+)/g, (_match, token: string) => {
    if (token === 'slug') return entry.slug;
    if (token === 'year' || token === 'month' || token === 'day') {
      const parts = dateParts(entry.date);
      if (!parts) {
        throw new CairnError('content.entries-invalid', {
          message: `cairn: concept "${descriptor.id}" permalink pattern uses :${token}, but entry "${entry.id}" has no valid date. Give the entry a date, or drop :${token} from the pattern.`,
        });
      }
      if (token === 'year') return parts.year;
      if (token === 'month') return pad(Number(parts.month));
      return pad(Number(parts.day));
    }
    throw new CairnError('config.declaration-invalid', {
      message: `cairn: permalink pattern "${descriptor.permalink}" uses unknown token :${token}; use one of :slug, :year, :month, :day`,
    });
  });
}
