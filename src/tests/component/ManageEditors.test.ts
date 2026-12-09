import { describe, it, expect, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ManageEditors from '../../lib/admin/ManageEditors.svelte';
import { FAILURE_NOTICE } from '../../lib/admin/refusal.js';
import { enhanceRuns, resetEnhance, settleEnhance } from './_app-forms.js';
import type { Capability } from '../../lib/auth/roles.js';

const DEFAULT_VOCABULARY: { role: string; capability: Capability }[] = [
  { role: 'owner', capability: 'owner' },
  { role: 'editor', capability: 'editor' },
];

// A custom role vocabulary: 'owner' plus 'president' (a second owner-level name), 'webmaster'
// (editor capability under a site-chosen name), and 'staff' (none capability).
const ASC_VOCABULARY: { role: string; capability: Capability }[] = [
  { role: 'owner', capability: 'owner' },
  { role: 'president', capability: 'owner' },
  { role: 'webmaster', capability: 'editor' },
  { role: 'staff', capability: 'none' },
];

function data() {
  return {
    editors: [
      { email: 'owner@t', displayName: 'Owner One', role: 'owner' as const, capability: 'owner' as const },
      { email: 'ed@t', displayName: 'Ed Two', role: 'editor' as const, capability: 'editor' as const },
    ],
    self: 'owner@t',
    vocabulary: DEFAULT_VOCABULARY,
  };
}

beforeEach(resetEnhance);

describe('ManageEditors', () => {
  it('renders its header and table through the admin toolkit', async () => {
    // The admin-toolkit organization pass's T7 adoption sweep: the header band and the editor
    // table render through the toolkit's own components (PageHeader, AdminTable), not a bespoke
    // fork. Each assertion pins a structural signature the toolkit component itself owns.
    const screen = await render(ManageEditors, { data: data(), form: null });
    expect(screen.container.querySelector('header.mb-10')).not.toBeNull();
    expect(screen.container.querySelector('.toolkit-admin-table-wrap')).not.toBeNull();
  });

  it('lists editors with their roles', async () => {
    const screen = await render(ManageEditors, { data: data(), form: null });
    // exact: false because vitest 5 matches whole text, and a name shares its element with more.
    await expect.element(screen.getByText('Owner One', { exact: false })).toBeInTheDocument();
    await expect.element(screen.getByText('Ed Two', { exact: false })).toBeInTheDocument();
  });

  // S3 Q2: the outline register's 55% edge is the audit's own border-contrast floor, darker than
  // the plain button and field edges beside it in the same row, so the role chip read more
  // button-like than the actual buttons. The quiet register carries no edge floor of its own.
  it('renders a non-owner role chip in the quiet register, not the outline register', async () => {
    const screen = await render(ManageEditors, { data: data(), form: null });
    const badges = [...screen.container.querySelectorAll('.badge')];
    const editorBadge = badges.find((badge) => badge.textContent?.trim() === 'editor');
    expect(editorBadge?.classList.contains('cairn-chip-quiet')).toBe(true);
    expect(editorBadge?.classList.contains('cairn-chip-outline')).toBe(false);
  });

  it('hides the Email and Role columns below sm and stacks both under the name', async () => {
    const screen = await render(ManageEditors, { data: data(), form: null });
    const headers = [...screen.container.querySelectorAll('th')];
    const hidden = (label: string) =>
      headers.find((th) => th.textContent?.trim() === label)?.classList.contains('hidden');
    expect(hidden('Email')).toBe(true);
    expect(hidden('Role')).toBe(true);
    const nameCell = screen.container.querySelector('tbody tr td')!;
    const stacked = [...nameCell.querySelectorAll('.sm\\:hidden')].map((el) => el.textContent?.trim());
    // Each stacked value carries a screen-reader-only name, standing in for its hidden column header.
    expect(stacked).toEqual(['Email: owner@t', 'Role: owner']);
  });

  it('disables the remove control for the acting owner (anti-lockout affordance)', async () => {
    const screen = await render(ManageEditors, { data: data(), form: null });
    const selfRemove = screen.getByRole('button', { name: /remove owner one/i });
    await expect.element(selfRemove).toBeDisabled();
  });

  it('renders an add-editor form', async () => {
    const screen = await render(ManageEditors, { data: data(), form: null });
    await expect.element(screen.getByRole('button', { name: /add editor/i })).toBeInTheDocument();
  });

  it('posts the dispatcher-named ?/editorAdd, ?/editorRemove, and ?/editorSetRole actions', async () => {
    const screen = await render(ManageEditors, { data: data(), form: null });
    const actions = [...screen.container.querySelectorAll('form[method="POST"]')].map((form) =>
      form.getAttribute('action'),
    );
    expect(actions).toContain('?/editorAdd');
    expect(actions).toContain('?/editorRemove');
    expect(actions).toContain('?/editorSetRole');
    expect(actions).not.toContain('?/add');
    expect(actions).not.toContain('?/remove');
  });

  it('carries a CSRF field in every POST form', async () => {
    const screen = await render(ManageEditors, { data: data(), form: null });
    const postForms = screen.container.querySelectorAll('form[method="POST"]');
    const csrfFields = screen.container.querySelectorAll('form[method="POST"] input[name="csrf"]');
    expect(postForms.length).toBeGreaterThan(0);
    expect(csrfFields.length).toBe(postForms.length);
  });

  it('surfaces an action error', async () => {
    const screen = await render(ManageEditors, { data: data(), form: { error: 'That editor already exists' } });
    const alert = screen.container.querySelector('.alert-error');
    expect(alert?.textContent).toContain('That editor already exists');
    // The visible alert has no role of its own; a refusal answers in place and takes focus on mount.
    expect(alert?.getAttribute('role')).toBeNull();
    expect(alert?.getAttribute('tabindex')).toBe('-1');
    await expect.poll(() => document.activeElement).toBe(alert);
  });

  it('renders nothing for a query-derived error now that data.error is gone from the load', async () => {
    // A deliberate excess key: `data.error` no longer exists on the load's real shape, so this
    // proves a stray one is ignored rather than resurrected as a rendered alert. Held in a
    // variable, not an inline literal, so the excess key does not trip an excess-property error.
    const dataWithStaleError = { ...data(), error: 'Something went wrong and your changes were not saved.' };
    const screen = await render(ManageEditors, { data: dataWithStaleError, form: null });
    const alert = screen.container.querySelector('.alert-error');
    expect(alert).toBeNull();
  });
});

describe('ManageEditors vocabulary-driven role control', () => {
  it('renders the owner/editor toggle button for the default two-role vocabulary', async () => {
    const screen = await render(ManageEditors, { data: data(), form: null });
    await expect.element(screen.getByRole('button', { name: /make editor, owner one/i })).toBeInTheDocument();
    expect(screen.container.querySelector('select[aria-label*="Change role"]')).toBeNull();
  });

  it('names each Editors button with its visible text first', async () => {
    const screen = await render(ManageEditors, { data: data(), form: null });
    const byName = (name: string) => screen.container.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);
    // The toggle's name opens with its visible words, so a voice command "click Make owner" lands.
    expect(byName('Make owner, Ed Two')?.textContent?.trim()).toBe('Make owner');
    expect(byName('Make editor, Owner One')?.textContent?.trim()).toBe('Make editor');
    expect(byName('Remove Ed Two')?.textContent?.trim()).toBe('Remove');
    screen.unmount();

    const custom = await render(ManageEditors, {
      data: { ...data(), vocabulary: ASC_VOCABULARY },
      form: null,
    });
    const change = custom.container.querySelector<HTMLButtonElement>('button[aria-label="Change role, Ed Two"]');
    expect(change?.textContent?.trim()).toBe('Change');
  });

  it('announces a second Editors success', async () => {
    const screen = await render(ManageEditors, { data: data(), form: { ok: true } });
    const region = () => screen.container.querySelector('[role="status"]')!.textContent ?? '';
    const spoken = (text: string) => text.replace(/\u200b/g, '');
    await expect.poll(() => spoken(region()).trim()).toBe('The editor list is updated.');
    const first = region();
    // A new result object with the same message changes the region's text, which is what a screen
    // reader needs to speak it again.
    await screen.rerender({ data: data(), form: { ok: true } });
    await expect.poll(() => region()).not.toBe(first);
    expect(spoken(region()).trim()).toBe('The editor list is updated.');
  });

  it('marks only the pending Editors button busy', async () => {
    const screen = await render(ManageEditors, { data: data(), form: null });
    const buttons = () => [...screen.container.querySelectorAll<HTMLButtonElement>('tbody button, form[action="?/editorAdd"] button')];
    expect(buttons().filter((b) => b.hasAttribute('aria-busy'))).toHaveLength(0);
    const remove = screen.container.querySelector<HTMLButtonElement>('button[aria-label="Remove Ed Two"]')!;
    remove.click();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    await expect.poll(() => buttons().filter((b) => b.getAttribute('aria-busy') === 'true')).toEqual([remove]);
    expect(buttons().filter((b) => b.hasAttribute('aria-busy') && b !== remove)).toHaveLength(0);
  });

  it('renders a labeled select with capability shown beside each name for a larger vocabulary', async () => {
    const screen = await render(ManageEditors, {
      data: {
        editors: [
          { email: 'owner@t', displayName: 'Owner One', role: 'owner' as const, capability: 'owner' as const },
          {
            email: 'ted@t',
            displayName: 'Ted Staffer',
            role: 'staff',
            capability: 'none' as const,
          },
        ],
        self: 'owner@t',
        vocabulary: ASC_VOCABULARY,
      },
      form: null,
    });
    expect(screen.container.querySelector('button[aria-label*="Make "]')).toBeNull();
    const select = screen.container.querySelector('select[aria-label="Change role for Ted Staffer"]');
    expect(select).not.toBeNull();
    const optionText = [...(select as unknown as HTMLSelectElement).options].map((option) => option.textContent);
    expect(optionText).toContain('staff (none)');
    expect(optionText).toContain('webmaster (editor)');
  });

  it('submits the selected role name from the vocabulary select', async () => {
    const screen = await render(ManageEditors, {
      data: {
        editors: [
          { email: 'owner@t', displayName: 'Owner One', role: 'owner' as const, capability: 'owner' as const },
          {
            email: 'ted@t',
            displayName: 'Ted Staffer',
            role: 'webmaster',
            capability: 'editor' as const,
          },
        ],
        self: 'owner@t',
        vocabulary: ASC_VOCABULARY,
      },
      form: null,
    });
    const select = screen.container.querySelector(
      'select[aria-label="Change role for Ted Staffer"]',
    ) as unknown as HTMLSelectElement;
    const captured = { role: '', email: '' };
    const stop = (event: Event) => {
      event.preventDefault();
      const form = event.target as unknown as HTMLFormElement;
      captured.role = (form.elements.namedItem('role') as unknown as HTMLSelectElement).value;
      captured.email = (form.elements.namedItem('email') as unknown as HTMLInputElement).value;
    };
    document.addEventListener('submit', stop, true);
    try {
      select.value = 'staff';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      const form = select.closest('form') as unknown as HTMLFormElement;
      (form.querySelector('button[type="submit"]') as unknown as HTMLButtonElement).click();
    } finally {
      document.removeEventListener('submit', stop, true);
    }
    expect(captured.role).toBe('staff');
    expect(captured.email).toBe('ted@t');
  });

  it('marks an owner-capability row with the primary badge under a non-owner role name', async () => {
    const screen = await render(ManageEditors, {
      data: {
        editors: [
          { email: 'owner@t', displayName: 'Owner One', role: 'owner' as const, capability: 'owner' as const },
          {
            email: 'pres@t',
            displayName: 'President Two',
            role: 'president',
            capability: 'owner' as const,
          },
        ],
        self: 'owner@t',
        vocabulary: ASC_VOCABULARY,
      },
      form: null,
    });
    const badges = [...screen.container.querySelectorAll('.badge')];
    const presidentBadge = badges.find((badge) => badge.textContent?.trim() === 'president');
    expect(presidentBadge?.classList.contains('badge-primary')).toBe(true);
  });

  it('submits all of its forms through the enhanced path', async () => {
    const screen = await render(ManageEditors, { data: data(), form: null });
    const forms = [...screen.container.querySelectorAll<HTMLFormElement>('form[method="POST"]')];
    const actions = new Set(forms.map((f) => f.getAttribute('action')));
    expect(actions).toEqual(new Set(['?/editorSetRole', '?/editorRemove', '?/editorAdd']));
    const add = screen.container.querySelector<HTMLFormElement>('form[action="?/editorAdd"]')!;
    add.querySelector<HTMLInputElement>('input[name="name"]')!.value = 'New One';
    add.querySelector<HTMLInputElement>('input[name="email"]')!.value = 'new@t';
    add.requestSubmit();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    expect(enhanceRuns[0].action).toBe('?/editorAdd');
  });

  it('disables every control while one request is in flight, then reads the list as updated', async () => {
    const screen = await render(ManageEditors, { data: data(), form: null });
    const edToggle = screen.container.querySelector<HTMLButtonElement>('button[aria-label="Make owner, Ed Two"]')!;
    const add = screen.container.querySelector<HTMLButtonElement>('form[action="?/editorAdd"] button[type="submit"]')!;
    edToggle.click();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    expect(edToggle.getAttribute('aria-disabled')).toBe('true');
    expect(add.getAttribute('aria-disabled')).toBe('true');
    // Only the button that acted is busy; the rest are aria-disabled and say nothing of it.
    expect(edToggle.getAttribute('aria-busy')).toBe('true');
    expect(add.hasAttribute('aria-busy')).toBe(false);

    settleEnhance({ type: 'success', status: 200, data: { ok: true } });
    await screen.rerender({ data: data(), form: { ok: true } });
    await expect.poll(() => screen.container.querySelector('[role="status"]')?.textContent).toContain('The editor list is updated.');
    expect(edToggle.hasAttribute('aria-disabled')).toBe(false);
    expect(add.hasAttribute('aria-disabled')).toBe(false);
  });

  it('shows the failure notice for an error result and keeps the typed Name and Email', async () => {
    const screen = await render(ManageEditors, { data: data(), form: null });
    const add = screen.container.querySelector<HTMLFormElement>('form[action="?/editorAdd"]')!;
    const name = add.querySelector<HTMLInputElement>('input[name="name"]')!;
    const email = add.querySelector<HTMLInputElement>('input[name="email"]')!;
    name.value = 'New One';
    email.value = 'new@t';
    add.requestSubmit();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    settleEnhance({ type: 'error', error: new Error('boom') });
    await expect.poll(() => screen.container.querySelector('.alert-error')?.textContent).toContain(FAILURE_NOTICE);
    expect(name.value).toBe('New One');
    expect(email.value).toBe('new@t');
  });

  it("returns a custom vocabulary select to the row's role after a refused role change", async () => {
    const owner = data().editors[0];
    const webmaster = { email: 'wm@t', displayName: 'Web Master', role: 'webmaster' as const, capability: 'editor' as const };
    const props = (editors: Array<typeof owner | typeof webmaster>, form: { error?: string; ok?: boolean } | null) => ({
      data: { editors, self: 'owner@t', vocabulary: ASC_VOCABULARY },
      form,
    });
    const screen = await render(ManageEditors, props([owner], null));
    // The row arrives after mount, so its options are created on the client.
    await screen.rerender(props([owner, webmaster], null));
    const select = screen.container.querySelector('select[aria-label="Change role for Web Master"]') as unknown as HTMLSelectElement;
    expect(select.value).toBe('webmaster');
    select.value = 'staff';
    select.closest('form')!.requestSubmit();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    expect(select.value).toBe('staff');

    settleEnhance({ type: 'failure', status: 400, data: { error: 'Choose a valid role' } });
    await screen.rerender(props([owner, webmaster], { error: 'Choose a valid role' }));
    await expect.poll(() => select.value).toBe('webmaster');
    expect(screen.container.querySelector('.alert-error')?.textContent).toContain('Choose a valid role');
  });
});

describe('ManageEditors focus', () => {
  it('keeps focus in the editors table after a row action succeeds', async () => {
    const third = { email: 'cy@t', displayName: 'Cy Three', role: 'editor' as const, capability: 'editor' as const };
    type Row = { email: string; displayName: string; role: 'owner' | 'editor'; capability: 'owner' | 'editor' };
    const props = (editors: Row[], form: { ok?: boolean } | null) => ({ data: { ...data(), editors }, form });
    const [owner, ed] = data().editors;
    const screen = await render(ManageEditors, props([owner, ed, third], null));
    const table = screen.container.querySelector('table')!;

    // A role change keeps its row, so focus comes back to the control that acted.
    const toggle = screen.container.querySelector<HTMLButtonElement>('button[aria-label="Make owner, Ed Two"]')!;
    toggle.focus();
    toggle.click();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    settleEnhance({ type: 'success', status: 200, data: { ok: true } }, async () => {
      await screen.rerender(props([owner, { ...ed, role: 'owner', capability: 'owner' }, third], { ok: true }));
    });
    await expect.poll(() => toggle.textContent?.trim()).toBe('Make editor');
    await expect.poll(() => document.activeElement === toggle).toBe(true);

    // A removal takes its row away, so focus lands on the Remove button of the row now in its place.
    const remove = screen.container.querySelector<HTMLButtonElement>('button[aria-label="Remove Ed Two"]')!;
    remove.focus();
    remove.click();
    await expect.poll(() => enhanceRuns.length).toBe(2);
    settleEnhance({ type: 'success', status: 200, data: { ok: true } }, async () => {
      await screen.rerender(props([owner, third], { ok: true }));
    });
    await expect.poll(() => screen.container.querySelector('button[aria-label="Remove Ed Two"]')).toBeNull();
    const next = screen.container.querySelector('button[aria-label="Remove Cy Three"]');
    await expect.poll(() => document.activeElement === next).toBe(true);
    expect(table.contains(document.activeElement)).toBe(true);
  });
});
