<!-- @component The public pages' layout: the site theme's chrome, linking the theme's sheets, then the site's. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Layout from '@glw907/cairn-cms/themes/waymark/Layout.svelte';
  import themeCss from '#theme/theme.css?url';
  import siteCss from '#theme/site.css?url';
  import themeOptionsCss from '#site/theme-options.css?url';
  import overridesCss from '#site/overrides.css?url';

  let { children }: { children: Snippet } = $props();
</script>

<Layout sheets={[themeCss, siteCss, themeOptionsCss, overridesCss]}>
  {@render children()}
</Layout>
