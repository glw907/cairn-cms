<!-- @component
Survey's error view: the page a site's root `+error.svelte` draws, a 404 above all. A request for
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
  <!-- A space between links, as a hand-written list of links renders. -->
  {#each sheets as href, i (i)}{i > 0 ? ' ' : ''}<link rel="stylesheet" {href} />{/each}
  <title>{page.status} · {page.data.siteName ?? 'Site'}</title>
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
    <div class="error">
      <svg class="contours" viewBox="0 0 220 60" aria-hidden="true">
        <path d="M0 50c40-18 70-6 110-20s70-18 110-6" />
        <path d="M0 40c40-18 70-6 110-20s70-18 110-6" />
        <path d="M20 28c34-14 60-4 90-14s60-12 90-4" />
      </svg>
      <h1><span class="survey-mark" aria-hidden="true"></span>{page.status}</h1>
      <p>
        {page.status === 404
          ? 'This page doesn’t exist. It may have moved, or the link took a wrong turn.'
          : (page.error?.message ?? 'Something went wrong.')}
      </p>
      <a href="/" class="home cairn-focus-ring">Return to homepage</a>
    </div>
  </main>

  <SiteFooter />
</div>

<style>
  /* The skip-link target is focused programmatically, never tabbed to, so it shows no focus ring. */
  main:focus {
    outline: none;
  }

  .error {
    padding: var(--spacing-xs) 0;
    text-align: center;
  }
  /* The lines are a map mark, so the map-detail option hides them with the triangles. */
  .contours {
    display: var(--survey-mark-display);
    width: 13.75rem;
    height: 3.75rem;
    margin-bottom: 0.625rem;
    vertical-align: top;
  }
  .contours path {
    fill: none;
    stroke: var(--survey-contour);
    stroke-opacity: 0.5;
  }
  h1 {
    margin: 0 0 0.375rem;
    font-family: var(--font-display);
    font-size: 3.5rem;
    font-weight: var(--font-weight-heading);
    line-height: 1;
  }
  .survey-mark {
    width: 1.125rem;
    height: 1rem;
    margin-right: 0.75rem;
    vertical-align: 0.3em;
  }
  p {
    max-width: 30rem;
    margin: 0 auto 1.375rem;
    overflow-wrap: break-word;
    font-family: var(--font-display);
    font-size: var(--text-step-1);
    line-height: 1.52;
    color: var(--color-muted);
  }
  /* The button draws 36px tall, and the pseudo-element grows its target to 44px. */
  .home {
    position: relative;
    display: inline-flex;
    align-items: center;
    min-height: 2.25rem;
    padding: 0 1rem;
    border-radius: var(--radius-field);
    background: var(--color-primary);
    font-size: var(--text-step--1);
    font-weight: 600;
    color: var(--color-primary-content);
    text-decoration: none;
    transition: background-color 0.15s;
  }
  .home::after {
    content: '';
    position: absolute;
    inset: -0.25rem 0;
  }
  .home:hover {
    background: color-mix(in oklab, var(--color-primary) 88%, var(--color-base-content));
  }

  @media (min-width: 48rem) {
    .error {
      padding-top: 2.25rem;
    }
    h1 {
      font-size: 4.5rem;
    }
  }
  /* Forced colors drop the fill, so the button keeps its shape by an edge. */
  @media (forced-colors: active) {
    .home {
      border: var(--border) solid;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .home {
      transition: none;
    }
  }
</style>
