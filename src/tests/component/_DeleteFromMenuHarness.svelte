<!--
@component
Test harness for `DeleteDialog` opened the way the edit screen's overflow menu opens it: a menu item
calls `open()` with the menu's trigger, so focus returns to the trigger and not to the item.
-->
<script lang="ts">
  import DeleteDialog from '../../lib/admin/DeleteDialog.svelte';

  let dialog = $state<ReturnType<typeof DeleteDialog> | null>(null);
  let trigger = $state<HTMLButtonElement | null>(null);
</script>

<button type="button" bind:this={trigger}>Actions</button>
<button type="button" onclick={() => dialog?.open(trigger)}>Delete</button>
<DeleteDialog bind:this={dialog} conceptId="posts" id="2026-05-hi" singular="Post" inboundLinks={[]} />
