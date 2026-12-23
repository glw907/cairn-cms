<!-- @component
Survey's archive view: one page of the archive, as the same list the home page carries under its
lead. Its label is the page's heading. Beside a site's `home` page the archive starts here at page
one, with no Newer link. Without one, page two's Newer link goes to `/`, the archive's front.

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
  import ArchiveIndex from './ArchiveIndex.svelte';
  import ThemeEntryRow from './EntryRow.svelte';

  interface Props {
    /** The archive page's data, as `archivePageLoad` (`/stock/archive-page`) returns it. */
    data: ArchivePageData;
    /** Parts that replace the theme's own; a part left out keeps the theme's. */
    parts?: { EntryRow?: Component<{ post: ContentSummary }> };
  }

  let { data, parts = {} }: Props = $props();

  const EntryRow = $derived(parts.EntryRow ?? ThemeEntryRow);
</script>

<svelte:head>
  <title>Archive, page {data.archive.page} · {page.data.siteName ?? 'Site'}</title>
  <!-- Page one exists only beside a home page, as the archive's front, so it is indexed. -->
  {#if data.archive.page > 1}
    <meta name="robots" content="noindex" />
  {/if}
</svelte:head>

<div class="archive">
  <ArchiveIndex archive={data.archive} home={data.home} {EntryRow} label="h1" />
</div>

<style>
  .archive {
    padding-top: var(--spacing-xs);
  }
</style>
