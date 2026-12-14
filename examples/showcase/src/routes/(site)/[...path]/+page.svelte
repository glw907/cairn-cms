<!-- @component An entry page: the site theme's article view over the stock entry loader's data. -->
<script lang="ts">
  import { page } from '$app/state';
  import ArticleView from '@glw907/cairn-cms/themes/waymark/ArticleView.svelte';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<ArticleView {data} titleTemplate={(title) => `${title} · ${page.data.siteName}`} />
