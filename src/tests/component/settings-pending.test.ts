// Each settings screen's submit button reads "Saving…" while its request is in flight, as the edit
// screen's Save does. The $app/forms stand-in holds each request open until the test answers it, so
// every case reads the button between the send and the answer.
import { describe, it, expect, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import NavTree from '../../lib/admin/NavTree.svelte';
import VocabularyAdmin from '../../lib/admin/VocabularyAdmin.svelte';
import CairnTidySettings from '../../lib/admin/CairnTidySettings.svelte';
import ManageEditors from '../../lib/admin/ManageEditors.svelte';
import { resolveTidyConventions } from '../../lib/nav/site-config.js';
import { enhanceRuns, resetEnhance, settleEnhance } from './_app-forms.js';

const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim();
const ok = { type: 'success', status: 200, data: { ok: true } };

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
  beforeEach(resetEnhance);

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
    expect(text(button('Toggle role for Ed Two'))).toBe('Make owner');
    settleEnhance(ok);
    await expect.poll(() => text(remove)).toBe('Remove');
    expect(remove.getAttribute('aria-label')).toBe('Remove Ed Two');

    const toggle = button('Toggle role for Cy Three');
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
});
