import { describe, it, expect, afterEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { stringify as devalueStringify } from 'devalue';
// EditPage's lifecycle controls render into the topbar context portal, so this harness mounts it
// joined to that band the same way EditPage.test.ts does.
import EditPage from './_EditPageDesk.svelte';
import type { NamedField } from '../../lib/content/types.js';
import type { LinkTarget } from '../../lib/content/manifest.js';

function tidyProps(body: string) {
  return {
    data: {
      conceptId: 'posts',
      id: '2026-05-hello',
      label: 'Posts',
      singular: 'Post',
      fields: [{ type: 'text', name: 'title', label: 'Title', required: true }] satisfies NamedField[],
      frontmatter: { title: 'Hello' },
      body,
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
      tidy: { enabled: true, model: 'claude-sonnet-4-6', conventions: { enDashRanges: false, smartQuotes: false, brandCaps: false } },
      advisories: [],
      orphanTags: [],
      siteName: 'Test Site',
    },
    registry: undefined,
  };
}

/** Answers the tidy action with one SvelteKit action result that carries the corrected text. */
function stubTidyFetch(corrected: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        ({
          type: 'basic',
          status: 200,
          text: async () =>
            JSON.stringify({
              type: 'success',
              status: 200,
              data: devalueStringify({ corrected, model: 'claude-sonnet-4-6', usage: {} }),
            }),
        }) as unknown as Response,
    ),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('EditPage Undo tidy chip', () => {
  it('drops the Undo tidy chip when the text changes after a tidy', async () => {
    stubTidyFetch('We can accommodate the crowd.');
    const screen = await render(EditPage, tidyProps('We can accomodate the crowd.'));
    await expect.poll(() => screen.container.querySelector('.cm-content'), { timeout: 20000 }).not.toBeNull();
    const tidy = () =>
      Array.from(screen.container.querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => b.getAttribute('aria-label') === 'Tidy',
      );
    await expect.poll(() => tidy()).toBeTruthy();
    tidy()!.click();
    await expect.poll(() => document.querySelector('[data-testid="tidy-review"]'), { timeout: 8000 }).not.toBeNull();
    const apply = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-testid="tidy-review"] button')).find(
      (b) => (b.textContent ?? '').trim().startsWith('Apply'),
    );
    apply!.click();
    const chip = () => screen.container.querySelector('[data-testid="tidy-undo-chip"]');
    await expect.poll(chip).not.toBeNull();

    screen.container.querySelector<HTMLElement>('.cm-content')!.focus();
    await userEvent.keyboard('x');
    await expect.poll(() => screen.container.querySelector<HTMLInputElement>('input[name="body"]')?.value).toContain('x');
    await expect.poll(chip).toBeNull();
  });
});
