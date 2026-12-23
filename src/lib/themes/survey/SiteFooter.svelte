<!-- @component
Survey's public footer, the collar: the narrow strip under a quad sheet, on `base-200` over a
hairline. It carries the site name on the left and the footer links on the right with a middle dot
between them, in the smallest type step. On a phone the two stack. The row shares the header's cap
and gutter, so both line up with the reading column.

The site name is `page.data.siteName`, the same root layout server load's reading `SiteHeader` uses;
this component never imports `siteConfig` itself.

The links come from `page.data.footerNav`, the site's `menus.footer` (`site.config.yaml`), resolved
by the root layout server load, and only top-level links with a url render. A link into `/admin`
renders `rel="external"`, the one attribute SvelteKit's prerender crawler honors to skip a link. The
target answers every crawl-time request with an error by design, so this keeps the link in the
footer for a reader while the build never queues it. It also opts the link out of the client-side
router, which suits a full navigation into the admin.
@beta
-->
<script lang="ts">
  import { page } from '$app/state';
  import type { LayoutData } from '../../stock/layout.js';
  import { isAdminHref } from './admin-link.js';

  /** One menu node, as the root layout's data carries it. */
  type NavNode = LayoutData['nav'][number];

  const nav = $derived(
    (page.data.footerNav ?? []).filter(
      (item: NavNode): item is NavNode & { url: string } => item.url !== undefined,
    ),
  );

  const siteName = $derived(page.data.siteName ?? '');
</script>

<footer class="site-footer">
  <div class="row">
    <span class="name">{siteName}</span>
    {#if nav.length > 0}
      <nav class="links" aria-label="Footer">
        {#each nav as item, i}
          {#if i > 0}<span aria-hidden="true">·</span>{/if}
          <a href={item.url} rel={isAdminHref(item.url) ? 'external' : undefined}>{item.label}</a>
        {/each}
      </nav>
    {/if}
  </div>
</footer>

<style>
  .site-footer {
    margin-top: 1.5rem;
    border-top: var(--border) solid var(--color-base-300);
    background: var(--color-base-200);
    color: var(--color-muted);
    font-size: var(--text-step--2);
    line-height: 1.2;
  }
  .row {
    display: flex;
    flex-direction: column;
    max-width: var(--container-measure);
    margin-inline: auto;
    padding: 0.625rem var(--survey-gutter) 0.3125rem;
  }
  .name {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: 0.25em;
  }
  /* The box is taller than the line, so each link clears the 24px target minimum. */
  .links a {
    display: inline-flex;
    align-items: center;
    min-height: 1.5rem;
    color: inherit;
    text-decoration: underline;
    transition: color 0.15s;
  }
  .links a:hover {
    color: var(--color-base-content);
  }
  .links a:focus-visible {
    outline: var(--cairn-focus-ring-outline);
    border-radius: var(--cairn-focus-ring-radius);
  }

  @media (min-width: 48rem) {
    .row {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: var(--spacing-s);
      padding-block: 0.3125rem;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .links a {
      transition: none;
    }
  }
</style>
