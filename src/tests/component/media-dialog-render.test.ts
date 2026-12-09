import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { stringify as devalueStringify } from 'devalue';
import CairnMediaLibrary from '../../lib/admin/CairnMediaLibrary.svelte';
import compiledAdminCss from '../../../dist/admin/cairn-admin.css?inline';
import type { MediaLibraryEntry } from '../../lib/media/library-entry.js';
import type { MediaLibraryData } from '../../lib/sveltekit/content-routes.js';
import type { MediaUsageInfo } from '../../lib/sveltekit/content-routes-media-library.js';

// The media dialogs as they paint under the compiled admin sheet: the bulk delete's description
// and its lists, and the orphan scan's Purge at rest. The sheet ships without Preflight, so a list
// keeps the browser's 40px start padding unless its markup clears it.

function entry(hash: string, slug: string): MediaLibraryEntry {
  return {
    hash,
    slug,
    ext: 'webp',
    contentType: 'image/webp',
    displayName: slug,
    alt: 'An image',
    width: 800,
    height: 600,
    bytes: 12345,
    createdAt: '2026-03-04T00:00:00.000Z',
  };
}

const USED = entry('aaaa111122223333', 'first-light');
const FREE_A = entry('cccc777788889999', 'meadow-fence');
const FREE_B = entry('dddd000011112222', 'old-pylon');

function usageFor(count: number): MediaUsageInfo {
  return {
    count,
    entries: Array.from({ length: count }, (_, i) => ({
      concept: 'posts',
      id: `post-${i}`,
      title: `Post ${i}`,
      origin: { kind: 'published' as const },
    })),
  };
}

function fixture(): MediaLibraryData {
  return { assets: [USED, FREE_A, FREE_B], usage: { [USED.hash]: usageFor(2) }, error: null, flash: null };
}

function successBody(data: unknown): string {
  return JSON.stringify({ type: 'success', status: 200, data: devalueStringify(data) });
}

type Screen = Awaited<ReturnType<typeof render>>;

let sheet: HTMLStyleElement;

beforeEach(() => {
  document.documentElement.setAttribute('data-theme', 'cairn-admin');
  sheet = document.createElement('style');
  sheet.textContent = compiledAdminCss;
  document.head.appendChild(sheet);
});

afterEach(() => {
  document.documentElement.removeAttribute('data-theme');
  sheet.remove();
  vi.unstubAllGlobals();
});

/** Selects all three assets and opens the bulk delete from the selection bar. */
async function openBulkDelete(screen: Screen): Promise<HTMLDialogElement> {
  for (const option of screen.container.querySelectorAll<HTMLElement>('[role="option"]')) {
    option.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
  }
  await expect.poll(() => screen.container.querySelector('[aria-label="Selection actions"]')).not.toBeNull();
  const bar = screen.container.querySelector('[aria-label="Selection actions"]')!;
  [...bar.querySelectorAll('button')].find((b) => /^delete\s/i.test(b.textContent?.trim() ?? ''))!.click();
  const dialog = screen.container.querySelector('[data-testid="cairn-bulk-dialog"]') as HTMLDialogElement;
  await expect.poll(() => dialog.open).toBe(true);
  return dialog;
}

function listPaddings(dialog: HTMLDialogElement): string[] {
  return [...dialog.querySelectorAll('ul')].map((list) => getComputedStyle(list).paddingInlineStart);
}

describe('bulk delete dialog rendering', () => {
  it('reads skipped and Each as two sentences', async () => {
    const screen = await render(CairnMediaLibrary, { data: fixture() });
    const dialog = await openBulkDelete(screen);
    const description = dialog.querySelector('#cairn-ml-bulk-desc')!.textContent!.replace(/\s+/g, ' ');
    expect(description).toContain('1 is still used and will be skipped. Each one is checked again');
  });

  it('sets no padding on the skipped and failed lists', async () => {
    const result = {
      deleted: [FREE_A.hash],
      skipped: [{ hash: USED.hash, reason: 'still-referenced' as const, usage: usageFor(2).entries }],
      failed: [{ hash: FREE_B.hash, error: 'The storage delete failed.' }],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ status: 200, text: async () => successBody(result) }) as unknown as Response),
    );

    const screen = await render(CairnMediaLibrary, { data: fixture() });
    const dialog = await openBulkDelete(screen);
    // The review lists: will-delete (padded by its own p-2) and will-skip.
    expect(listPaddings(dialog)).toEqual(['8px', '0px']);

    [...dialog.querySelectorAll('button')].find((b) => /^delete\s+2,\s*skip\s+1$/i.test(b.textContent?.trim() ?? ''))!.click();
    await expect.poll(() => dialog.textContent ?? '').toMatch(/on the recheck/);
    // The summary lists: skipped on the recheck, then failed.
    expect(listPaddings(dialog)).toEqual(['0px', '0px']);
  });
});

describe('orphan scan rendering', () => {
  it('renders Purge disabled when nothing is chosen', async () => {
    const scan = { orphanedBytes: [{ key: 'media/a3/a3f81c0e9b2d4f.jpg', hash: 'a3f81c0e9b2d4f00' }], brokenRefs: [] };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ status: 200, text: async () => successBody(scan) }) as unknown as Response),
    );

    const screen = await render(CairnMediaLibrary, { data: fixture() });
    [...screen.container.querySelectorAll<HTMLButtonElement>('button')]
      .find((b) => /find orphaned files/i.test(b.textContent ?? ''))!
      .click();
    const dialog = screen.container.querySelector('[data-testid="cairn-orphan-dialog"]') as HTMLDialogElement;
    await expect.poll(() => dialog.textContent ?? '').toMatch(/0 of 1 selected/);

    const purge = [...dialog.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      /^purge 0 files$/i.test(b.textContent?.trim() ?? ''),
    )!;
    expect(purge.disabled).toBe(true);

    // The oracle is the compiled sheet's own disabled small button, painted beside it.
    const reference = document.createElement('button');
    reference.className = 'btn btn-sm';
    reference.disabled = true;
    reference.textContent = 'Reference';
    purge.parentElement!.appendChild(reference);
    try {
      expect(getComputedStyle(purge).backgroundColor).toBe(getComputedStyle(reference).backgroundColor);
      expect(getComputedStyle(purge).color).toBe(getComputedStyle(reference).color);
    } finally {
      reference.remove();
    }
  });
});
