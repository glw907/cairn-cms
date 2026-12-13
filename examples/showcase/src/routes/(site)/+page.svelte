<!-- @component The home page: the site theme's home view over the stock home loader's data. -->
<script lang="ts">
  import Home from '@glw907/cairn-cms/themes/waymark/Home.svelte';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<Home {data} />
