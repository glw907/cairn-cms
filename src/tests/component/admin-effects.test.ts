import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { createRawSnippet } from 'svelte';
import CairnMediaLibrary from '../../lib/admin/CairnMediaLibrary.svelte';
import CairnAdminShell from '../../lib/admin/CairnAdminShell.svelte';
import { resolveNavLayout } from '../../lib/sveltekit/admin-nav.js';
import { defineBlock } from '../../lib/render/registry.js';
import { fields } from '../../lib/content/fields.js';
import type { MediaLibraryEntry } from '../../lib/media/library-entry.js';
import type { MediaLibraryData } from '../../lib/sveltekit/content-routes.js';
import ComponentFormValuesHarness from './_ComponentFormValuesHarness.svelte';

// The behaviors the admin's write-back effects carry, held from the outside: each test drives the
// rendered screen and reads only what an editor or a screen reader sees, so the effects can become
// derived values without these tests changing.

function asset(i: number, over: Partial<MediaLibraryEntry> = {}): MediaLibraryEntry {
  return {
    hash: `e${String(i).padStart(15, '0')}`,
    slug: `asset-${i}`,
    ext: 'webp',
    contentType: 'image/webp',
    displayName: `asset-${i}`,
    alt: `Alt for asset ${i}`,
    width: 800,
    height: 600,
    bytes: 1000,
    createdAt: `2026-03-${String((i % 28) + 1).padStart(2, '0')}T00:00:00.000Z`,
    ...over,
  };
}

function library(assets: MediaLibraryEntry[]): MediaLibraryData {
  return { assets, usage: {}, error: null, flash: null };
}

type Screen = Awaited<ReturnType<typeof render>>;

function tiles(screen: Screen): HTMLElement[] {
  return [...screen.container.querySelectorAll<HTMLElement>('[role="option"]')];
}

function key(el: HTMLElement, k: string): void {
  el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
}

describe('CairnMediaLibrary write-back behaviors', () => {
  it('shows the first page again when the filter changes', async () => {
    // Thirty assets, two of them without alt, so the Needs alt filter leaves 28 rows.
    const assets = Array.from({ length: 30 }, (_, i) => asset(i, i < 2 ? { alt: '' } : {}));
    const screen = await render(CairnMediaLibrary, { data: library(assets) });
    expect(tiles(screen).length).toBe(24);

    await screen.getByRole('button', { name: /load more/i }).click();
    await expect.poll(() => tiles(screen).length).toBe(30);

    await screen.getByRole('searchbox').fill('alt for asset');
    await expect.poll(() => tiles(screen).length).toBe(24);
  });

  it('reseeds the alt, name, and slug fields when another asset is selected', async () => {
    const screen = await render(CairnMediaLibrary, { data: library([asset(1), asset(2)]) });
    const open = async (name: string) => {
      const tile = tiles(screen).find((t) => t.textContent?.includes(name))!;
      tile.focus();
      key(tile, 'Enter');
      await expect.poll(() => screen.container.querySelector('[role="region"]')).not.toBeNull();
    };
    const form = () => screen.container.querySelector<HTMLFormElement>('form[action="?/mediaUpdate"]')!;
    const field = (sel: string) => form().querySelector<HTMLInputElement | HTMLTextAreaElement>(sel)!;

    await open('asset-1');
    await expect.poll(() => field('textarea[name="alt"]').value).toBe('Alt for asset 1');
    await screen.getByRole('textbox', { name: /default alt text/i }).fill('An edit left unsaved');
    expect(field('textarea[name="alt"]').value).toBe('An edit left unsaved');

    await open('asset-2');
    await expect.poll(() => field('textarea[name="alt"]').value).toBe('Alt for asset 2');
    expect(field('input[name="displayName"]').value).toBe('asset-2');
    expect(field('input[name="slug"]').value).toBe('asset-2');
  });

  it('keeps the tile focus in range when the grid shrinks', async () => {
    const assets = [asset(1), asset(2), asset(3, { alt: '' }), asset(4)];
    const screen = await render(CairnMediaLibrary, { data: library(assets) });
    const first = tiles(screen)[0];
    first.focus();
    key(first, 'End');
    await expect.poll(() => tiles(screen)[3].getAttribute('tabindex')).toBe('0');

    const needsAlt = [...screen.container.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) =>
      /needs alt/i.test(r.textContent ?? ''),
    )!;
    needsAlt.click();
    await expect.poll(() => tiles(screen).length).toBe(1);
    expect(tiles(screen)[0].getAttribute('tabindex')).toBe('0');
  });

  it('drops a selected asset from the selection when a filter hides it', async () => {
    const assets = [asset(1), asset(2, { alt: '' })];
    const screen = await render(CairnMediaLibrary, { data: library(assets) });
    const described = tiles(screen).find((t) => t.textContent?.includes('asset-1'))!;
    described.focus();
    key(described, ' ');
    await expect.poll(() => described.getAttribute('aria-selected')).toBe('true');

    const radios = () => [...screen.container.querySelectorAll<HTMLElement>('[role="radio"]')];
    radios().find((r) => /needs alt/i.test(r.textContent ?? ''))!.click();
    await expect.poll(() => tiles(screen).length).toBe(1);
    const status = () =>
      [...screen.container.querySelectorAll('[role="status"]')].map((n) => n.textContent ?? '').join(' ');
    await expect.poll(status).not.toMatch(/\d+ selected/);

    // The pruned asset stays unselected when the filter that hid it is lifted.
    radios().find((r) => /^all/i.test(r.textContent?.trim() ?? ''))!.click();
    await expect.poll(() => tiles(screen).length).toBe(2);
    const back = tiles(screen).find((t) => t.textContent?.includes('asset-1'))!;
    expect(back.getAttribute('aria-selected')).toBe('false');
  });
});

describe('CairnAdminShell command palette', () => {
  const child = createRawSnippet(() => ({ render: () => '<p>page body</p>' }));
  function shellData() {
    const concepts = [
      { id: 'posts', label: 'Posts' },
      { id: 'pages', label: 'Pages' },
    ];
    const editor = { displayName: 'Ed', email: 'ed@example.com', role: 'owner' as const, capability: 'owner' as const };
    return {
      public: false as const,
      siteName: 'Test Site',
      user: editor,
      concepts,
      nav: resolveNavLayout({ layout: undefined, concepts, navMenus: [], editor }),
      pathname: '/admin/posts',
      theme: 'cairn-admin' as const,
      collapsedNav: null as string[] | null,
      csrf: 'test-csrf-token',
      pendingEntries: Promise.resolve(null) as Promise<{ concept: string; id: string; title: string }[] | null>,
      attention: {},
    };
  }

  it('keeps aria-selected and the narration on a command in range when the results shrink', async () => {
    const screen = await render(CairnAdminShell, { data: shellData(), children: child });
    await screen.getByRole('button', { name: /search or jump to/i }).click();
    const dialog = document.querySelector<HTMLDialogElement>('dialog.modal')!;
    const input = screen.getByRole('combobox').element() as HTMLInputElement;
    const options = () => [...dialog.querySelectorAll<HTMLElement>('[role="option"]')];
    await expect.poll(() => options().length).toBeGreaterThan(2);

    // Arrow to the last command.
    for (let i = 0; i < options().length; i++) key(input, 'ArrowDown');
    const last = options().length - 1;
    await expect.poll(() => options()[last].getAttribute('aria-selected')).toBe('true');

    // A query that leaves one command moves the active row onto it.
    input.value = 'live site';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await expect.poll(() => options().length).toBe(1);
    await expect.poll(() => options()[0].getAttribute('aria-selected')).toBe('true');
    expect(input.getAttribute('aria-activedescendant')).toBe(options()[0].id);
    const narration = [...dialog.querySelectorAll('p[aria-live="polite"]')].map((n) => n.textContent ?? '');
    expect(narration).toContain('View the live site, 1 of 1');
  });
});

describe('ComponentForm values', () => {
  const callout = defineBlock({
    build: () => ({ type: 'element' as const, tagName: 'div', properties: {}, children: [] }),
    description: 'd',
    use: 'u',
    name: 'callout',
    label: 'Callout',
    attributes: { tone: fields.select({ label: 'Tone', required: true, options: ['note', 'warning'] }) },
    slots: [{ name: 'title', label: 'Title', kind: 'inline', required: true }],
  });

  it('hands the host the working values of the insert form', async () => {
    const screen = await render(ComponentFormValuesHarness, { def: callout });
    await expect.element(screen.getByTestId('host-title')).not.toHaveTextContent('unset');

    await screen.getByRole('textbox', { name: 'Title' }).fill('Heads up');
    await expect.element(screen.getByTestId('host-title')).toHaveTextContent('Heads up');

    await screen.getByRole('combobox', { name: /tone/i }).selectOptions('warning');
    await expect.element(screen.getByTestId('host-tone')).toHaveTextContent('warning');
  });
});
