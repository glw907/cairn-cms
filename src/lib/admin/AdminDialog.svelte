<!--
@component
The one modal element every admin dialog renders through. It owns the native `<dialog class="modal">`,
`showModal`, `close`, the `method="dialog"` backdrop, and the return of focus to the control that
opened it. The caller keeps its box: the children render inside the element as given, so each dialog
keeps its own header, body, and ids. Every other attribute, `role`, `aria-*`, `data-testid`, and the
`onclose` and `oncancel` handlers included, passes through to the element, which carries
`data-cairn-dialog` so a test can find the shell. Internal to the admin and published nowhere.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLDialogAttributes } from 'svelte/elements';
  import { refocusDialogOrigin, resolveDialogOrigin } from './dialog-origin.js';

  interface Props extends Omit<HTMLDialogAttributes, 'children' | 'open'> {
    /** The dialog's box, normally one `modal-box` element. */
    children: Snippet;
    /** Render the `method="dialog"` backdrop, so a click outside the box closes the dialog. */
    backdrop?: boolean;
    /** While true, a `cancel` (Escape) is refused, so a running request is not cut off. */
    holdOpen?: boolean;
  }

  let { children, backdrop = false, holdOpen = false, class: className, onclose, oncancel, ...rest }: Props = $props();

  let dialog = $state<HTMLDialogElement | null>(null);
  // The control focus returns to on close, and the element that held focus when the dialog opened.
  // The browser restores focus to the second on close, so finding it there means no caller moved
  // focus, and the origin may still differ from it (a menu item that hands over its menu's trigger).
  let origin: HTMLElement | null = null;
  let openedFrom: Element | null = null;

  /**
   * Open the dialog as a modal. Pass the control that opened it, since Safari does not focus a
   * button on click; omitted, the element focused at the call is the origin.
   */
  export function open(from?: HTMLElement | null) {
    origin = resolveDialogOrigin(from);
    openedFrom = document.activeElement;
    dialog?.showModal();
  }

  /** Close the dialog. Focus returns to the origin unless the caller has moved it elsewhere. */
  export function close() {
    dialog?.close();
  }

  function handleClose(e: Event & { currentTarget: EventTarget & HTMLDialogElement }) {
    const active = document.activeElement;
    const untouched = !active || active === document.body || active === openedFrom || e.currentTarget.contains(active);
    if (untouched) origin = refocusDialogOrigin(origin);
    origin = null;
    openedFrom = null;
    onclose?.(e);
  }

  function handleCancel(e: Event & { currentTarget: EventTarget & HTMLDialogElement }) {
    if (holdOpen) e.preventDefault();
    oncancel?.(e);
  }
</script>

<dialog
  {...rest}
  class={['modal', className]}
  data-cairn-dialog
  bind:this={dialog}
  onclose={handleClose}
  oncancel={handleCancel}
>
  {@render children()}
  {#if backdrop}
    <form method="dialog" class="modal-backdrop">
      <button tabindex="-1" aria-label="Close">close</button>
    </form>
  {/if}
</dialog>
