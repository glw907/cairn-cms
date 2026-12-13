<!-- @component The theme's packaged SiteFooter.svelte, under the name the site's routes import. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import View from '@glw907/cairn-cms/themes/waymark/SiteFooter.svelte';

  let props: ComponentProps<typeof View> = $props();
</script>

<View {...props} />
