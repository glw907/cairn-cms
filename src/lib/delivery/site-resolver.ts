// cairn-cms: the cross-concept site resolver (dated-slug design). It unions every concept's
// per-concept index into one resolver: a single byPermalink map a catch-all route matches a
// request path against, one paths() list the prerenderer walks, and the per-concept indexes
// for concept-scoped feed loaders. A duplicate permalink throws at build.
// createLinkResolver lives here too, since it closes over the resolver.
import type { ConceptConfig, ConceptDescriptor } from '../content/types.js';
import type { CairnAdapter } from '../site/types.js';
import type { InferFieldset } from '../content/fieldset.js';
import { createContentIndex, fromGlob } from './content-index.js';
import type { ContentEntry, ContentIndex, ContentSummary } from './content-index.js';
import { bucketConceptFiles } from './site-descriptors.js';
import type { EntryRef } from '../content/manifest.js';
import type { LinkResolve } from '../content/links.js';
import type { FragmentResolve } from '../render/resolve-include.js';
import { readReferenceEdges, type ReferenceEdge } from '../content/references.js';
import { FRAGMENTS_CONCEPT_ID } from '../content/concepts.js';
import { CairnError } from '../diagnostics/error.js';

/** One concept's descriptor paired with its built index. */
export interface ConceptIndex {
  descriptor: ConceptDescriptor;
  index: ContentIndex;
}

/**
 * The cross-concept query surface a catch-all route and the sitemap read, with no adapter to type
 * it. A helper that takes any site's resolver names this through the default `SiteResolver`.
 * @public
 */
export interface UntypedSiteResolver {
  /** Resolve a request path (with or without a trailing slash) to its entry, or undefined. */
  byPermalink(path: string): ContentEntry | undefined;
  /**
   * The permalink of every entry the catch-all route serves, leading slash stripped, for SvelteKit
   *  `[...path]`. A site-served concept's entries resolve through `byPermalink` but are left out here,
   *  since a route in the site serves them.
   */
  paths(): { path: string }[];
  /** One concept's index, for its archive and feed loaders. */
  concept(id: string): ContentIndex | undefined;
  /**
   * Every non-draft summary across ROUTABLE concepts, for the site-wide sitemap. Non-routable is
   *  excluded here for the same reason it is excluded from `byPermalink`: listing an entry that
   *  refuses to resolve hands a crawler a 404. Reach a non-routable concept through `concept(id)`.
   */
  all(): ContentSummary[];
  /**
   * Whether a concept id is publicly routable, so a link resolver can refuse a non-routable target
   *  (a fragment) instead of pointing at a permalink that never serves. An unknown concept id reads
   *  true; the downstream `byId` lookup already misses it.
   */
  routable(id: string): boolean;
  /**
   * Whether a route in the site serves a concept's pages (`routing: 'custom'`), so the catch-all
   *  route leaves its entries out. An unknown concept id reads false.
   */
  siteServed(id: string): boolean;
}

/**
 * The site resolver `createSiteResolver` returns for a declared adapter. It differs from
 * `UntypedSiteResolver` in `concept`, which takes only a declared id, never returns undefined, and
 * types each entry's frontmatter from that concept's fieldset.
 * @public
 */
export interface TypedSiteResolver<A extends CairnAdapter> extends Omit<UntypedSiteResolver, 'concept'> {
  /** One declared concept's index, with frontmatter typed from its fieldset. */
  concept<K extends keyof A['content'] & string>(
    id: K,
  ): ContentIndex<
    NonNullable<A['content'][K]> extends ConceptConfig<infer S> ? InferFieldset<S> : Record<string, unknown>
  >;
}

/**
 * The site resolver: typed by a declared adapter's concepts, or, with no argument, the form any
 * site's resolver assigns to. It is a conditional over two interfaces because one generic interface
 * whose `concept` return depends on `A` does not assign to its own default.
 * @public
 */
export type SiteResolver<A extends CairnAdapter = CairnAdapter> = string extends keyof A['content']
  ? UntypedSiteResolver
  : TypedSiteResolver<A>;

/** Strip a trailing slash from a path, keeping the root "/" intact. */
function normalizePath(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}

/** Collect non-draft validation failures across concepts from each index's recorded verdicts. */
function siteProblems(concepts: ConceptIndex[]): string[] {
  const problems: string[] = [];
  for (const { descriptor, index } of concepts) {
    for (const problem of index.problems()) {
      if (problem.draft) continue; // a half-finished draft never ships, so it does not fail the build
      for (const [field, message] of Object.entries(problem.errors)) {
        problems.push(`${descriptor.dir}/${problem.id}: ${field}: ${message}`);
      }
    }
  }
  return problems;
}

/**
 * Union per-concept indexes into a site-level resolver. Throws on a duplicate permalink and on any
 * non-draft entry whose frontmatter fails its concept's validator, so malformed content fails the
 * build instead of shipping.
 */
export function buildSiteResolver(concepts: ConceptIndex[]): UntypedSiteResolver {
  const problems = siteProblems(concepts);
  if (problems.length > 0) {
    throw new CairnError('content.entries-invalid', {
      message: `cairn: ${problems.length} invalid frontmatter field(s):\n  ${problems.join('\n  ')}`,
    });
  }
  const byPath = new Map<string, { index: ContentIndex; id: string; siteServed: boolean }>();
  const byId = new Map<string, ContentIndex>();
  const routableById = new Map<string, boolean>();
  const siteServedIds = new Set<string>();
  for (const { descriptor, index } of concepts) {
    byId.set(descriptor.id, index);
    routableById.set(descriptor.id, descriptor.routing.routable);
    if (descriptor.routing.siteServed) siteServedIds.add(descriptor.id);
    // The routable gate: a non-routable concept (e.g. Fragments' 'embedded' routing) stays
    // reachable through concept() for in-process body reads, but never enters the public
    // union, so it cannot be requested, prerendered, or enumerated.
    if (!descriptor.routing.routable) continue;
    for (const summary of index.all()) {
      const existing = byPath.get(summary.permalink);
      if (existing) {
        throw new CairnError('content.entries-invalid', {
          message: `cairn: permalink "${summary.permalink}" resolves to both "${existing.id}" and "${summary.id}". Change one slug or the permalink pattern.`,
        });
      }
      byPath.set(summary.permalink, { index, id: summary.id, siteServed: descriptor.routing.siteServed });
    }
  }

  return {
    byPermalink(path) {
      const hit = byPath.get(normalizePath(path));
      return hit ? hit.index.byId(hit.id) : undefined;
    },
    paths() {
      return [...byPath]
        .filter(([, hit]) => !hit.siteServed)
        .map(([p]) => ({ path: p.replace(/^\//, '') }));
    },
    concept(id) {
      return byId.get(id);
    },
    all() {
      // The routable gate applies to enumeration too, not just byPath resolution. all() feeds the
      // site-wide sitemap, so a non-routable concept's entries here would advertise permalinks that
      // byPermalink refuses and the build never prerenders, handing crawlers a list of 404s.
      return concepts.filter(({ descriptor }) => descriptor.routing.routable).flatMap(({ index }) => index.all());
    },
    routable(id) {
      return routableById.get(id) ?? true;
    },
    siteServed(id) {
      return siteServedIds.has(id);
    },
  };
}

/**
 * Build a site's resolver from its adapter and one eager `?raw` glob of every markdown file under
 * `/src/content`, keyed by app-root-absolute path, which is the absolute form Vite gives a pattern
 * that starts with `/`. Vite needs the literal glob at the call site, so the engine cannot glob on the
 * site's behalf. Each file joins the concept whose `dir` is its parent directory, and a concept with
 * no files is an empty index.
 * @throws When a concept's `dir` sits outside `src/content`, when a file sits under no concept's
 * `dir`, when two routable non-draft entries resolve to one permalink, or when a non-draft entry
 * fails its concept's validator.
 * @public
 */
export function createSiteResolver<const A extends CairnAdapter>(
  adapter: A,
  files: Record<string, string>,
): SiteResolver<A> {
  const concepts = bucketConceptFiles(adapter, files).map(({ descriptor, files: record }) => ({
    descriptor,
    index: createContentIndex(fromGlob(record), descriptor),
  }));
  // The conditional cannot resolve while `A` is open, and every declared key has an index here.
  return buildSiteResolver(concepts) as unknown as SiteResolver<A>;
}

/** Project a resolved target entry into the identity a public route renders for a reference. */
function projectReference(edge: ReferenceEdge, target: ContentSummary): EntryRef {
  const resolved: EntryRef = {
    id: edge.id,
    concept: edge.concept,
    title: target.title,
    permalink: target.permalink,
  };
  if (target.excerpt) resolved.excerpt = target.excerpt;
  return resolved;
}

/**
 * Resolve a concept's `reference` and `array(reference)` frontmatter edges to their target identities,
 * keyed by the field name, so a public route renders a reference as a link to its target's page. The
 * resolution lives here because only the cross-concept resolver reaches a different concept's entries:
 * a posts entry's `author` edge targets a pages entry, which the posts index alone cannot read. A
 * single `reference` field resolves to one `EntryRef`, an `array(reference)` to a
 * `EntryRef[]` in edge order. An id with no live target is dropped rather than thrown: the
 * build's `verifyReferences` gate already fails a true dangling edge, so an unresolved id at request
 * time is a mid-flight or draft target, not a hard error. Resolve per call, since the target entries
 * exist only after every per-concept index is unioned into the resolver.
 * @public
 */
export function resolveReferences(
  site: SiteResolver,
  descriptor: ConceptDescriptor,
  frontmatter: Record<string, unknown>,
): Record<string, EntryRef | EntryRef[]> {
  const edges = readReferenceEdges(frontmatter, descriptor.fields);
  const resolved: Record<string, EntryRef | EntryRef[]> = {};
  for (const field of descriptor.fields) {
    const isSingle = field.type === 'reference';
    const isArray = field.type === 'array' && field.item.type === 'reference';
    // Deliberate no-op for every other FieldDescriptor arm: only a reference or array(reference)
    // field has a resolvable target, so any other type skips this field with no entry.
    if (!isSingle && !isArray) continue;
    const fieldEdges = edges.filter((edge) => edge.field === field.name);
    const hits: EntryRef[] = [];
    for (const edge of fieldEdges) {
      const target = site.concept(edge.concept)?.byId(edge.id);
      if (target && !target.draft) hits.push(projectReference(edge, target));
    }
    if (isSingle) {
      if (hits.length > 0) resolved[field.name] = hits[0];
    } else {
      resolved[field.name] = hits;
    }
  }
  return resolved;
}

/**
 * A resolver backed by the site resolver, for the build. A miss throws, so a dangling cairn: token
 *  fails the prerender (the build backstop). The preview uses manifestLinkResolver, which marks. A
 *  ref whose target concept is non-routable (a fragment) is treated as a miss too: a fragment is
 *  included, never linked, and its gated permalink would 404.
 * @public
 */
export function createLinkResolver(site: SiteResolver): LinkResolve {
  return (ref) => {
    const url = site.routable(ref.concept) ? site.concept(ref.concept)?.byId(ref.id)?.permalink : undefined;
    if (!url) throw new CairnError('content.entries-invalid', { message: `cairn: link target "cairn:${ref.concept}/${ref.id}" not found. Fix or remove the body link.` });
    return url;
  };
}

/**
 * A fragment-body resolver backed by the site resolver, for the build. A miss throws, so a
 *  dangling `::include` fails the prerender the same way a dangling `cairn:` link does. An unknown id
 *  throws `cairn: fragment "<id>" not found`, and a site with no fragments concept throws
 *  `cairn: ::include "<id>" needs a "fragments" concept, and this site declares none`. The preview uses a
 *  manifest-backed resolver built from the edit screen's fragment targets instead.
 * @remarks
 * The render never builds this resolver: `createPublicRoutes` builds one per public entry page and
 * hands it to the site's render, so a render path written outside `createPublicRoutes` builds it here.
 * The unknown-id message is `cairn: fragment "<id>" not found`; with no fragments concept it is
 * `cairn: ::include "<id>" needs a "fragments" concept, and this site declares none`.
 * @public
 */
export function createFragmentResolver(site: SiteResolver): FragmentResolve {
  return (id) => {
    const fragments = site.concept(FRAGMENTS_CONCEPT_ID);
    if (!fragments) {
      throw new CairnError('config.declaration-invalid', {
        message: `cairn: ::include "${id}" needs a "${FRAGMENTS_CONCEPT_ID}" concept, and this site declares none`,
      });
    }
    const body = fragments.byId(id)?.body;
    if (body == null) throw new CairnError('content.entries-invalid', { message: `cairn: fragment "${id}" not found. Fix the ::include name, or add the fragment.` });
    return body;
  };
}
