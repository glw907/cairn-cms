<!-- @component A deeper archive page: the site theme's archive view over the stock archive loader's data. -->
<script lang="ts">
  import Archive from '@glw907/cairn-cms/themes/waymark/Archive.svelte';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<Archive {data} />
