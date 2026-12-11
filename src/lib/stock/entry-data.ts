// cairn-cms: the reference edges a stock page shows beside an entry. The catch-all route, the
// preview route, and the home page each pass their entry data through `withReferences`, so the
// three resolve an entry's references one way.
import { resolveReferences } from '../delivery/site-resolver.js';
import type { EntryRef } from '../content/manifest.js';
import { runtime, site } from './site.js';

// The site's concept descriptors by id, from the composed runtime, so each entry resolves against
// the field list of its own concept.
const descriptorById = new Map(runtime.concepts.map((d) => [d.id, d]));

/**
 * The fields `withReferences` reads from any entry data: its concept id and its frontmatter.
 * @beta
 */
export interface WithConceptAndEntry {
  /** The id of the concept the entry belongs to, such as `'posts'`. */
  concept: string;
  /** The entry, of which only the frontmatter is read. */
  entry: { frontmatter: Record<string, unknown> };
}

/**
 * Add an entry's resolved reference edges to its data, as `references`. A post's `author` edge, for
 * one, names a `pages` entry that the posts index alone can't read, so the edges resolve across the
 * whole site. Each reference field maps to one `EntryRef`, or an array for a list field, and an edge
 * whose target is missing or a draft is dropped. The map is empty when the concept has no reference
 * field, so a page can always read `data.references`.
 * @beta
 */
export function withReferences<T extends WithConceptAndEntry>(
  data: T,
): T & { references: Record<string, EntryRef | EntryRef[]> } {
  const descriptor = descriptorById.get(data.concept);
  const references: Record<string, EntryRef | EntryRef[]> = descriptor
    ? resolveReferences(site, descriptor, data.entry.frontmatter)
    : {};
  return { ...data, references };
}
