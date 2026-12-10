import { describe, it, expect, afterEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { stringify as devalueStringify } from 'devalue';
// Mounts EditPage under the same key CairnAdmin uses, so a rerender with a new id destroys the
// screen and mounts a fresh one, as a hop between entries does in the running admin.
import EditPageKeyed from './_EditPageKeyed.svelte';
import type { NamedField } from '../../lib/content/types.js';
import type { LinkTarget } from '../../lib/content/manifest.js';

function tidyProps(body: string, id = '2026-05-hello') {
  return {
    data: {
      conceptId: 'posts',
      id,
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

const tidyButton = (container: Element) =>
  Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.getAttribute('aria-label') === 'Tidy',
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('EditPage Undo tidy chip', () => {
  it('shows the Undo tidy chip again when the text returns to the tidied text', async () => {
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
                data: devalueStringify({ corrected: 'We can accommodate the crowd.', model: 'claude-sonnet-4-6', usage: {} }),
              }),
          }) as unknown as Response,
      ),
    );
    const screen = await render(EditPageKeyed, tidyProps('We can accomodate the crowd.'));
    await expect.poll(() => screen.container.querySelector('.cm-content'), { timeout: 20000 }).not.toBeNull();
    await expect.poll(() => tidyButton(screen.container)).toBeTruthy();
    tidyButton(screen.container)!.click();
    await expect.poll(() => document.querySelector('[data-testid="tidy-review"]'), { timeout: 8000 }).not.toBeNull();
    const apply = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-testid="tidy-review"] button')).find(
      (b) => (b.textContent ?? '').trim().startsWith('Apply'),
    );
    apply!.click();
    const chip = () => screen.container.querySelector('[data-testid="tidy-undo-chip"]');
    const bodyValue = () => screen.container.querySelector<HTMLInputElement>('input[name="body"]')?.value;
    await expect.poll(chip).not.toBeNull();
    const tidied = bodyValue();

    screen.container.querySelector<HTMLElement>('.cm-content')!.focus();
    await userEvent.keyboard('x');
    await expect.poll(chip).toBeNull();

    await userEvent.keyboard('{Backspace}');
    await expect.poll(bodyValue).toBe(tidied);
    await expect.poll(chip).not.toBeNull();
  });
});

describe('EditPage tidy request', () => {
  it('aborts a tidy in flight when the screen is destroyed', async () => {
    let signal: AbortSignal | undefined;
    const fetchSpy = vi.fn((_url: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise<Response>(() => {});
    });
    vi.stubGlobal('fetch', fetchSpy);
    const screen = await render(EditPageKeyed, tidyProps('We can accomodate the crowd.'));
    await expect.poll(() => screen.container.querySelector('.cm-content'), { timeout: 20000 }).not.toBeNull();
    await expect.poll(() => tidyButton(screen.container)).toBeTruthy();
    tidyButton(screen.container)!.click();
    await expect.poll(() => fetchSpy.mock.calls.length).toBeGreaterThan(0);
    expect(signal?.aborted).toBe(false);

    // A new id remounts the screen, destroying the one that sent the request.
    await screen.rerender(tidyProps('second body', '2026-06-other'));
    await expect.poll(() => signal?.aborted).toBe(true);
  });
});
