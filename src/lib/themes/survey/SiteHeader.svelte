<!-- @component
Survey's public header: a paper band over a hairline, with contour lines running across its right
side as they do in the margin of a quad sheet. It carries the site name behind a benchmark triangle
on the left, and the primary nav and the color-mode toggle on the right. The row caps at
`--container-measure` and shares the reading column's gutter, so the name lines up with the text
below it. The band scrolls with the page.

The site name is `page.data.siteName`, the root layout server load's one composed reading of
`siteConfig.siteName`; this component never imports `siteConfig` itself. `page.data.siteName` is
optional in `App.PageData` (a root load that throws before setting it still type-checks), so the
brand link falls back to an `aria-label` of "Home" rather than shipping with no accessible name.

The nav links come from `page.data.nav`, the site's `menus.primary` (`site.config.yaml`), and only
top-level links with a url render. One link at most is current: the most specific one that covers
the page. The archive's deeper pages continue the home page's list, so the home link covers them
unless another link does. Beside a site's `home` page the archive starts at `/archive/1` instead, and a
link there covers every archive page. `aria-current` is `page` on the page itself and `true` on a page
under it. A link into `/admin` renders `rel="external"` (the shared `isAdminHref` predicate, also
used by `SiteFooter`) so SvelteKit's prerender crawler skips a target that answers every crawl-time
request with a 400 by design.

The nav and the toggle wrap as one group, so a row too narrow for them drops the group under the
name. A name too long for one line breaks inside the row rather than widening the page.

The color-mode toggle sets `data-theme` on `<html>` between `light` and `dark` and persists the
choice to a `cairn-site-theme` cookie (path `/`, a year); the inline script in `app.html` reads that
cookie before first paint so a returning visitor's choice never flashes the system default. With no
stored choice, the page renders in the site's default mode, or, where the site sets none, follows
the OS setting live through the `prefers-color-scheme` block in `tokens/tokens.css`, with no JS: the
toggle is a standing override from the first explicit choice on, never a tri-state control.
@beta
-->
<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/env';
  import {
    colorModeToggle,
    resolveTheme,
    toggleThemeWithTransition,
    type ColorMode,
  } from '../../stock/theme-toggle.js';
  import type { LayoutData } from '../../stock/layout.js';
  import { isAdminHref } from './admin-link.js';

  /** One menu node, as the root layout's data carries it. */
  type NavNode = LayoutData['nav'][number];
  type NavLink = NavNode & { url: string };

  const nav: NavLink[] = $derived(
    (page.data.nav ?? []).filter((item: NavNode): item is NavLink => item.url !== undefined),
  );

  const siteName = $derived(page.data.siteName ?? '');

  /** Whether a path is a page or anything nested under it. */
  const isUnder = (path: string, root: string) => path === root || path.startsWith(`${root}/`);

  /** A path with no trailing slash, the root aside, so `/about/` in a menu matches `/about`. */
  const trimmed = (path: string) => path.replace(/(.)\/+$/, '$1');

  const path = $derived(trimmed(page.url.pathname));

  // The link the archive's pages belong under. The page data's `home` is set beside a site's `home`
  // page, and an error page has no data to tell by.
  const archiveLink = $derived.by(() => {
    if (page.error) return undefined;
    return page.data.home ? '/archive/1' : '/';
  });

  /** Whether a link's page, or the section it opens, holds the page being viewed. */
  function covers(href: string): boolean {
    return isUnder(path, href) || (href === archiveLink && isUnder(path, '/archive'));
  }

  const urls = $derived(nav.map((item) => trimmed(item.url)));

  // The longest covering url is the most specific one, so the home link gives way to a link that
  // names the archive itself. The first of two equal links wins.
  const current = $derived(
    urls.reduce(
      (best, url, i) => (covers(url) && url.length > (urls[best]?.length ?? 0) ? i : best),
      -1,
    ),
  );

  /** The `aria-current` value of the nav link at an index, or undefined when it isn't the current one. */
  function ariaCurrent(i: number): 'page' | 'true' | undefined {
    if (i !== current) return undefined;
    return urls[i] === path ? 'page' : 'true';
  }

  // The icon is correct on first paint even before any explicit choice exists (resolveTheme reads
  // `<html>`'s live data-theme, set by the head script, or the scheme the root renders in). Never
  // called during SSR (`browser` guards every call site), so `document`/`window` are always safe.
  let theme = $state<ColorMode>(browser ? resolveTheme(colorModeToggle) : colorModeToggle.light);

  // With no explicit choice the page follows the system scheme live, so the button follows it too.
  $effect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const follow = () => (theme = resolveTheme(colorModeToggle));
    system.addEventListener('change', follow);
    return () => system.removeEventListener('change', follow);
  });

  /**
   * Flips the explicit theme via the chassis mechanism, which also persists the choice and gates
   * a short cross-fade behind a temporary class (instant under prefers-reduced-motion).
   */
  function toggleTheme() {
    theme = toggleThemeWithTransition(colorModeToggle, theme);
  }
</script>

<header class="site-header">
  <svg class="contours" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
    <path d="M180 58c40-18 70-6 110-20s60-22 110-6" />
    <path d="M180 48c40-18 70-6 110-20s60-22 110-6" />
    <path d="M180 38c40-18 70-6 110-20s60-22 110-6" />
    <path class="wide-only" d="M210 28c30-12 60-4 90-14s50-14 100-4" />
  </svg>

  <div class="row">
    <a href="/" class="brand" aria-label={siteName || 'Home'}>
      <span class="survey-mark" aria-hidden="true"></span>
      <span class="name">{siteName}</span>
    </a>

    <div class="tools">
      {#if nav.length > 0}
        <nav class="links" aria-label="Primary">
          {#each nav as item, i}
            <a
              href={item.url}
              aria-current={ariaCurrent(i)}
              rel={isAdminHref(item.url) ? 'external' : undefined}>{item.label}</a
            >
          {/each}
        </nav>
      {/if}

      <button
        type="button"
        onclick={toggleTheme}
        aria-label={theme === colorModeToggle.dark ? 'Switch to light mode' : 'Switch to dark mode'}
        class="mode-toggle"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {#if theme === colorModeToggle.dark}
            <!-- Sun: shown while dark is active, click to switch to light. -->
            <circle cx="12" cy="12" r="4" />
            <path
              d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"
            />
          {:else}
            <!-- Moon: shown while light is active, click to switch to dark. -->
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
          {/if}
        </svg>
      </button>
    </div>
  </div>
</header>

<style>
  .site-header {
    position: relative;
    border-bottom: var(--border) solid var(--color-base-300);
    background: var(--color-base-100);
  }
  /* The lines stretch with the band while their stroke stays one pixel. */
  .contours {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .contours path {
    fill: none;
    stroke: var(--survey-contour);
    stroke-opacity: var(--survey-contour-opacity);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }
  .wide-only {
    display: none;
  }

  /* Every target in the row is 44px tall, and the block padding brings the band to its height. */
  .row {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    column-gap: var(--spacing-s);
    max-width: var(--container-measure);
    margin-inline: auto;
    padding: var(--spacing-3xs) var(--survey-gutter);
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 0.4375rem;
    min-width: 0;
    min-height: 2.75rem;
    color: var(--color-base-content);
    text-decoration: none;
  }
  /* The letters sit high in their line box, so the offset sets them level with the mark. */
  .name {
    position: relative;
    top: 0.0625rem;
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: var(--text-step-1);
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.01em;
  }
  .tools {
    --tools-gap: 0.875rem;
    display: flex;
    align-items: center;
    min-width: 0;
    gap: var(--tools-gap);
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    min-width: 0;
    column-gap: var(--tools-gap);
    font-size: var(--text-step--1);
  }
  .links a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    color: var(--color-muted);
    text-decoration: none;
    text-underline-offset: 6px;
    transition: color 0.15s;
  }
  .links a:hover,
  .links [aria-current] {
    color: var(--color-base-content);
  }
  .links [aria-current] {
    text-decoration: underline;
    text-decoration-color: var(--survey-contour);
  }

  /* The glyph is 16px inside a 44px target. The negative margins let the target reach into the gap
     and the gutter, so the glyph's own edge sits on the column's edge. */
  .mode-toggle {
    display: inline-grid;
    place-items: center;
    flex: none;
    width: 2.75rem;
    height: 2.75rem;
    margin-inline: -0.875rem;
    color: var(--color-muted);
    cursor: pointer;
    transition: color 0.15s;
  }
  .mode-toggle:hover {
    color: var(--color-base-content);
  }
  .mode-toggle svg {
    width: 1rem;
    height: 1rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
  }
  .site-header :is(a, button):focus-visible {
    outline: var(--cairn-focus-ring-outline);
    outline-offset: var(--cairn-focus-ring-offset);
    border-radius: var(--cairn-focus-ring-radius);
  }
  /* The toggle's target reaches over its neighbors, so its ring sits inside. */
  .site-header .mode-toggle:focus-visible {
    outline-offset: -2px;
  }

  @media (min-width: 48rem) {
    .wide-only {
      display: inline;
    }
    .row {
      padding-block: var(--spacing-2xs);
    }
    .tools {
      --tools-gap: 1.125rem;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .links a,
    .mode-toggle {
      transition: none;
    }
  }
</style>
