import { describe, it, expect } from 'vitest';
import { afterEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { stringify as devalueStringify } from 'devalue';
import ShortcutsDialog from '../../lib/admin/ShortcutsDialog.svelte';
import MarkdownHelpDialog from '../../lib/admin/MarkdownHelpDialog.svelte';
import WebLinkDialog from '../../lib/admin/WebLinkDialog.svelte';
import RenameDialog from '../../lib/admin/RenameDialog.svelte';
import EntryPicker from '../../lib/admin/EntryPicker.svelte';
import DeleteDialog from '../../lib/admin/DeleteDialog.svelte';
import DeleteFromMenu from './_DeleteFromMenuHarness.svelte';
import TidyReview from '../../lib/admin/TidyReview.svelte';
import ComponentInsertDialog from '../../lib/admin/ComponentInsertDialog.svelte';
import { defineBlock, defineRegistry } from '../../lib/render/registry.js';
import { fields } from '../../lib/content/fields.js';
import { diffChanges } from '../../lib/admin/tidy-diff.js';
import { resolveTidyConventions } from '../../lib/nav/site-config.js';
import type { TidyApi } from '../../lib/admin/editor-tidy.js';
import type { NamedField } from '../../lib/content/types.js';
import type { LinkTarget } from '../../lib/content/manifest.js';
import EditPage from './_EditPageDesk.svelte';
import MediaAltFillDialog from '../../lib/admin/MediaAltFillDialog.svelte';
import MediaBulkDeleteDialog from '../../lib/admin/MediaBulkDeleteDialog.svelte';
import MediaReplaceDialog from '../../lib/admin/MediaReplaceDialog.svelte';
import MediaUploadDialog from '../../lib/admin/MediaUploadDialog.svelte';
import MediaOrphanTools from '../../lib/admin/MediaOrphanTools.svelte';
import MediaHeroField from '../../lib/admin/MediaHeroField.svelte';
import CairnMediaLibrary from '../../lib/admin/CairnMediaLibrary.svelte';
import type { MediaLibraryEntry } from '../../lib/media/library-entry.js';
import { createRawSnippet } from 'svelte';
import CairnAdminShell from '../../lib/admin/CairnAdminShell.svelte';
import ConceptList from '../../lib/admin/ConceptList.svelte';
import { resolveNavLayout } from '../../lib/sveltekit/admin-nav.js';
import { routingRule } from '../helpers/routing.js';

// Each admin dialog renders through AdminDialog, which marks its element `data-cairn-dialog`.
function expectShellOpen(container: HTMLElement) {
  const dialogs = container.querySelectorAll('dialog');
  expect(dialogs.length).toBe(1);
  expect(dialogs[0].hasAttribute('data-cairn-dialog')).toBe(true);
  expect(dialogs[0].open).toBe(true);
}

// The edit screen mounts several dialogs at once, so its checks read the one that is open.
async function expectShellOpenAmong(container: HTMLElement) {
  await expect.poll(() => container.querySelectorAll('dialog[open]').length, { timeout: 8000 }).toBe(1);
  expect(container.querySelector('dialog[open]')!.hasAttribute('data-cairn-dialog')).toBe(true);
}

// The edit screen's props, with tidy on so its control renders.
function editProps(over = {}) {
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
      flash: null,
      error: null,
      slug: 'hello',
      address: '/posts/hello',
      linkTargets: [] as LinkTarget[],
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
      tidy: { enabled: true, model: 'claude-sonnet-4-6', conventions: { enDashRanges: false, smartQuotes: false, brandCaps: false } },
      advisories: [],
      orphanTags: [],
      siteName: 'Test Site',
      ...over,
    },
    registry: undefined,
  };
}

// The tidy action's answer, as the action-result envelope fetch returns. Null keeps the request in flight.
function stubTidy(corrected: string | null) {
  const answer = {
    type: 'basic',
    status: 200,
    text: async () =>
      JSON.stringify({
        type: 'success',
        status: 200,
        data: devalueStringify({ corrected, model: 'claude-sonnet-4-6', usage: {} }),
      }),
  } as unknown as Response;
  vi.stubGlobal('fetch', vi.fn(() => (corrected === null ? new Promise<Response>(() => {}) : Promise.resolve(answer))));
}

// Render the edit screen, wait for the editor, and press Tidy.
async function startTidy(body: string) {
  const screen = await render(EditPage, editProps({ body }));
  await expect.poll(() => screen.container.querySelector('.cm-content'), { timeout: 20000 }).not.toBeNull();
  const tidy = () => screen.container.querySelector<HTMLButtonElement>('button[aria-label="Tidy"]');
  await expect.poll(tidy).toBeTruthy();
  tidy()!.click();
  return screen;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('admin dialog hosts', () => {
  it('ShortcutsDialog opens in the admin dialog shell', async () => {
    const screen = await render(ShortcutsDialog);
    screen.component.open();
    expectShellOpen(screen.container);
  });

  it('MarkdownHelpDialog opens in the admin dialog shell', async () => {
    const screen = await render(MarkdownHelpDialog);
    screen.component.open();
    expectShellOpen(screen.container);
  });

  it('WebLinkDialog opens in the admin dialog shell', async () => {
    const screen = await render(WebLinkDialog, { insert: () => {} });
    screen.component.open();
    expectShellOpen(screen.container);
  });

  it('RenameDialog opens in the admin dialog shell', async () => {
    const screen = await render(RenameDialog, { conceptId: 'posts', id: '2026-05-hi', singular: 'Post', slug: 'hi' });
    screen.component.open();
    expectShellOpen(screen.container);
  });

  it('EntryPicker opens in the admin dialog shell', async () => {
    const screen = await render(EntryPicker, {
      targets: [{ concept: 'pages', id: 'about', title: 'About', permalink: '/about', draft: false }],
      choose: () => {},
    });
    screen.component.open();
    expectShellOpen(screen.container);
  });

  it('DeleteDialog opens in the admin dialog shell', async () => {
    const screen = await render(DeleteDialog, { conceptId: 'posts', id: '2026-05-hi', singular: 'Post', inboundLinks: [] });
    screen.component.open();
    expectShellOpen(screen.container);
  });

  it('DeleteDialog returns focus to the menu trigger it is handed, not the menu item that opened it', async () => {
    const screen = await render(DeleteFromMenu);
    const item = screen.getByRole('button', { name: 'Delete', exact: true });
    await item.click();
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => document.activeElement).toBe(screen.getByRole('button', { name: 'Actions' }).element());
  });

  // A one-change review over a stub apply seam, since these tests read only the dialog.
  function tidyReviewProps(exit = () => {}, onclose = (_applied: boolean) => {}) {
    return {
      changes: diffChanges('We can accomodate the crowd.', 'We can accommodate the crowd.'),
      original: 'We can accomodate the crowd.',
      conventions: resolveTidyConventions(undefined),
      model: 'claude-sonnet-4-6',
      title: 'Hello',
      api: { enter() {}, acceptOne() {}, rejectOne() {}, acceptMany() {}, rejectAll() {}, exit } as unknown as TidyApi,
      onclose,
      onshow: () => {},
    };
  }

  it('TidyReview opens in the admin dialog shell', async () => {
    const screen = await render(TidyReview, tidyReviewProps());
    await expect.poll(() => screen.container.querySelector<HTMLDialogElement>('dialog')?.open).toBe(true);
    expectShellOpen(screen.container);
  });

  it('TidyReview cancels once when its backdrop closes it', async () => {
    const exit = vi.fn();
    const onclose = vi.fn();
    const screen = await render(TidyReview, tidyReviewProps(exit, onclose));
    const dialog = () => screen.container.querySelector<HTMLDialogElement>('dialog');
    await expect.poll(() => dialog()?.open).toBe(true);
    dialog()!.querySelector<HTMLButtonElement>(':scope > form.modal-backdrop button')!.click();
    await expect.poll(() => onclose.mock.calls).toEqual([[false]]);
    expect(dialog()!.open).toBe(false);
    expect(exit).toHaveBeenCalledTimes(1);
  });

  const callout = defineBlock({
    build: () => ({ type: 'element' as const, tagName: 'div', properties: {}, children: [] }),
    name: 'callout',
    label: 'Callout',
    description: 'A highlighted note.',
    attributes: { tone: fields.select({ label: 'Tone', required: true, options: ['note', 'warning'] }) },
  });

  it('ComponentInsertDialog opens in the admin dialog shell', async () => {
    const screen = await render(ComponentInsertDialog, { registry: defineRegistry({ blocks: [callout] }), insert: () => {}, icons: {} });
    screen.component.open();
    expectShellOpen(screen.container);
  });

  it('ComponentInsertDialog steps back to the catalog on Escape from its form', async () => {
    const screen = await render(ComponentInsertDialog, { registry: defineRegistry({ blocks: [callout] }), insert: () => {}, icons: {} });
    screen.component.open();
    await screen.getByRole('button', { name: /Callout/ }).click();
    const heading = () => screen.container.querySelector('#cairn-insert-dialog-title')?.textContent?.trim();
    await expect.poll(heading).toBe('Callout');
    await userEvent.keyboard('{Escape}');
    await expect.poll(heading).toBe('Insert a block');
    expect(screen.container.querySelector('dialog')!.open).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => screen.container.querySelector('dialog')!.open).toBe(false);
  });

  it('the edit screen figure dialog opens in the admin dialog shell', async () => {
    const body = 'plain prose\n\n:::figure\n![A cat](media:cat.0123456789abcdef)\n\nA caption.\n:::\n\ntail prose';
    const screen = await render(EditPage, editProps({ body }));
    await expect.poll(() => screen.container.querySelector('.cm-content'), { timeout: 20000 }).not.toBeNull();
    const pill = screen.container.querySelector<HTMLButtonElement>('.cm-cairn-fold-pill');
    if (pill) await userEvent.click(pill);
    const line = await vi.waitFor(() =>
      Array.from(screen.container.querySelectorAll<HTMLElement>('.cm-line')).find((l) => (l.textContent ?? '').includes('cat')),
    );
    await userEvent.click(line!);
    const figure = () => screen.container.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"][aria-label*="figure" i]');
    await expect.poll(() => figure()?.getAttribute('aria-label')).toBe('Edit the figure at the cursor');
    figure()!.click();
    await expectShellOpenAmong(screen.container);
  });

  it('the edit screen discard dialog opens in the admin dialog shell', async () => {
    const screen = await render(EditPage, editProps({ pending: true }));
    await screen.getByRole('button', { name: 'More actions' }).click();
    await screen.getByRole('button', { name: 'Discard changes' }).click();
    await expectShellOpenAmong(screen.container);
  });

  it('the edit screen tidy working dialog opens in the admin dialog shell', async () => {
    stubTidy(null);
    const screen = await startTidy('We can accomodate the crowd.');
    await expectShellOpenAmong(screen.container);
    expect(screen.container.querySelector('dialog[open]')!.getAttribute('data-testid')).toBe('tidy-working');
  });

  it('the edit screen tidy no-op dialog opens in the admin dialog shell', async () => {
    stubTidy('The body reads clean.');
    const screen = await startTidy('The body reads clean.');
    await expect.poll(() => screen.container.querySelector('[data-testid="tidy-noop"]'), { timeout: 8000 }).not.toBeNull();
    await expectShellOpenAmong(screen.container);
  });

  it('the edit screen tidy message dialog opens in the admin dialog shell', async () => {
    // A relevelled heading is a restructure, which the tidy check refuses with a message.
    stubTidy('## Title\n\nA paragraph that is fine.');
    const screen = await startTidy('# Title\n\nA paragraph that is fine.');
    await expect.poll(() => screen.container.querySelector('[data-testid="tidy-message"]'), { timeout: 8000 }).not.toBeNull();
    await expectShellOpenAmong(screen.container);
  });
});

// A library asset with no references, so every media dialog can act on it.
const ASSET: MediaLibraryEntry = {
  hash: 'cccc777788889999',
  slug: 'meadow-fence',
  ext: 'webp',
  contentType: 'image/webp',
  displayName: 'meadow-fence',
  alt: 'A fence in a meadow',
  width: 800,
  height: 600,
  bytes: 12345,
  createdAt: '2026-01-22T00:00:00.000Z',
};

// An action fetch that never answers, so a dialog that fetches on open stays put.
function holdFetch() {
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
}

// A dialog that opens after a render flush, read once it is open.
async function expectShellOpenAfterRender(container: HTMLElement) {
  await expect.poll(() => container.querySelector<HTMLDialogElement>('dialog')?.open).toBe(true);
  expectShellOpen(container);
}

describe('media dialog hosts', () => {
  it('MediaAltFillDialog opens in the admin dialog shell', async () => {
    holdFetch();
    const screen = await render(MediaAltFillDialog);
    screen.component.open(ASSET);
    await expectShellOpenAfterRender(screen.container);
  });

  it('MediaBulkDeleteDialog opens in the admin dialog shell', async () => {
    const screen = await render(MediaBulkDeleteDialog, { assets: [ASSET], usage: {}, onfinished: () => {} });
    screen.component.open([ASSET.hash]);
    await expectShellOpenAfterRender(screen.container);
  });

  it('MediaReplaceDialog opens in the admin dialog shell', async () => {
    const screen = await render(MediaReplaceDialog, {
      brokenHashes: new Set<string>(),
      markBroken: () => {},
      thumbSrc: () => '',
      dimensions: () => '',
      formatBytes: (bytes: number) => `${bytes} B`,
      headerLabel: 'type-body font-semibold',
    });
    screen.component.open(ASSET);
    await expectShellOpenAfterRender(screen.container);
  });

  it('MediaUploadDialog opens in the admin dialog shell', async () => {
    const screen = await render(MediaUploadDialog);
    const input = screen.container.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, 'files', { value: [new File(['x'], 'meadow.png', { type: 'image/png' })], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await expectShellOpenAfterRender(screen.container);
  });

  it('MediaOrphanTools opens in the admin dialog shell', async () => {
    holdFetch();
    const screen = await render(MediaOrphanTools, { brokenWhereUsed: () => '' });
    screen.component.open();
    await expectShellOpenAfterRender(screen.container);
  });

  it('the media library delete dialog opens in the admin dialog shell', async () => {
    const screen = await render(CairnMediaLibrary, { data: { assets: [ASSET], usage: {}, error: null, flash: null } });
    await screen.getByRole('button', { name: /list view/i }).click();
    const rowDelete = [...screen.container.querySelectorAll<HTMLButtonElement>('tbody button')].find((b) =>
      /delete meadow-fence/i.test(b.getAttribute('aria-label') ?? ''),
    )!;
    rowDelete.click();
    await expectShellOpenAmong(screen.container);
  });

  it('the hero picker dialog opens in the admin dialog shell', async () => {
    const screen = await render(MediaHeroField, {
      field: { name: 'image', label: 'Hero image' },
      mediaLibrary: { [ASSET.hash]: ASSET },
      conceptId: 'posts',
      id: 'hello',
      onuploaded: () => {},
      ondirty: () => {},
    });
    await screen.getByRole('button', { name: /add hero image/i }).click();
    expectShellOpen(screen.container);
  });
});

// The shell's payload for an owner, with one entry pending so the publish-all trigger renders.
function shellData() {
  const concepts = [{ id: 'posts', label: 'Posts' }];
  const editor = { displayName: 'Ed', email: 'ed@example.com', role: 'owner' as const, capability: 'owner' as const };
  return {
    public: false as const,
    siteName: 'Test Site',
    user: editor,
    concepts,
    nav: resolveNavLayout({ layout: undefined, concepts, navMenus: [], editor }),
    pathname: '/admin/posts',
    theme: 'cairn-admin' as const,
    collapsedNav: null as string[] | null,
    csrf: 'test-csrf-token',
    pendingEntries: Promise.resolve([{ concept: 'posts', id: '2026-05-01-a', title: 'First post' }]),
    attention: {},
  };
}
const shellChild = createRawSnippet(() => ({ render: () => '<p>page body</p>' }));

describe('list dialog hosts', () => {
  it('the command palette opens in the admin dialog shell', async () => {
    const screen = await render(CairnAdminShell, { data: shellData(), children: shellChild });
    await screen.getByRole('button', { name: /search or jump to/i }).click();
    await expectShellOpenAmong(screen.container);
    expect(screen.container.querySelector('dialog[open]')!.getAttribute('aria-label')).toBe('Commands');
  });

  it('the publish-all dialog opens in the admin dialog shell', async () => {
    const screen = await render(CairnAdminShell, { data: shellData(), children: shellChild });
    await screen.getByRole('button', { name: 'Publish all (1)' }).click();
    await expectShellOpenAmong(screen.container);
    expect(screen.container.querySelector('dialog[open]')!.id).toBe('cairn-shell-publish-all');
  });

  it('the create dialog opens in the admin dialog shell', async () => {
    const screen = await render(ConceptList, {
      data: { conceptId: 'posts', label: 'Posts', singular: 'Post', ...routingRule({ dated: true }),  entries: [], error: null, formError: null, publishedAll: null },
    });
    await screen.getByRole('button', { name: /new post/i }).first().click();
    await expectShellOpenAmong(screen.container);
    expect(screen.container.querySelector('dialog[open]')!.getAttribute('aria-labelledby')).toBe('cairn-create-dialog-title');
  });

  it('the command palette returns focus to its trigger on Escape', async () => {
    const screen = await render(CairnAdminShell, { data: shellData(), children: shellChild });
    const trigger = screen.getByRole('button', { name: /search or jump to/i });
    await trigger.click();
    await expectShellOpenAmong(screen.container);
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => screen.container.querySelectorAll('dialog[open]').length).toBe(0);
    await expect.poll(() => document.activeElement).toBe(trigger.element());
  });
});
