// Each settings screen's submit button reads "Saving…" while its request is in flight, as the edit
// screen's Save does. The $app/forms stand-in holds each request open until the test answers it, so
// every case reads the button between the send and the answer.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import NavTree from '../../lib/admin/NavTree.svelte';
import VocabularyAdmin from '../../lib/admin/VocabularyAdmin.svelte';
import CairnTidySettings from '../../lib/admin/CairnTidySettings.svelte';
import ManageEditors from '../../lib/admin/ManageEditors.svelte';
import { resolveTidyConventions } from '../../lib/nav/site-config.js';
import { enhanceRuns, resetEnhance, settleEnhance } from './_app-forms.js';

// Kit's enhance sends nothing once the submit function calls `cancel()`, but the stand-in records
// every submit. This wrapper counts only the submits that went out uncancelled, the requests a
// real app would send.
const requests = vi.hoisted(() => [] as string[]);
vi.mock('$app/forms', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./_app-forms.js')>();
  type Submit = Parameters<typeof actual.enhance>[1];
  return {
    ...actual,
    enhance: (formElement: HTMLFormElement, submit: Submit) =>
      actual.enhance(formElement, async (input) => {
        let cancelled = false;
        const callback = await submit({ ...input, cancel: () => (cancelled = true) });
        if (!cancelled) requests.push(input.action.search);
        return callback;
      }),
  };
});

const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim();
const ok = { type: 'success', status: 200, data: { ok: true } };

/** Press a button the way a mouse does, or the way a keyboard does: focus it and press Enter. */
async function press(button: HTMLButtonElement, how: 'click' | 'Enter') {
  if (how === 'click') {
    button.click();
  } else {
    button.focus();
    await userEvent.keyboard('{Enter}');
  }
}

/**
 * Send one request from `button`, press it again by click and by Enter while that request is
 * pending, and return how many requests went out before the answer came back. It answers the
 * request, so the button is free again when it returns.
 */
async function requestsFromRepeatedPresses(button: HTMLButtonElement, first: 'click' | 'Enter'): Promise<number> {
  const before = requests.length;
  await press(button, first);
  await expect.poll(() => requests.length).toBe(before + 1);
  await expect.poll(() => button.getAttribute('aria-busy')).toBe('true');
  await press(button, 'click');
  await press(button, 'Enter');
  // A second submit runs its submit function after an await, so let a few tasks pass before counting.
  await new Promise((resolve) => setTimeout(resolve, 50));
  const sent = requests.length - before;
  settleEnhance(ok);
  await expect.poll(() => button.getAttribute('aria-busy')).not.toBe('true');
  // The stand-in still holds a slot for each cancelled submit, which no answer is owed, so clear
  // them before the next request takes its turn.
  resetEnhance();
  return sent;
}

function navData() {
  return {
    menu: { name: 'primary', label: 'Primary nav', maxDepth: 2 },
    tree: [{ label: 'Home', url: '/' }],
    pages: [],
    version: 'v1',
    saved: false,
  };
}

function tagsData() {
  return { vocabulary: [{ value: 'gear', label: 'Gear' }], usage: { gear: 0 }, unlisted: [], version: 'v1', saved: false };
}

function tidyData() {
  return {
    enabled: true,
    tidyEnabled: true,
    keyConfigured: true,
    keyStatus: 'valid' as const,
    model: 'claude-sonnet-5',
    modelLabel: 'Claude Sonnet 5',
    conventions: resolveTidyConventions(undefined),
    version: 'v1',
    saved: false,
  };
}

/** Render the Editors screen with its Add form filled in, so the form passes its own validation. */
async function renderEditors() {
  const screen = await render(ManageEditors, { data: editorsData(), form: null });
  const addForm = screen.container.querySelector<HTMLFormElement>('form[action="?/editorAdd"]')!;
  addForm.querySelector<HTMLInputElement>('input[name="name"]')!.value = 'New One';
  addForm.querySelector<HTMLInputElement>('input[name="email"]')!.value = 'new@t';
  return {
    toggle: screen.container.querySelector<HTMLButtonElement>('button[aria-label="Make owner, Ed Two"]')!,
    add: addForm.querySelector<HTMLButtonElement>('button[type="submit"]')!,
  };
}

function editorsData() {
  return {
    editors: [
      { email: 'owner@t', displayName: 'Owner One', role: 'owner' as const, capability: 'owner' as const },
      { email: 'ed@t', displayName: 'Ed Two', role: 'editor' as const, capability: 'editor' as const },
      { email: 'cy@t', displayName: 'Cy Three', role: 'editor' as const, capability: 'editor' as const },
    ],
    self: 'owner@t',
    vocabulary: [
      { role: 'owner', capability: 'owner' as const },
      { role: 'editor', capability: 'editor' as const },
    ],
  };
}

describe('the settings screens while a request is pending', () => {
  beforeEach(() => {
    resetEnhance();
    requests.length = 0;
  });

  it('Navigation: Save reads Saving… while the save is pending', async () => {
    const screen = await render(NavTree, {
      data: {
        menu: { name: 'primary', label: 'Primary nav', maxDepth: 2 },
        tree: [{ label: 'Home', url: '/' }],
        pages: [],
        version: 'v1',
        saved: false,
      },
    });
    const save = screen.container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(text(save)).toBe('Save changes');
    save.click();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    await expect.poll(() => text(save)).toBe('Saving…');
    settleEnhance(ok);
    await expect.poll(() => text(save)).toBe('Save changes');
  });

  it('Tags: Save reads Saving… while the save is pending', async () => {
    const screen = await render(VocabularyAdmin, {
      data: { vocabulary: [{ value: 'gear', label: 'Gear' }], usage: { gear: 0 }, unlisted: [], version: 'v1', saved: false },
    });
    const save = screen.container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(text(save)).toBe('Save changes');
    save.click();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    await expect.poll(() => text(save)).toBe('Saving…');
    settleEnhance(ok);
    await expect.poll(() => text(save)).toBe('Save changes');
  });

  it('Tidy settings: Save reads Saving… while the save is pending', async () => {
    const screen = await render(CairnTidySettings, {
      data: {
        enabled: true,
        tidyEnabled: true,
        keyConfigured: true,
        keyStatus: 'valid',
        model: 'claude-sonnet-5',
        modelLabel: 'Claude Sonnet 5',
        conventions: resolveTidyConventions(undefined),
        version: 'v1',
        saved: false,
      },
      form: null,
    });
    const save = screen.container.querySelector<HTMLButtonElement>('form button[type="submit"]')!;
    expect(text(save)).toBe('Save changes');
    save.click();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    await expect.poll(() => text(save)).toBe('Saving…');
    settleEnhance(ok);
    await expect.poll(() => text(save)).toBe('Save changes');
  });

  it('Editors: the row button reads Saving… while its action is pending', async () => {
    const screen = await render(ManageEditors, { data: editorsData(), form: null });
    const button = (label: string) => screen.container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
    const remove = button('Remove Ed Two');
    remove.click();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    await expect.poll(() => text(remove)).toBe('Saving…');
    // The label gives way to the button's words, so a screen reader hears "Saving…" too.
    expect(remove.hasAttribute('aria-label')).toBe(false);
    // Only the control that acted says so; the rest of the table is disabled and keeps its words.
    expect(text(button('Remove Cy Three'))).toBe('Remove');
    expect(text(button('Make owner, Ed Two'))).toBe('Make owner');
    settleEnhance(ok);
    await expect.poll(() => text(remove)).toBe('Remove');
    expect(remove.getAttribute('aria-label')).toBe('Remove Ed Two');

    const toggle = button('Make owner, Cy Three');
    toggle.click();
    await expect.poll(() => enhanceRuns.length).toBe(2);
    await expect.poll(() => text(toggle)).toBe('Saving…');
    expect(toggle.hasAttribute('aria-label')).toBe(false);
    settleEnhance(ok);
    await expect.poll(() => text(toggle)).toBe('Make owner');
  });

  it('Editors: Add editor reads Saving… while it is pending', async () => {
    const screen = await render(ManageEditors, { data: editorsData(), form: null });
    const form = screen.container.querySelector<HTMLFormElement>('form[action="?/editorAdd"]')!;
    form.querySelector<HTMLInputElement>('input[name="name"]')!.value = 'New One';
    form.querySelector<HTMLInputElement>('input[name="email"]')!.value = 'new@t';
    const add = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(text(add)).toBe('Add editor');
    form.requestSubmit();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    await expect.poll(() => text(add)).toBe('Saving…');
    expect(text(screen.container.querySelector('button[aria-label="Remove Ed Two"]'))).toBe('Remove');
    settleEnhance(ok);
    await expect.poll(() => text(add)).toBe('Add editor');
  });

  it('leaves every pending button without a native disabled attribute', async () => {
    // The native attribute drops focus to the page, so a pending button reads aria-disabled.
    const nav = await render(NavTree, { data: navData() });
    const tags = await render(VocabularyAdmin, { data: tagsData() });
    const tidy = await render(CairnTidySettings, { data: tidyData(), form: null });
    const editors = await renderEditors();
    const buttons = [
      nav.container.querySelector<HTMLButtonElement>('button[type="submit"]')!,
      tags.container.querySelector<HTMLButtonElement>('button[type="submit"]')!,
      tidy.container.querySelector<HTMLButtonElement>('form button[type="submit"]')!,
      editors.toggle,
      editors.add,
    ];
    for (const button of buttons) {
      button.click();
      await expect.poll(() => button.getAttribute('aria-busy')).toBe('true');
      expect(button.hasAttribute('disabled')).toBe(false);
      expect(button.getAttribute('aria-disabled')).toBe('true');
      settleEnhance(ok);
      await expect.poll(() => button.hasAttribute('aria-disabled')).toBe(false);
    }
  });

  it('Navigation: a second Save while pending sends nothing', async () => {
    const screen = await render(NavTree, { data: navData() });
    const save = screen.container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(await requestsFromRepeatedPresses(save, 'click')).toBe(1);
    expect(await requestsFromRepeatedPresses(save, 'Enter')).toBe(1);
  });

  it('Tags: a second Save while pending sends nothing', async () => {
    const screen = await render(VocabularyAdmin, { data: tagsData() });
    const save = screen.container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(await requestsFromRepeatedPresses(save, 'click')).toBe(1);
    expect(await requestsFromRepeatedPresses(save, 'Enter')).toBe(1);
  });

  it('Tidy settings: a second Save while pending sends nothing', async () => {
    const screen = await render(CairnTidySettings, { data: tidyData(), form: null });
    const save = screen.container.querySelector<HTMLButtonElement>('form button[type="submit"]')!;
    expect(await requestsFromRepeatedPresses(save, 'click')).toBe(1);
    expect(await requestsFromRepeatedPresses(save, 'Enter')).toBe(1);
  });

  it('Editors: a second row action while pending sends nothing', async () => {
    const { toggle } = await renderEditors();
    expect(await requestsFromRepeatedPresses(toggle, 'click')).toBe(1);
    expect(await requestsFromRepeatedPresses(toggle, 'Enter')).toBe(1);
  });

  it('Editors: a second Add while pending sends nothing', async () => {
    const { add } = await renderEditors();
    expect(await requestsFromRepeatedPresses(add, 'click')).toBe(1);
    expect(await requestsFromRepeatedPresses(add, 'Enter')).toBe(1);
  });

  it('keeps focus on Save while it is pending', async () => {
    const nav = await render(NavTree, { data: navData() });
    const tags = await render(VocabularyAdmin, { data: tagsData() });
    const tidy = await render(CairnTidySettings, { data: tidyData(), form: null });
    const saves = [
      nav.container.querySelector<HTMLButtonElement>('button[type="submit"]')!,
      tags.container.querySelector<HTMLButtonElement>('button[type="submit"]')!,
      tidy.container.querySelector<HTMLButtonElement>('form button[type="submit"]')!,
    ];
    for (const save of saves) {
      await press(save, 'Enter');
      await expect.poll(() => save.getAttribute('aria-busy')).toBe('true');
      expect(document.activeElement).toBe(save);
      settleEnhance(ok);
      await expect.poll(() => save.getAttribute('aria-busy')).toBe('false');
      expect(document.activeElement).toBe(save);
    }
  });
});
