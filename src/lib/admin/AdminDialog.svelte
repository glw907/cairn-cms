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
    // WATCH: a dialog that holds open during a request must also guard its own close path, since a
    // second Escape gets past the cancel hold.
    /**
     * While true, the shell prevents each `cancel` (Escape), so a running request is not cut off.
     * Chromium honors that only once between user activations, and a second Escape still closes.
     */
    holdOpen?: boolean;
  }

  let { children, backdrop = false, holdOpen = false, class: className, onclose, oncancel, ...rest }: Props = $props();

  // Plain, so a caller that opens the dialog from an effect does not track the element ref.
  let dialog: HTMLDialogElement | null = null;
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

  /**
   * Close the dialog. Focus returns to the origin before the call returns, so a caller can move it
   * on from there; the `close` event that follows finds the origin spent and leaves focus alone.
   */
  export function close() {
    if (!dialog?.open) return;
    dialog.close();
    restoreFocus(dialog);
  }

  /** Whether the dialog is open now. A read of the element, so an effect does not track it. */
  export function isOpen(): boolean {
    return dialog?.open ?? false;
  }

  // Refocus the origin once, unless focus has moved somewhere the caller chose.
  function restoreFocus(element: HTMLDialogElement) {
    const active = document.activeElement;
    const untouched = !active || active === document.body || active === openedFrom || element.contains(active);
    origin = untouched ? refocusDialogOrigin(origin) : null;
    openedFrom = null;
  }

  function handleClose(e: Event & { currentTarget: EventTarget & HTMLDialogElement }) {
    restoreFocus(e.currentTarget);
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
