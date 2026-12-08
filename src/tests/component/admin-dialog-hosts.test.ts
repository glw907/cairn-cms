import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ShortcutsDialog from '../../lib/admin/ShortcutsDialog.svelte';
import MarkdownHelpDialog from '../../lib/admin/MarkdownHelpDialog.svelte';
import WebLinkDialog from '../../lib/admin/WebLinkDialog.svelte';
import RenameDialog from '../../lib/admin/RenameDialog.svelte';
import EntryPicker from '../../lib/admin/EntryPicker.svelte';
import DeleteDialog from '../../lib/admin/DeleteDialog.svelte';
import DeleteFromMenu from './_DeleteFromMenuHarness.svelte';

// Each admin dialog renders through AdminDialog, which marks its element `data-cairn-dialog`.
function expectShellOpen(container: HTMLElement) {
  const dialogs = container.querySelectorAll('dialog');
  expect(dialogs.length).toBe(1);
  expect(dialogs[0].hasAttribute('data-cairn-dialog')).toBe(true);
  expect(dialogs[0].open).toBe(true);
}

describe('admin dialog hosts', () => {
  it('ShortcutsDialog opens in the admin dialog shell', async () => {
    const screen = await render(ShortcutsDialog);
    screen.component.open();
    expectShellOpen(screen.container);
  });

  it('MarkdownHelpDialog opens in the admin dialog shell', async () => {
    const screen = await render(MarkdownHelpDialog);
    screen.component.open();
    expectShellOpen(screen.container);
  });

  it('WebLinkDialog opens in the admin dialog shell', async () => {
    const screen = await render(WebLinkDialog, { insert: () => {} });
    screen.component.open();
    expectShellOpen(screen.container);
  });

  it('RenameDialog opens in the admin dialog shell', async () => {
    const screen = await render(RenameDialog, { conceptId: 'posts', id: '2026-05-hi', singular: 'Post', slug: 'hi' });
    screen.component.open();
    expectShellOpen(screen.container);
  });

  it('EntryPicker opens in the admin dialog shell', async () => {
    const screen = await render(EntryPicker, {
      targets: [{ concept: 'pages', id: 'about', title: 'About', permalink: '/about', draft: false }],
      choose: () => {},
    });
    screen.component.open();
    expectShellOpen(screen.container);
  });

  it('DeleteDialog opens in the admin dialog shell', async () => {
    const screen = await render(DeleteDialog, { conceptId: 'posts', id: '2026-05-hi', singular: 'Post', inboundLinks: [] });
    screen.component.open();
    expectShellOpen(screen.container);
  });

  it('DeleteDialog returns focus to the menu trigger it is handed, not the menu item that opened it', async () => {
    const screen = await render(DeleteFromMenu);
    const item = screen.getByRole('button', { name: 'Delete', exact: true });
    await item.click();
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => document.activeElement).toBe(screen.getByRole('button', { name: 'Actions' }).element());
  });
});
