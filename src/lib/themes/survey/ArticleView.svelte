<!-- @component
Survey's article view: the hero figure, the title and meta line, the rendered body, and the
related-posts nav. The site's entry route and its preview route both render this one component, so
the two surfaces cannot drift apart: the same markup, the same styling, the same data shape.

The `preview` flag is the one behavior difference the two callers need. On preview, this component
emits no `<link rel="canonical">`, no `og:url`, and no raw-markdown `.md` twin link, since the
entry's eventual public permalink is not yet live (or, on the ended page, already superseded) and a
preview must not self-canonicalize onto it or let a crawler or unfurler consolidate there. The
token, not the URL, is the credential; it lives only in the route path and never appears on the
page. The public route also passes `titleTemplate` (the site's `<page> · <siteName>` convention);
the preview route leaves it unset, so a minted preview's `<title>` stays the entry's bare title
rather than reading as a published page. `loadPreview` (`/sveltekit`) already strips `canonical`,
`og:url`, and `jsonLd.url` from `data.seo`, so the strip below is redundant for that field, though
not for the `.md` twin link, which this component derives itself. It changes no other rendering: a
minted preview and its eventual public page render identically.

The optional `home` prop marks the page as the site's home page. With it, the body renders as the
`before` HTML, then a "Latest news" label over the `posts` with a link to `archiveUrl`, then the `after`
HTML, and no markdown-twin link is advertised, since the home page has no `.md` twin. An empty
`posts` renders neither the heading nor the link. Without `home`, the body renders whole. Each news
row is the theme's `EntryRow` unless `parts` names another.

Every import below names a path the package publishes, so a site that copies this view to change
it rewrites each one to `@glw907/cairn-cms/...` and nothing else.
@beta
-->
<script lang="ts">
  import type { Component } from 'svelte';
  import type { ContentSummary, EntryData, EntryRef } from '../../delivery/index.js';
  import { CairnHead } from '../../public/index.js';
  import type { HomeData } from '../../stock/home.js';
  import { formatLongDate } from './date.js';
  import ThemeEntryRow from './EntryRow.svelte';

  interface Props {
    /**
     * The composed entry data, plus the reference edges `withReferences` (`/stock/entry-data`)
     * resolves. Both routes assign the same shape. The raw `image` value is checked at runtime
     * below.
     */
    data: EntryData & { references: Record<string, EntryRef | EntryRef[]> };
    /** True on the preview route: suppresses canonical, og:url, and the `.md` twin link. Defaults to false (the public route). */
    preview?: boolean;
    /**
     * Forwarded to `CairnHead`'s `titleTemplate`: wraps the entry's raw title in the caller's
     * title-suffix convention. Left unset on preview, so a minted preview keeps the entry's bare
     * title rather than reading as a published page.
     */
    titleTemplate?: (title: string) => string;
    /** Present on the home page: renders the news list inside the body and drops the `.md` twin link. */
    home?: HomeData;
    /** Parts that replace the theme's own; a part left out keeps the theme's. */
    parts?: { EntryRow?: Component<{ post: ContentSummary }> };
  }

  let { data, preview = false, titleTemplate, home, parts = {} }: Props = $props();

  const EntryRow = $derived(parts.EntryRow ?? ThemeEntryRow);

  // A per-instance id, so the news heading never collides with a rehype-slug id from an editor heading.
  const newsId = $props.id();

  // Belt and suspenders: loadPreview already strips canonical/og:url/jsonLd.url from data.seo, so
  // this filter is a no-op against that caller. It stays so this component's contract does not
  // depend on the specific caller's behavior, and so a site rendering preview data from any other
  // source still gets the strip.
  const seo = $derived(
    preview
      ? {
          ...data.seo,
          meta: data.seo.meta.filter((m) => m.property !== 'og:url'),
          links: data.seo.links.filter((l) => l.rel !== 'canonical'),
        }
      : data.seo,
  );

  // The resolved author edge: a single reference projects to one EntryRef, so the template
  // reads its title and permalink. Undefined when the entry sets no author.
  const author = $derived(data.references.author as EntryRef | undefined);
  // The resolved related edges: an array(reference) projects to a list, rendered as links.
  const related = $derived((data.references.related as EntryRef[] | undefined) ?? []);

  /** The raw frontmatter `image` object, loosely typed: only the two fields the fallback below reads. */
  interface RawImageField {
    src?: unknown;
    alt?: unknown;
    caption?: unknown;
  }

  /**
   * A raw external `image.src` URL (a plain `https://...` link, not a `media:` token), rendered
   * directly since the engine's heroImage projection only resolves a `media:` token (raw-URL
   * hero images bypass the R2 delivery pipeline by design). Undefined once `data.heroImage` is set,
   * so this never overrides the resolved projection.
   */
  const rawHeroFallback = $derived.by(() => {
    if (data.heroImage) return undefined;
    // Only the concepts that declare an `image` field carry one; the `in` test narrows the union to them.
    const value: unknown =
      'image' in data.entry.frontmatter ? data.entry.frontmatter.image : undefined;
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined;
    const field = value as RawImageField;
    if (typeof field.src !== 'string' || !/^https?:\/\//.test(field.src)) return undefined;
    return {
      url: field.src,
      alt: typeof field.alt === 'string' ? field.alt : '',
      caption:
        typeof field.caption === 'string' && field.caption !== '' ? field.caption : undefined,
    };
  });

  const hero = $derived(data.heroImage ?? rawHeroFallback);

  /**
   * The entry's raw-markdown twin, `undefined` for a `noindex` entry (so the head never advertises a
   * twin `markdownEntries` excluded from the build) and always `undefined` on preview (the twin route
   * is a build-time prerender enumeration a token-bearing draft never joins, and advertising one would
   * leak the draft's existence at a guessable neighboring URL). Read off the rendered robots meta tag
   * rather than re-reading frontmatter, so this agrees with whatever the head itself already decided.
   */
  const markdownUrl = $derived(
    preview ||
      home ||
      data.seo.meta.some((m) => m.name === 'robots' && m.content.includes('noindex'))
      ? undefined
      : data.canonicalUrl + '.md',
  );
</script>

<CairnHead {seo} {markdownUrl} {titleTemplate} />

<!-- The bespoke reading surface. The `.prose` container caps the column at the measure and binds every
     element to the theme tokens (prose.css, @import-ed into theme.css). The hero figure leads the
     article on the same surface; the engine's rendered markdown follows the title. -->
<article class="article prose">
  {#if hero}
    <!-- The site template owns the hero layout: the engine ships the resolved data (or, for a raw
         external URL the engine's projection does not resolve, the fallback above), this renders
         it. The root-relative url feeds the img; the absolute form is the og:image (in the head above). -->
    <figure class="hero">
      <img src={hero.url} alt={hero.alt} />
      {#if hero.caption}
        <figcaption>{hero.caption}</figcaption>
      {/if}
    </figure>
  {/if}
  <h1>{data.entry.title}</h1>
  {#if data.entry.date || author}
    <!-- The one meta line every article carries: the date as every list prints it, and the resolved
         author edge when the entry sets one. The author link's text is the target page's
         title, read from the resolved reference, so it matches that page's heading. -->
    <p class="meta">
      {#if data.entry.date}
        <time datetime={data.entry.date}>{formatLongDate(data.entry.date)}</time>
      {/if}
      {#if data.entry.date && author}
        <span aria-hidden="true"> &middot; </span>
      {/if}
      {#if author}
        <span data-testid="post-author">By <a href={author.permalink}>{author.title}</a></span>
      {/if}
    </p>
  {/if}
  {#if home}
    {@html home.before}
    {#if home.posts.length}
      <section class="news" aria-labelledby={newsId}>
        <h2 id={newsId} class="survey-label eyebrow-case">Latest news</h2>
        <ul role="list">
          {#each home.posts as post (post.id)}
            <li><EntryRow {post} /></li>
          {/each}
        </ul>
        <a href={home.archiveUrl} class="survey-link survey-more cairn-focus-ring">
          All news<span aria-hidden="true">&nbsp;&rarr;</span>
        </a>
      </section>
    {/if}
    {@html home.after}
  {:else}
    {@html data.html}
  {/if}
  {#if related.length}
    <!-- The resolved related-post edges, each a link to its target permalink. -->
    <nav class="related" aria-label="Related posts" data-testid="post-related">
      <h2 class="survey-label eyebrow-case">Related posts</h2>
      <ul role="list">
        {#each related as ref (ref.concept + '/' + ref.id)}
          <li>
            <span class="survey-mark" aria-hidden="true"></span>
            <a href={ref.permalink} class="cairn-focus-ring">{ref.title}</a>
          </li>
        {/each}
      </ul>
    </nav>
  {/if}
</article>

<style>
  /* An article ends closer to the footer than a list page does, so it gives back most of the
     column's bottom padding. */
  .article {
    margin-bottom: calc(var(--spacing-xs) - var(--spacing-xl));
  }

  .hero {
    margin-top: 0;
  }
  .hero img {
    border: var(--border) solid var(--color-base-300);
  }

  .meta {
    margin: 0.5rem 0 1.25rem;
    font-family: var(--font-body);
    font-size: var(--text-step--1);
    color: var(--color-muted);
    font-variant-numeric: tabular-nums;
  }

  /* Both lists open on the section rule, as the home page's sections do. */
  .news,
  .related {
    --flow-space: 2.125rem;
    border-top: var(--border) var(--survey-rule-style) var(--survey-rule-ink);
    font-family: var(--font-body);
  }
  .news ul,
  .related ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .news li {
    margin: 0;
  }
  .news {
    margin-bottom: 2.125rem;
    padding-top: 1.375rem;
  }
  .news :global(.survey-more) {
    margin-top: 0.5rem;
  }

  .related {
    padding-top: 1rem;
  }
  .related h2 {
    margin-bottom: 0.5rem;
  }
  .related ul {
    font-family: var(--font-display);
    font-size: var(--text-step-1);
  }
  .related li {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
    margin: 0;
  }
  .related li + li {
    margin-top: 0.25rem;
  }
  /* An empty box sits on the baseline, and the offset lifts it to the middle of the letters. */
  .related .survey-mark {
    position: relative;
    top: -0.125rem;
    width: 0.5rem;
    height: 0.4375rem;
  }
  .related a {
    min-width: 0;
    color: inherit;
    text-decoration: none;
  }
  .related a:hover {
    color: var(--color-primary);
  }

  @media (min-width: 48rem) {
    .article {
      padding-top: var(--spacing-xs);
    }
    .meta {
      margin: 0.625rem 0 1.625rem;
    }
  }
</style>
