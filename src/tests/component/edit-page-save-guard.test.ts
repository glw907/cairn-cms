import { describe, it, expect, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import EditPage from './_EditPageDesk.svelte';
import { ERROR_BANNER_ID } from '../../lib/admin/edit-submit.svelte.js';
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

describe('EditPage required image and reference', () => {
  beforeEach(() => resetEnhance());

  const title: NamedField = { type: 'text', name: 'title', label: 'Title', required: true };
  const hero: NamedField = { type: 'image', name: 'hero', label: 'Hero', required: true };
  const author: NamedField = { type: 'reference', name: 'author', label: 'Author', concept: 'people', required: true };
  const related: NamedField = {
    type: 'array',
    name: 'related',
    label: 'Related',
    required: true,
    item: { type: 'reference', label: '', concept: 'posts' },
  };
  const gallery: NamedField = {
    type: 'array',
    name: 'gallery',
    label: 'Gallery',
    item: {
      type: 'object',
      label: 'Picture',
      fields: {
        place: { type: 'text', label: 'Place' },
        photo: { type: 'image', label: 'Photo', required: true },
      },
    },
  };

  const aside = (screen: Screen) => screen.container.querySelector('aside')!;
  const banner = (screen: Screen) => screen.container.querySelector<HTMLElement>(`#${ERROR_BANNER_ID}`);
  const imageButton = (screen: Screen) =>
    [...aside(screen).querySelectorAll('button')].find((b) => b.textContent?.includes('Drop an image here'))!;
  const labelled = (screen: Screen, label: string) =>
    aside(screen).querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;

  /** Mount with these fields beside the title, and dirty the body so Save is enabled. */
  async function openWith(fields: NamedField[], over: Partial<EditData> = {}) {
    const screen = await render(EditPage, props({ fields: [title, ...fields], ...over }));
    await makeDirty(screen);
    return screen;
  }

  async function saveWith(fields: NamedField[], over: Partial<EditData> = {}) {
    const screen = await openWith(fields, over);
    bandSave(screen).click();
    return screen;
  }

  /** Check that the save stopped at `button` for `reason`: nothing sent, and Save still enabled. */
  async function expectStoppedAt(screen: Screen, button: HTMLButtonElement, reason: string) {
    await expect.poll(() => document.activeElement === button).toBe(true);
    expect(aside(screen).hasAttribute('hidden')).toBe(false);
    expect(banner(screen)?.textContent).toBe(reason);
    expect(enhanceRuns).toEqual([]);
    expect(saveDisabled(screen)).toEqual([false, false, false]);
  }

  it('stops a save with an empty required image and focuses its button', async () => {
    const screen = await saveWith([hero, author], { flash: 'saved' });
    // The image comes first in the form, so the empty reference after it waits for the next save.
    await expectStoppedAt(screen, imageButton(screen), 'Hero is required');
    // The strip for the save that loaded this page would contradict the refusal.
    expect(screen.container.querySelector('.cairn-feedback')).toBeNull();
  });

  it('stops a save with an empty required reference and focuses its button', async () => {
    const single = await saveWith([author]);
    await expectStoppedAt(single, labelled(single, 'Author'), 'Author is required');
    single.unmount();

    const many = await saveWith([related]);
    await expectStoppedAt(many, labelled(many, 'Add Related'), 'Related is required');
  });

  it('opens the closed row that holds the empty required image', async () => {
    const screen = await openWith([gallery], { frontmatter: { title: 'Hello', gallery: [{ place: 'Hatcher Pass' }] } });
    const toggle = aside(screen).querySelector('[data-cairn-row-toggle]')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    bandSave(screen).click();
    await expectStoppedAt(screen, imageButton(screen), 'Photo is required');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  it('describes the button by the reason and leaves the live region empty', async () => {
    const screen = await saveWith([hero]);
    const button = imageButton(screen);
    await expect.poll(() => document.activeElement === button).toBe(true);
    expect(button.getAttribute('aria-describedby')).toBe(banner(screen)!.id);
    // ARIA has no invalid state for a button.
    expect(button.hasAttribute('aria-invalid')).toBe(false);
    expect(screen.container.querySelector('[aria-live="assertive"]')?.textContent).toBe('');
  });

  it('speaks the reason each time when the button already has focus', async () => {
    const spoken = (screen: Screen) => screen.container.querySelector('[aria-live="assertive"]')?.textContent ?? '';
    const screen = await saveWith([hero]);
    await expect.poll(() => document.activeElement === imageButton(screen)).toBe(true);
    expect(spoken(screen)).toBe('');

    // A keyboard save leaves focus where it is, so no focus event reads the description.
    const saveByKey = () =>
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true }));
    saveByKey();
    await expect.poll(() => spoken(screen).replace(/\u200b/g, '')).toBe('Hero is required');
    const first = spoken(screen);
    saveByKey();
    await expect.poll(() => spoken(screen)).not.toBe(first);
    expect(spoken(screen).replace(/\u200b/g, '')).toBe('Hero is required');
    expect(enhanceRuns).toEqual([]);
  });

  it('speaks a reason that repeats the refusal the page loaded with', async () => {
    const screen = await render(EditPage, {
      ...props({ fields: [title, hero] }),
      form: { error: 'Hero is required' },
    });
    const spoken = () => screen.container.querySelector('[aria-live="assertive"]')?.textContent ?? '';
    await makeDirty(screen);
    const before = spoken();
    expect(before.replace(/\u200b/g, '')).toBe('Hero is required');
    // Open Details so the button can hold focus before the save.
    aside(screen).removeAttribute('hidden');
    imageButton(screen).focus();
    expect(document.activeElement).toBe(imageButton(screen));
    bandSave(screen).form!.requestSubmit();
    await expect.poll(() => banner(screen)?.textContent).toBe('Hero is required');
    await expect.poll(spoken).not.toBe(before);
    expect(spoken().replace(/\u200b/g, '')).toBe('Hero is required');
  });

  it('retires an earlier refusal when a later save stops', async () => {
    const linkTargets = [{ concept: 'people', id: 'jane', permalink: '/people/jane', title: 'Jane Doe', draft: false }];
    const screen = await render(EditPage, {
      ...props({ fields: [title, author], linkTargets }),
      form: { error: 'An earlier refusal.' },
    });
    const live = () => screen.container.querySelector('[aria-live="assertive"]')?.textContent;
    expect(banner(screen)?.textContent).toBe('An earlier refusal.');
    await makeDirty(screen);
    bandSave(screen).click();
    await expect.poll(() => banner(screen)?.textContent).toBe('Author is required');
    expect(live()).toBe('');

    labelled(screen, 'Author').click();
    await screen.getByRole('button', { name: /Jane Doe/ }).click();
    await expect.poll(() => banner(screen)).toBeNull();
    expect(live()).toBe('');
  });

  it('drops the reason once the field is filled, and not before', async () => {
    const linkTargets = [
      { concept: 'people', id: 'jane', permalink: '/people/jane', title: 'Jane Doe', draft: false },
      { concept: 'posts', id: 'other', permalink: '/posts/other', title: 'Other post', draft: false },
    ];
    const optionalRelated = { ...related, required: false } as NamedField;
    const screen = await saveWith([author, optionalRelated], { linkTargets });
    const button = labelled(screen, 'Author');
    await expect.poll(() => document.activeElement === button).toBe(true);

    labelled(screen, 'Add Related').click();
    await screen.getByRole('button', { name: /Other post/ }).click();
    await expect.poll(() => aside(screen).querySelector('input[name="related"]')).not.toBeNull();
    expect(banner(screen)?.textContent).toBe('Author is required');
    expect(button.getAttribute('aria-describedby')).toBe(ERROR_BANNER_ID);

    button.click();
    await screen.getByRole('button', { name: /Jane Doe/ }).click();
    await expect.poll(() => banner(screen)).toBeNull();
    expect(button.hasAttribute('aria-describedby')).toBe(false);
  });

  it('sends the save when each required image and reference is filled', async () => {
    const optionalImage: NamedField = { type: 'image', name: 'cover', label: 'Cover' };
    const optionalReference: NamedField = { type: 'reference', name: 'editor', label: 'Editor', concept: 'people' };
    const image = { src: 'media:photo.0123456789abcdef', alt: 'A photo' };
    const screen = await saveWith([optionalImage, optionalReference, hero, author, related, gallery], {
      frontmatter: { title: 'Hello', hero: image, author: 'jane', related: ['other'], gallery: [{ photo: image }] },
    });
    await expect.poll(() => enhanceRuns.length).toBe(1);
    expect(banner(screen)).toBeNull();
  });
});
