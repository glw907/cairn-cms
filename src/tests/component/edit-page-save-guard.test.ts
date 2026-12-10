import { describe, it, expect, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import EditPage from './_EditPageDesk.svelte';
import type { NamedField } from '../../lib/content/types.js';
import type { EditData } from '../../lib/sveltekit/content-routes.js';
import { enhanceRuns, resetEnhance } from './_app-forms.js';

// The edit screen renders Save three times: the visible button in the band, the band's sr-only
// default button that Enter in a field submits through, and the narrow-width bottom bar's button.
// All three read one guard, so these tests check every copy agrees in each state.

function props(over: Partial<EditData> = {}) {
  return {
    data: {
      conceptId: 'posts',
      id: '2026-05-hello',
      label: 'Posts',
      singular: 'Post',
      fields: [{ type: 'text', name: 'title', label: 'Title', required: true }] satisfies NamedField[],
      frontmatter: { title: 'Hello' },
      body: 'The body.',
      title: 'Hello',
      isNew: false,
      flash: 'saved' as EditData['flash'],
      error: null,
      slug: 'hello',
      address: '/posts/hello',
      linkTargets: [],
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

type Screen = Awaited<ReturnType<typeof render>>;

const bandSave = (screen: Screen) =>
  screen.container.querySelector<HTMLButtonElement>(
    '[data-testid="cairn-band"] button[type="submit"][form="cairn-edit-form"]:not([formaction]):not(.sr-only)',
  )!;
const defaultSave = (screen: Screen) =>
  screen.container.querySelector<HTMLButtonElement>('[data-testid="cairn-band"] button.sr-only[type="submit"]')!;
const barSave = (screen: Screen) =>
  screen.container.querySelector<HTMLButtonElement>(
    '[data-testid="cairn-edit-actionbar"] button[type="submit"]:not([formaction])',
  )!;
/** The disabled state of every Save copy, band first, then the default button, then the bar. */
const saveDisabled = (screen: Screen) => [bandSave(screen), defaultSave(screen), barSave(screen)].map((b) => b.disabled);
const saveState = (screen: Screen) => screen.container.querySelector('.cairn-save-state')?.textContent?.trim() ?? '';

/** Dirty the body with a toolbar chord, and wait for the indicator to notice. */
async function makeDirty(screen: Screen) {
  await expect.poll(() => screen.container.querySelector('.cm-content')).not.toBeNull();
  const card = screen.container.querySelector('[role="toolbar"]')!.closest('.card-shell')!;
  card.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true, bubbles: true, cancelable: true }));
  await expect.poll(() => saveState(screen)).toBe('Unsaved changes');
}

describe('EditPage Save guard', () => {
  beforeEach(() => resetEnhance());

  it('disables Save in the band and the bottom bar on a clean saved entry', async () => {
    const screen = await render(EditPage, props());
    await expect.poll(() => barSave(screen)).not.toBeNull();
    expect(saveDisabled(screen)).toEqual([true, true, true]);
  });

  it('enables both on a new entry', async () => {
    const screen = await render(EditPage, props({ isNew: true, flash: null, published: false }));
    await expect.poll(() => barSave(screen)).not.toBeNull();
    expect(saveDisabled(screen)).toEqual([false, false, false]);
  });

  it('enables both once the text changes', async () => {
    const screen = await render(EditPage, props());
    await makeDirty(screen);
    expect(saveDisabled(screen)).toEqual([false, false, false]);
  });

  it('disables both while a save runs', async () => {
    const screen = await render(EditPage, props());
    await makeDirty(screen);
    bandSave(screen).click();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    expect(saveDisabled(screen)).toEqual([true, true, true]);
  });
});
