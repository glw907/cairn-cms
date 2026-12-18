import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ComponentProps } from 'svelte';
import EditDetails from '../../lib/admin/EditDetails.svelte';
import { FRAGMENTS_CONCEPT_ID } from '../../lib/content/concepts.js';

// The details slide-over in isolation: hidden but mounted when closed, the Visibility, Address,
// share, and Included-in groups, and the focus and rename seams EditPage drives.

type Props = ComponentProps<typeof EditDetails>;

function data(over: Partial<Props['data']> = {}): Props['data'] {
  return {
    conceptId: 'posts',
    id: '2026-05-hello',
    frontmatter: { title: 'Hello', draft: true },
    linkTargets: [],
    orphanTags: [],
    routable: true,
    slug: 'hello',
    address: '/posts/hello',
    inboundLinks: [],
    ...over,
  };
}

function props(over: Partial<Props> = {}): Props {
  return {
    data: data(),
    open: true,
    fields: [],
    hasDraft: true,
    mediaLibrary: {},
    csrf: () => 'token',
    markFieldsDirty: vi.fn(),
    onuploaded: vi.fn(),
    onheroneedsalt: vi.fn(),
    onrename: vi.fn(),
    onclose: vi.fn(),
    ...over,
  };
}

const panel = (container: HTMLElement) => container.querySelector('aside[aria-label="Entry details"]') as HTMLElement;

describe('EditDetails', () => {
  it('stays mounted and hidden when closed, so its fields still post', async () => {
    const screen = await render(EditDetails, props({ open: false }));
    expect(panel(screen.container).hidden).toBe(true);
    const draft = screen.container.querySelector('input[name="draft"]') as HTMLInputElement;
    expect(draft.checked).toBe(true);
  });

  it('shows the Visibility group only when the concept declares a draft field', async () => {
    const withDraft = await render(EditDetails, props());
    await expect.element(withDraft.getByRole('group', { name: 'Visibility' })).toBeInTheDocument();
    withDraft.unmount();
    const without = await render(EditDetails, props({ hasDraft: false }));
    expect(without.container.querySelector('input[name="draft"]')).toBeNull();
  });

  it('names the address group by whether the entry is routable', async () => {
    const routable = await render(EditDetails, props());
    expect(routable.container.querySelector('code')?.textContent).toBe('/posts/hello');
    await expect.element(routable.getByRole('button', { name: 'Change address' })).toBeInTheDocument();
    routable.unmount();
    const named = await render(EditDetails, props({ data: data({ routable: false, address: null }) }));
    expect(named.container.querySelector('code')?.textContent).toBe('hello');
    await expect.element(named.getByRole('group', { name: 'Name' })).toBeInTheDocument();
    await expect.element(named.getByRole('button', { name: 'Rename' })).toBeInTheDocument();
  });

  it('shows a post at its full address', async () => {
    const screen = await render(EditDetails, props({ data: data({ slug: 'my-post', address: '/posts/my-post' }) }));
    const group = screen.getByRole('group', { name: 'Address' });
    await expect.element(group).toBeInTheDocument();
    expect(group.element().querySelector('code')?.textContent).toBe('/posts/my-post');
  });

  it('shows an event at /events/spring-regatta', async () => {
    const event = data({ conceptId: 'events', id: 'spring-regatta', slug: 'spring-regatta', address: '/events/spring-regatta' });
    const screen = await render(EditDetails, props({ data: event }));
    const group = screen.getByRole('group', { name: 'Address' });
    expect(group.element().querySelector('code')?.textContent).toBe('/events/spring-regatta');
  });

  it('calls back to rename and close, and focuses its close button on request', async () => {
    const onrename = vi.fn();
    const onclose = vi.fn();
    const screen = await render(EditDetails, props({ onrename, onclose }));
    await screen.getByRole('button', { name: 'Change address' }).click();
    expect(onrename).toHaveBeenCalledOnce();
    screen.component.focusClose();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Close details');
    await screen.getByRole('button', { name: 'Close details' }).click();
    expect(onclose).toHaveBeenCalledOnce();
  });

  it('lists where a fragment is included, and only on a fragment', async () => {
    const fragment = await render(
      EditDetails,
      props({
        data: data({
          conceptId: FRAGMENTS_CONCEPT_ID,
          inboundLinks: [{ concept: 'posts', id: 'a', title: 'A post', permalink: '/a' }],
        }),
      }),
    );
    expect(fragment.container.textContent).toContain('Included in 1 entry.');
    await expect.element(fragment.getByRole('link', { name: 'A post' })).toHaveAttribute('href', '/admin/posts/a');
    fragment.unmount();
    const unused = await render(EditDetails, props({ data: data({ conceptId: FRAGMENTS_CONCEPT_ID }) }));
    expect(unused.container.textContent).toContain('Not included anywhere yet.');
    unused.unmount();
    const post = await render(EditDetails, props());
    expect(post.container.textContent).not.toContain('Included in');
  });

  it('forwards the needs-alt jump to the named hero field', async () => {
    const screen = await render(
      EditDetails,
      props({
        fields: [{ type: 'image', name: 'cover', label: 'Cover' }],
        data: data({ frontmatter: { title: 'Hello', cover: { src: 'media:hero.jpg', alt: '' } } }),
      }),
    );
    screen.component.focusHeroAlt('cover');
    // The hero's alt input sits in its placement dialog, so focus lands on an input inside one.
    await expect.poll(() => document.activeElement?.matches('dialog input')).toBe(true);
  });

  it('carries the share link panel', async () => {
    const screen = await render(EditDetails, props());
    await expect.element(screen.getByRole('group', { name: 'Share preview' })).toBeInTheDocument();
  });

  // The panel renders inside the edit form. The HTML parser drops a form nested in a form, so the
  // server's document would no longer match the component tree, and hydration would fail and remount
  // the admin, replacing the node a reader or a test had focused.
  it('renders no form inside the edit form, so the server HTML hydrates without a remount', async () => {
    const screen = await render(
      EditDetails,
      props({
        fields: [
          { type: 'reference', name: 'author', label: 'Author', concept: 'pages' },
          { type: 'array', name: 'related', label: 'Related', item: { type: 'reference', label: '', concept: 'posts' } },
          { type: 'image', name: 'cover', label: 'Cover' },
        ],
      }),
    );
    await expect.element(screen.getByRole('button', { name: /Author/ }).first()).toBeInTheDocument();
    expect(panel(screen.container).querySelectorAll('form')).toHaveLength(0);
  });
});
