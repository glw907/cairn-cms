<!-- @component
Pennant's archive view: a deeper archive page, the year-grouped continuation of the home page's index
past its first page. It carries no lead and no tag filter, since both belong to the front page: the
newest-entry spotlight, and a narrowing control scoped to the entries visible on the page in view.
Beside a site's `home` page the archive starts here at page one, with no Newer link; without one,
page two's Newer link goes to `/`, the archive's front.

A site's `/archive/[page]` route renders this view as its whole page, over the data
`archivePageLoad` (`/stock/archive-page`) returns. Each row is the theme's `EntryRow` unless `parts`
names another. Every import below names a path the package publishes, so a site that copies this
view to change it rewrites each one to `@glw907/cairn-cms/...` and nothing else.
@beta
-->
<script lang="ts">
  import type { Component } from 'svelte';
  import { page } from '$app/state';
  import type { ContentSummary } from '../../delivery/index.js';
  import type { ArchivePageData } from '../../stock/archive-page.js';
  import ThemeEntryRow from './EntryRow.svelte';

  interface Props {
    /** The archive page's data, as `archivePageLoad` (`/stock/archive-page`) returns it. */
    data: ArchivePageData;
    /** Parts that replace the theme's own; a part left out keeps the theme's. */
    parts?: { EntryRow?: Component<{ post: ContentSummary }> };
  }

  let { data, parts = {} }: Props = $props();

  const EntryRow = $derived(parts.EntryRow ?? ThemeEntryRow);

  const visibleCount = $derived(data.archive.years.flatMap((group) => group.entries).length);
</script>

<svelte:head>
  <title>Archive, page {data.archive.page} · {page.data.siteName}</title>
  <!-- Page one exists only beside a home page, as the archive's front, so it is indexed. -->
  {#if data.archive.page > 1}
    <meta name="robots" content="noindex" />
  {/if}
</svelte:head>

<section class="listing" aria-label="Writing">
  <div class="index">
    <div class="index__head">
      <h1 class="m-0 text-step--1 font-semibold eyebrow-case tracking-eyebrow text-muted">
        Archive
      </h1>
      <span class="index__count">
        {visibleCount}
        {visibleCount === 1 ? 'entry' : 'entries'}
      </span>
    </div>

    {#each data.archive.years as group, i (group.year)}
      <h2 class="index__year" class:index__year--first={i === 0}>{group.year}</h2>
      {#each group.entries as post (post.id)}
        <EntryRow {post} />
      {/each}
    {/each}
  </div>

  <nav class="pagination" aria-label="Archive pages">
    {#if data.archive.page > 1}
      <a
        href={data.archive.page - 1 === 1 && !data.home ? '/' : `/archive/${data.archive.page - 1}`}
        class="pagination__link cairn-focus-ring"
      >
        <span aria-hidden="true">&larr; </span>Newer
      </a>
    {/if}
    <span class="pagination__status">Page {data.archive.page} of {data.archive.totalPages}</span>
    {#if data.archive.page < data.archive.totalPages}
      <a href={`/archive/${data.archive.page + 1}`} class="pagination__link cairn-focus-ring">
        Older<span aria-hidden="true"> &rarr;</span>
      </a>
    {/if}
  </nav>
</section>

<style>
  .listing {
    border-top: var(--border) solid var(--color-base-300);
    padding-top: var(--spacing-s);
    margin-bottom: var(--spacing-2xl);
  }

  .index__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: var(--spacing-xs);
  }
  .index__count {
    font-size: var(--text-step--1);
    color: var(--color-muted);
    font-variant-numeric: tabular-nums;
  }

  .index__year {
    margin: var(--spacing-l) 0 var(--spacing-xs);
    padding-top: var(--spacing-m);
    border-top: var(--border) solid var(--color-base-300);
    font-family: var(--font-display);
    font-weight: var(--font-weight-heading);
    text-transform: var(--cairn-heading-case);
    font-size: var(--text-step-2);
    line-height: var(--leading-tight);
    letter-spacing: var(--tracking-tight);
    color: var(--color-base-content);
  }
  .index__year--first {
    margin-top: 0;
    padding-top: 0;
    border-top: 0;
  }

  .pagination {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--spacing-m);
    margin-top: var(--spacing-l);
    padding-top: var(--spacing-m);
    border-top: var(--border) solid var(--color-base-300);
  }
  .pagination__link {
    display: inline-flex;
    min-height: 2.75rem;
    align-items: center;
    font-weight: 600;
    color: var(--color-primary);
    text-decoration: none;
    border-radius: var(--cairn-focus-ring-radius);
  }
  .pagination__link:hover {
    text-decoration: underline;
  }
  .pagination__status {
    font-size: var(--text-step--1);
    color: var(--color-muted);
    font-variant-numeric: tabular-nums;
  }
</style>
