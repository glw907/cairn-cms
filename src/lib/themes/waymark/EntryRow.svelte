<!-- @component
Waymark's archive row: a post's date, title, and excerpt in the two-column grid the home page's
index and the deeper `/archive/[page]` route both render, so the row's markup and its `.site-entry*`
styles live in one place. An undated post drops the date column and reads as a single column
(`.site-entry--undated`); below the 34rem breakpoint the date stacks above the title in one column
regardless. `data-cairn-post` is the stable hook tests and pages key off, since the class names are
this component's concern.
@beta
-->
<script lang="ts">
  import type { ContentSummary } from '../../delivery/index.js';
  import { formatDate } from '../../stock/date.js';

  interface Props {
    /** The archive entry this row renders: its date, title, permalink, and optional excerpt. */
    post: ContentSummary;
  }

  let { post }: Props = $props();
</script>

<article class="site-entry" class:site-entry--undated={!post.date} data-cairn-post>
  {#if post.date}
    <div class="site-entry__date">{formatDate(post.date)}</div>
  {/if}
  <div>
    <h3 class="site-entry__title">
      <a href={post.permalink} class="cairn-focus-ring">{post.title}</a>
    </h3>
    {#if post.summaryFields.description}
      <p class="site-entry__excerpt">{post.summaryFields.description}</p>
    {/if}
  </div>
</article>

<style>
  .site-entry {
    display: grid;
    grid-template-columns: 7.5rem 1fr;
    gap: var(--spacing-m);
    align-items: start;
    padding: var(--spacing-m) 0;
    border-bottom: var(--border) solid var(--color-card-border);
  }
  /* An undated post drops the date column and reads as a single column. */
  .site-entry--undated {
    grid-template-columns: 1fr;
  }

  .site-entry__date {
    padding-top: 0.5rem;
    font-size: var(--text-step--1);
    color: var(--color-muted);
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.01em;
  }

  .site-entry__title {
    margin: 0 0 0.35rem;
    font-family: var(--font-display);
    font-weight: var(--font-weight-heading);
    text-transform: var(--cairn-heading-case);
    font-size: var(--text-step-2);
    line-height: var(--leading-snug);
    letter-spacing: var(--tracking-tight);
  }
  .site-entry__title a {
    color: inherit;
    text-decoration: none;
    border-radius: var(--cairn-focus-ring-radius);
  }
  .site-entry__title a:hover {
    color: var(--color-primary);
  }

  .site-entry__excerpt {
    margin: 0;
    font-size: var(--text-step-0);
    line-height: var(--leading-snug);
    color: var(--color-muted);
  }

  /* Below the narrow breakpoint the date stacks above the title in one column. */
  @media (max-width: 34rem) {
    .site-entry {
      grid-template-columns: 1fr;
      gap: 0.4rem;
    }
    .site-entry__date {
      padding-top: 0;
    }
  }
</style>
