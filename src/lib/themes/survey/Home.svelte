<!-- @component
Survey's home view: the site's description as the headline, the newest post set apart as the lead,
then the archive's first page, left out while no other post exists. An empty description opens on the site's name, and one over 80
characters is set smaller, across the whole column. Choosing a tag in the archive's filter hides
the lead and lists every match, the newest post included.

When the site has a page whose id is `home`, the data is that page instead, and `ArticleView` renders
it with the newest posts under the site's name as its `<title>`. None of the markup below renders
then.

A site's home route renders this view as its whole page, over the data `load` (`/stock/home`)
returns. It renders the package's `ArticleView`, never a site's own copy, so a site that changes
that view changes this one too by copying it. Each row is the theme's `EntryRow` unless `parts`
names another, and the parts reach `ArticleView` on a site with a `home` page. Every import below
names a path the package publishes, so a site that copies this view to change it rewrites each one
to `@glw907/cairn-cms/...` and nothing else.
@beta
-->
<script lang="ts">
  import type { Component } from 'svelte';
  import type { ContentSummary } from '../../delivery/index.js';
  import { CairnHead } from '../../public/index.js';
  import type { HomeLoadData } from '../../stock/home.js';
  import ArchiveIndex from './ArchiveIndex.svelte';
  import ArticleView from './ArticleView.svelte';
  import { formatLongDate } from './date.js';
  import ThemeEntryRow from './EntryRow.svelte';

  interface Props {
    /** The home route's data, as `load` (`/stock/home`) returns it: the `home` page, or archive page one. */
    data: HomeLoadData;
    /** Parts that replace the theme's own; a part left out keeps the theme's. */
    parts?: { EntryRow?: Component<{ post: ContentSummary }> };
  }

  let { data, parts = {} }: Props = $props();

  const EntryRow = $derived(parts.EntryRow ?? ThemeEntryRow);

  // Past this length a headline at full size runs too many lines down the page.
  const HEADLINE_MAX_LENGTH = 80;

  // The archive filter's chosen tag, empty for none.
  let tag = $state('');
</script>

{#if 'home' in data}
  <ArticleView {data} home={data.home} {parts} />
{:else}
  <!-- The head's title is the site's name. -->
  {@const headline = data.description.trim() || data.seo.title}
  {@const lead = tag ? undefined : data.featured}
  <CairnHead seo={data.seo} />

  <h1 class="headline heading-case" class:long={headline.length > HEADLINE_MAX_LENGTH}>
    {headline}
  </h1>

  {#if lead}
    <article class="lead" data-cairn-post>
      <p class="latest survey-label eyebrow-case">Latest</p>
      {#if lead.date}
        <time class="date" datetime={lead.date}>{formatLongDate(lead.date)}</time>
      {/if}
      <h2 class="title heading-case">
        <a href={lead.permalink} class="survey-title-link cairn-focus-ring">{lead.title}</a>
      </h2>
      {#if lead.summaryFields.description}
        <p class="excerpt">{lead.summaryFields.description}</p>
      {/if}
      <a href={lead.permalink} class="survey-link survey-more cairn-focus-ring">
        Read the post<span aria-hidden="true">&nbsp;&rarr;</span>
      </a>
    </article>
  {/if}

  {#if data.archive.years.length > 0}
    <div class="entries">
      <ArchiveIndex
        archive={data.archive}
        lead={data.featured}
        vocabulary={data.vocabulary}
        {EntryRow}
        bind:tag
      />
    </div>
  {/if}
{/if}

<style>
  .headline {
    max-width: 18ch;
    margin: 0;
    padding: var(--spacing-3xs) 0 1.5rem;
    overflow-wrap: break-word;
    font-family: var(--font-display);
    font-size: var(--text-step-4);
    font-weight: var(--font-weight-heading);
    line-height: var(--leading-tight);
  }
  .headline.long {
    max-width: none;
    font-size: var(--text-step-3);
  }

  .lead,
  .entries {
    border-top: var(--border) var(--survey-rule-style) var(--survey-rule-ink);
  }
  .entries {
    padding-top: 1.375rem;
  }
  .lead {
    padding: 1.125rem 0 1.375rem;
  }
  .latest {
    margin-bottom: 0.625rem;
    line-height: var(--leading-snug);
  }
  .date {
    display: block;
    font-size: var(--text-step--1);
    line-height: var(--leading-body);
    color: var(--color-muted);
    font-variant-numeric: tabular-nums;
  }
  .title {
    margin: 0.25rem 0 0.5rem;
    overflow-wrap: break-word;
    font-family: var(--font-display);
    font-size: var(--text-step-3);
    font-weight: var(--font-weight-heading);
    line-height: 1.15;
  }
  .excerpt {
    margin: 0 0 0.75rem;
    font-family: var(--font-display);
    font-size: var(--text-step-0);
    line-height: 1.6;
  }
  /* The negative margins give the target's extra height back to the space above and below it. */
  .lead .survey-more {
    margin-block: calc((1.75rem - 2.75rem) / 2);
  }

  @media (min-width: 48rem) {
    .headline {
      padding: var(--spacing-l) 0 2.25rem;
      font-size: var(--text-step-5);
    }
    .lead {
      padding: 1.375rem 0 1.875rem;
    }
    .date {
      line-height: 1.17;
    }
    .title {
      font-size: var(--text-step-4);
    }
    .lead .survey-more {
      margin-block: calc((1.1875rem - 2.75rem) / 2);
    }
  }
</style>
