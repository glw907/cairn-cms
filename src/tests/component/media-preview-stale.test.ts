// The alt and replace dialogs each post a usage preview that can be re-run while an earlier one is
// still in flight (a reopen over another asset, or a second upload). Only the latest answer may land:
// an older answer that arrives last must not flip the dialog to the step it describes.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { stringify as devalueStringify } from 'devalue';
import MediaAltFillDialog from '../../lib/admin/MediaAltFillDialog.svelte';
import MediaReplaceDialog from '../../lib/admin/MediaReplaceDialog.svelte';
import * as ingest from '../../lib/admin/client-ingest.js';
import type { MediaLibraryEntry } from '../../lib/media/library-entry.js';

vi.mock('../../lib/admin/client-ingest.js', async () => {
  const actual = await vi.importActual<typeof import('../../lib/admin/client-ingest.js')>(
    '../../lib/admin/client-ingest.js',
  );
  return { ...actual, ingestFile: vi.fn(), sendUpload: vi.fn() };
});

// A 1x1 transparent PNG, enough bytes for the replace dialog's upload step.
const PNG_BYTES = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

function entry(over: Partial<MediaLibraryEntry> = {}): MediaLibraryEntry {
  return {
    hash: '0123456789abcdef',
    slug: 'blue-shoes',
    ext: 'webp',
    contentType: 'image/webp',
    displayName: 'Blue shoes',
    alt: 'A pair of blue running shoes',
    width: 800,
    height: 600,
    bytes: 12345,
    createdAt: '2026-03-04T00:00:00.000Z',
    ...over,
  };
}

/** An action-result envelope, as SvelteKit serializes one. */
function envelope(type: 'success' | 'failure', data: unknown): Response {
  return new Response(JSON.stringify({ type, status: type === 'success' ? 200 : 400, data: devalueStringify(data) }));
}

/** Stub `fetch` so each call waits until the test settles it, in whatever order the test picks. */
function heldFetch() {
  const pending: ((res: Response) => void)[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          pending.push(resolve);
        }),
    ),
  );
  return pending;
}

/** Let a settled fetch run through the dialog's parse and its state writes. */
async function settle() {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
}

type Openable = { open: (asset: MediaLibraryEntry, origin?: HTMLElement | null) => void };

beforeEach(() => {
  vi.mocked(ingest.ingestFile).mockReset();
  vi.mocked(ingest.sendUpload).mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('MediaAltFillDialog: preview ordering', () => {
  it('drops a stale preview answer', async () => {
    const pending = heldFetch();
    const screen = await render(MediaAltFillDialog);
    const component = screen.component as unknown as Openable;
    const dialog = screen.container.querySelector('[data-testid="cairn-alt-dialog"]') as HTMLDialogElement;

    component.open(entry());
    await expect.poll(() => pending.length).toBe(1);
    component.open(entry({ hash: 'fedcba9876543210', slug: 'meadow' }));
    await expect.poll(() => pending.length).toBe(2);

    // The newer preview lands first with a plan, so the dialog shows its review step.
    pending[1](
      envelope('success', {
        entries: [],
        branchDelta: [],
        counts: { willFill: 0, customized: 0, decorativeSkipped: 0, nestedSkipped: 0 },
      }),
    );
    await settle();
    expect(dialog.textContent ?? '').not.toMatch(/check usage again/i);

    // The older preview's refusal arrives last and must not move the dialog to its blocked step.
    pending[0](envelope('failure', { error: 'stale' }));
    await settle();
    expect(dialog.textContent ?? '').not.toMatch(/check usage again/i);
  });
});

describe('MediaReplaceDialog: preview ordering', () => {
  it('drops a stale preview answer', async () => {
    vi.mocked(ingest.ingestFile).mockResolvedValue({
      blob: new Blob([PNG_BYTES], { type: 'image/png' }),
      contentType: 'image/png',
      width: 1,
      height: 1,
    });
    const record = entry({ hash: 'aaaaaaaaaaaaaaaa', slug: 'meadow', displayName: 'Meadow' });
    vi.mocked(ingest.sendUpload).mockImplementation(async () => envelope('success', { record, reused: false }));
    const pending = heldFetch();
    const brokenHashes = new Set<string>();
    const screen = await render(MediaReplaceDialog, {
      brokenHashes,
      markBroken: (hash: string) => brokenHashes.add(hash),
      thumbSrc: () => '',
      dimensions: () => '',
      formatBytes: (bytes: number) => `${bytes} B`,
      headerLabel: 'type-body font-semibold',
    });
    const component = screen.component as unknown as Openable;
    const dialog = screen.container.querySelector('[data-testid="cairn-replace-dialog"]') as HTMLDialogElement;

    async function openAndUpload(asset: MediaLibraryEntry) {
      component.open(asset);
      await expect.poll(() => dialog.open).toBe(true);
      const fileInput = dialog.querySelector('input[type="file"]') as HTMLInputElement;
      const file = new File([PNG_BYTES], 'meadow-v2.png', { type: 'image/png' });
      Object.defineProperty(fileInput, 'files', { value: [file], configurable: true });
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    }

    await openAndUpload(entry());
    await expect.poll(() => pending.length).toBe(1);
    await openAndUpload(entry({ hash: 'bbbbbbbbbbbbbbbb', slug: 'river' }));
    await expect.poll(() => pending.length).toBe(2);

    // The newer preview lands first with a plan, so the dialog shows its review step.
    pending[1](envelope('success', { affectedCount: 0, entries: [], branchDelta: [] }));
    await settle();
    expect(dialog.textContent ?? '').not.toMatch(/usage could not be fully verified/i);

    // The older preview's refusal arrives last and must not move the dialog to its blocked step.
    pending[0](envelope('failure', { error: 'stale', hash: '', usage: [], foundIn: 0 }));
    await settle();
    expect(dialog.textContent ?? '').not.toMatch(/usage could not be fully verified/i);
  });
});

describe('closing a dialog with a preview in flight', () => {
  const cancelOf = (dialog: HTMLDialogElement) =>
    [...dialog.querySelectorAll<HTMLButtonElement>('button')].find((b) => /^cancel$/i.test(b.textContent?.trim() ?? ''))!;

  it('drops a replace preview that lands after the dialog closed and reopened', async () => {
    vi.mocked(ingest.ingestFile).mockResolvedValue({
      blob: new Blob([PNG_BYTES], { type: 'image/png' }),
      contentType: 'image/png',
      width: 1,
      height: 1,
    });
    const record = entry({ hash: 'aaaaaaaaaaaaaaaa', slug: 'meadow', displayName: 'Meadow' });
    vi.mocked(ingest.sendUpload).mockImplementation(async () => envelope('success', { record, reused: false }));
    const pending = heldFetch();
    const brokenHashes = new Set<string>();
    const screen = await render(MediaReplaceDialog, {
      brokenHashes,
      markBroken: (hash: string) => brokenHashes.add(hash),
      thumbSrc: () => '',
      dimensions: () => '',
      formatBytes: (bytes: number) => `${bytes} B`,
      headerLabel: 'type-body font-semibold',
    });
    const component = screen.component as unknown as Openable;
    const dialog = screen.container.querySelector('[data-testid="cairn-replace-dialog"]') as HTMLDialogElement;

    component.open(entry());
    await expect.poll(() => dialog.open).toBe(true);
    const fileInput = dialog.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File([PNG_BYTES], 'meadow-v2.png', { type: 'image/png' });
    Object.defineProperty(fileInput, 'files', { value: [file], configurable: true });
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    await expect.poll(() => pending.length).toBe(1);

    // The editor cancels while the preview is out, then opens the dialog again over the same asset.
    cancelOf(dialog).click();
    await expect.poll(() => dialog.open).toBe(false);
    component.open(entry());
    await expect.poll(() => dialog.open).toBe(true);

    // The first session's refusal lands now. The reopened dialog has uploaded nothing, so it must stay
    // on its upload step instead of flipping to a blocked step it never asked for.
    pending[0](envelope('failure', { error: 'stale', hash: '', usage: [], foundIn: 0 }));
    await settle();
    expect(dialog.textContent ?? '').not.toMatch(/usage could not be fully verified/i);
    expect(dialog.querySelector('input[type="file"]')).not.toBeNull();
  });

  it('drops an alt preview that lands after the dialog closed', async () => {
    const pending = heldFetch();
    const screen = await render(MediaAltFillDialog);
    const component = screen.component as unknown as Openable;
    const dialog = screen.container.querySelector('[data-testid="cairn-alt-dialog"]') as HTMLDialogElement;

    component.open(entry());
    await expect.poll(() => pending.length).toBe(1);
    await expect.poll(() => dialog.open).toBe(true);
    cancelOf(dialog).click();
    await expect.poll(() => dialog.open).toBe(false);

    // Reopened over another asset, the dialog's own preview is the live one.
    component.open(entry({ hash: 'fedcba9876543210', slug: 'meadow' }));
    await expect.poll(() => pending.length).toBe(2);
    pending[1](
      envelope('success', {
        entries: [],
        branchDelta: [],
        counts: { willFill: 0, customized: 0, decorativeSkipped: 0, nestedSkipped: 0 },
      }),
    );
    await settle();

    // The first session's refusal arrives last and must not move the dialog to its blocked step.
    pending[0](envelope('failure', { error: 'stale' }));
    await settle();
    expect(dialog.textContent ?? '').not.toMatch(/check usage again/i);
  });
});
