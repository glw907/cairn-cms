<!-- @component
Pennant's home view: the club's front page in the wide container. A hero opens it, with a title, a
lede, up to two buttons from `page.data.actions`, and an image, or the crest on a color-1 ground when
there is none. A news list of the newest posts follows it.

When the site has a page whose id is `home`, the data is that page. A banner is lifted off the start
of `home.before` (by `splitHomeBanner`) and set above the hero. The hero takes the page's title, its
frontmatter description, and its image, then the rest of `home.before`, the news list with a link to
`archiveUrl`, and `home.after` follow. Without a `home` page the data is archive page one: the hero
takes the site's name and description over the crest, and the news list holds the lead and the
page's entries, with a link to page two when there is one. An empty list renders no news section.

No photo carries a caption or a name: the hero renders the image and its alt text only, whatever
caption the frontmatter holds. Club pages show members, often children, and a printed name beside a
photo is the pairing safeguarding practice asks a club to avoid.

A site's home route renders this view as its whole page, over the data `load` (`/stock/home`)
returns, and the theme's `ArticleView` renders it for a preview of the `home` page. Each news row is
the theme's `EntryRow` unless `parts` names another. Every import below names a path the package
publishes, so a site that copies this view to change it rewrites each one to `@glw907/cairn-cms/...`
and nothing else.
@beta
-->
<script lang="ts">
  import type { Component } from 'svelte';
  import { page } from '$app/state';
  import type { ContentSummary } from '../../delivery/index.js';
  import { CairnHead } from '../../public/index.js';
  import type { HomeLoadData } from '../../stock/home.js';
  import type { LayoutData } from '../../stock/layout.js';
  import { isAdminHref } from './admin-link.js';
  import Crest from './Crest.svelte';
  import ThemeEntryRow from './EntryRow.svelte';
  import { heroOf } from './hero.js';
  import { splitHomeBanner } from './home-split.js';

  /** One menu node, as the root layout's data carries it. */
  type NavNode = LayoutData['nav'][number];

  interface Props {
    /** The home route's data, as `load` (`/stock/home`) returns it: the `home` page, or archive page one. */
    data: HomeLoadData;
    /** Parts that replace the theme's own; a part left out keeps the theme's. */
    parts?: { EntryRow?: Component<{ post: ContentSummary }> };
    /** Forwarded to `CairnHead`'s `titleTemplate`, which wraps the head's title in the caller's convention. */
    titleTemplate?: (title: string) => string;
  }

  let { data, parts = {}, titleTemplate }: Props = $props();

  const EntryRow = $derived(parts.EntryRow ?? ThemeEntryRow);

  // Per-instance ids, so the hero and news headings never collide with a rehype-slug id from an
  // editor heading.
  const uid = $props.id();
  const heroId = `${uid}-hero`;
  const newsId = `${uid}-news`;

  const siteName = $derived<string>(page.data.siteName ?? '');

  // The parts the markup sets, from either shape of the data.
  const front = $derived.by(() => {
    if ('home' in data) {
      const value: unknown =
        'description' in data.entry.frontmatter ? data.entry.frontmatter.description : undefined;
      const split = splitHomeBanner(data.home.before);
      return {
        title: data.entry.title,
        lede: typeof value === 'string' && value.trim() !== '' ? value : undefined,
        hero: heroOf(data),
        banner: split.banner,
        before: split.rest,
        after: data.home.after,
        posts: data.home.posts,
        moreUrl: data.home.archiveUrl,
        moreLabel: 'All news',
      };
    }
    const entries = data.archive.years.flatMap((group) => group.entries);
    // The head's title is the site's name too, so the heading is never empty when the layout's
    // data carries none.
    return {
      title: siteName || data.seo.title,
      lede: data.description.trim() !== '' ? data.description : undefined,
      hero: undefined,
      banner: '',
      before: '',
      after: '',
      posts: data.featured ? [data.featured, ...entries] : entries,
      moreUrl: data.archive.totalPages > 1 ? '/archive/2' : undefined,
      moreLabel: 'Older news',
    };
  });

  // The site's `menus.actions`, from the root layout. The hero shows the first two linked ones.
  const actions = $derived(
    (page.data.actions ?? [])
      .filter((node: NavNode): node is NavNode & { url: string } => typeof node.url === 'string')
      .slice(0, 2),
  );
</script>

<CairnHead seo={data.seo} {titleTemplate} />

<div class="pennant-home">
  {#if front.banner}
    <div class="pennant-home__banner">{@html front.banner}</div>
  {/if}
  <div class="pennant-home__wrap">
    <section class="pennant-hero" aria-labelledby={heroId}>
      <div class="pennant-hero__text">
        <h1 id={heroId} class="pennant-hero__title">{front.title}</h1>
        {#if front.lede}
          <p class="pennant-hero__lede">{front.lede}</p>
        {/if}
        {#if actions.length}
          <div class="pennant-hero__actions">
            {#each actions as action, i}
              <a
                href={action.url}
                rel={isAdminHref(action.url) ? 'external' : undefined}
                class="pennant-button"
                class:pennant-button--filled={i === 0}
                class:pennant-button--quiet={i > 0}>{action.label}</a
              >
            {/each}
          </div>
        {/if}
      </div>
      {#if front.hero}
        <div class="pennant-hero__media">
          <img src={front.hero.url} alt={front.hero.alt} />
        </div>
      {:else}
        <div class="pennant-hero__media pennant-hero__media--crest">
          <Crest siteName={siteName || front.title} />
        </div>
      {/if}
    </section>
    <div class="prose pennant-home__body">
      {@html front.before}
      {#if front.posts.length}
        <section class="news" aria-labelledby={newsId}>
          <div class="news__head">
            <h2 id={newsId}>Latest news</h2>
            {#if front.moreUrl}
              <a href={front.moreUrl}>{front.moreLabel}</a>
            {/if}
          </div>
          <ul class="news__list" role="list">
            {#each front.posts as post (post.id)}
              <li><EntryRow {post} /></li>
            {/each}
          </ul>
        </section>
      {/if}
      {@html front.after}
    </div>
  </div>
</div>

<style>
  /* The news rows are a list for assistive tech only: no bullets, indent, or prose list spacing.
     The rule above the first row closes the section head; each row draws its own rule below. */
  .news__list {
    list-style: none;
    margin: 0;
    padding: 0;
    border-top: var(--border) solid var(--color-card-border);
  }
  .news__list > li {
    margin: 0;
    padding: 0;
  }
</style>
