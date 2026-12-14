<!-- @component A site's own entry row part, standing in for the theme's in a page view's `parts`. -->
<script lang="ts">
  import type { ContentSummary } from '../../lib/delivery/index.js';

  let { post }: { post: ContentSummary } = $props();
</script>

<p data-testid="supplied-row">{post.title}</p>
