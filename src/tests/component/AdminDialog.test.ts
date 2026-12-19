import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import Harness from './_AdminDialogHarness.svelte';
import { createRawSnippet } from 'svelte';
import AdminDialog from '../../lib/admin/AdminDialog.svelte';

function dialogOf(container: HTMLElement): HTMLDialogElement {
  return container.querySelector('dialog')!;
}

describe('AdminDialog', () => {
  it('opens as a modal and closes', async () => {
    const screen = await render(Harness);
    const dialog = dialogOf(screen.container);
    expect(dialog.open).toBe(false);
    await screen.getByRole('button', { name: 'Open' }).click();
    expect(dialog.open).toBe(true);
    expect(dialog.matches(':modal')).toBe(true);
    await screen.getByRole('button', { name: 'Done', exact: true }).click();
    expect(dialog.open).toBe(false);
  });

  it('returns focus to the control that opened it', async () => {
    const screen = await render(Harness);
    const dialog = dialogOf(screen.container);
    const opener = screen.getByRole('button', { name: 'Open' });
    await opener.click();
    await screen.getByRole('textbox', { name: 'Field' }).click();
    await userEvent.keyboard('{Escape}');
    expect(dialog.open).toBe(false);
    await expect.poll(() => document.activeElement).toBe(opener.element());

    // A menu item that hands over its menu's trigger sends focus to the trigger, not to itself.
    await screen.getByRole('button', { name: 'Menu item' }).click();
    await screen.getByRole('button', { name: 'Done', exact: true }).click();
    await expect.poll(() => document.activeElement).toBe(screen.getByRole('button', { name: 'Actions' }).element());
  });

  it('leaves focus where the caller moved it on close', async () => {
    const screen = await render(Harness);
    await screen.getByRole('button', { name: 'Open' }).click();
    await screen.getByRole('button', { name: 'Done and move' }).click();
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' }).element();
    // The close event lands after the click; give it a frame before reading focus.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(document.activeElement).toBe(elsewhere);
  });

  it('passes its other attributes to the dialog element', async () => {
    const screen = await render(Harness, {
      dialogProps: { 'aria-describedby': 'harness-desc', 'data-testid': 'harness', class: 'extra' },
    });
    const dialog = dialogOf(screen.container);
    expect(dialog.getAttribute('aria-labelledby')).toBe('harness-title');
    expect(dialog.getAttribute('aria-describedby')).toBe('harness-desc');
    expect(dialog.getAttribute('data-testid')).toBe('harness');
    expect(dialog.hasAttribute('data-cairn-dialog')).toBe(true);
    expect([...dialog.classList]).toEqual(expect.arrayContaining(['modal', 'extra']));
    // A plain dialog gets no role or aria-modal it did not ask for.
    expect(dialog.getAttribute('role')).toBeNull();
    expect(dialog.getAttribute('aria-modal')).toBeNull();
  });

  it('renders a backdrop only when asked', async () => {
    const plain = await render(Harness);
    expect(dialogOf(plain.container).querySelector('.modal-backdrop')).toBeNull();
    plain.unmount();

    const screen = await render(Harness, { backdrop: true });
    const dialog = dialogOf(screen.container);
    // A div, never a form: a dialog can render inside a form, which may not nest another.
    const backdrop = dialog.querySelector<HTMLDivElement>(':scope > div.modal-backdrop');
    expect(backdrop).not.toBeNull();
    expect(backdrop!.querySelector('button')!.type).toBe('button');
    await screen.getByRole('button', { name: 'Open' }).click();
    backdrop!.querySelector('button')!.click();
    expect(dialog.open).toBe(false);
  });

  it('refuses cancel while the caller holds it open', async () => {
    let cancels = 0;
    const screen = await render(Harness, { holdOpen: true, dialogProps: { oncancel: () => cancels++ } });
    const dialog = dialogOf(screen.container);
    await screen.getByRole('button', { name: 'Open' }).click();
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    // The caller's own handler still runs.
    expect(cancels).toBe(1);
    await userEvent.keyboard('{Escape}');
    expect(dialog.open).toBe(true);

    await screen.rerender({ holdOpen: false, dialogProps: { oncancel: () => cancels++ } });
    const free = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(free);
    expect(free.defaultPrevented).toBe(false);
  });

  it('keeps role alertdialog and aria-modal when a caller sets them', async () => {
    const screen = await render(Harness, { dialogProps: { role: 'alertdialog', 'aria-modal': 'true' } });
    const dialog = dialogOf(screen.container);
    await screen.getByRole('button', { name: 'Open' }).click();
    expect(dialog.getAttribute('role')).toBe('alertdialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    await expect.element(screen.getByRole('alertdialog', { name: 'Harness' })).toBeVisible();
  });

  // The shell rendered with a one-heading box, typed as the instance a caller binds.
  async function bareShell() {
    const children = createRawSnippet(() => ({ render: () => '<div class="modal-box"><h2 id="bare-title">Bare</h2></div>' }));
    const screen = await render(AdminDialog, { children, 'aria-labelledby': 'bare-title' });
    return screen.component as unknown as ReturnType<typeof AdminDialog>;
  }

  it('says whether it is open', async () => {
    const shell = await bareShell();
    expect(shell.isOpen()).toBe(false);
    shell.open();
    expect(shell.isOpen()).toBe(true);
    shell.close();
    expect(shell.isOpen()).toBe(false);
  });

  it('keeps the first origin when an open dialog is opened again', async () => {
    const shell = await bareShell();
    const first = document.createElement('button');
    const second = document.createElement('button');
    document.body.appendChild(first);
    document.body.appendChild(second);
    try {
      shell.open(first);
      shell.open(second);
      expect(shell.isOpen()).toBe(true);
      shell.close();
      expect(document.activeElement).toBe(first);
    } finally {
      first.remove();
      second.remove();
    }
  });

  it('returns focus to the origin before close returns', async () => {
    const shell = await bareShell();
    const trigger = document.createElement('button');
    const item = document.createElement('button');
    document.body.appendChild(trigger);
    document.body.appendChild(item);
    try {
      // Opened from a menu item that hands over its menu's trigger, so the browser's own restore
      // lands on the item and only the shell sends focus on to the trigger.
      item.focus();
      shell.open(trigger);
      shell.close();
      expect(document.activeElement).toBe(trigger);
    } finally {
      trigger.remove();
      item.remove();
    }
  });
});
