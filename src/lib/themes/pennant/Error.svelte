<!-- @component
Pennant's error view: the page a site's root `+error.svelte` draws, a 404 above all. A request for
an unmatched path matches no route when every `(site)` page prerenders, so the `(site)` layout never
runs and this view draws the chrome itself: the sheets it is handed, the site header and footer, and
the status with a way home.

The view links the sheets it is handed and imports none; the error route passes the hrefs its `?url`
imports resolve, in cascade order. The header and footer are the theme's own parts unless `parts`
names others.
@beta
-->
<script lang="ts">
  import type { Component } from 'svelte';
  import { page } from '$app/state';
  import ThemeHeader from './SiteHeader.svelte';
  import ThemeFooter from './SiteFooter.svelte';

  interface Props {
    /** The stylesheet hrefs to link, in cascade order: the theme's sheets, then the site's. */
    sheets: readonly string[];
    /** Chrome parts that replace the theme's own; a part left out keeps the theme's. */
    parts?: { SiteHeader?: Component; SiteFooter?: Component };
  }

  let { sheets, parts = {} }: Props = $props();

  const SiteHeader = $derived(parts.SiteHeader ?? ThemeHeader);
  const SiteFooter = $derived(parts.SiteFooter ?? ThemeFooter);
</script>

<svelte:head>
  <!-- A space between links keeps the head the bytes a hand-written list of links renders. -->
  {#each sheets as href, i (i)}{i > 0 ? ' ' : ''}<link rel="stylesheet" {href} />{/each}
  <title>{page.status} · {page.data.siteName ?? 'Site'}</title>
</svelte:head>

<div class="cairn-site-shell site-shell bg-base-100 font-body text-base-content">
  <SiteHeader />

  <main id="main" class="cairn-band cairn-site-main text-center">
    <div class="site-main">
      <div class="mx-auto max-w-measure px-m">
        <h1 class="text-step-5 font-bold text-base-content">{page.status}</h1>
        <p class="mt-s text-step-1 text-muted">
          {page.status === 404
            ? 'This page doesn’t exist. It may have moved, or the link took a wrong turn.'
            : (page.error?.message ?? 'Something went wrong.')}
        </p>
        <a
          href="/"
          class="mt-m inline-flex h-11 items-center justify-center rounded-field bg-primary px-5 text-step--1 font-bold text-primary-content no-underline hover:opacity-90"
        >
          Return to homepage
        </a>
      </div>
    </div>
  </main>

  <SiteFooter />
</div>
