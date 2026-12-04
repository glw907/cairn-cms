<!-- @component Shows both rows' values; it imports down through a relative path and `$lib`. -->
<script lang="ts">
  import { b } from './b.js';
  import { a } from '$lib/low/a.js';
</script>

<p>{a} {b}</p>
