<!--
@component
Test harness for `AdminDialog`. Renders the controls a real host has around a dialog: an opener, a
menu item that hands over a separate trigger as the origin, and an outside control a caller can move
focus to. The box holds an input and the three ways a caller closes it.
-->
<script lang="ts">
  import type { HTMLDialogAttributes } from 'svelte/elements';
  import AdminDialog from '../../lib/admin/AdminDialog.svelte';

  interface Props {
    /** Attributes passed straight through to the shell. */
    dialogProps?: Omit<HTMLDialogAttributes, 'children' | 'open'>;
    backdrop?: boolean;
    holdOpen?: boolean;
  }
  let { dialogProps = {}, backdrop = false, holdOpen = false }: Props = $props();

  let shell = $state<ReturnType<typeof AdminDialog> | null>(null);
  let trigger = $state<HTMLButtonElement | null>(null);
  let elsewhere = $state<HTMLButtonElement | null>(null);
</script>

<button type="button" onclick={() => shell?.open()}>Open</button>
<button type="button" bind:this={trigger}>Actions</button>
<button type="button" onclick={() => shell?.open(trigger)}>Menu item</button>
<button type="button" bind:this={elsewhere}>Elsewhere</button>

<AdminDialog bind:this={shell} {backdrop} {holdOpen} aria-labelledby="harness-title" {...dialogProps}>
  <div class="modal-box">
    <h2 id="harness-title">Harness</h2>
    <input aria-label="Field" />
    <button type="button" onclick={() => shell?.close()}>Done</button>
    <button
      type="button"
      onclick={() => {
        shell?.close();
        elsewhere?.focus();
      }}>Done and move</button
    >
  </div>
</AdminDialog>
