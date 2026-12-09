import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import DeleteDialog from '../../lib/admin/DeleteDialog.svelte';
import type { EntryRef } from '../../lib/content/manifest.js';

async function open(props: {
  conceptId: string;
  id: string;
  singular: string;
  inboundLinks: EntryRef[];
  pending?: boolean;
  inboundKind?: 'link' | 'include';
}) {
  return await render(DeleteDialog, props);
}

describe('DeleteDialog', () => {
  it('confirms a delete when nothing links here', async () => {
    const screen = await open({ conceptId: 'posts', id: '2026-05-hi', singular: 'Post', inboundLinks: [] });
    screen.component.open();
    const dialog = screen.container.querySelector('dialog')!;
    expect(dialog.open).toBe(true);
    // A delete form posts to ?/delete.
    const form = dialog.querySelector('form[action="?/delete"]');
    expect(form).not.toBeNull();
    // The mutation form carries the CSRF field the guard validates.
    expect(form!.querySelector('input[name="csrf"]')).not.toBeNull();
    // The confirm button is enabled.
    const confirm = screen.getByRole('button', { name: /^delete this/i });
    expect((confirm.element() as HTMLButtonElement).disabled).toBe(false);
  });

  it('warns that a delete discards pending edits too', async () => {
    const screen = await open({ conceptId: 'posts', id: '2026-05-hi', singular: 'Post', inboundLinks: [], pending: true });
    screen.component.open();
    const text = screen.container.querySelector('dialog')!.textContent ?? '';
    expect(text).toContain('Unpublished edits to this entry are discarded too.');
  });

  it('omits the pending-edits warning by default', async () => {
    const screen = await open({ conceptId: 'posts', id: '2026-05-hi', singular: 'Post', inboundLinks: [] });
    screen.component.open();
    const text = screen.container.querySelector('dialog')!.textContent ?? '';
    expect(text).not.toContain('Unpublished edits');
  });

  it('renders no trigger of its own and opens through the exported open()', async () => {
    const screen = await open({ conceptId: 'posts', id: '2026-05-hi', singular: 'Post', inboundLinks: [] });
    // Headless: only the dialog renders, no button outside it.
    expect(screen.container.querySelector('button[aria-haspopup="dialog"]')).toBeNull();
    const dialog = screen.container.querySelector('dialog')!;
    expect(dialog.open).toBe(false);
    screen.component.open();
    expect(dialog.open).toBe(true);
  });

  it('blocks the delete and names inbound links', async () => {
    const screen = await open({
      conceptId: 'pages', id: 'home', singular: 'Page',
      inboundLinks: [{ concept: 'posts', id: 'b', title: 'Post B', permalink: '/b' }],
    });
    screen.component.open();
    const text = screen.container.querySelector('dialog')!.textContent ?? '';
    // The linker (a post) belongs to a different concept than the deleted entry (a page), so the
    // count names an anonymous entry, never the deleted entry's own noun.
    expect(text).toContain('1 entry links here');
    expect(text).toContain('Post B');
    // No confirm form when blocked.
    expect(screen.container.querySelector('dialog form[action="?/delete"]')).toBeNull();
    // The link to the referrer's edit page is present.
    const link = screen.container.querySelector('dialog a[href="/admin/posts/b"]');
    expect(link).not.toBeNull();
  });

  it('defaults inboundKind to link, keeping the linking copy byte-identical', async () => {
    const screen = await open({
      conceptId: 'pages', id: 'home', singular: 'Page',
      inboundLinks: [{ concept: 'posts', id: 'b', title: 'Post B', permalink: '/b' }],
    });
    screen.component.open();
    const text = screen.container.querySelector('dialog')!.textContent ?? '';
    expect(text).toContain('link');
    expect(text).not.toContain('include');
  });

  it('renders inclusion copy when blocked with inboundKind="include"', async () => {
    const screen = await open({
      conceptId: 'fragments', id: 'welcome', singular: 'Fragment',
      inboundLinks: [{ concept: 'posts', id: 'b', title: 'Post B', permalink: '/b' }],
      inboundKind: 'include',
    });
    screen.component.open();
    const text = screen.container.querySelector('dialog')!.textContent ?? '';
    expect(text).toMatch(/included by/i);
    expect(text).toContain('1 entry');
    expect(text).toMatch(/remove the include first/i);
    expect(text).toContain('Post B');
    // No confirm form when blocked.
    expect(screen.container.querySelector('dialog form[action="?/delete"]')).toBeNull();
  });

  it('names the deleted entry by its singular noun, in the title and both confirm prompts', async () => {
    // A concept whose singular differs from its label the way every real call site's data.singular
    // does (label "Posts", singular "Post"); the component must never lowercase the plural itself.
    const screen = await open({ conceptId: 'posts', id: '2026-05-hi', singular: 'Post', inboundLinks: [] });
    screen.component.open();
    const dialog = screen.container.querySelector('dialog')!;
    const heading = dialog.querySelector('#cairn-delete-dialog-title')!;
    expect(heading.textContent).toBe('Delete this post?');
    const confirm = screen.getByRole('button', { name: /^delete this/i });
    expect((confirm.element() as HTMLButtonElement).textContent).toBe('Delete this post');
  });

  it('never derives the inbound-linker count from the deleted entry’s own noun', async () => {
    // Two linkers spanning two different concepts (a post and a page), the case the old
    // label-derived plural got wrong: it read "2 postss link here" (label "Posts" already plural,
    // then pluralized again), which was also the wrong noun regardless, since a page linking here
    // has nothing to do with the deleted post's own concept.
    const screen = await open({
      conceptId: 'posts', id: '2026-05-hi', singular: 'Post',
      inboundLinks: [
        { concept: 'pages', id: 'about', title: 'About', permalink: '/about' },
        { concept: 'posts', id: 'b', title: 'Post B', permalink: '/b' },
      ],
    });
    screen.component.open();
    const text = screen.container.querySelector('dialog')!.textContent ?? '';
    expect(text).toContain('2 entries link here');
    expect(text).not.toContain('postss');
  });

  it('names the entry when given a title and omits the naming without one', async () => {
    const named = await render(DeleteDialog, {
      conceptId: 'posts', id: 'x', singular: 'Post', inboundLinks: [], pending: true, entryTitle: 'Snow report',
    });
    named.component.open();
    const desc = named.container.querySelector('#cairn-delete-dialog-desc')!;
    expect(desc.textContent).toBe('“Snow report” will be deleted. This cannot be undone. Unpublished edits to this entry are discarded too.');
    const dialog = named.container.querySelector('dialog')!;
    expect(dialog.getAttribute('aria-describedby')).toBe('cairn-delete-dialog-desc');

    const plain = await open({ conceptId: 'posts', id: 'x', singular: 'Post', inboundLinks: [] });
    expect(plain.container.querySelector('#cairn-delete-dialog-desc')?.textContent).toBe('This cannot be undone.');
  });

  it('describes the blocked view by its blocker sentence', async () => {
    const screen = await open({
      conceptId: 'pages', id: 'home', singular: 'Page',
      inboundLinks: [{ concept: 'posts', id: 'b', title: 'Post B', permalink: '/b' }],
    });
    expect(screen.container.querySelector('#cairn-delete-dialog-desc')?.textContent).toContain('1 entry links here');
  });

  it('pluralizes the inclusion copy for more than one includer', async () => {
    const screen = await open({
      conceptId: 'fragments', id: 'welcome', singular: 'Fragment',
      inboundLinks: [
        { concept: 'posts', id: 'b', title: 'Post B', permalink: '/b' },
        { concept: 'pages', id: 'about', title: 'About', permalink: '/about' },
      ],
      inboundKind: 'include',
    });
    screen.component.open();
    const text = screen.container.querySelector('dialog')!.textContent ?? '';
    expect(text).toContain('2 entries');
  });

  it('shows a blocked delete in the same words for one link and for two', async () => {
    const one = await open({
      conceptId: 'pages', id: 'home', singular: 'Page',
      inboundLinks: [{ concept: 'posts', id: 'b', title: 'Post B', permalink: '/b' }],
    });
    const two = await open({
      conceptId: 'pages', id: 'home', singular: 'Page',
      inboundLinks: [
        { concept: 'posts', id: 'b', title: 'Post B', permalink: '/b' },
        { concept: 'posts', id: 'c', title: 'Post C', permalink: '/c' },
      ],
    });
    const words = (screen: typeof one) => screen.container.querySelector('#cairn-delete-dialog-desc')?.textContent?.replace(/\s+/g, ' ').trim();
    expect(words(one)).toBe('1 entry links here. Remove or repoint it before deleting, so no link is left broken.');
    expect(words(two)).toBe('2 entries link here. Remove or repoint them before deleting, so no link is left broken.');
    const include = await open({
      conceptId: 'fragments', id: 'w', singular: 'Fragment', inboundKind: 'include',
      inboundLinks: [{ concept: 'posts', id: 'b', title: 'Post B', permalink: '/b' }],
    });
    expect(words(include)).toBe('This fragment is included by 1 entry. Remove the include first, then delete again.');
  });

  it('asks to delete this FAQ in capitals', async () => {
    const screen = await open({ conceptId: 'faqs', id: 'q', singular: 'FAQ', inboundLinks: [] });
    screen.component.open();
    expect(screen.container.querySelector('#cairn-delete-dialog-title')?.textContent).toBe('Delete this FAQ?');
  });

  it('resets the delete dialog on any pageshow', async () => {
    const screen = await open({ conceptId: 'posts', id: '2026-05-hi', singular: 'Post', inboundLinks: [] });
    screen.component.open();
    const dialog = screen.container.querySelector('dialog')!;
    dialog.querySelector('form')!.addEventListener('submit', (e) => e.preventDefault());
    const confirm = () => dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    confirm().click();
    await expect.poll(() => confirm().disabled).toBe(true);
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
    await expect.poll(() => confirm().disabled).toBe(false);
  });

  it('disables the confirm after submit so a double click sends one POST, and re-enables on reopen', async () => {
    const screen = await open({ conceptId: 'posts', id: '2026-05-hi', singular: 'Post', inboundLinks: [] });
    screen.component.open();
    const dialog = screen.container.querySelector('dialog')!;
    const form = dialog.querySelector('form')!;
    let posts = 0;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      posts++;
    });
    const confirm = () => dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    confirm().click();
    await expect.poll(() => confirm().disabled).toBe(true);
    confirm().click();
    expect(posts).toBe(1);
    dialog.close();
    screen.component.open();
    await expect.poll(() => confirm().disabled).toBe(false);
  });
});
