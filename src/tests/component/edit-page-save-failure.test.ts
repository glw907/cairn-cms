import { describe, it, expect, beforeEach, beforeAll, afterAll } from 'vitest';
import { render } from 'vitest-browser-svelte';
import compiledAdminCss from '../../../dist/admin/cairn-admin.css?inline';
import EditPage from './_EditPageDesk.svelte';
import type { NamedField } from '../../lib/content/types.js';
import type { EditData } from '../../lib/sveltekit/content-routes.js';
import { applyActionCalls, enhanceRuns, resetEnhance, settleEnhance } from './_app-forms.js';

// The edit form submits through the enhanced path, so a failed save answers in place instead of
// replacing the page. These tests drive the component with the answers a server or a failed fetch
// would give, through the $app/forms stand-in. The real document reload a successful save ends in,
// and the dictionary commit that must land before the request, are covered by the showcase e2e
// (edit-save-failure.spec.ts), where a real browser and a real kit run them.

const NOTICE = 'That did not go through. Your text is still here; please try again.';
const SESSION_NOTICE = 'Your session ended. Please sign in again in a new tab, then save. Your text is still here.';

function props(over = {}) {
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

const saveSelector =
  '[data-testid="cairn-band"] button[type="submit"][form="cairn-edit-form"]:not([formaction]):not(.sr-only)';
const saveButton = (screen: Screen) => screen.container.querySelector<HTMLButtonElement>(saveSelector)!;
const publishButton = (screen: Screen) =>
  screen.container.querySelector<HTMLButtonElement>('button[formaction^="?/publish"]')!;
const saveState = (screen: Screen) =>
  screen.container.querySelector('.cairn-save-state')?.textContent?.trim() ?? '';
/** The visible notice strip's message; the screen-reader live region repeats it, so it is not the one to read. */
const notice = (screen: Screen) =>
  screen.container.querySelector('.alert-warning > span')?.textContent?.trim() ?? '';
/** The assertive live region's raw text, nonce mark included. */
const assertive = (screen: Screen) =>
  screen.container.querySelector('[aria-live="assertive"]')?.textContent ?? '';
/** Whether the editing surface accepts typing. */
const editorWritable = (screen: Screen) =>
  screen.container.querySelector('.cm-content')?.getAttribute('contenteditable') === 'true';
const bodyValue = (screen: Screen) =>
  screen.container.querySelector<HTMLInputElement>('input[name="body"]')!.value;

/** Dirty the body with a toolbar chord, and wait for the indicator to notice. */
async function makeDirty(screen: Screen) {
  await expect.poll(() => screen.container.querySelector('.cm-content')).not.toBeNull();
  const card = screen.container.querySelector('[role="toolbar"]')!.closest('.card-shell')!;
  card.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true, bubbles: true, cancelable: true }));
  await expect.poll(() => saveState(screen)).toBe('Unsaved changes');
}

/** Dirty the page, press Save, and wait until the stand-in kit has "sent" the request. */
async function submitSave(screen: Screen) {
  await makeDirty(screen);
  saveButton(screen).click();
  await expect.poll(() => enhanceRuns.length).toBe(1);
}

/**
 * Count the navigations the document starts, and cancel each so a test page that wrongly follows a
 * redirect stays put. Returns the running count and a stop function.
 */
function watchNavigations() {
  const nav = (window as unknown as { navigation: EventTarget }).navigation;
  const seen: string[] = [];
  const onNavigate = (event: Event) => {
    seen.push((event as Event & { destination: { url: string } }).destination.url);
    event.preventDefault();
  };
  nav.addEventListener('navigate', onNavigate);
  return { seen, stop: () => nav.removeEventListener('navigate', onNavigate) };
}

describe('EditPage failed submit', () => {
  beforeEach(() => resetEnhance());

  it('keeps the writing and the Saved flash off after a server failure, and applies the failure in place', async () => {
    const screen = await render(EditPage, props());
    // Precondition: the page opened from ?saved=1 with the flash up.
    expect(screen.container.querySelector('.cairn-feedback')).not.toBeNull();
    await submitSave(screen);
    const typed = bodyValue(screen);
    expect(saveButton(screen).textContent).toContain('Saving');

    const failure = { type: 'failure', status: 500, data: { error: 'Could not save.' } };
    settleEnhance(failure);
    await expect.poll(() => applyActionCalls.length).toBe(1);

    expect(applyActionCalls[0]).toBe(failure);
    expect(screen.container.querySelector('.cairn-feedback')).toBeNull();
    expect(saveState(screen)).toBe('Unsaved changes');
    expect(bodyValue(screen)).toBe(typed);
    expect(saveButton(screen).textContent).not.toContain('Saving');
    expect(saveButton(screen).disabled).toBe(false);
    expect(publishButton(screen).disabled).toBe(false);
  });

  it('shows its own message for a failure that carries no text of its own', async () => {
    const screen = await render(EditPage, props());
    await submitSave(screen);
    settleEnhance({ type: 'failure', status: 500, data: {} });
    await expect.poll(() => notice(screen)).toBe(NOTICE);
  });

  it('reads an echoed body as unsaved, not as the new baseline', async () => {
    const screen = await render(EditPage, props());
    await submitSave(screen);
    const typed = bodyValue(screen);
    settleEnhance({ type: 'failure', status: 409, data: { error: 'Edited elsewhere.', body: typed } });
    await expect.poll(() => applyActionCalls.length).toBe(1);

    // The kit puts the failure's data on the page as `form`; the editor's text is the echoed body.
    await screen.rerender({ form: { error: 'Edited elsewhere.', body: typed } });
    expect(bodyValue(screen)).toBe(typed);
    expect(saveState(screen)).toBe('Unsaved changes');
    expect(screen.container.querySelector('.cairn-feedback')).toBeNull();
  });

  it('keeps the writing after an error result and never hands it to applyAction', async () => {
    const screen = await render(EditPage, props());
    await submitSave(screen);
    const typed = bodyValue(screen);

    settleEnhance({ type: 'error', status: 0, error: new Error('Failed to fetch') });
    await expect.poll(() => notice(screen)).toBe(NOTICE);

    expect(applyActionCalls).toEqual([]);
    expect(bodyValue(screen)).toBe(typed);
    expect(saveState(screen)).toBe('Unsaved changes');
    expect(screen.container.querySelector('.cairn-feedback')).toBeNull();
    expect(saveButton(screen).disabled).toBe(false);
  });

  it('treats a redirect to the sign-in page as an ended session, with a new-tab sign-in link', async () => {
    const screen = await render(EditPage, props());
    await submitSave(screen);
    const typed = bodyValue(screen);

    settleEnhance({ type: 'redirect', status: 303, location: '/admin/login' });
    await expect.poll(() => notice(screen)).toBe(SESSION_NOTICE);

    const link = screen.container.querySelector<HTMLAnchorElement>('.alert-warning a')!;
    expect(link.textContent?.trim()).toBe('Sign in');
    expect(link.href).toBe(`${location.origin}/admin/login`);
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener');
    expect(assertive(screen).replace(/\u200b/g, '')).toBe(SESSION_NOTICE);
    expect(applyActionCalls).toEqual([]);
    expect(bodyValue(screen)).toBe(typed);
    expect(saveState(screen)).toBe('Unsaved changes');
    expect(saveButton(screen).disabled).toBe(false);
  });

  it.each([
    ['an absolute cross-origin URL off the concept', 'https://elsewhere.example/admin/login'],
    ['an absolute cross-origin URL on the concept path', 'https://elsewhere.example/admin/posts/2026-05-hello'],
    ['an unparseable location', 'http://['],
  ])('treats a redirect to %s as a plain failure, never an ended session or a navigation', async (_name, target) => {
    const screen = await render(EditPage, props());
    await submitSave(screen);
    const navigations = watchNavigations();
    try {
      settleEnhance({ type: 'redirect', status: 303, location: target });
      await expect.poll(() => notice(screen)).toBe(NOTICE);
      // Give a wrongly started navigation time to fire before asserting none did.
      await new Promise((r) => setTimeout(r, 50));

      expect(screen.container.querySelector('.alert-warning a')).toBeNull();
      expect(navigations.seen).toEqual([]);
      expect(applyActionCalls).toEqual([]);
      expect(saveButton(screen).disabled).toBe(false);
    } finally {
      navigations.stop();
    }
  });

  it('keeps the generic notice and offers no sign-in link for an error result', async () => {
    const screen = await render(EditPage, props());
    await submitSave(screen);
    settleEnhance({ type: 'error', status: 0, error: new Error('Failed to fetch') });
    await expect.poll(() => notice(screen)).toBe(NOTICE);
    expect(screen.container.querySelector('.alert-warning a')).toBeNull();
  });

  it('holds the editor read-only while the request is in flight, and writable again after a failure', async () => {
    const screen = await render(EditPage, props());
    await makeDirty(screen);
    expect(editorWritable(screen)).toBe(true);
    saveButton(screen).click();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    await expect.poll(() => editorWritable(screen)).toBe(false);

    settleEnhance({ type: 'failure', status: 500, data: { error: 'Could not save.' } });
    await expect.poll(() => editorWritable(screen)).toBe(true);
  });

  it('gives the caret back to an author who saved from the keyboard when the save fails', async () => {
    const screen = await render(EditPage, props());
    await makeDirty(screen);
    const content = screen.container.querySelector<HTMLElement>('.cm-content')!;
    content.focus();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true }));
    await expect.poll(() => enhanceRuns.length).toBe(1);
    // Precondition: the read-only surface gave up focus while the request ran.
    await expect.poll(() => content.contains(document.activeElement)).toBe(false);

    settleEnhance({ type: 'error', status: 0, error: new Error('Failed to fetch') });
    await expect.poll(() => content.contains(document.activeElement)).toBe(true);
  });

  it('leaves focus on another field the author moved to during the request', async () => {
    const screen = await render(EditPage, props());
    await makeDirty(screen);
    const content = screen.container.querySelector<HTMLElement>('.cm-content')!;
    content.focus();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true }));
    await expect.poll(() => enhanceRuns.length).toBe(1);
    await expect.poll(() => content.contains(document.activeElement)).toBe(false);
    const title = screen.container.querySelector<HTMLInputElement>('input[name="title"]')!;
    title.focus();
    expect(document.activeElement).toBe(title);

    settleEnhance({ type: 'error', status: 0, error: new Error('Failed to fetch') });
    await expect.poll(() => notice(screen)).toBe(NOTICE);
    await new Promise((r) => setTimeout(r, 50));

    expect(document.activeElement).toBe(title);
    expect(content.contains(document.activeElement)).toBe(false);
  });

  it('disables the toolbar insert controls while a save is in flight, and enables them after a failure', async () => {
    const screen = await render(EditPage, props());
    const insert = (label: string) =>
      screen.container.querySelector<HTMLButtonElement>(`[role="toolbar"] button[aria-label="${label}"]`)!;
    const labels = ['Web link (Ctrl+K)', 'Link to page', 'Insert image'];
    // Precondition: the controls are live before the request.
    for (const label of labels) expect(insert(label).disabled).toBe(false);

    await submitSave(screen);
    for (const label of labels) expect(insert(label).disabled).toBe(true);

    settleEnhance({ type: 'error', status: 0, error: new Error('Failed to fetch') });
    await expect.poll(() => notice(screen)).toBe(NOTICE);
    for (const label of labels) expect(insert(label).disabled).toBe(false);
  });

  it('clears the working state and the leave-guard bypass when the page is restored from the back-forward cache', async () => {
    // Calling the registered beforeunload handler directly, as EditPage.test.ts does: dispatching a
    // real one on window makes the vitest browser orchestrator treat the test page as unloading.
    const handlers: EventListener[] = [];
    const originalAdd = window.addEventListener;
    const callOriginal = originalAdd.bind(window) as (type: string, fn: EventListenerOrEventListenerObject, opts?: unknown) => void;
    window.addEventListener = ((type: string, fn: EventListenerOrEventListenerObject, opts?: unknown) => {
      if (type === 'beforeunload' && typeof fn === 'function') handlers.push(fn);
      callOriginal(type, fn, opts);
    }) as typeof window.addEventListener;
    let screen: Screen;
    try {
      screen = await render(EditPage, props({ pending: true }));
      await expect.poll(() => handlers.length).toBe(1);
    } finally {
      window.addEventListener = originalAdd;
    }
    const leaveBlocked = () => {
      const event = new Event('beforeunload', { cancelable: true });
      handlers[0](event);
      return event.defaultPrevented;
    };

    await submitSave(screen);
    expect(saveButton(screen).disabled).toBe(true);
    // The discard form's submit handler is what sets the leave-guard bypass. A synthetic submit
    // event runs that handler without sending the form.
    const discardForm = screen.container.querySelector<HTMLFormElement>('form[action="?/discard"]')!;
    discardForm.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));

    // A pageshow that is not a cache restore changes nothing.
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
    await new Promise((r) => setTimeout(r, 50));
    expect(saveButton(screen).disabled).toBe(true);
    expect(publishButton(screen).disabled).toBe(true);

    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    await expect.poll(() => saveButton(screen).disabled).toBe(false);
    expect(saveButton(screen).textContent).not.toContain('Saving');
    expect(publishButton(screen).disabled).toBe(false);
    expect(leaveBlocked()).toBe(true);
  });

  it.each([
    ['published', { flash: 'published' as const }],
    ['discarded', { flash: 'discarded' as const }],
    ['renamed', { flash: 'renamed' as const }],
  ])('drops the %s strip from the original load after a failure in place', async (_flag, over) => {
    const screen = await render(EditPage, props(over));
    // Precondition: the strip the page loaded with is up.
    expect(screen.container.querySelector('.cairn-feedback')).not.toBeNull();
    await submitSave(screen);
    settleEnhance({ type: 'error', status: 0, error: new Error('Failed to fetch') });
    await expect.poll(() => notice(screen)).toBe(NOTICE);
    expect(screen.container.querySelector('.cairn-feedback')).toBeNull();
  });

  it('drops the publish-actions links after a failure in place', async () => {
    const screen = await render(
      EditPage,
      props({ flash: 'published', publishActions: [{ label: 'View', href: '/x' }] }),
    );
    const links = () => screen.container.querySelectorAll('a[href="/x"]');
    // Precondition: the next-step link renders beside the publish-success strip.
    expect(links().length).toBe(1);
    await submitSave(screen);
    settleEnhance({ type: 'error', status: 0, error: new Error('Failed to fetch') });
    await expect.poll(() => notice(screen)).toBe(NOTICE);
    expect(links().length).toBe(0);
  });

  it('stands an earlier refusal down while the newer notice shows, and announces the notice', async () => {
    const screen = await render(EditPage, { ...props(), form: { error: 'An earlier refusal.' } });
    // Precondition: the earlier attempt's message is on screen and in the assertive region.
    expect(screen.container.querySelector('.alert-error')?.textContent).toContain('An earlier refusal.');
    await submitSave(screen);
    settleEnhance({ type: 'error', status: 0, error: new Error('Failed to fetch') });
    await expect.poll(() => notice(screen)).toBe(NOTICE);

    expect(screen.container.querySelector('.alert-error')).toBeNull();
    expect(assertive(screen).replace(/\u200b/g, '')).toBe(NOTICE);
  });

  it('stands an earlier broken-link list down while the newer notice shows', async () => {
    const form = { error: 'Broken links.', brokenLinks: ['/admin/posts/gone'] };
    const screen = await render(EditPage, { ...props(), form });
    expect(screen.container.querySelector('.alert-error')?.textContent).toContain('/admin/posts/gone');
    await submitSave(screen);
    settleEnhance({ type: 'error', status: 0, error: new Error('Failed to fetch') });
    await expect.poll(() => notice(screen)).toBe(NOTICE);

    expect(screen.container.querySelector('.alert-error')).toBeNull();
    expect(assertive(screen).replace(/\u200b/g, '')).toBe(NOTICE);
  });

  it('re-announces an identical failure by changing the assertive text', async () => {
    const screen = await render(EditPage, props());
    await submitSave(screen);
    settleEnhance({ type: 'error', status: 0, error: new Error('Failed to fetch') });
    await expect.poll(() => notice(screen)).toBe(NOTICE);
    const first = assertive(screen);

    saveButton(screen).click();
    await expect.poll(() => enhanceRuns.length).toBe(2);
    settleEnhance({ type: 'error', status: 0, error: new Error('Failed to fetch') });
    await expect.poll(() => notice(screen)).toBe(NOTICE);
    await expect.poll(() => saveButton(screen).disabled).toBe(false);

    expect(assertive(screen).replace(/\u200b/g, '')).toBe(NOTICE);
    expect(assertive(screen)).not.toBe(first);
  });

  it('re-enables Publish and keeps the text after a failed publish', async () => {
    const screen = await render(EditPage, props({ pending: true }));
    await makeDirty(screen);
    const typed = bodyValue(screen);
    publishButton(screen).click();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    expect(enhanceRuns[0].action).toBe('?/publish');
    expect(publishButton(screen).textContent).toContain('Publishing');

    settleEnhance({ type: 'failure', status: 500, data: { error: 'Could not publish.' } });
    await expect.poll(() => applyActionCalls.length).toBe(1);

    expect(publishButton(screen).textContent).not.toContain('Publishing');
    expect(publishButton(screen).disabled).toBe(false);
    expect(bodyValue(screen)).toBe(typed);
  });

  it('flags the Publish working state for a new entry whose action carries &new=1', async () => {
    const screen = await render(EditPage, props({ isNew: true, flash: null }));
    publishButton(screen).click();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    expect(enhanceRuns[0].action).toBe('?/publish&new=1');
    expect(publishButton(screen).textContent).toContain('Publishing');
    expect(saveButton(screen).textContent).not.toContain('Saving');
  });
});

describe('EditPage refusal points at its field', () => {
  beforeEach(() => resetEnhance());

  const fields: NamedField[] = [
    { type: 'text', name: 'title', label: 'Title', required: true },
    { type: 'text', name: 'author', label: 'Author' },
  ];

  /** Mount with the refusal already on `form`, as the kit would hold it once applyAction ran. */
  function mountRefused(field: string, message = 'Author must be at most 3 characters') {
    return render(EditPage, {
      ...props({ fields, frontmatter: { title: 'Hello', author: 'toolong' } }),
      form: { error: message, field },
    });
  }

  const banner = (screen: Screen) => screen.container.querySelector<HTMLElement>('.alert-error')!;

  it('opens a closed Details panel, focuses the refused control, and clears the mark on input', async () => {
    const screen = await mountRefused('author');
    const aside = screen.container.querySelector('aside')!;
    expect(aside.hasAttribute('hidden')).toBe(true);
    await submitSave(screen);
    settleEnhance({ type: 'failure', status: 400, data: { error: 'Author must be at most 3 characters', field: 'author' } });

    const author = screen.container.querySelector<HTMLInputElement>('input[name="author"]')!;
    await expect.poll(() => document.activeElement === author).toBe(true);
    expect(aside.hasAttribute('hidden')).toBe(false);
    expect(author.getAttribute('aria-invalid')).toBe('true');
    expect(author.value).toBe('toolong');
    expect(document.activeElement).not.toBe(banner(screen));
    // The banner describes the field, beside any description the field already had.
    const descriptions = () => (author.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
    expect(banner(screen).id).not.toBe('');
    expect(descriptions()).toContain(banner(screen).id);

    author.dispatchEvent(new Event('input', { bubbles: true }));
    expect(author.hasAttribute('aria-invalid')).toBe(false);
    expect(descriptions()).not.toContain(banner(screen).id);
  });

  it('keeps an existing description on the refused field and drops only its own', async () => {
    const screen = await mountRefused('author');
    const author = screen.container.querySelector<HTMLInputElement>('input[name="author"]')!;
    author.setAttribute('aria-describedby', 'author-help');
    await submitSave(screen);
    settleEnhance({ type: 'failure', status: 400, data: { error: 'Author must be at most 3 characters', field: 'author' } });
    await expect.poll(() => document.activeElement === author).toBe(true);
    expect(author.getAttribute('aria-describedby')).toBe(`author-help ${banner(screen).id}`);

    author.dispatchEvent(new Event('input', { bubbles: true }));
    expect(author.getAttribute('aria-describedby')).toBe('author-help');
  });

  it('moves focus to the refused field, never through the editor, after a keyboard save', async () => {
    const screen = await mountRefused('author');
    await makeDirty(screen);
    const content = screen.container.querySelector<HTMLElement>('.cm-content')!;
    content.focus();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true }));
    await expect.poll(() => enhanceRuns.length).toBe(1);
    await expect.poll(() => content.contains(document.activeElement)).toBe(false);
    let editorFocused = false;
    content.addEventListener('focusin', () => (editorFocused = true));

    settleEnhance({ type: 'failure', status: 400, data: { error: 'Author must be at most 3 characters', field: 'author' } });
    const author = screen.container.querySelector<HTMLInputElement>('input[name="author"]')!;
    await expect.poll(() => document.activeElement === author).toBe(true);
    expect(editorFocused).toBe(false);
  });

  it('matches the refused field by name only, never by a control id', async () => {
    const screen = await mountRefused('stray');
    const stray = document.createElement('input');
    stray.id = 'stray';
    screen.container.querySelector('form#cairn-edit-form')!.appendChild(stray);
    await submitSave(screen);
    settleEnhance({ type: 'failure', status: 400, data: { error: 'Author must be at most 3 characters', field: 'stray' } });
    await expect.poll(() => document.activeElement === banner(screen)).toBe(true);
    expect(stray.hasAttribute('aria-invalid')).toBe(false);
  });

  it('flips Preview back to Write for a refused title', async () => {
    const screen = await mountRefused('title', 'Title must be at most 3 characters');
    await makeDirty(screen);
    await screen.getByRole('tab', { name: 'Preview' }).click();
    await expect.poll(() => screen.container.querySelector('#cairn-pane-preview')).not.toBeNull();
    saveButton(screen).click();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    settleEnhance({ type: 'failure', status: 400, data: { error: 'Title must be at most 3 characters', field: 'title' } });

    const title = screen.container.querySelector<HTMLInputElement>('input[name="title"]')!;
    await expect.poll(() => document.activeElement === title).toBe(true);
    expect(screen.container.querySelector('#cairn-pane-preview')).toBeNull();
    expect(title.getAttribute('aria-invalid')).toBe('true');
  });

  it('focuses the image button a refusal names', async () => {
    // The field is optional, so the refusal is a site rule only the server knows.
    const refusal = { error: 'Hero is required on a featured post', field: 'hero' };
    const screen = await render(EditPage, {
      ...props({ fields: [...fields, { type: 'image', name: 'hero', label: 'Hero' }] satisfies NamedField[] }),
      form: refusal,
    });
    await submitSave(screen);
    settleEnhance({ type: 'failure', status: 400, data: refusal });

    const aside = screen.container.querySelector('aside')!;
    const button = [...aside.querySelectorAll('button')].find((b) => b.textContent?.includes('Drop an image here'))!;
    await expect.poll(() => document.activeElement === button).toBe(true);
    expect(aside.hasAttribute('hidden')).toBe(false);
    expect(button.getAttribute('aria-describedby')).toBe(banner(screen).id);
    expect(button.hasAttribute('aria-invalid')).toBe(false);
  });

  for (const [what, field] of [
    ['a nested key', 'faq'],
    ['a hidden input', 'body'],
  ] as const) {
    it(`focuses the banner when the field is ${what}`, async () => {
      const screen = await mountRefused(field);
      await submitSave(screen);
      settleEnhance({ type: 'failure', status: 400, data: { error: 'Author must be at most 3 characters', field } });
      await expect.poll(() => document.activeElement === banner(screen)).toBe(true);
      expect(banner(screen).getAttribute('tabindex')).toBe('-1');
    });
  }
});

describe('EditPage: a refused title', () => {
  // The compiled admin sheet, so the test reads the outline the refusal draws.
  let styleEl: HTMLStyleElement;
  beforeAll(() => {
    document.documentElement.setAttribute('data-theme', 'cairn-admin');
    styleEl = document.createElement('style');
    styleEl.textContent = compiledAdminCss;
    document.head.appendChild(styleEl);
  });
  afterAll(() => {
    document.documentElement.removeAttribute('data-theme');
    styleEl.remove();
  });
  beforeEach(resetEnhance);

  it('marks a refused title as invalid', async () => {
    const screen = await render(EditPage, props());
    const title = screen.container.querySelector<HTMLInputElement>('input[name="title"]')!;
    expect(getComputedStyle(title).outlineStyle).toBe('none');
    await makeDirty(screen);
    saveButton(screen).click();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    settleEnhance({ type: 'failure', status: 400, data: { error: 'A post with this title exists', field: 'title' } });

    await expect.poll(() => title.getAttribute('aria-invalid')).toBe('true');
    expect(title.classList.contains('validator')).toBe(true);
    // Focus also draws an outline, so blur first: what remains is the refusal's own mark.
    title.blur();
    expect(getComputedStyle(title).outlineStyle).toBe('solid');
  });

  it('marks the button of an empty required image and reference', async () => {
    const required: NamedField[] = [
      { type: 'image', name: 'hero', label: 'Hero', required: true },
      { type: 'reference', name: 'author', label: 'Author', concept: 'people', required: true },
    ];
    for (const field of required) {
      const title: NamedField = { type: 'text', name: 'title', label: 'Title', required: true };
      const screen = await render(EditPage, props({ fields: [title, field] }));
      await makeDirty(screen);
      saveButton(screen).click();
      const marked = () => screen.container.querySelector<HTMLButtonElement>('button[data-cairn-refused]');
      await expect.poll(() => document.activeElement === marked()).toBe(true);
      const button = marked()!;
      const outline = () => {
        const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(button);
        return [outlineStyle, outlineWidth, outlineOffset];
      };
      expect(outline()).toEqual(['solid', '2px', '2px']);
      // The mark stays without focus, in a shape that tells the two states apart.
      button.blur();
      expect(outline()).toEqual(['solid', '1px', '0px']);

      // The probe resolves the theme's error color the way the outline does.
      const probe = document.createElement('span');
      probe.style.color = 'var(--color-error)';
      button.appendChild(probe);
      expect(getComputedStyle(button).outlineColor).toBe(getComputedStyle(probe).color);
      screen.unmount();
    }
  });
});
