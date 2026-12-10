// cairn-cms: public route resolution (dated-slug design). The factory closes over the site
// resolver, the runtime render, and the origin. One catch-all `[...path]` route resolves any
// request path through `entryLoad`, which matches the path to a single entry through the engine's
// `SiteResolver.byPermalink`, folding in the rendered html, seo, and hero this layer derives, or
// throws a 404 on a miss. `entries` enumerates the prerender paths. The resolver is built in site
// code from globs, so it stays in the prerender graph and out of the runtime Worker.
// `@sveltejs/kit` loads only on a 404 path, so `/delivery` imports under plain Node with no kit.
import type { ContentSummary, ContentEntry } from './content-index.js';
import type { SiteResolver, TypedSiteResolver } from './site-resolver.js';
import { buildSeoMeta } from './seo.js';
import type { SeoMeta } from './seo.js';
import { isNoindex, readSeoFields, resolveImageUrl } from './seo-fields.js';
import { createLinkResolver, createFragmentResolver } from './site-resolver.js';
import type { ConceptConfig } from '../content/types.js';
import type { CairnAdapter, SiteRender } from '../site/types.js';
import type { InferFieldset } from '../content/fieldset.js';
import type { LinkResolve } from '../content/links.js';
import type { FragmentResolve, MarkedFragmentResolve } from '../render/resolve-include.js';
import type { MediaResolve } from '../media/resolver.js';
import { parseMediaToken } from '../content/media-reference.js';
import { CairnError } from '../diagnostics/error.js';

/**
 * Injected dependencies for the public loaders.
 * @public
 */
export interface PublicRoutesConfig<S extends SiteResolver = SiteResolver> {
  /**
   * The site resolver `createSiteResolver` returns, which the loaders look each path up in. Its type
   *  is what `createPublicRoutes` types `entryLoad`'s {@link EntryData} from.
   */
  site: S;
  /** The site's render function, applied to each entry's body. */
  render: SiteRender;
  /** The site's origin, prefixed to each permalink for the canonical URL and other absolute links. */
  origin: string;
  /** Site name for og:site_name and the SEO head. */
  siteName: string;
  /** Default description used when an entry has none. */
  description: string;
  /**
   * Absolute feed URLs for the head's `rel="alternate"` autodiscovery links, typed
   *  `application/rss+xml` and `application/feed+json`. They land on a dated entry's head only; an
   *  undated entry's head carries neither.
   */
  feeds?: {
    /** The RSS feed's absolute URL. */
    rss?: string;
    /** The JSON Feed's absolute URL. */
    json?: string;
  };
  /**
   * A site-wide default OG image, used when an entry declares none. Resolved to absolute like the
   *  canonical URL, so a relative path such as "/og/default.png" works.
   */
  defaultImage?: string;
  /**
   * Resolve a frontmatter `media:` hero reference to its delivery path, and the `media:` references
   *  in the body. Pass the site's one `resolveMedia` from `createMediaResolver`. `null` means the
   *  site has no media: no `heroImage` projection is derived, and body images fall to the
   *  renderer's own default.
   */
  resolveMedia: MediaResolve | null;
}

/** One entry's data under concept id `C`, with frontmatter of type `F`. */
interface ConceptEntryData<C extends string = string, F = Record<string, unknown>> {
  /** The concept id the entry belongs to, for a template that renders more than one concept. */
  concept: C;
  /** The raw entry, frontmatter and body, for a field this projection does not surface. */
  entry: ContentEntry<F>;
  /** The body already run through the site's `render`; the template never renders markdown itself. */
  html: string;
  /** The entry's absolute, origin-anchored URL, for SEO tags and feed links that must not be relative. */
  canonicalUrl: string;
  /** The computed SEO metadata, ready to spread into a page head without a second pass over the entry. */
  seo: SeoMeta;
  /** The next-published summary for prev/next navigation; absent at the newest entry in the concept. */
  newer?: ContentSummary;
  /** The previous-published summary for prev/next navigation; absent at the oldest entry in the concept. */
  older?: ContentSummary;
  /**
   * The resolved hero image, a derived projection of the frontmatter `image` field. `url` is the
   *  root-relative delivery path for an `<img>`, `absoluteUrl` the origin-anchored form for the
   *  og:image, and `alt`/`caption` carry from the stored object. The canonical token is untouched:
   *  `entry.frontmatter.image.src` stays the `media:` token. Undefined when no hero is set, media is
   *  off, the reference does not parse, or the resolver finds no asset.
   */
  heroImage?: { url: string; absoluteUrl?: string; alt: string; caption?: string };
}

/** Concept `K`'s frontmatter, read from its fieldset the way `TypedSiteResolver.concept` reads it. */
type ConceptFrontmatter<A extends CairnAdapter, K extends keyof A['content']> =
  NonNullable<A['content'][K]> extends ConceptConfig<infer F> ? InferFieldset<F> : Record<string, unknown>;

/**
 * One entry's data: the detail entry, its rendered html, and its canonical URL. For a site resolver
 *  built from a declared adapter this is a union over the adapter's concepts, so narrowing on
 *  `concept` types `entry.frontmatter` from that concept's fieldset. With no argument, or a resolver
 *  no adapter types, `concept` is a string and the frontmatter a plain record. Every arm of the
 *  union assigns to the untyped default, so a helper that takes any site's data names `EntryData`.
 * @remarks
 * The parameter is the resolver, not the adapter, because TypeScript cannot infer an adapter back
 * through the `SiteResolver` conditional. Name a site's data as `EntryData<typeof site>`.
 * @public
 */
export type EntryData<S extends SiteResolver = SiteResolver> =
  S extends TypedSiteResolver<infer A>
    ? { [K in keyof A['content'] & string]: ConceptEntryData<K, ConceptFrontmatter<A, K>> }[keyof A['content'] & string]
    : ConceptEntryData;

/**
 * Derive the hero projection from an entry's frontmatter, without mutating it (locked decision 5).
 *  The hero lives at the conventional `image` key as the validated nested object `{ src, alt, caption }`;
 *  only an image field's validate arm produces an object-with-string-`src` shape, so detecting that
 *  structure is enough (a text field stores a string, a tags field an array). Returns undefined when
 *  media is off, no hero is set, the token does not parse, or the resolver finds no asset.
 *
 *  Scope: this resolves the `image` key, which is the back-compat SEO default the schema's `seo`
 *  flag also defaults to. A concept that renames its hero (e.g. `cover`) with `seo: true` validates
 *  and renders in the editor, but its delivery resolution is not wired here yet, since the field
 *  declarations are not reachable in the delivery read path. Honoring a renamed `seo`-flagged field
 *  (and a second image field per concept) at delivery is a carried follow-up; every consumer today
 *  uses `image`.
 */
function deriveHeroImage(
  frontmatter: Record<string, unknown>,
  resolveMedia: MediaResolve | undefined,
  origin: string,
): EntryData['heroImage'] {
  if (!resolveMedia) return undefined;
  const value = frontmatter.image;
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const obj = value as { src?: unknown; alt?: unknown; caption?: unknown };
  if (typeof obj.src !== 'string' || obj.src === '') return undefined;
  const ref = parseMediaToken(obj.src);
  if (!ref) return undefined;
  const path = resolveMedia(ref);
  if (!path) return undefined;
  const hero: NonNullable<EntryData['heroImage']> = {
    url: path,
    absoluteUrl: resolveImageUrl(path, origin),
    alt: typeof obj.alt === 'string' ? obj.alt : '',
  };
  if (typeof obj.caption === 'string' && obj.caption !== '') hero.caption = obj.caption;
  return hero;
}

/**
 * Substitutes for {@link composeEntryData}'s three resolvers, each defaulting to the build's
 *  (throwing) pair drawn from `config.site`, or `config.resolveMedia` for the hero. `loadPreview`
 *  is the first caller to pass these: the marking link and fragment resolvers built from
 *  a pending branch's manifest, and a request-time media resolver built from that branch's
 *  `media.json`. The hero derivation consumes `resolveMedia` from here too, not only the body render.
 */
interface EntryDataOverrides {
  /** Substitutes `createLinkResolver(config.site)`. */
  resolveLink?: LinkResolve;
  /** Substitutes `createFragmentResolver(config.site)`. */
  resolveFragment?: FragmentResolve;
  /** Substitutes `config.resolveMedia`, consumed by both the hero derivation and the body render. */
  resolveMedia?: MediaResolve;
}

/**
 * Compose one entry's public data shape: the rendered html, its SEO, its adjacent-entry pair, and
 *  its hero projection. `createPublicRoutes`'s `entryLoad` is lookup-then-compose over this
 *  function with no overrides, so its output is unchanged; `loadPreview` is the first
 *  caller to pass `overrides`, substituting the marking resolvers and a request-time media
 *  resolver in place of the build's throwing pair and the site's committed `media.json`.
 */
export async function composeEntryData(
  config: PublicRoutesConfig,
  entry: ContentEntry,
  overrides?: EntryDataOverrides,
): Promise<EntryData> {
  const { site, render, origin, siteName, description, feeds, defaultImage } = config;
  const resolveMedia = overrides?.resolveMedia ?? config.resolveMedia ?? undefined;
  // A non-routable concept's entry (a fragment) has no public neighbors to link.
  const { newer, older } = site.routable(entry.concept)
    ? (site.concept(entry.concept)?.adjacent(entry.id) ?? {})
    : {};
  const canonicalUrl = origin + entry.permalink;
  const fields = readSeoFields(entry.frontmatter);
  const heroImage = deriveHeroImage(entry.frontmatter, resolveMedia, origin);
  // The SEO unify (locked decision 3): a resolved structured hero is the social card and wins over
  // the back-compat string `image` field and the site default. A bare-string `image` keeps its
  // origin-anchored behavior. An empty hero alt emits no twitter:image:alt.
  const rawImage = fields.image ?? defaultImage;
  const image = heroImage?.absoluteUrl ?? (rawImage ? resolveImageUrl(rawImage, origin) : undefined);
  const imageAlt = heroImage?.alt && heroImage.alt.trim() !== '' ? heroImage.alt : undefined;
  // Stamp the containing entry onto the engine's fragment resolver, the marker
  // remarkResolveIncludes reads to name the entry in an include.missing record. A caller that
  // substitutes its resolver (loadPreview) stamps it where it builds it, so nothing here
  // mutates a function it did not create.
  let resolveFragment = overrides?.resolveFragment;
  if (!resolveFragment) {
    const built: MarkedFragmentResolve = createFragmentResolver(site);
    built.entry = `${entry.concept}/${entry.id}`;
    resolveFragment = built;
  }
  // A dated entry is an article; an undated one (a page) is a website.
  const seo = buildSeoMeta({
    title: entry.title,
    description: fields.description || entry.excerpt || description,
    canonicalUrl,
    siteName,
    type: entry.date ? 'article' : 'website',
    ...(entry.date ? { published: entry.date } : {}),
    ...(entry.updated ? { modified: entry.updated } : {}),
    ...(image ? { image } : {}),
    ...(imageAlt ? { imageAlt } : {}),
    ...(fields.robots ? { robots: fields.robots } : {}),
    ...(fields.author ? { author: fields.author } : {}),
    ...(entry.date ? { feeds } : {}),
  });
  return {
    concept: entry.concept,
    entry,
    html: await render({
      body: entry.body,
      concept: entry.concept,
      frontmatter: entry.frontmatter,
      resolveLink: overrides?.resolveLink ?? createLinkResolver(site),
      resolveFragment,
      resolveMedia,
    }),
    canonicalUrl,
    seo,
    newer,
    older,
    ...(heroImage ? { heroImage } : {}),
  };
}

/**
 * The 404 every public loader answers for an address it doesn't serve. `@sveltejs/kit` loads only
 *  here, so the delivery entry imports under plain Node.
 */
async function notFound(url: URL): Promise<never> {
  return (await import('@sveltejs/kit')).error(404, `Not found: ${url.pathname}`);
}

/**
 * One entry of a site-served concept by request path, for the site route that serves the concept's
 *  pages. It returns the same data the catch-all's `entryLoad` returns, and answers `error(404)` for
 *  a path that resolves to no entry of `concept`. A concept whose routing is not `'custom'` throws
 *  for the owner instead: the catch-all serves that concept's pages, so a site route calling this
 *  would build each page twice or name the wrong concept.
 *
 *  This is the engine half of the stock `conceptEntryLoad`, which reads its config from the site.
 */
export async function siteServedEntryLoad<S extends SiteResolver>(
  config: PublicRoutesConfig<S>,
  concept: string,
  event: { url: URL },
): Promise<EntryData<S>> {
  const { site } = config;
  if (!site.concept(concept)) {
    throw new CairnError('config.declaration-invalid', {
      message: `cairn: conceptEntryLoad("${concept}") names no concept. Use a concept id from the site's adapter.`,
    });
  }
  if (!site.siteServed(concept)) {
    throw new CairnError('config.declaration-invalid', {
      message: `cairn: conceptEntryLoad("${concept}") names a concept whose routing is not "custom". Set its routing to "custom", or let the catch-all route serve its pages.`,
    });
  }
  const entry = site.byPermalink(event.url.pathname);
  if (!entry || entry.concept !== concept) throw await notFound(event.url);
  // The same boundary cast as entryLoad's: the entry came from a validated index under `concept`.
  return (await composeEntryData(config, entry)) as unknown as EntryData<S>;
}

/**
 * Build the public route resolver for a site's unified index.
 * @scaffold
 */
export function createPublicRoutes<S extends SiteResolver>(config: PublicRoutesConfig<S>): PublicRoutes<S> {
  const { site } = config;

  /**
   * One entry by request path, rendered through the site renderer, or a 404. A site-served entry's
   *  address throws for the owner instead: the catch-all reached it only because the site's own route
   *  is missing, and rendering it here would show the page in the wrong template with no warning.
   */
  async function entryLoad(event: { url: URL }): Promise<EntryData<S>> {
    const entry = site.byPermalink(event.url.pathname);
    if (!entry) throw await notFound(event.url);
    if (site.siteServed(entry.concept)) {
      throw new CairnError('config.declaration-invalid', {
        message: `cairn: no route serves "${entry.permalink}". The "${entry.concept}" concept has routing "custom", so a route in the site must serve its entries. Add a route at that address, or set the concept's routing to "page".`,
      });
    }
    // The cast is the one boundary between the runtime and the typed shape: byPermalink carries no
    // concept in its type, and the conditional cannot resolve while `S` is open. The entry came from
    // a validated index under its own concept, so its frontmatter is that concept's fieldset output.
    return (await composeEntryData(config, entry)) as unknown as EntryData<S>;
  }

  /** Prerender enumeration: one `{ path }` per entry the catch-all serves, across every concept. */
  function entries(): { path: string }[] {
    return site.paths();
  }

  /**
   * Prerender enumeration for the raw-markdown twin, one `.md`-suffixed `{ path }` per entry whose
   *  frontmatter `robots` field does not carry `noindex` (read through {@link isNoindex}). A page
   *  that asks not to be indexed does not acquire a machine-readable twin either, so the two surfaces
   *  cannot disagree.
   */
  function markdownEntries(): { path: string }[] {
    return entries()
      .filter((e) => {
        const found = site.byPermalink('/' + e.path);
        return !found || !isNoindex(found.frontmatter);
      })
      .map((e) => ({ path: `${e.path}.md` }));
  }

  /**
   * One entry's stored markdown body, unrendered, for the `.md`-suffixed request path. Strips the
   *  suffix and resolves the remainder through the same {@link SiteResolver.byPermalink} entryLoad
   *  uses, so the twin can only ever serve what the resolver itself carries. Throws `error(404)` on a
   *  miss, matching entryLoad.
   *
   *  A `noindex` entry and a site-served entry 404 here as well as being absent from
   *  {@link markdownEntries}. The
   *  enumerator alone would be enough while the site's route is prerendered, which is the wiring the
   *  guide teaches, but the two surfaces then agree only for as long as nobody switches the route to
   *  runtime SSR. Refusing here makes them agree by construction instead.
   */
  async function markdownLoad(event: { url: URL }): Promise<{ body: string }> {
    const path = event.url.pathname.replace(/\.md$/, '');
    const entry = site.byPermalink(path);
    if (!entry || isNoindex(entry.frontmatter) || site.siteServed(entry.concept)) {
      throw await notFound(event.url);
    }
    return { body: entry.body };
  }

  return { entryLoad, entries, markdownEntries, markdownLoad };
}

/**
 * What `createPublicRoutes` returns: one entry's public data by request path, the prerender
 *  enumerations, and the raw-markdown twin's load.
 *
 *  `entryLoad` and `markdownLoad` throw `error(404)` for a path the resolver does not carry, and
 *  `markdownLoad` also throws it for a `noindex` entry and for an entry of a concept whose routing is
 *  `'custom'`, so the loader and `markdownEntries` agree even if the route is not prerendered.
 *  `entryLoad` throws a `cairn:` error naming the address and the concept for a `'custom'` concept's
 *  entry, since only a missing site route lets the catch-all reach one. `entries` and
 *  `markdownEntries` leave those entries out. Both read only through the injected `SiteResolver`, so
 *  nothing outside the resolver's committed content reaches a response. `markdownEntries` lists one
 *  `.md`-suffixed path per entry whose frontmatter `robots` lacks `noindex`. Serve the twin with
 *  `buildMarkdownResponse` from a prerendered `+server.ts`, never a runtime one, so the served set is what
 *  a build against `main` produced.
 * @scaffold
 */
export interface PublicRoutes<S extends SiteResolver = SiteResolver> {
  entryLoad: (event: { url: URL }) => Promise<EntryData<S>>;
  entries: () => { path: string }[];
  markdownEntries: () => { path: string }[];
  markdownLoad: (event: { url: URL }) => Promise<{ body: string }>;
}
