<!-- @component The root layout, around every route: it mounts the theme's content islands after each navigation. -->
<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import type { Snippet } from 'svelte';
  import type { LayoutData } from './$types';

  let { data, children }: { data: LayoutData; children: Snippet } = $props();

  // The root server load sets hasIslands from the theme's island registry, so a site with no islands
  // never requests the hydration runtime. Both imports name the lean registry, never the site's
  // adapter, which would ship the renderer and the media manifest to every public page.
  afterNavigate(async () => {
    if (!data.hasIslands) return;
    const [{ hydrateIslands }, { siteIslands }] = await Promise.all([
      import('@glw907/cairn-cms/islands'),
      import('#theme/directives/islands/registry.js'),
    ]);
    hydrateIslands(siteIslands);
  });
</script>

{@render children()}
