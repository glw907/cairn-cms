<!-- @component
The Waymark article template a site's entry and preview routes render. It renders the package's
view, `@glw907/cairn-cms/themes/waymark/ArticleView.svelte`, which carries the markup and the
styles, so the site and the package never hold two copies. Its props are the view's: `data`, the
`preview` flag, the `titleTemplate` the public route passes, and the optional `home` parts. -->
<script lang="ts" module>
  import type { ContentSummary } from '@glw907/cairn-cms/delivery';

  /** One entry in the home page's news list: the shape `EntryRow` renders. */
  export type HomePost = ContentSummary;

  /** The home page's parts: the body split around the news list, and the list itself. */
  export type { HomeData } from '@glw907/cairn-cms/stock/home';
</script>

<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import View from '@glw907/cairn-cms/themes/waymark/ArticleView.svelte';

  let props: ComponentProps<typeof View> = $props();
</script>

<View {...props} />
