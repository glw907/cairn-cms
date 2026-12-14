<!-- @component
Pennant's error view: the page a site's root `+error.svelte` draws, a 404 above all. A request for
an unmatched path matches no route when every `(site)` page prerenders, so the `(site)` layout never
runs and this view draws the chrome itself: the sheets it is handed, the site header and footer, and
the page in the layout's reading column.

The 404 names the problem in plain words, with no status code, says how to check a typed or pasted
address, and offers the home page. A server error asks the visitor to try again later and never shows
the error's message, which is SvelteKit's own wording there. Any other status shows the message the
site threw, or says the page can't be shown when the site threw none and SvelteKit filled in its
default `Error: <status>`.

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

  const notFound = $derived(page.status === 404);
  const heading = $derived(notFound ? 'Page not found' : 'Something went wrong');
  const detail = $derived.by(() => {
    if (page.status >= 500) return 'Try again later.';
    const thrown = page.error?.message;
    return thrown && thrown !== `Error: ${page.status}` ? thrown : 'This page can’t be shown.';
  });
  const title = $derived(page.data.siteName ? `${heading} · ${page.data.siteName}` : heading);
</script>

<svelte:head>
  <!-- A space between links, as a hand-written list of links renders. -->
  {#each sheets as href, i (i)}{i > 0 ? ' ' : ''}<link rel="stylesheet" {href} />{/each}
  <title>{title}</title>
</svelte:head>

<div class="cairn-site-shell site-shell bg-base-100 font-body text-base-content">
  <!-- The skip link relies on `focus:absolute` sorting after `focus:not-sr-only` in the generated
       CSS, so the focused link is positioned, not left as `sr-only`'s static box. -->
  <a
    href="#main"
    class="skip-link sr-only z-50 rounded-field bg-primary font-semibold text-primary-content no-underline focus:not-sr-only focus:absolute focus:top-s focus:left-s focus:px-xs focus:py-2xs"
  >
    Skip to content
  </a>

  <SiteHeader />

  <!-- `tabindex="-1"` makes the skip-link target programmatically focusable, so activating "Skip to
       content" moves keyboard focus here, not only the scroll position (WCAG 2.4.1). -->
  <main id="main" tabindex="-1" class="cairn-site-main site-main">
    <div class="pennant-error">
      <h1 class="pennant-error__title">{heading}</h1>
      {#if notFound}
        <p>If you typed the web address, check that it’s correct.</p>
        <p>If you pasted the web address, check that you copied all of it.</p>
        <p>If you selected a link, the page might have moved or been removed.</p>
      {:else}
        <p>{detail}</p>
      {/if}
      <div class="pennant-error__actions">
        <a href="/" class="pennant-button pennant-button--filled">Go to the home page</a>
      </div>
    </div>
  </main>

  <SiteFooter />
</div>

<style>
  /* The skip-link target is focused programmatically, never tabbed to, so it shows no focus ring. */
  main:focus {
    outline: none;
  }
</style>
