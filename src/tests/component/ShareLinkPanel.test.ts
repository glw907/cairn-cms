import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { stringify as devalueStringify } from 'devalue';
import ShareLinkPanel from '../../lib/admin/ShareLinkPanel.svelte';

function mount() {
  return render(ShareLinkPanel, {
    conceptId: 'posts',
    entryId: '2026-06-01-hello',
    csrf: () => 'csrf-tok',
  });
}

describe('ShareLinkPanel: the busy idiom (native disabled, no guarded marker)', () => {
  it('carries native disabled on the share button while minting, and no aria-disabled', async () => {
    let resolveFetch!: (res: Response) => void;
    const pending = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    const spy = vi.fn(() => pending);
    vi.stubGlobal('fetch', spy);
    try {
      const screen = await mount();
      const shareButton = () => screen.container.querySelector<HTMLButtonElement>('button.btn-ghost');
      await screen.getByRole('button', { name: /share preview link/i }).click();
      await expect.poll(() => shareButton()?.disabled).toBe(true);
      expect(shareButton()?.hasAttribute('aria-disabled')).toBe(false);
      resolveFetch({
        type: 'basic',
        status: 200,
        text: async () =>
          JSON.stringify({ type: 'success', status: 200, data: devalueStringify({ url: 'https://x/p/1', expiresAt: 0 }) }),
      } as unknown as Response);
      await expect.poll(() => shareButton()?.disabled).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('ShareLinkPanel: the Clipboard-absent copy path', () => {
  it('selects the field instead of calling a nonexistent clipboard', async () => {
    const spy = vi.fn(async () => ({
      type: 'basic',
      status: 200,
      text: async () =>
        JSON.stringify({ type: 'success', status: 200, data: devalueStringify({ url: 'https://x/p/1', expiresAt: 0 }) }),
    }) as unknown as Response);
    vi.stubGlobal('fetch', spy);
    const originalClipboard = navigator.clipboard;
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    try {
      const screen = await mount();
      await screen.getByRole('button', { name: /share preview link/i }).click();
      await expect.element(screen.getByLabelText('Preview link')).toBeInTheDocument();
      const input = screen.getByLabelText('Preview link').element() as HTMLInputElement;
      const selectSpy = vi.spyOn(input, 'select');
      await screen.getByRole('button', { name: /^copy$/i }).click();
      expect(selectSpy).toHaveBeenCalled();
    } finally {
      Object.defineProperty(navigator, 'clipboard', { value: originalClipboard, configurable: true });
      vi.unstubAllGlobals();
    }
  });
});

describe('ShareLinkPanel: two instances on one page', () => {
  /** Mount two panels, mint a link in each, and run the assertions over both. */
  async function withTwoMinted(assert: (containers: HTMLElement[]) => void) {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      type: 'basic',
      status: 200,
      text: async () =>
        JSON.stringify({ type: 'success', status: 200, data: devalueStringify({ url: 'https://x/p/1', expiresAt: 0 }) }),
    }) as unknown as Response));
    try {
      const containers: HTMLElement[] = [(await mount()).container, (await mount()).container];
      for (const container of containers) {
        container.querySelector('button')!.click();
        await expect.poll(() => container.querySelector('input')).not.toBeNull();
      }
      assert(containers);
    } finally {
      vi.unstubAllGlobals();
    }
  }

  it('gives two share panels on one page two field ids', async () => {
    await withTwoMinted((containers) => {
      const ids = containers.map((c) => c.querySelector('input')!.id);
      expect(ids.every(Boolean)).toBe(true);
      expect(new Set(ids).size).toBe(2);
    });
  });

  it('labels each share field with its own label', async () => {
    await withTwoMinted((containers) => {
      for (const container of containers) {
        const input = container.querySelector('input')!;
        expect([...input.labels!]).toEqual([container.querySelector('label')]);
      }
    });
  });
});
