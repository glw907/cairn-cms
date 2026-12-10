import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import RenameDialog from '../../lib/admin/RenameDialog.svelte';

async function open(props: {
  conceptId: string;
  id: string;
  singular: string;
  slug: string;
  address?: string | null;
  routable?: boolean;
}) {
  return await render(RenameDialog, props);
}

describe('RenameDialog', () => {
  it('opens a dialog prefilled with the current slug and posts to ?/rename', async () => {
    const screen = await open({ conceptId: 'posts', id: '2026-05-hi', singular: 'Post', slug: 'hi' });
    screen.component.open();
    const dialog = screen.container.querySelector('dialog')!;
    expect(dialog.open).toBe(true);
    const input = dialog.querySelector<HTMLInputElement>('input[name="slug"]')!;
    await expect.poll(() => input.value).toBe('hi');
    const form = dialog.querySelector('form[action="?/rename"]');
    expect(form).not.toBeNull();
    // The mutation form carries the CSRF field the guard validates.
    expect(form!.querySelector('input[name="csrf"]')).not.toBeNull();
  });
  it('seeds focus into the slug input when the dialog opens', async () => {
    const screen = await open({ conceptId: 'posts', id: '2026-05-hi', singular: 'Post', slug: 'hi' });
    screen.component.open();
    const input = screen.container.querySelector<HTMLInputElement>('input[name="slug"]')!;
    await expect.poll(() => document.activeElement).toBe(input);
  });

  it('notes that links update automatically', async () => {
    const screen = await open({ conceptId: 'pages', id: 'home', singular: 'Page', slug: 'home' });
    screen.component.open();
    const text = screen.container.querySelector('dialog')!.textContent ?? '';
    expect(text).toMatch(/links/i);
    expect(text).toMatch(/automatically|update/i);
  });

  it('names the full new address in the rename dialog', async () => {
    // A dated post keeps its date part, so only the slug changes inside the full address.
    const screen = await open({
      conceptId: 'posts', id: '2026-05-01-hi', singular: 'Post', slug: 'hi', address: '/2026/05/hi/',
    });
    screen.component.open();
    const dialog = screen.container.querySelector('dialog')!;
    const input = dialog.querySelector<HTMLInputElement>('input[name="slug"]')!;
    await expect.poll(() => input.value).toBe('hi');
    await userEvent.fill(input, 'hello-again');
    await expect.poll(() => dialog.querySelector('p code')?.textContent).toBe('/2026/05/hello-again/');
  });

  it('swaps only the slug segment when the slug text also appears in a date part', async () => {
    // A pattern of /:slug/:year/ with the slug "20" puts "20" inside "2026" too; only the whole
    // segment is the slug.
    const screen = await open({ conceptId: 'posts', id: '2026-05-01-20', singular: 'Post', slug: '20', address: '/20/2026/' });
    screen.component.open();
    const dialog = screen.container.querySelector('dialog')!;
    const input = dialog.querySelector<HTMLInputElement>('input[name="slug"]')!;
    await expect.poll(() => input.value).toBe('20');
    await userEvent.fill(input, 'twenty');
    await expect.poll(() => dialog.querySelector('p code')?.textContent).toBe('/twenty/2026/');
  });

  it('swaps a slug that sits inside a path segment', async () => {
    const screen = await open({ conceptId: 'posts', id: 'hello', singular: 'Post', slug: 'hello', address: '/posts/p-hello' });
    screen.component.open();
    const dialog = screen.container.querySelector('dialog')!;
    const input = dialog.querySelector<HTMLInputElement>('input[name="slug"]')!;
    await expect.poll(() => input.value).toBe('hello');
    await userEvent.fill(input, 'bye');
    await expect.poll(() => dialog.querySelector('p code')?.textContent).toBe('/posts/p-bye');
  });

  // A non-routable entry has no URL to change, and it is includes, not links, that repoint on
  // rename. Naming a URL here would promise an address the entry does not have, and naming links
  // would point the author at the wrong thing to check.
  it('renames a name, not a URL, for a non-routable concept', async () => {
    const screen = await open({ conceptId: 'fragments', id: 'welcome', singular: 'Fragment', slug: 'welcome', routable: false });
    screen.component.open();
    const dialog = screen.container.querySelector('dialog')!;
    expect(dialog.open).toBe(true);
    const text = dialog.textContent ?? '';
    expect(text).toMatch(/rename this fragment/i);
    expect(text).toMatch(/entries that include this fragment/i);
    expect(text).not.toMatch(/URL/i);
    expect(text).not.toMatch(/address/i);
    // The rename still posts through the same action, so only the copy differs.
    expect(dialog.querySelector('form[action="?/rename"]')).not.toBeNull();
  });

  it('names the entry by its singular noun, in the title, never the plural label a real call site holds', async () => {
    // A concept whose singular differs from its plural label the way every real call site's data
    // provides (label "Posts", singular "Post"); the component must never lowercase a plural
    // itself.
    const screen = await open({ conceptId: 'posts', id: '2026-05-hi', singular: 'Post', slug: 'hi' });
    screen.component.open();
    const dialog = screen.container.querySelector('dialog')!;
    const heading = dialog.querySelector('#cairn-rename-dialog-title')!;
    expect(heading.textContent).toBe("Change this post's address");
  });

  it('disables the submit button after a submit and re-enables it only on a persisted pageshow', async () => {
    const screen = await open({ conceptId: 'posts', id: '2026-05-hi', singular: 'Post', slug: 'hi' });
    screen.component.open();
    const submit = screen.container.querySelector<HTMLButtonElement>('form[action="?/rename"] button[type="submit"]')!;
    expect(submit.disabled).toBe(false);
    const stop = (e: Event) => e.preventDefault();
    document.addEventListener('submit', stop, true);
    try {
      submit.click();
    } finally {
      document.removeEventListener('submit', stop, true);
    }
    await expect.poll(() => submit.disabled).toBe(true);
    // A first-load pageshow (not from the back-forward cache) leaves the in-flight guard alone.
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
    await new Promise((r) => setTimeout(r, 50));
    expect(submit.disabled).toBe(true);
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    await expect.poll(() => submit.disabled).toBe(false);
  });
});
