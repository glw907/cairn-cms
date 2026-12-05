<!--
@component
Wraps bare text, no element, in a Tooltip: the misuse its `children` doc comment rules out, which
`createRawSnippet` cannot express because a raw snippet must render one element.
-->
<script lang="ts">
  import Tooltip from '../../lib/admin-toolkit/Tooltip.svelte';
</script>

<Tooltip text="Insert a block">Insert block</Tooltip>
