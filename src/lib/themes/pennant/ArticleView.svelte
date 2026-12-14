<!-- @component
Pennant's article view: the hero image, the title and meta line, the rendered body, and the
related-posts nav, read at the measure. The site's entry route and its preview route both render
this one component, so the two surfaces cannot drift apart: the same markup, the same styling, the
same data shape. With `home`, a preview of the site's `home` page, it renders the theme's `Home`
view over the same data instead, so the preview reads as `/` does.

No photo carries a caption or a name: the hero renders the image and its alt text only, whatever
caption the frontmatter holds. Club pages show members, often children, and a printed name beside a
photo is the pairing safeguarding practice asks a club to avoid.

The `preview` flag is the one behavior difference the public and preview callers need: on preview,
this component emits no `<link rel="canonical">`, no `og:url`, and no raw-markdown `.md` twin link,
since the entry's eventual public permalink is not yet live (or, on the ended page, already
superseded). The public route also passes `titleTemplate` (the site's `<page> · <siteName>`
convention); the preview route leaves it unset, so a minted preview's `<title>` stays the entry's
bare title. Everything else renders identically on both.

Every import below names a path the package publishes, so a site that copies this view to change
it rewrites each one to `@glw907/cairn-cms/...` and nothing else.
@beta
-->
<script lang="ts">
  import type { Component } from 'svelte';
  import type { HomeData } from '../../stock/home.js';
  import type { ContentSummary, EntryData, EntryRef } from '../../delivery/index.js';
  import { CairnHead } from '../../public/index.js';
  import { formatDate } from '../../stock/date.js';
  import { heroOf } from './hero.js';
  import Home from './Home.svelte';

  interface Props {
    /**
     * The composed entry data, plus the reference edges `@glw907/cairn-cms/stock/entry-data` adds.
     * Every route assigns the same shape. The raw `image` value is checked at runtime by `heroOf`.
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
    /** Present on a preview of the home page: renders the theme's `Home` view over this data. */
    home?: HomeData;
    /** Parts that replace the theme's own, handed to `Home`; a part left out keeps the theme's. */
    parts?: { EntryRow?: Component<{ post: ContentSummary }> };
  }

  let { data, preview = false, titleTemplate, home, parts = {} }: Props = $props();

  // loadPreview already strips canonical/og:url/jsonLd.url from data.seo, so this filter is a no-op
  // against that caller. It stays so this component's contract does not depend on the caller.
  const seo = $derived(
    preview
      ? {
          ...data.seo,
          meta: data.seo.meta.filter((m) => m.property !== 'og:url'),
          links: data.seo.links.filter((l) => l.rel !== 'canonical'),
        }
      : data.seo,
  );

  // The resolved author edge: a single reference projects to one EntryRef. Undefined when unset.
  const author = $derived(data.references.author as EntryRef | undefined);
  // The resolved related edges: an array(reference) projects to a list, rendered as links.
  const related = $derived((data.references.related as EntryRef[] | undefined) ?? []);

  const hero = $derived(heroOf(data));

  /**
   * The entry's raw-markdown twin, `undefined` for a `noindex` entry and on preview. Read off the
   * rendered robots meta tag so this agrees with whatever the head decided.
   */
  const markdownUrl = $derived(
    preview || data.seo.meta.some((m) => m.name === 'robots' && m.content.includes('noindex'))
      ? undefined
      : data.canonicalUrl + '.md',
  );
</script>

{#if home}
  <Home data={{ ...data, seo, home }} {parts} {titleTemplate} />
{:else}
  <CairnHead {seo} {markdownUrl} {titleTemplate} />

  <!-- The reading surface. `.prose` caps the column at the measure and binds every element to the
       theme tokens (prose.css, @import-ed into theme.css). -->
  <article class="prose">
    {#if hero}
      <figure class="hero">
        <img src={hero.url} alt={hero.alt} />
      </figure>
    {/if}
    <h1>{data.entry.title}</h1>
    {#if data.entry.date || author}
      <p class="meta">
        {#if data.entry.date}
          <time datetime={data.entry.date}>{formatDate(data.entry.date)}</time>
        {/if}
        {#if data.entry.date && author}
          <span aria-hidden="true"> &middot; </span>
        {/if}
        {#if author}
          <span data-testid="post-author">By <a href={author.permalink}>{author.title}</a></span>
        {/if}
      </p>
    {/if}
    {@html data.html}
    {#if related.length}
      <nav class="related" aria-label="Related posts" data-testid="post-related">
        <h2>Related posts</h2>
        <ul>
          {#each related as ref (ref.concept + '/' + ref.id)}
            <li><a href={ref.permalink}>{ref.title}</a></li>
          {/each}
        </ul>
      </nav>
    {/if}
  </article>
{/if}

<style>
  /* The article's one meta line, in the archive rows' date register so the two read as one
     vocabulary. `.prose > h1 + *` (prose.css) already spaces it below the title. */
  .meta {
    font-size: var(--text-step--1);
    color: var(--color-muted);
    font-variant-numeric: tabular-nums;
  }
  .meta a {
    color: var(--color-primary);
    text-decoration: none;
  }
  .meta a:hover {
    text-decoration: underline;
  }
  .meta a:focus-visible {
    outline: var(--cairn-focus-ring-outline);
    outline-offset: var(--cairn-focus-ring-offset);
    border-radius: var(--cairn-focus-ring-radius);
  }
</style>
