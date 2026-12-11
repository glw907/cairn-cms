// cairn-cms: the loader for a site's home route. A site's `(site)/+page.server.ts` re-exports `load`
// from here, and the home page is either the site's `home` page with the newest posts set into its
// body, or, with no such page, archive page one under a lead for the newest post.
//
// WATCH: the quote handling in `tagEnd` assumes the render pipeline's stringify step always quotes
// attribute values (src/lib/render/pipeline.ts, `rehypeStringify`). If its options ever allow
// unquoted values, a `>` or quote inside one would miscount the depth here.
import type { ContentSummary } from '../delivery/content-index.js';
import { createPublicRoutes, type EntryData } from '../delivery/public-routes.js';
import { buildSeoMeta, type SeoMeta } from '../delivery/seo.js';
import { readSeoFields, resolveImageUrl } from '../delivery/seo-fields.js';
import type { EntryRef } from '../content/manifest.js';
import type { VocabularyEntry } from '../nav/site-config.js';
import { paginateArchive, type ArchivePage } from './archive.js';
import { withReferences } from './entry-data.js';
import { publicRoutesConfig } from './public-routes.js';
import { runtime, site } from './site.js';

/**
 * The rendered body either side of the split point. The rule itself is dropped.
 * @beta
 */
export interface SplitBody {
  /** Trusted rendered HTML before the rule, or the whole body when there is no split point. */
  before: string;
  /** Trusted rendered HTML after the rule, empty when there is no split point. */
  after: string;
}

/**
 * The home page's parts, as a theme's article view reads them: the body split around the news
 * list, and the list itself.
 * @beta
 */
export interface HomeData extends SplitBody {
  /** The newest posts, newest first. An empty list renders neither its heading nor the archive link. */
  posts: ContentSummary[];
  /** Where the list's link to every post points. */
  archiveUrl: string;
}

// Elements that never take a closing tag, so opening one leaves the depth unchanged.
const VOID = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);

// Elements whose content is raw text: a `<` inside them opens no tag.
const RAW_TEXT = new Set(['script', 'style', 'textarea', 'title']);

// The index just past the `>` that ends the tag opened at `start`, honouring quoted attribute
// values; the string's length when the tag never closes.
function tagEnd(html: string, start: number): number {
  let quote: string | null = null;
  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i + 1;
    }
  }
  return html.length;
}

/**
 * Split rendered HTML at its last `<hr>` that is a direct child of the body. The editor places the
 * news list with an ordinary markdown rule (`---`), so the list goes where the last top-level rule
 * was.
 * @remarks
 * A rule inside any element (a blockquote, a list, a block's markup) is not a split point. With no
 * top-level rule, `before` is the whole body and `after` is empty, so the list follows the body.
 * Whitespace at the split is trimmed, so a rule that ends the body leaves `after` empty. When the
 * scan ends with elements still open, or a closing tag has nothing to close, the markup can't be
 * trusted, so the whole body is returned as `before`.
 * @beta
 */
export function splitAtLastRule(html: string): SplitBody {
  let depth = 0;
  let rule: { start: number; end: number } | null = null;
  let i = 0;

  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt === -1) break;

    if (html.startsWith('<!--', lt)) {
      const close = html.indexOf('-->', lt + 4);
      i = close === -1 ? html.length : close + 3;
      continue;
    }

    const closing = html[lt + 1] === '/';
    const nameMatch = /^[a-zA-Z][a-zA-Z0-9-]*/.exec(html.slice(lt + (closing ? 2 : 1)));
    if (!nameMatch) {
      // A doctype, a processing instruction, or a bare `<` in text.
      i = html[lt + 1] === '!' || html[lt + 1] === '?' ? tagEnd(html, lt) : lt + 1;
      continue;
    }

    const name = nameMatch[0].toLowerCase();
    const end = tagEnd(html, lt);

    if (closing) {
      // A close with nothing open means the scan lost count: list-after-body, never a wrong split.
      if (depth === 0) return { before: html, after: '' };
      depth--;
      i = end;
      continue;
    }

    const selfClosing = html[end - 2] === '/';
    if (name === 'hr' && depth === 0) {
      rule = { start: lt, end };
    } else if (RAW_TEXT.has(name) && !selfClosing) {
      // Skip the raw content up to the closing tag, which the next pass reads as a close.
      const close = html.toLowerCase().indexOf(`</${name}`, end);
      depth++;
      i = close === -1 ? html.length : close;
      continue;
    } else if (!VOID.has(name) && !selfClosing) {
      depth++;
    }
    i = end;
  }

  // An unbalanced scan (elements left open) is as untrustworthy as an underflow.
  if (!rule || depth !== 0) return { before: html, after: '' };
  return { before: html.slice(0, rule.start).trimEnd(), after: html.slice(rule.end).trimStart() };
}

// How many of the newest posts the home page lists; the archive holds the rest.
const HOME_POST_COUNT = 3;

/**
 * Build the home page's parts from its rendered body and the published posts. `posts` must be
 * newest first, as a dated concept's `all()` returns them, and must hold no draft. The list keeps
 * the newest three.
 * @beta
 */
export function buildHomeData(html: string, posts: ContentSummary[]): HomeData {
  return {
    posts: posts.slice(0, HOME_POST_COUNT),
    archiveUrl: '/archive/1',
    ...splitAtLastRule(html),
  };
}

/**
 * The home route's data when the site has a `home` page: that page's entry data, its references,
 * its head at `/` under the site's name, and the parts the theme sets the news list into.
 * @beta
 */
export type HomePageData = EntryData & {
  /** The page's resolved reference edges, as `withReferences` adds them. */
  references: Record<string, EntryRef | EntryRef[]>;
  /** The page's canonical address, the site's origin and `/`. */
  canonicalUrl: string;
  /** The page's head, with the site's name as its title and `/` as its address. */
  seo: SeoMeta;
  /** The body split around the news list, and the list. */
  home: HomeData;
};

/**
 * The home route's data when the site has no `home` page: archive page one under a lead. It has no
 * `home` member, so a view tells the two shapes apart with `'home' in data`.
 * @beta
 */
export interface HomeArchiveData {
  /** The newest post, set apart as the lead, or `undefined` when there are no posts. */
  featured: ContentSummary | undefined;
  /** Archive page one, over every post after the lead. */
  archive: ArchivePage;
  /** The site's tag vocabulary, so a tag filter labels each tag the way editors named it. */
  vocabulary: VocabularyEntry[];
  /** The page's head, with the site's name, description, and `/` as its address. */
  seo: SeoMeta;
  /** The site's description, shown under the masthead. */
  description: string;
}

/**
 * The home route's data: the site's `home` page when it has one, otherwise archive page one.
 * @beta
 */
export type HomeLoadData = HomePageData | HomeArchiveData;

// The published posts, newest first, as a dated concept's index returns them; none when the site
// declares no `posts` concept.
function newestPosts(): ContentSummary[] {
  return site.concept('posts')?.all() ?? [];
}

// The `home` page served at `/`. The page's address, `/home`, redirects here in the catch-all route,
// so the page's canonical and `og:url` name `/`. Its head title is the site's name alone, as the
// archive front page's is, so a page titled "Home" or titled with the site's name never reads as
// "<title> · <site>" in a tab or a search result.
async function loadHomePage(): Promise<HomePageData> {
  const { origin, siteName, description, feeds, defaultImage } = publicRoutesConfig;
  const routes = createPublicRoutes(publicRoutesConfig);
  const data = withReferences(await routes.entryLoad({ url: new URL('/home', origin) }));
  const canonicalUrl = origin + '/';
  // The same head inputs the engine composes for any page, with `/` as its address.
  const fields = readSeoFields(data.entry.frontmatter);
  const rawImage = fields.image ?? defaultImage;
  const image =
    data.heroImage?.absoluteUrl ?? (rawImage ? resolveImageUrl(rawImage, origin) : undefined);
  const imageAlt = data.heroImage?.alt.trim() ? data.heroImage.alt : undefined;
  const seo = buildSeoMeta({
    title: siteName,
    description: fields.description || data.entry.excerpt || description,
    canonicalUrl,
    siteName,
    type: 'website',
    feeds,
    ...(image ? { image } : {}),
    ...(imageAlt ? { imageAlt } : {}),
    ...(fields.robots ? { robots: fields.robots } : {}),
  });
  return { ...data, canonicalUrl, seo, home: buildHomeData(data.html, newestPosts()) };
}

/**
 * Load the home page. A published `pages` entry whose id is `home` makes the page that entry, with
 * the newest posts set into its body at its last top-level rule. Without one, the page is archive
 * page one: the newest post as a lead, then the year-grouped index from the post after it. Later
 * archive pages belong to the site's `/archive/[page]` route, built with `paginateArchive`.
 * @beta
 */
export async function load(): Promise<HomeLoadData> {
  const hasHomePage = site
    .concept('pages')
    ?.all()
    .some((page) => page.id === 'home');
  if (hasHomePage) return loadHomePage();
  const posts = newestPosts();
  const { origin, siteName, description, feeds } = publicRoutesConfig;
  return {
    featured: posts[0],
    archive: paginateArchive(posts.slice(1), 1),
    vocabulary: runtime.vocabulary,
    seo: buildSeoMeta({
      title: siteName,
      description,
      canonicalUrl: origin + '/',
      siteName,
      type: 'website',
      feeds,
    }),
    description,
  };
}
