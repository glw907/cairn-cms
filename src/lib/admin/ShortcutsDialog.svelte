<!--
@component
The keyboard shortcuts sheet, the third discoverability surface (the toolbar tooltips and the
Markdown help dialog are the other two). A two-column grid pairs each label with its chord, with a
closing line that the keys are always conveniences. Built on AdminDialog, the MarkdownHelpDialog
recipe; the host (the edit page) drives it through the exported open() and opens it on Ctrl+/, so
the component renders no trigger of its own. Esc dismisses through the dialog's native behavior.
-->
<script lang="ts">
  import { shortcutsClosingLine } from './editor-shortcuts.js';
  import ShortcutsGrid from './ShortcutsGrid.svelte';
  import AdminDialog from './AdminDialog.svelte';

  let dialog = $state<ReturnType<typeof AdminDialog> | null>(null);

  /** Open the shortcuts sheet. The trigger lives in the host (the edit page's Ctrl+/ handler). */
  export function open() {
    dialog?.open();
  }
  function close() {
    dialog?.close();
  }
</script>

<AdminDialog aria-labelledby="cairn-shortcuts-title" backdrop bind:this={dialog}>
  <div class="modal-box">
    <div class="mb-3 flex items-center justify-between">
      <h2 id="cairn-shortcuts-title" class="type-heading font-bold font-[family-name:var(--font-display)]">Keyboard shortcuts</h2>
      <button type="button" class="btn btn-ghost btn-sm" aria-label="Close" onclick={close}>✕</button>
    </div>
    <ShortcutsGrid />
    <p class="mt-3 type-meta text-muted">{shortcutsClosingLine}</p>
  </div>
</AdminDialog>
