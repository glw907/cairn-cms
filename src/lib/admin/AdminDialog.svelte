<!--
@component
The one modal element every admin dialog renders through. It owns the native `<dialog class="modal">`,
`showModal`, `close`, the light-dismiss backdrop, and the return of focus to the control that
opened it. The caller keeps its box: the children render inside the element as given, so each dialog
keeps its own header, body, and ids. Every other attribute, `role`, `aria-*`, `data-testid`, and the
`onclose` and `oncancel` handlers included, passes through to the element, which carries
`data-cairn-dialog` so a test can find the shell. Internal to the admin and published nowhere.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLDialogAttributes } from 'svelte/elements';
  import { refocusDialogOrigin, resolveDialogOrigin } from './dialog-origin.js';

  interface Props extends Omit<HTMLDialogAttributes, 'children' | 'open' | 'closedby'> {
    /** The dialog's box, normally one `modal-box` element. */
    children: Snippet;
    /** Render the backdrop, so a click outside the box closes the dialog. */
    backdrop?: boolean;
    // WATCH: a browser without `closedby` (Safari before 27.3) still closes a held dialog on a
    // second Escape, so a dialog that holds open during a request also guards its own close path.
    /**
     * While true, Escape does nothing, so a running request and its working state stay in view.
     * The element carries `closedby="none"`, which stops every Escape where the browser knows the
     * attribute, and the shell also prevents each `cancel`, which an older browser honors only
     * once between user activations. Once false, the attribute is gone and Escape closes as before.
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
   * button on click; omitted, the element focused at the call is the origin. A call while the
   * dialog is already open does nothing, so focus still returns to the first origin.
   */
  export function open(from?: HTMLElement | null) {
    if (dialog?.open) return;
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
  closedby={holdOpen ? 'none' : undefined}
  data-cairn-dialog
  bind:this={dialog}
  onclose={handleClose}
  oncancel={handleCancel}
>
  {@render children()}
  {#if backdrop}
    <!-- daisyUI's backdrop recipe is a `<form method="dialog">`, but a dialog can render inside a
         form (the edit page's details panel), and the HTML parser drops a nested form. The server's
         document would then no longer match the component tree, so hydration would fail and remount
         the admin. A div takes the same box, and its button closes the dialog itself. -->
    <div class="modal-backdrop">
      <button type="button" tabindex="-1" aria-label="Close" onclick={close}>close</button>
    </div>
  {/if}
</dialog>
