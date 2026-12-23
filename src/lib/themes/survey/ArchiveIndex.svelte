<!-- @component
Survey's archive list: a label with the count of the page's posts, the `lead` included, the page's entries grouped under their years,
and the pager. The home page sets it under the lead, and each `/archive/[page]` page is this list
alone, so both read the same.

Given a `vocabulary`, the list offers a tag filter once it is long enough to be worth narrowing. The
filter works within the page in view, the `lead` above the list included. While a tag is chosen, the
matching rows drop their year headings and the pager is hidden, since the pages count the whole archive. An archive of one page
draws no pager.
@beta
-->
<script lang="ts">
  import type { Component } from 'svelte';
  import type { ContentSummary } from '../../delivery/index.js';
  import type { ArchivePage } from '../../stock/archive.js';
  import type { HomeArchiveData } from '../../stock/home.js';

  interface Props {
    /** The archive page to list. */
    archive: ArchivePage;
    /** The newest post, where the page sets it apart above the list. The tag filter covers it too. */
    lead?: ContentSummary;
    /** The component that draws each row. */
    EntryRow: Component<{ post: ContentSummary }>;
    /** The label's element: `h1` where the list is the whole page. Default `p`. */
    label?: 'h1' | 'p';
    /** Whether archive page one is at `/archive/1`, as it is beside a `home` page. Default false, for `/`. */
    home?: boolean;
    /** The site's tags, which turn the tag filter on. */
    vocabulary?: HomeArchiveData['vocabulary'];
    /** The chosen tag's value, empty for every entry. */
    tag?: string;
  }

  let {
    archive,
    lead,
    EntryRow,
    label = 'p',
    home = false,
    vocabulary = [],
    tag = $bindable(''),
  }: Props = $props();

  // A list this short or shorter narrows nothing worth the controls.
  const TAG_FILTER_MIN_ENTRIES = 12;

  const entries = $derived(archive.years.flatMap((group) => group.entries));

  // Every post on the page, which is what a tag narrows.
  const posts = $derived(lead ? [lead, ...entries] : entries);

  // Only the tags a post on this page carries, so no button leads to an empty list.
  const inUse = $derived(new Set(posts.flatMap((post) => post.tags ?? [])));
  const tagOptions = $derived(
    entries.length > TAG_FILTER_MIN_ENTRIES
      ? vocabulary.filter((entry) => inUse.has(entry.value))
      : [],
  );

  // Undefined while no tag is chosen.
  const filtered = $derived(tag ? posts.filter((post) => post.tags?.includes(tag)) : undefined);
  const tagLabel = $derived(vocabulary.find((entry) => entry.value === tag)?.label ?? tag);
  const count = $derived((filtered ?? posts).length);

  const newerUrl = $derived(archive.page === 2 && !home ? '/' : `/archive/${archive.page - 1}`);
</script>

<section aria-label="Archive">
  <div class="head">
    <svelte:element this={label} class="survey-label eyebrow-case">Archive</svelte:element>
    <!-- A status, so choosing a tag announces how many matched. -->
    <span class="count" role="status" aria-atomic="true"
      >{count} {count === 1 ? 'entry' : 'entries'}</span
    >
  </div>

  {#if tagOptions.length > 0}
    <div class="tags" role="group" aria-label="Filter by tag">
      {#each [{ value: '', label: 'All' }, ...tagOptions] as option (option.value)}
        <button
          type="button"
          class="cairn-focus-ring"
          aria-pressed={tag === option.value}
          onclick={() => (tag = option.value)}>{option.label}</button
        >
      {/each}
    </div>
  {/if}

  {#if filtered}
    <!-- Stands in for the year headings, so the rows' level still follows from one above. -->
    <h2 class="sr-only">Posts tagged {tagLabel}</h2>
    {#each filtered as post (post.id)}
      <EntryRow {post} />
    {/each}
  {:else}
    {#each archive.years as group (group.year)}
      <h2 class="year heading-case">{group.year}</h2>
      {#each group.entries as post (post.id)}
        <EntryRow {post} />
      {/each}
    {/each}
  {/if}

  {#if !filtered && archive.totalPages > 1}
    <nav class="pager" aria-label="Archive pages">
      {#if archive.page > 1}
        <a href={newerUrl} class="survey-link cairn-focus-ring">
          <span aria-hidden="true">&larr;&nbsp;</span>Newer
        </a>
      {/if}
      <span>Page {archive.page} of {archive.totalPages}</span>
      {#if archive.page < archive.totalPages}
        <a href={`/archive/${archive.page + 1}`} class="survey-link cairn-focus-ring">
          Older<span aria-hidden="true">&nbsp;&rarr;</span>
        </a>
      {:else}
        <!-- Holds the empty end of the line, so the status stays in the middle. -->
        <span></span>
      {/if}
    </nav>
  {/if}
</section>

<style>
  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding-bottom: 0.625rem;
    line-height: 1.17;
    color: var(--color-muted);
  }
  .count {
    font-size: var(--text-step--1);
  }

  /* The year's rule is the section rule's color at full strength. */
  .year {
    margin: 1.125rem 0 0;
    padding-bottom: 0.25rem;
    border-bottom: var(--border) var(--survey-rule-style)
      oklch(from var(--survey-rule-ink) l c h / 1);
    font-family: var(--font-display);
    font-size: var(--text-step-1);
    font-weight: var(--font-weight-heading);
    line-height: 1.52;
    color: var(--survey-year-ink);
  }

  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-2xs);
    padding-block: 0.375rem;
  }
  .tags button {
    min-height: 2.75rem;
    padding: var(--spacing-2xs) var(--spacing-xs);
    border: var(--border) solid var(--color-base-300);
    border-radius: var(--radius-field);
    font-size: var(--text-step--1);
    line-height: 1.2;
    color: var(--color-muted);
    cursor: pointer;
    transition:
      color 0.15s,
      border-color 0.15s,
      background-color 0.15s;
  }
  .tags button:hover {
    border-color: var(--color-primary);
    color: var(--color-base-content);
  }
  .tags button[aria-pressed='true'] {
    border-color: var(--color-primary);
    background: var(--color-primary);
    color: var(--color-primary-content);
  }

  /* Forced colors paint every button alike, so the pressed one takes the system's selection pair. */
  @media (forced-colors: active) {
    .tags button[aria-pressed='true'] {
      forced-color-adjust: none;
      border-color: Highlight;
      background: Highlight;
      color: HighlightText;
    }
    .tags button[aria-pressed='true']:focus-visible {
      outline-color: Highlight;
    }
  }

  /* Each link is a 44px target around one line of text. The small padding and the negative margin
     give the extra height back to the space above and below it. */
  .pager {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: -0.375rem;
    padding-top: 0.5rem;
    font-size: var(--text-step--1);
    color: var(--color-muted);
  }
  .pager > * {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
  }

  @media (prefers-reduced-motion: reduce) {
    .tags button {
      transition: none;
    }
  }
</style>
