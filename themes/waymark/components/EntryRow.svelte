<!-- @component
One archive row, as the home page's index and the `/archive/[page]` route render it. It renders the
package's view, `@glw907/cairn-cms/themes/waymark/EntryRow.svelte`, which carries the markup and the
`.site-entry*` styles, so the row lives in one place. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import View from '@glw907/cairn-cms/themes/waymark/EntryRow.svelte';

  let props: ComponentProps<typeof View> = $props();
</script>

<View {...props} />
