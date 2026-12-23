<!-- @component
Survey's archive row: a post's date and title over a dashed contour rule, with no excerpt. The home
page's list, the deeper archive pages, and a `home` page's news list all draw it. The date sits in a
column of its own from 48rem up and stacks above the title below that. An undated post drops the
date column. `data-cairn-post` is the stable hook tests and pages key off, since the class names are
this component's concern.
@beta
-->
<script lang="ts">
  import type { ContentSummary } from '../../delivery/index.js';
  import { formatLongDate } from './date.js';

  interface Props {
    /** The archive entry this row renders: its date, title, and permalink. */
    post: ContentSummary;
  }

  let { post }: Props = $props();
</script>

<article class="row" class:undated={!post.date} data-cairn-post>
  {#if post.date}
    <time class="date" datetime={post.date}>{formatLongDate(post.date)}</time>
  {/if}
  <h3 class="title heading-case">
    <a href={post.permalink} class="cairn-focus-ring">{post.title}</a>
  </h3>
</article>

<style>
  /* The row's rule is fainter than the section rule it derives from: a 70 percent ink reads at 55
     percent here, and the opaque hairline the `trace` map detail sets stays opaque. */
  .row {
    display: grid;
    gap: 0.125rem;
    padding: 0.6875rem 0;
    border-bottom: var(--border) var(--survey-rule-style)
      oklch(from var(--survey-rule-ink) l c h / calc(1.5 * alpha - 0.5));
  }
  .date {
    font-size: var(--text-step--1);
    line-height: 1.17;
    color: var(--color-muted);
    font-variant-numeric: tabular-nums;
  }
  .title {
    min-width: 0;
    margin: 0;
    overflow-wrap: anywhere;
    font-family: var(--font-display);
    font-size: var(--text-step-1);
    font-weight: 400;
    line-height: 1.35;
  }
  .title a {
    color: inherit;
    text-decoration: none;
    border-radius: var(--cairn-focus-ring-radius);
  }
  .title a:hover {
    color: var(--color-primary);
  }

  @media (min-width: 48rem) {
    .row {
      grid-template-columns: 9.5rem 1fr;
      gap: var(--spacing-s);
      align-items: baseline;
    }
    .undated {
      grid-template-columns: 1fr;
    }
  }
</style>
