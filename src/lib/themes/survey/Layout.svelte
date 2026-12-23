<!-- @component
Survey's layout view: the public chrome every page under a site's `(site)` route group sits in. A
skip link, the site header, the page in `<main>`, and the site footer, in a flex column at least the
viewport tall (`cairn-site-shell`), whose `<main>` grows to fill it (`cairn-site-main`), so a short
page still pushes the footer to the viewport bottom.

The view links the sheets it is handed and imports none, so the site's Tailwind entry stays the one
sheet entry: the layout route passes the hrefs its `?url` imports resolve, in cascade order. The
header and footer are the theme's own parts unless `parts` names others.

Navigation carries a root cross-fade view transition and a scroll-reset guard, each a no-op under
its failure condition; the comments above `onNavigate` and `beforeNavigate` say when. A site's
`/admin` sits outside the group, so this chrome never wraps it.
@beta
-->
<script lang="ts">
  import type { Component, Snippet } from 'svelte';
  import { afterNavigate, beforeNavigate, onNavigate } from '$app/navigation';
  import ThemeHeader from './SiteHeader.svelte';
  import ThemeFooter from './SiteFooter.svelte';

  interface Props {
    /** The stylesheet hrefs to link, in cascade order: the theme's sheets, then the site's. */
    sheets: readonly string[];
    /** Chrome parts that replace the theme's own; a part left out keeps the theme's. */
    parts?: { SiteHeader?: Component; SiteFooter?: Component };
    /** The page. */
    children: Snippet;
  }

  let { sheets, parts = {}, children }: Props = $props();

  const SiteHeader = $derived(parts.SiteHeader ?? ThemeHeader);
  const SiteFooter = $derived(parts.SiteFooter ?? ThemeFooter);

  // SvelteKit's documented View Transitions recipe: a plain root cross-fade (the theme sheet's
  // `::view-transition-old/new(root)` rule) on every internal navigation, a no-op where the browser
  // has no `document.startViewTransition`, and skipped under `prefers-reduced-motion` (the CSS rule's
  // media query is a second, independent guard).
  onNavigate((navigation) => {
    if (!document.startViewTransition) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    return new Promise((resolve) => {
      document.startViewTransition(async () => {
        resolve();
        await navigation.complete;
      });
    });
  });

  // Brackets SvelteKit's post-navigation scroll reset with `cairn-router-scrolling` (the site
  // sheet's comment on the class has the reasoning). The router scrolls before `afterNavigate`'s callbacks
  // run, so the class is present for that scroll and gone for a reader's later in-page jump. A
  // navigation cancelled before it commits never reaches `afterNavigate`, and its rejected
  // `navigation.complete` removes the class instead.
  // Leaving the site does neither, and the browser may restore this page as it was, so that keeps clear
  // of the class.
  beforeNavigate((navigation) => {
    if (navigation.willUnload) return;
    document.documentElement.classList.add('cairn-router-scrolling');
    navigation.complete.catch(() => {
      document.documentElement.classList.remove('cairn-router-scrolling');
    });
  });
  afterNavigate(() => {
    document.documentElement.classList.remove('cairn-router-scrolling');
  });
</script>

<svelte:head>
  <!-- A space between links, as a hand-written list of links renders. -->
  {#each sheets as href, i (i)}{i > 0 ? ' ' : ''}<link rel="stylesheet" {href} />{/each}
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
    {@render children()}
  </main>

  <SiteFooter />
</div>

<style>
  /* The skip-link target is focused programmatically, never tabbed to, so it shows no focus ring.
     Real controls keep their `:focus-visible` rings. */
  main:focus {
    outline: none;
  }
</style>
