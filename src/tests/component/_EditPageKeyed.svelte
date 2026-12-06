<!--
@component
Test harness: mounts the desk harness (`_EditPageDesk.svelte`, EditPage joined to its topbar band)
under the same `{#key}` CairnAdmin wraps the edit screen in. A rerender with a new `data.id` or
`data.conceptId` remounts the screen, which is how a hop between entries reaches it in the running
admin. A rerender that keeps both rebinds the props on the same instance.
-->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import EditPage from '../../lib/admin/EditPage.svelte';
  import EditPageDesk from './_EditPageDesk.svelte';

  let props: ComponentProps<typeof EditPage> = $props();
</script>

{#key props.data.conceptId + '/' + props.data.id}
  <EditPageDesk {...props} />
{/key}
