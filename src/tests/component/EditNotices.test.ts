import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ComponentProps } from 'svelte';
import EditNotices from '../../lib/admin/EditNotices.svelte';
import { deleteRefusalText } from '../../lib/admin/refusal.js';

// The edit screen's notices in isolation: the two live regions, the flash and its publish
// actions, the failure banner standing down the earlier attempt's messages, the delete refusal,
// and the advisory rows, each driven by plain props the way EditPage hands its modules down.

type Props = ComponentProps<typeof EditNotices>;

function notices(over: Partial<Props['notices']> = {}): Props['notices'] {
  return {
    politeMessage: '',
    assertiveAnnouncement: '',
    flash: '',
    formError: '',
    deleteRefusedLinks: [],
    deleteRefusal: null,
    visibleBrokenLinks: [],
    removeBrokenLink: vi.fn(),
    renderNotices: [],
    fragmentBlastRadiusLine: '',
    draftWarning: '',
    draftBody: '',
    referenceWarning: '',
    referenceBody: '',
    referenceNotice: '',
    ...over,
  };
}

function props(over: Partial<Props> = {}): Props {
  return {
    data: { flash: null, publishActions: [] },
    notices: notices(),
    submit: { failedInPlace: false, failureNotice: '', signInHref: '', requiredReason: '' },
    ...over,
  };
}

describe('EditNotices', () => {
  it('renders both live regions empty at load, with the status region present', async () => {
    const screen = await render(EditNotices, props());
    const { container } = screen;
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe('');
    expect(container.querySelector('[aria-live="assertive"]')?.textContent).toBe('');
    expect(container.querySelector('[role="status"]')).not.toBeNull();
    expect(container.querySelectorAll('.alert')).toHaveLength(0);
  });

  it('speaks each message through its live region', async () => {
    const screen = await render(
      EditNotices,
      props({ notices: notices({ politeMessage: 'Saved', assertiveAnnouncement: 'Could not save' }) }),
    );
    expect(screen.container.querySelector('[aria-live="polite"]')?.textContent).toBe('Saved');
    expect(screen.container.querySelector('[aria-live="assertive"]')?.textContent).toBe('Could not save');
  });

  it('shows the publish actions beside the published flash only', async () => {
    const publishActions = [{ label: 'View the post', href: '/hello' }];
    const published = await render(
      EditNotices,
      props({ data: { flash: 'published', publishActions }, notices: notices({ flash: 'Published.' }) }),
    );
    expect(published.container.querySelector('.cairn-feedback')?.textContent?.trim()).toBe('Published.');
    await expect.element(published.getByRole('link', { name: 'View the post' })).toBeInTheDocument();
    published.unmount();
    const saved = await render(
      EditNotices,
      props({ data: { flash: 'saved', publishActions }, notices: notices({ flash: 'Saved.' }) }),
    );
    expect(saved.container.querySelector('a')).toBeNull();
  });

  it('lets the failure notice stand down the form error and the broken links', async () => {
    const screen = await render(
      EditNotices,
      props({
        notices: notices({ formError: 'Fix the links', visibleBrokenLinks: ['cairn:posts/gone'] }),
        submit: { failedInPlace: true, failureNotice: 'Your session ended', requiredReason: '', signInHref: '/admin/login' },
      }),
    );
    expect(screen.container.textContent).toContain('Your session ended');
    await expect.element(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/admin/login');
    expect(screen.container.textContent).not.toContain('Fix the links');
    expect(screen.container.textContent).not.toContain('cairn:posts/gone');
  });

  it('says that Sign in opens a new tab', async () => {
    const screen = await render(
      EditNotices,
      props({ submit: { failedInPlace: true, failureNotice: 'Your session ended', requiredReason: '', signInHref: '/admin/login' } }),
    );
    const link = screen.getByRole('link', { name: 'Sign in' });
    await expect.element(link).toHaveAttribute('target', '_blank');
    await expect.element(link).toHaveAccessibleDescription('(opens in a new tab)');
  });

  it('removes a broken link through the notices module', async () => {
    const n = notices({ formError: 'Fix the links', visibleBrokenLinks: ['cairn:posts/gone'] });
    const screen = await render(EditNotices, props({ notices: n }));
    expect(screen.container.querySelector('[tabindex="-1"]')?.textContent).toBe('Fix the links');
    await screen.getByRole('button', { name: 'Remove link' }).click();
    expect(n.removeBrokenLink).toHaveBeenCalledWith('cairn:posts/gone');
  });

  it('words the delete refusal by link or include', async () => {
    const links = [
      { concept: 'posts', id: 'a', title: 'A', permalink: '/a' },
      { concept: 'posts', id: 'b', title: 'B', permalink: '/b' },
    ];
    const linked = await render(EditNotices, props({ notices: notices({ deleteRefusedLinks: links, deleteRefusal: deleteRefusalText('Post', 2, 'link') }) }));
    expect(linked.container.textContent).toContain('This post could not be deleted.');
    expect(linked.container.textContent).toContain('2 entries now link to it.');
    await expect.element(linked.getByRole('link', { name: 'B' })).toHaveAttribute('href', '/admin/posts/b');
    linked.unmount();
    const included = await render(
      EditNotices,
      props({ notices: notices({ deleteRefusedLinks: links.slice(0, 1), deleteRefusal: deleteRefusalText('Post', 1, 'include') }) }),
    );
    expect(included.container.textContent).toContain('1 entry includes it.');
  });

  it('renders each advisory inside the status region and runs its row action', async () => {
    const onAct = vi.fn();
    const screen = await render(
      EditNotices,
      props({
        notices: notices({
          renderNotices: [
            { kind: 'needs-alt', message: 'An image needs alt text', rows: [{ label: 'Add alt text', rowLabel: 'hero', onAct }] },
          ],
          fragmentBlastRadiusLine: 'Included in 2 entries.',
        }),
      }),
    );
    const status = screen.container.querySelector('[role="status"]');
    expect(status?.textContent).toContain('An image needs alt text');
    expect(status?.textContent).toContain('Included in 2 entries.');
    await screen.getByRole('button', { name: 'Add alt text' }).click();
    expect(onAct).toHaveBeenCalledOnce();
  });

  it('shows the reference body alone when the draft warning leads', async () => {
    const screen = await render(
      EditNotices,
      props({
        notices: notices({
          draftWarning: 'drafts',
          draftBody: 'It links to a draft.',
          referenceWarning: 'refs',
          referenceBody: 'It references a draft.',
          referenceNotice: 'Saved. It references a draft.',
        }),
      }),
    );
    const warnings = [...screen.container.querySelectorAll('.alert-warning')].map((el) => el.textContent?.trim());
    expect(warnings).toEqual(['Saved. It links to a draft.', 'It references a draft.']);
  });
});
