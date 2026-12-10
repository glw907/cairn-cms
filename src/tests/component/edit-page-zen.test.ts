import { describe, it, expect } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
// Zen unmounts the band and the bottom bar, so every visible Save and Publish is gone. These
// tests drive the keyboard paths that must still work with no visible submitter: the publish
// chord, and Enter in a Details field.
import EditPage from './_EditPageDesk.svelte';
import type { NamedField } from '../../lib/content/types.js';
import type { LinkTarget } from '../../lib/content/manifest.js';

function postProps(over = {}) {
  return {
    data: {
      conceptId: 'posts',
      id: '2026-05-hello',
      label: 'Posts',
      singular: 'Post',
      fields: [
        { type: 'text', name: 'title', label: 'Title', required: true },
        { type: 'date', name: 'date', label: 'Date' },
        { type: 'boolean', name: 'draft', label: 'Draft' },
      ] satisfies NamedField[],
      frontmatter: { title: 'Hello', date: '2026-05-01', draft: false },
      body: 'The body.',
      title: 'Hello',
      isNew: false,
      flash: null,
      error: null,
      slug: 'hello',
      address: '/posts/hello',
      linkTargets: [] as LinkTarget[],
      fragmentTargets: null,
      routable: true,
      mediaTargets: {},
      mediaLibrary: {},
      inboundLinks: [],
      pending: false,
      published: true,
      publishActions: [],
      preview: null,
      siteDictionary: [],
      tidy: { enabled: false, model: 'claude-sonnet-4-6', conventions: { enDashRanges: false, smartQuotes: false, brandCaps: false } },
      advisories: [],
      orphanTags: [],
      siteName: 'Test Site',
      ...over,
    },
    registry: undefined,
  };
}

function chord(init: KeyboardEventInit) {
  window.dispatchEvent(new KeyboardEvent('keydown', { ctrlKey: true, bubbles: true, cancelable: true, ...init }));
}

async function makeDirty(screen: Awaited<ReturnType<typeof render>>) {
  await expect.poll(() => screen.container.querySelector('.cm-content')).not.toBeNull();
  const card = screen.container.querySelector('[role="toolbar"]')!.closest('.card-shell')!;
  card.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true, bubbles: true, cancelable: true }));
  await expect
    .poll(() => screen.container.querySelector('.cairn-save-state')?.textContent?.trim() ?? '')
    .toBe('Unsaved changes');
}

async function enterZen(screen: Awaited<ReturnType<typeof render>>) {
  chord({ key: '.', shiftKey: true });
  await expect.poll(() => screen.container.querySelector('[data-testid="cairn-band"]')).toBeNull();
}

/** Records each submit's formaction and cancels it, so the page never navigates. */
function captureSubmits() {
  const posted: Array<string | null> = [];
  const stop = (e: SubmitEvent) => {
    e.preventDefault();
    posted.push((e.submitter as HTMLButtonElement | null)?.getAttribute('formaction') ?? '?/save');
  };
  document.addEventListener('submit', stop, true);
  return { posted, release: () => document.removeEventListener('submit', stop, true) };
}

describe('EditPage under zen', () => {
  it('publishes from the keyboard under zen', async () => {
    const screen = await render(EditPage, postProps());
    await makeDirty(screen);
    await enterZen(screen);
    const { posted, release } = captureSubmits();
    try {
      chord({ key: 's', shiftKey: true });
      await expect.poll(() => posted).toEqual(['?/publish']);
    } finally {
      release();
    }
  });

  it('does nothing from the keyboard under zen when there is nothing to publish', async () => {
    const screen = await render(EditPage, postProps());
    await enterZen(screen);
    const { posted, release } = captureSubmits();
    try {
      chord({ key: 's', shiftKey: true });
      await new Promise((r) => setTimeout(r, 100));
      expect(posted).toEqual([]);
    } finally {
      release();
    }
  });

  it('saves, never publishes, on Enter in a Details field under zen', async () => {
    const screen = await render(EditPage, postProps());
    await makeDirty(screen);
    await enterZen(screen);
    chord({ key: '.' });
    const field = screen.container.querySelector<HTMLInputElement>('input[name="date"]')!;
    await expect.poll(() => field.checkVisibility()).toBe(true);
    field.focus();
    const { posted, release } = captureSubmits();
    try {
      await userEvent.keyboard('{Enter}');
      await expect.poll(() => posted).toEqual(['?/save']);
    } finally {
      release();
    }
  });

  it('returns focus to More actions when Details closes below sm', async () => {
    await page.viewport(390, 800);
    try {
      const screen = await render(EditPage, postProps());
      const more = screen.getByRole('button', { name: 'More actions' });
      await more.click();
      await screen.container.querySelector<HTMLButtonElement>('#cairn-edit-actions-menu li.sm\\:hidden button')!.click();
      const field = screen.container.querySelector<HTMLInputElement>('input[name="date"]')!;
      await expect.poll(() => field.checkVisibility()).toBe(true);
      chord({ key: 'Escape', ctrlKey: false });
      await expect.poll(() => field.checkVisibility()).toBe(false);
      expect(document.activeElement).toBe(more.element());
    } finally {
      await page.viewport(1280, 720);
    }
  });
});
