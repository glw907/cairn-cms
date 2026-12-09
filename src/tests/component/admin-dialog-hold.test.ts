// A dialog that holds open while its request runs must ignore every Escape, not only the first.
// Chromium lets a page cancel one close request per user activation, so each test starts its
// request with a real click, which grants one, and then sends two real Escapes.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { stringify as devalueStringify } from 'devalue';
import MediaBulkDeleteDialog from '../../lib/admin/MediaBulkDeleteDialog.svelte';
import MediaOrphanTools from '../../lib/admin/MediaOrphanTools.svelte';
import MediaReplaceDialog from '../../lib/admin/MediaReplaceDialog.svelte';
import MediaUploadDialog from '../../lib/admin/MediaUploadDialog.svelte';
import * as ingest from '../../lib/admin/client-ingest.js';
import type { MediaLibraryEntry } from '../../lib/media/library-entry.js';

vi.mock('../../lib/admin/client-ingest.js', async () => {
  const actual = await vi.importActual<typeof import('../../lib/admin/client-ingest.js')>(
    '../../lib/admin/client-ingest.js',
  );
  return { ...actual, ingestFile: vi.fn(), sendUpload: vi.fn() };
});

// A library asset with no references, so the bulk delete has one image to delete.
const ASSET: MediaLibraryEntry = {
  hash: 'cccc777788889999',
  slug: 'meadow-fence',
  ext: 'webp',
  contentType: 'image/webp',
  displayName: 'meadow-fence',
  alt: 'A fence in a meadow',
  width: 800,
  height: 600,
  bytes: 12345,
  createdAt: '2026-01-22T00:00:00.000Z',
};

// A scan result with one orphaned file, so the purge has one file to remove.
const SCAN = { orphanedBytes: [{ key: 'media/a3/a3f81c0e9b2d4f.jpg', hash: 'a3f81c0e9b2d4f00' }], brokenRefs: [] };

// A 1x1 transparent PNG, enough bytes for an object-URL preview.
const PNG_BYTES = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

// An ingest that never finishes, so an upload stays at work until the test ends.
function holdIngest() {
  vi.mocked(ingest.ingestFile).mockReturnValue(new Promise(() => {}));
}

// Set a file on an input and fire its change, as the native chooser would.
function choose(input: HTMLInputElement) {
  const file = new File([PNG_BYTES], 'meadow.png', { type: 'image/png' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

// Two real Escapes, reading after each whether the dialog is still open.
async function escapeTwice(dialog: HTMLDialogElement): Promise<boolean[]> {
  const open: boolean[] = [];
  for (let i = 0; i < 2; i++) {
    await userEvent.keyboard('{Escape}');
    await new Promise((resolve) => requestAnimationFrame(resolve));
    open.push(dialog.open);
  }
  return open;
}

beforeEach(() => {
  vi.mocked(ingest.ingestFile).mockReset();
  vi.mocked(ingest.sendUpload).mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a held dialog', () => {
  it('ignores a second Escape while the bulk delete runs', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
    const screen = await render(MediaBulkDeleteDialog, { assets: [ASSET], usage: {}, onfinished: () => {} });
    screen.component.open([ASSET.hash]);
    const dialog = screen.container.querySelector<HTMLDialogElement>('dialog')!;
    await expect.poll(() => dialog.open).toBe(true);

    await screen.getByRole('button', { name: 'Delete 1', exact: true }).click();
    await expect.poll(() => dialog.textContent ?? '').toMatch(/checking and deleting/i);

    expect(await escapeTwice(dialog)).toEqual([true, true]);
    expect(dialog.textContent).toMatch(/checking and deleting/i);
  });

  it('ignores a second Escape while the orphan purge runs', async () => {
    const scan = JSON.stringify({ type: 'success', status: 200, data: devalueStringify(SCAN) });
    // The scan answers; the purge after it never does.
    let calls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => (calls++ === 0 ? Promise.resolve(new Response(scan, { status: 200 })) : new Promise<Response>(() => {}))),
    );
    const screen = await render(MediaOrphanTools, { brokenWhereUsed: () => '' });
    screen.component.open();
    const dialog = screen.container.querySelector<HTMLDialogElement>('dialog')!;
    await expect.poll(() => dialog.open).toBe(true);

    await screen.getByRole('checkbox', { name: 'Select all orphaned files' }).click();
    await screen.getByRole('button', { name: 'Purge 1 file' }).click();
    await screen.getByRole('textbox', { name: 'Type the file count to confirm the purge' }).fill('1');
    await screen.getByRole('button', { name: 'Purge 1 file' }).click();
    await expect.poll(() => calls).toBe(2);

    expect(await escapeTwice(dialog)).toEqual([true, true]);
    expect(dialog.textContent).toMatch(/purge 1 orphaned file\?/i);
  });

  it('ignores a second Escape while the replace uploads', async () => {
    // The first ingest fails, so the retry card offers a button that starts the upload again.
    vi.mocked(ingest.ingestFile).mockRejectedValueOnce(new Error('unreadable')).mockReturnValue(new Promise(() => {}));
    const screen = await render(MediaReplaceDialog, {
      brokenHashes: new Set<string>(),
      markBroken: () => {},
      thumbSrc: () => '',
      dimensions: () => '',
      formatBytes: (bytes: number) => `${bytes} B`,
      headerLabel: 'type-body font-semibold',
    });
    screen.component.open(ASSET);
    const dialog = screen.container.querySelector<HTMLDialogElement>('dialog')!;
    await expect.poll(() => dialog.open).toBe(true);
    choose(dialog.querySelector<HTMLInputElement>('input[type="file"]')!);

    await screen.getByRole('button', { name: 'Try another file' }).click();
    await expect.poll(() => dialog.textContent ?? '').toMatch(/preparing the new file/i);

    expect(await escapeTwice(dialog)).toEqual([true, true]);
    expect(dialog.textContent).toMatch(/preparing the new file/i);
  });

  it('ignores a second Escape while the upload runs', async () => {
    holdIngest();
    const screen = await render(MediaUploadDialog);
    choose(screen.container.querySelector<HTMLInputElement>('input[type="file"]')!);
    const dialog = screen.container.querySelector<HTMLDialogElement>('dialog')!;
    await expect.poll(() => dialog.open).toBe(true);

    await screen.getByRole('button', { name: 'Upload image' }).click();
    await expect.poll(() => dialog.textContent ?? '').toMatch(/uploading/i);

    expect(await escapeTwice(dialog)).toEqual([true, true]);
    expect(dialog.textContent).toMatch(/uploading/i);
  });

  it('closes on Escape once the request ends', async () => {
    vi.mocked(ingest.ingestFile).mockRejectedValue(new Error('unreadable'));
    const screen = await render(MediaUploadDialog);
    choose(screen.container.querySelector<HTMLInputElement>('input[type="file"]')!);
    const dialog = screen.container.querySelector<HTMLDialogElement>('dialog')!;
    await expect.poll(() => dialog.open).toBe(true);

    await screen.getByRole('button', { name: 'Upload image' }).click();
    await expect.poll(() => dialog.querySelector('[role="alert"]')).not.toBeNull();
    expect(dialog.hasAttribute('closedby')).toBe(false);

    await userEvent.keyboard('{Escape}');
    await expect.poll(() => dialog.open).toBe(false);
  });
});
