<!-- @component A preview page: the engine's preview banner over the site theme's article view, with the public page's canonical and twin links dropped. -->
<script lang="ts">
  import { PreviewBanner } from '@glw907/cairn-cms/public';
  import ArticleView from '@glw907/cairn-cms/themes/waymark/ArticleView.svelte';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<PreviewBanner preview={data.preview} />
<ArticleView {data} home={data.home} preview />
