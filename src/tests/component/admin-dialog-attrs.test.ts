import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ShortcutsDialog from '../../lib/admin/ShortcutsDialog.svelte';
import MarkdownHelpDialog from '../../lib/admin/MarkdownHelpDialog.svelte';
import WebLinkDialog from '../../lib/admin/WebLinkDialog.svelte';
import RenameDialog from '../../lib/admin/RenameDialog.svelte';
import EntryPicker from '../../lib/admin/EntryPicker.svelte';
import DeleteDialog from '../../lib/admin/DeleteDialog.svelte';

// Each admin dialog's accessible contract, read off the open element: what a screen reader
// announces, the box a stylesheet frames, whether a click outside closes it, and whether Escape is
// refused. A dialog that moves to another markup shape must keep every field here unchanged.

interface Row {
  /** The heading id `aria-labelledby` names, or the literal `aria-label`; a `null` id means any. */
  labelledby: string | null;
  /** The heading text the label resolves to. */
  labelText: string;
  role: string | null;
  ariaModal: string | null;
  describedby: string | null;
  testid: string | null;
  /** The box's classes after `modal-box`. */
  boxClasses: string[];
  backdrop: boolean;
  /** Whether the open dialog prevents a `cancel` (Escape). */
  refusesCancel: boolean;
}

function only(container: HTMLElement): HTMLDialogElement {
  const dialogs = container.querySelectorAll('dialog');
  expect(dialogs.length).toBe(1);
  return dialogs[0];
}

function expectRow(dialog: HTMLDialogElement, row: Row) {
  expect(dialog.open).toBe(true);
  expect(dialog.matches(':modal')).toBe(true);
  expect(dialog.classList.contains('modal')).toBe(true);

  const labelledby = dialog.getAttribute('aria-labelledby');
  expect(labelledby).not.toBeNull();
  if (row.labelledby !== null) expect(labelledby).toBe(row.labelledby);
  const heading = document.getElementById(labelledby!);
  expect(heading).not.toBeNull();
  expect(dialog.contains(heading)).toBe(true);
  expect(heading!.textContent?.trim()).toBe(row.labelText);
  expect(dialog.getAttribute('aria-label')).toBeNull();

  expect(dialog.getAttribute('role')).toBe(row.role);
  expect(dialog.getAttribute('aria-modal')).toBe(row.ariaModal);
  expect(dialog.getAttribute('aria-describedby')).toBe(row.describedby);
  if (row.describedby !== null) expect(dialog.querySelector(`#${row.describedby}`)).not.toBeNull();
  expect(dialog.getAttribute('data-testid')).toBe(row.testid);

  const boxes = dialog.querySelectorAll(':scope > .modal-box');
  expect(boxes.length).toBe(1);
  const classes = [...boxes[0].classList].filter((c) => !c.startsWith('svelte-'));
  expect(classes).toEqual(['modal-box', ...row.boxClasses]);

  const backdrop = dialog.querySelectorAll(':scope > form.modal-backdrop[method="dialog"]');
  expect(backdrop.length).toBe(row.backdrop ? 1 : 0);

  const cancel = new Event('cancel', { cancelable: true });
  dialog.dispatchEvent(cancel);
  expect(cancel.defaultPrevented).toBe(row.refusesCancel);
}

const plain = { role: null, ariaModal: null, describedby: null, testid: null, boxClasses: [], refusesCancel: false };

describe('admin dialog attributes', () => {
  it('ShortcutsDialog keeps its dialog attributes', async () => {
    const screen = await render(ShortcutsDialog);
    screen.component.open();
    expectRow(only(screen.container), {
      ...plain,
      labelledby: 'cairn-shortcuts-title',
      labelText: 'Keyboard shortcuts',
      backdrop: true,
    });
  });

  it('MarkdownHelpDialog keeps its dialog attributes', async () => {
    const screen = await render(MarkdownHelpDialog);
    screen.component.open();
    expectRow(only(screen.container), {
      ...plain,
      labelledby: 'cairn-markdown-help-title',
      labelText: 'Markdown help',
      backdrop: true,
    });
  });

  it('WebLinkDialog keeps its dialog attributes', async () => {
    const screen = await render(WebLinkDialog, { insert: () => {} });
    screen.component.open();
    expectRow(only(screen.container), {
      ...plain,
      labelledby: 'cairn-web-link-dialog-title',
      labelText: 'Add a web link',
      backdrop: true,
    });
  });

  it('RenameDialog keeps its dialog attributes', async () => {
    const screen = await render(RenameDialog, { conceptId: 'posts', id: '2026-05-hi', singular: 'Post', slug: 'hi' });
    screen.component.open();
    expectRow(only(screen.container), {
      ...plain,
      labelledby: 'cairn-rename-dialog-title',
      labelText: "Change this post's address",
      backdrop: true,
    });
  });

  it('EntryPicker keeps its dialog attributes', async () => {
    const screen = await render(EntryPicker, {
      targets: [{ concept: 'pages', id: 'about', title: 'About', permalink: '/about', draft: false }],
      choose: () => {},
    });
    screen.component.open();
    // The label id is per instance, so the row pins only that it resolves to the heading.
    expectRow(only(screen.container), {
      ...plain,
      labelledby: null,
      labelText: 'Link to a page',
      backdrop: true,
    });
  });

  it('DeleteDialog keeps its dialog attributes', async () => {
    const screen = await render(DeleteDialog, { conceptId: 'posts', id: '2026-05-hi', singular: 'Post', inboundLinks: [] });
    screen.component.open();
    expectRow(only(screen.container), {
      ...plain,
      labelledby: 'cairn-delete-dialog-title',
      labelText: 'Delete this post?',
      role: 'alertdialog',
      ariaModal: 'true',
      describedby: 'cairn-delete-dialog-desc',
      backdrop: false,
    });
  });
});
