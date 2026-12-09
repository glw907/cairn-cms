// The media dialogs post five actions: the alt preview, the replace preview, the bulk delete, the
// orphan scan, and the orphan purge. Each posts with `redirect: 'manual'`, so the guard's expired-session
// 303 reaches the dialog as an opaque redirect and the browser never follows it to the sign-in page.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { stringify as devalueStringify } from 'devalue';
import MediaAltFillDialog from '../../lib/admin/MediaAltFillDialog.svelte';
import MediaReplaceDialog from '../../lib/admin/MediaReplaceDialog.svelte';
import MediaBulkDeleteDialog from '../../lib/admin/MediaBulkDeleteDialog.svelte';
import MediaOrphanTools from '../../lib/admin/MediaOrphanTools.svelte';
import * as ingest from '../../lib/admin/client-ingest.js';
import type { MediaLibraryEntry } from '../../lib/media/library-entry.js';

vi.mock('../../lib/admin/client-ingest.js', async () => {
  const actual = await vi.importActual<typeof import('../../lib/admin/client-ingest.js')>(
    '../../lib/admin/client-ingest.js',
  );
  return { ...actual, ingestFile: vi.fn(), sendUpload: vi.fn() };
});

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

type Openable = { open: (...args: unknown[]) => void };
type Call = { url: string; init: RequestInit };

const SCAN = {
  orphanedBytes: [{ key: 'media/a3/a3f81c0e9b2d4f.jpg', hash: 'a3f81c0e9b2d4f00' }],
  brokenRefs: [],
};

/** The answer each post gets when the session is live. */
function liveBody(url: string): unknown {
  if (url.includes('mediaAltPreview')) {
    return { entries: [], branchDelta: [], counts: { willFill: 0, customized: 0, decorativeSkipped: 0, nestedSkipped: 0 } };
  }
  if (url.includes('mediaReplacePreview')) return { affectedCount: 0, entries: [], branchDelta: [] };
  if (url.includes('mediaBulkDelete')) return { deleted: ['0123456789abcdef'], skipped: [], failed: [] };
  if (url.includes('mediaOrphanScan')) return SCAN;
  return { purged: ['media/a3/a3f81c0e9b2d4f.jpg'], skippedClaimed: [], failed: [] };
}

function ok(data: unknown): Response {
  return { status: 200, text: async () => JSON.stringify({ type: 'success', status: 200, data: devalueStringify(data) }) } as unknown as Response;
}

/** What a manual-redirect fetch sees when the guard answers an expired session with its 303. */
function opaqueRedirect(): Response {
  return { type: 'opaqueredirect', status: 0, text: async () => '' } as unknown as Response;
}

/** Stub `fetch`, recording each call; `expired` picks which posts the guard bounces. */
function stubFetch(expired: (url: string) => boolean) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({ url, init });
      if (!expired(url)) return ok(liveBody(url));
      if (init.redirect === 'manual') return opaqueRedirect();
      // A browser given the default redirect mode follows the 303 and fetches the sign-in page.
      calls.push({ url: '/admin/login', init: {} });
      return { status: 200, text: async () => '<!doctype html><title>Sign in</title>' } as unknown as Response;
    }),
  );
  return calls;
}

const dialogOf = (screen: Awaited<ReturnType<typeof render>>, id: string) =>
  screen.container.querySelector(`[data-testid="${id}"]`) as HTMLDialogElement;
const buttonLike = (root: HTMLElement, re: RegExp) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => re.test(b.textContent?.trim() ?? ''))!;

async function mountReplace() {
  const brokenHashes = new Set<string>();
  return render(MediaReplaceDialog, {
    brokenHashes,
    markBroken: (hash: string) => brokenHashes.add(hash),
    thumbSrc: () => '',
    dimensions: () => '',
    formatBytes: (bytes: number) => `${bytes} B`,
    headerLabel: 'type-body font-semibold',
  });
}

/** Drive the alt preview post and return its dialog. */
async function driveAlt(calls: Call[]) {
  const screen = await render(MediaAltFillDialog);
  (screen.component as unknown as Openable).open(entry());
  await expect.poll(() => calls.some((c) => c.url.includes('mediaAltPreview'))).toBe(true);
  return dialogOf(screen, 'cairn-alt-dialog');
}

/** Drive the replace upload and its preview post and return its dialog. */
async function driveReplace(calls: Call[]) {
  vi.mocked(ingest.ingestFile).mockResolvedValue({
    blob: new Blob([PNG_BYTES], { type: 'image/png' }),
    contentType: 'image/png',
    width: 1,
    height: 1,
  });
  const record = entry({ hash: 'fedcba9876543210', slug: 'meadow', displayName: 'Meadow' });
  vi.mocked(ingest.sendUpload).mockResolvedValue(
    new Response(JSON.stringify({ type: 'success', status: 200, data: devalueStringify({ record, reused: false }) })),
  );
  const screen = await mountReplace();
  (screen.component as unknown as Openable).open(entry());
  const dialog = dialogOf(screen, 'cairn-replace-dialog');
  await expect.poll(() => dialog.open).toBe(true);
  const fileInput = dialog.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File([PNG_BYTES], 'meadow-v2.png', { type: 'image/png' });
  Object.defineProperty(fileInput, 'files', { value: [file], configurable: true });
  fileInput.dispatchEvent(new Event('change', { bubbles: true }));
  await expect.poll(() => calls.some((c) => c.url.includes('mediaReplacePreview'))).toBe(true);
  return dialog;
}

/** Drive the bulk delete post and return its dialog. */
async function driveBulk(calls: Call[]) {
  const screen = await render(MediaBulkDeleteDialog, { assets: [entry()], usage: {}, onfinished: () => {} });
  (screen.component as unknown as Openable).open(['0123456789abcdef']);
  const dialog = dialogOf(screen, 'cairn-bulk-dialog');
  await expect.poll(() => dialog.open).toBe(true);
  buttonLike(dialog, /^delete\s+1$/i).click();
  await expect.poll(() => calls.some((c) => c.url.includes('mediaBulkDelete'))).toBe(true);
  return dialog;
}

/** Drive the orphan scan, then the purge when the scan found something, and return its dialog. */
async function driveOrphans(calls: Call[]) {
  const screen = await render(MediaOrphanTools, { brokenWhereUsed: () => '' });
  (screen.component as unknown as Openable).open();
  const dialog = dialogOf(screen, 'cairn-orphan-dialog');
  await expect.poll(() => dialog.open).toBe(true);
  await expect.poll(() => calls.some((c) => c.url.includes('mediaOrphanScan'))).toBe(true);
  return dialog;
}

async function purgeOrphans(dialog: HTMLDialogElement, calls: Call[]) {
  await expect.poll(() => dialog.textContent ?? '').toMatch(/orphaned files/i);
  dialog.querySelector<HTMLInputElement>('[aria-label="Orphaned files"] input[type="checkbox"]')!.click();
  const purge = buttonLike(dialog, /^purge/i);
  await expect.poll(() => purge.disabled).toBe(false);
  purge.click();
  const confirmInput = (await vi.waitFor(() => {
    const el = dialog.querySelector<HTMLInputElement>('#cairn-ml-purge-confirm');
    if (!el) throw new Error('confirm not shown');
    return el;
  })) as HTMLInputElement;
  confirmInput.value = '1';
  confirmInput.dispatchEvent(new Event('input', { bubbles: true }));
  const submit = [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => /^purge\s+\d/i.test(b.textContent?.trim() ?? '') && b !== purge,
  )!;
  await expect.poll(() => submit.disabled).toBe(false);
  submit.click();
  await expect.poll(() => calls.some((c) => c.url.includes('mediaOrphanPurge'))).toBe(true);
}

beforeEach(() => {
  vi.mocked(ingest.ingestFile).mockReset();
  vi.mocked(ingest.sendUpload).mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('media dialog posts', () => {
  it('sends each of the five media posts with a manual redirect', async () => {
    const calls = stubFetch(() => false);
    await driveAlt(calls);
    await driveReplace(calls);
    await driveBulk(calls);
    const orphans = await driveOrphans(calls);
    await purgeOrphans(orphans, calls);

    const posted = (needle: string) => calls.filter((c) => c.url.includes(needle));
    for (const needle of ['mediaAltPreview', 'mediaReplacePreview', 'mediaBulkDelete', 'mediaOrphanScan', 'mediaOrphanPurge']) {
      expect(posted(needle).length, needle).toBe(1);
      expect(posted(needle)[0].init.redirect, needle).toBe('manual');
    }
  });

  it('fetches no sign-in page and shows the same failure for an expired session in each media dialog', async () => {
    // The scan stays live so the purge is reachable; every other post meets the expired session.
    const calls = stubFetch((url) => !url.includes('mediaOrphanScan'));

    const alt = await driveAlt(calls);
    await expect.poll(() => alt.textContent ?? '').toMatch(/usage could not be fully verified/i);
    expect(alt.textContent ?? '').toMatch(/check usage again/i);

    const replace = await driveReplace(calls);
    await expect.poll(() => replace.textContent ?? '').toMatch(/usage could not be fully verified/i);

    const bulk = await driveBulk(calls);
    await expect.poll(() => bulk.textContent ?? '').toMatch(/the delete could not be completed\. please try again\./i);

    const orphans = await driveOrphans(calls);
    await purgeOrphans(orphans, calls);
    await expect.poll(() => orphans.textContent ?? '').toMatch(/the purge could not be completed\. please try again\./i);

    for (const needle of ['mediaAltPreview', 'mediaReplacePreview', 'mediaBulkDelete', 'mediaOrphanScan', 'mediaOrphanPurge']) {
      expect(calls.filter((c) => c.url.includes(needle)).length, needle).toBe(1);
    }
    expect(calls.some((c) => c.url.includes('/admin/login'))).toBe(false);
  });
});
