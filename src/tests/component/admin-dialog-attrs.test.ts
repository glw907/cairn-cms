import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRawSnippet } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { stringify as devalueStringify } from 'devalue';
import ShortcutsDialog from '../../lib/admin/ShortcutsDialog.svelte';
import MarkdownHelpDialog from '../../lib/admin/MarkdownHelpDialog.svelte';
import WebLinkDialog from '../../lib/admin/WebLinkDialog.svelte';
import RenameDialog from '../../lib/admin/RenameDialog.svelte';
import EntryPicker from '../../lib/admin/EntryPicker.svelte';
import DeleteDialog from '../../lib/admin/DeleteDialog.svelte';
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
import * as ingest from '../../lib/admin/client-ingest.js';
import CairnAdminShell from '../../lib/admin/CairnAdminShell.svelte';
import ConceptList from '../../lib/admin/ConceptList.svelte';
import { resolveNavLayout } from '../../lib/sveltekit/admin-nav.js';
import { routingRule } from '../helpers/routing.js';

// The media uploads run through the ingest helpers, mocked so a test can hold an upload in flight.
vi.mock('../../lib/admin/client-ingest.js', async () => {
  const actual = await vi.importActual<typeof import('../../lib/admin/client-ingest.js')>('../../lib/admin/client-ingest.js');
  return { ...actual, ingestFile: vi.fn(), sendUpload: vi.fn() };
});

// Each admin dialog's accessible contract, read off the open element: what a screen reader
// announces, the box a stylesheet frames, whether a click outside closes it, and whether Escape is
// refused. A dialog that moves to another markup shape must keep every field here unchanged.

interface Row {
  /** The heading id `aria-labelledby` names, or the literal `aria-label`; a `null` id means any. */
  labelledby: string | null;
  /** The heading text the label resolves to. */
  labelText: string;
  role: string | null;
  ariaModal: string | null;
  describedby: string | null;
  testid: string | null;
  /** The box's classes after `modal-box`. */
  boxClasses: string[];
  backdrop: boolean;
  /** Whether the open dialog prevents a `cancel` (Escape). */
  refusesCancel: boolean;
}

function only(container: HTMLElement): HTMLDialogElement {
  const dialogs = container.querySelectorAll('dialog');
  expect(dialogs.length).toBe(1);
  return dialogs[0];
}

// The one open dialog under a root that mounts several, as the edit screen does.
function openOne(container: HTMLElement): HTMLDialogElement {
  const dialogs = container.querySelectorAll<HTMLDialogElement>('dialog[open]');
  expect(dialogs.length).toBe(1);
  return dialogs[0];
}

function expectRow(dialog: HTMLDialogElement, row: Row) {
  expect(dialog.open).toBe(true);
  expect(dialog.matches(':modal')).toBe(true);
  expect(dialog.classList.contains('modal')).toBe(true);

  const labelledby = dialog.getAttribute('aria-labelledby');
  expect(labelledby).not.toBeNull();
  if (row.labelledby !== null) expect(labelledby).toBe(row.labelledby);
  const heading = document.getElementById(labelledby!);
  expect(heading).not.toBeNull();
  expect(dialog.contains(heading)).toBe(true);
  expect(heading!.textContent?.trim()).toBe(row.labelText);
  expect(dialog.getAttribute('aria-label')).toBeNull();

  expect(dialog.getAttribute('role')).toBe(row.role);
  expect(dialog.getAttribute('aria-modal')).toBe(row.ariaModal);
  expect(dialog.getAttribute('aria-describedby')).toBe(row.describedby);
  if (row.describedby !== null) expect(dialog.querySelector(`#${row.describedby}`)).not.toBeNull();
  expect(dialog.getAttribute('data-testid')).toBe(row.testid);

  const boxes = dialog.querySelectorAll(':scope > .modal-box');
  expect(boxes.length).toBe(1);
  const classes = [...boxes[0].classList].filter((c) => !c.startsWith('svelte-'));
  expect(classes).toEqual(['modal-box', ...row.boxClasses]);

  const backdrop = dialog.querySelectorAll(':scope > form.modal-backdrop[method="dialog"]');
  expect(backdrop.length).toBe(row.backdrop ? 1 : 0);

  const cancel = new Event('cancel', { cancelable: true });
  dialog.dispatchEvent(cancel);
  expect(cancel.defaultPrevented).toBe(row.refusesCancel);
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

// The tidy action's answer, as the action-result envelope fetch returns. Unresolved, the request stays in flight.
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

const plain = { role: null, ariaModal: null, describedby: null, testid: null, boxClasses: [], refusesCancel: false };

describe('admin dialog attributes', () => {
  it('ShortcutsDialog keeps its dialog attributes', async () => {
    const screen = await render(ShortcutsDialog);
    screen.component.open();
    expectRow(only(screen.container), {
      ...plain,
      labelledby: 'cairn-shortcuts-title',
      labelText: 'Keyboard shortcuts',
      backdrop: true,
    });
  });

  it('MarkdownHelpDialog keeps its dialog attributes', async () => {
    const screen = await render(MarkdownHelpDialog);
    screen.component.open();
    expectRow(only(screen.container), {
      ...plain,
      labelledby: 'cairn-markdown-help-title',
      labelText: 'Markdown help',
      backdrop: true,
    });
  });

  it('WebLinkDialog keeps its dialog attributes', async () => {
    const screen = await render(WebLinkDialog, { insert: () => {} });
    screen.component.open();
    expectRow(only(screen.container), {
      ...plain,
      labelledby: 'cairn-web-link-dialog-title',
      labelText: 'Add a web link',
      backdrop: true,
    });
  });

  it('RenameDialog keeps its dialog attributes', async () => {
    const screen = await render(RenameDialog, { conceptId: 'posts', id: '2026-05-hi', singular: 'Post', slug: 'hi' });
    screen.component.open();
    expectRow(only(screen.container), {
      ...plain,
      labelledby: 'cairn-rename-dialog-title',
      labelText: "Change this post's address",
      backdrop: true,
    });
  });

  it('EntryPicker keeps its dialog attributes', async () => {
    const screen = await render(EntryPicker, {
      targets: [{ concept: 'pages', id: 'about', title: 'About', permalink: '/about', draft: false }],
      choose: () => {},
    });
    screen.component.open();
    // The label id is per instance, so the row pins only that it resolves to the heading.
    expectRow(only(screen.container), {
      ...plain,
      labelledby: null,
      labelText: 'Link to a page',
      backdrop: true,
    });
  });

  it('DeleteDialog keeps its dialog attributes', async () => {
    const screen = await render(DeleteDialog, { conceptId: 'posts', id: '2026-05-hi', singular: 'Post', inboundLinks: [] });
    screen.component.open();
    expectRow(only(screen.container), {
      ...plain,
      labelledby: 'cairn-delete-dialog-title',
      labelText: 'Delete this post?',
      role: 'alertdialog',
      ariaModal: 'true',
      describedby: 'cairn-delete-dialog-desc',
      backdrop: false,
    });
  });

  it('TidyReview keeps its dialog attributes', async () => {
    const api = { enter() {}, acceptOne() {}, rejectOne() {}, acceptMany() {}, rejectAll() {}, exit() {} } as unknown as TidyApi;
    const screen = await render(TidyReview, {
      changes: diffChanges('We can accomodate the crowd.', 'We can accommodate the crowd.'),
      original: 'We can accomodate the crowd.',
      conventions: resolveTidyConventions(undefined),
      model: 'claude-sonnet-4-6',
      title: 'Hello',
      api,
      onclose: () => {},
      onshow: () => {},
    });
    await expect.poll(() => screen.container.querySelector<HTMLDialogElement>('dialog')?.open).toBe(true);
    expectRow(only(screen.container), {
      ...plain,
      labelledby: 'cairn-tidy-title',
      labelText: 'Review tidy',
      testid: 'tidy-review',
      boxClasses: ['flex', 'max-h-[85vh]', 'w-[54rem]', 'max-w-full', 'flex-col', 'overflow-hidden', 'p-0'],
      backdrop: true,
      refusesCancel: true,
    });
  });

  it('ComponentInsertDialog keeps its dialog attributes', async () => {
    const callout = defineBlock({
      build: () => ({ type: 'element' as const, tagName: 'div', properties: {}, children: [] }),
      name: 'callout',
      label: 'Callout',
      description: 'A highlighted note.',
      attributes: { tone: fields.select({ label: 'Tone', required: true, options: ['note', 'warning'] }) },
    });
    const screen = await render(ComponentInsertDialog, { registry: defineRegistry({ blocks: [callout] }), insert: () => {}, icons: {} });
    screen.component.open();
    expectRow(only(screen.container), {
      ...plain,
      labelledby: 'cairn-insert-dialog-title',
      labelText: 'Insert a block',
      boxClasses: ['flex', 'max-h-[85vh]', 'flex-col', 'overflow-hidden'],
      backdrop: true,
    });
  });

  it('the edit screen figure dialog keeps its dialog attributes', async () => {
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
    await expect.poll(() => screen.container.querySelectorAll('dialog[open]').length).toBe(1);
    expectRow(openOne(screen.container), {
      ...plain,
      labelledby: 'cairn-figure-dialog-title',
      labelText: 'Edit figure',
      boxClasses: ['max-w-sm'],
      backdrop: true,
    });
  });

  it('the edit screen discard dialog keeps its dialog attributes', async () => {
    const screen = await render(EditPage, editProps({ pending: true }));
    await screen.getByRole('button', { name: 'More actions' }).click();
    await screen.getByRole('button', { name: 'Discard changes' }).click();
    await expect.poll(() => screen.container.querySelectorAll('dialog[open]').length).toBe(1);
    expectRow(openOne(screen.container), {
      ...plain,
      labelledby: 'cairn-discard-dialog-title',
      labelText: 'Discard the unpublished changes?',
      backdrop: true,
    });
  });

  it('the edit screen tidy working dialog keeps its dialog attributes', async () => {
    stubTidy(null);
    const screen = await startTidy('We can accomodate the crowd.');
    await expect.poll(() => screen.container.querySelectorAll('dialog[open]').length, { timeout: 8000 }).toBe(1);
    expectRow(openOne(screen.container), {
      ...plain,
      labelledby: 'cairn-tidy-working-title',
      labelText: 'Tidying your text',
      testid: 'tidy-working',
      boxClasses: ['flex', 'flex-col', 'items-center', 'gap-3', 'text-center'],
      backdrop: false,
    });
  });

  it('the edit screen tidy no-op dialog keeps its dialog attributes', async () => {
    stubTidy('The body reads clean.');
    const screen = await startTidy('The body reads clean.');
    await expect.poll(() => screen.container.querySelector('[data-testid="tidy-noop"]'), { timeout: 8000 }).not.toBeNull();
    await expect.poll(() => screen.container.querySelectorAll('dialog[open]').length).toBe(1);
    expectRow(openOne(screen.container), {
      ...plain,
      labelledby: 'cairn-tidy-noop-title',
      labelText: 'Nothing to fix',
      testid: 'tidy-noop',
      boxClasses: ['flex', 'flex-col', 'items-center', 'gap-3', 'text-center'],
      backdrop: false,
    });
  });

  it('the edit screen tidy message dialog keeps its dialog attributes', async () => {
    // A relevelled heading is a restructure, which the tidy check refuses with a message.
    stubTidy('## Title\n\nA paragraph that is fine.');
    const screen = await startTidy('# Title\n\nA paragraph that is fine.');
    await expect.poll(() => screen.container.querySelector('[data-testid="tidy-message"]'), { timeout: 8000 }).not.toBeNull();
    await expect.poll(() => screen.container.querySelectorAll('dialog[open]').length).toBe(1);
    expectRow(openOne(screen.container), {
      ...plain,
      labelledby: 'cairn-tidy-message-title',
      labelText: 'Tidy could not run',
      testid: 'tidy-message',
      boxClasses: ['flex', 'flex-col', 'gap-3'],
      backdrop: false,
    });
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

// The 1x1 PNG a chosen file carries.
const PNG_BYTES = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

// Hand a file input a chosen file, as the native chooser would.
function choose(input: HTMLInputElement, name: string) {
  const file = new File([PNG_BYTES], name, { type: 'image/png' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

// An action fetch that never answers, so a request stays in flight.
function holdFetch() {
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
}

// An ingest that never settles, so an upload stays in its working state.
function holdIngest() {
  vi.mocked(ingest.ingestFile).mockReturnValue(new Promise(() => {}));
}

function replaceProps() {
  return {
    brokenHashes: new Set<string>(),
    markBroken: () => {},
    thumbSrc: () => '',
    dimensions: () => '',
    formatBytes: (bytes: number) => `${bytes} B`,
    headerLabel: 'type-body font-semibold',
  };
}

// The upload dialog, opened on a chosen file and showing its capture card.
async function openUpload() {
  const screen = await render(MediaUploadDialog);
  choose(screen.container.querySelector<HTMLInputElement>('input[type="file"]')!, 'meadow.png');
  const dialog = screen.container.querySelector<HTMLDialogElement>('dialog')!;
  await expect.poll(() => dialog.open).toBe(true);
  return dialog;
}

// The bulk delete dialog over the one asset, open on its review step.
async function openBulk() {
  const screen = await render(MediaBulkDeleteDialog, { assets: [ASSET], usage: {}, onfinished: () => {} });
  screen.component.open([ASSET.hash]);
  const dialog = screen.container.querySelector<HTMLDialogElement>('dialog')!;
  await expect.poll(() => dialog.open).toBe(true);
  return dialog;
}

// A scan result with one orphaned file.
const SCAN = { orphanedBytes: [{ key: 'media/a3/a3f81c0e9b2d4f.jpg', hash: 'a3f81c0e9b2d4f00' }], brokenRefs: [] };

describe('media dialog attributes', () => {
  it('MediaAltFillDialog keeps its dialog attributes', async () => {
    holdFetch();
    const screen = await render(MediaAltFillDialog);
    screen.component.open(ASSET);
    const dialog = screen.container.querySelector<HTMLDialogElement>('dialog')!;
    await expect.poll(() => dialog.open).toBe(true);
    expectRow(only(screen.container), {
      ...plain,
      labelledby: 'cairn-ml-alt-title',
      labelText: 'Fill alt on 0 placements',
      describedby: 'cairn-ml-alt-sub',
      testid: 'cairn-alt-dialog',
      boxClasses: ['max-w-xl'],
      backdrop: false,
    });
  });

  it('MediaBulkDeleteDialog keeps its dialog attributes', async () => {
    const dialog = await openBulk();
    expectRow(dialog, {
      ...plain,
      labelledby: 'cairn-ml-bulk-title',
      labelText: 'Delete 1 selected image?',
      role: 'alertdialog',
      ariaModal: 'true',
      describedby: 'cairn-ml-bulk-desc',
      testid: 'cairn-bulk-dialog',
      boxClasses: ['max-w-xl'],
      backdrop: false,
    });
  });

  it('MediaReplaceDialog keeps its dialog attributes', async () => {
    const screen = await render(MediaReplaceDialog, replaceProps());
    screen.component.open(ASSET);
    const dialog = screen.container.querySelector<HTMLDialogElement>('dialog')!;
    await expect.poll(() => dialog.open).toBe(true);
    expectRow(only(screen.container), {
      ...plain,
      labelledby: 'cairn-ml-replace-title',
      labelText: 'Replace meadow-fence',
      role: 'alertdialog',
      ariaModal: 'true',
      describedby: 'cairn-ml-replace-sub',
      testid: 'cairn-replace-dialog',
      boxClasses: ['max-w-xl'],
      backdrop: false,
    });
  });

  it('MediaUploadDialog keeps its dialog attributes', async () => {
    const dialog = await openUpload();
    expectRow(dialog, {
      ...plain,
      labelledby: 'cairn-ml-upload-title',
      labelText: 'Upload image',
      describedby: 'cairn-ml-upload-sub',
      testid: 'cairn-library-upload-dialog',
      boxClasses: ['max-w-md'],
      backdrop: false,
    });
  });

  it('MediaOrphanTools keeps its dialog attributes', async () => {
    holdFetch();
    const screen = await render(MediaOrphanTools, { brokenWhereUsed: () => '' });
    screen.component.open();
    const dialog = screen.container.querySelector<HTMLDialogElement>('dialog')!;
    await expect.poll(() => dialog.open).toBe(true);
    expectRow(only(screen.container), {
      ...plain,
      labelledby: 'cairn-ml-orphan-title',
      labelText: 'Scanning storage',
      describedby: 'cairn-ml-orphan-desc',
      testid: 'cairn-orphan-dialog',
      boxClasses: ['max-w-2xl'],
      backdrop: false,
    });
  });

  it('the media library delete dialog keeps its dialog attributes', async () => {
    const screen = await render(CairnMediaLibrary, { data: { assets: [ASSET], usage: {}, error: null, flash: null } });
    await screen.getByRole('button', { name: /list view/i }).click();
    const rowDelete = [...screen.container.querySelectorAll<HTMLButtonElement>('tbody button')].find((b) =>
      /delete meadow-fence/i.test(b.getAttribute('aria-label') ?? ''),
    )!;
    rowDelete.click();
    await expect.poll(() => screen.container.querySelectorAll('dialog[open]').length).toBe(1);
    expectRow(openOne(screen.container), {
      ...plain,
      labelledby: 'cairn-ml-delete-title',
      labelText: 'Delete meadow-fence?',
      role: 'alertdialog',
      ariaModal: 'true',
      describedby: 'cairn-ml-delete-desc',
      boxClasses: ['max-w-lg'],
      backdrop: false,
    });
  });

  it('the hero picker dialog keeps its dialog attributes', async () => {
    const screen = await render(MediaHeroField, {
      field: { name: 'image', label: 'Hero image' },
      mediaLibrary: { [ASSET.hash]: ASSET },
      conceptId: 'posts',
      id: 'hello',
      onuploaded: () => {},
      ondirty: () => {},
    });
    await screen.getByRole('button', { name: /add hero image/i }).click();
    const dialog = only(screen.container);
    await expect.poll(() => dialog.open).toBe(true);
    // Its light dismiss is a bare button, since a form backdrop would nest inside the edit form.
    expect(dialog.querySelectorAll(':scope > button.modal-backdrop[type="button"]').length).toBe(1);
    // The heading id is per instance, so the row pins only that it resolves to the heading.
    expectRow(dialog, {
      ...plain,
      labelledby: null,
      labelText: 'Add hero image',
      boxClasses: ['max-w-md'],
      backdrop: false,
    });
  });

  it('the bulk delete dialog refuses cancel while it deletes', async () => {
    holdFetch();
    const dialog = await openBulk();
    const apply = [...dialog.querySelectorAll('button')].find((b) => /^delete 1$/i.test(b.textContent?.trim() ?? ''))!;
    apply.click();
    await expect.poll(() => dialog.textContent ?? '').toMatch(/deleting images/i);
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(dialog.open).toBe(true);
  });

  it('the orphan dialog refuses cancel while it purges', async () => {
    let calls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        calls += 1;
        if (calls > 1) return new Promise<Response>(() => {});
        const body = JSON.stringify({ type: 'success', status: 200, data: devalueStringify(SCAN) });
        return Promise.resolve({ status: 200, text: async () => body } as unknown as Response);
      }),
    );
    const screen = await render(MediaOrphanTools, { brokenWhereUsed: () => '' });
    screen.component.open();
    const dialog = screen.container.querySelector<HTMLDialogElement>('dialog')!;
    await expect.poll(() => dialog.textContent ?? '').toContain('media/a3/a3f81c0e9b2d4f.jpg');
    dialog.querySelector<HTMLInputElement>('[aria-label="Orphaned files"] input[type="checkbox"]')!.click();
    const purges = () => [...dialog.querySelectorAll<HTMLButtonElement>('button')].filter((b) => /^purge/i.test(b.textContent?.trim() ?? ''));
    await expect.poll(() => purges().length).toBeGreaterThan(0);
    purges()[0].click();
    const confirm = await vi.waitFor(() => {
      const input = dialog.querySelector<HTMLInputElement>('#cairn-ml-purge-confirm');
      if (!input) throw new Error('the purge confirm has not opened');
      return input;
    });
    confirm.value = '1';
    confirm.dispatchEvent(new Event('input', { bubbles: true }));
    const submit = () => purges().find((b) => /^purge 1 file$/i.test(b.textContent?.trim() ?? ''))!;
    await expect.poll(() => submit().disabled).toBe(false);
    submit().click();
    await expect.poll(() => calls).toBe(2);
    await expect.poll(() => submit().disabled).toBe(true);
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(dialog.open).toBe(true);
  });

  it('the replace dialog refuses cancel while it uploads', async () => {
    holdIngest();
    const screen = await render(MediaReplaceDialog, replaceProps());
    screen.component.open(ASSET);
    const dialog = screen.container.querySelector<HTMLDialogElement>('dialog')!;
    await expect.poll(() => dialog.open).toBe(true);
    choose(dialog.querySelector<HTMLInputElement>('input[type="file"]')!, 'meadow-v2.png');
    await expect.poll(() => dialog.textContent ?? '').toMatch(/preparing the new file/i);
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(dialog.open).toBe(true);
  });

  it('the upload dialog refuses cancel while it uploads', async () => {
    holdIngest();
    const dialog = await openUpload();
    const name = dialog.querySelector<HTMLInputElement>('input')!;
    name.value = 'Meadow';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    [...dialog.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.getAttribute('type') === 'submit')!.click();
    await expect.poll(() => dialog.textContent ?? '').toMatch(/uploading/i);
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(dialog.open).toBe(true);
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

describe('list dialog attributes', () => {
  it('the command palette keeps its dialog attributes', async () => {
    const screen = await render(CairnAdminShell, { data: shellData(), children: shellChild });
    await screen.getByRole('button', { name: /search or jump to/i }).click();
    await expect.poll(() => screen.container.querySelectorAll('dialog[open]').length).toBe(1);
    const dialog = openOne(screen.container);
    // The palette names itself with a literal label and carries no heading, so its row is read
    // here rather than through `expectRow`, which resolves a heading.
    expect(dialog.matches(':modal')).toBe(true);
    expect(dialog.classList.contains('modal')).toBe(true);
    expect(dialog.getAttribute('aria-label')).toBe('Commands');
    expect(dialog.getAttribute('aria-labelledby')).toBeNull();
    expect(dialog.querySelector('h1, h2, h3')).toBeNull();
    expect(dialog.getAttribute('role')).toBeNull();
    expect(dialog.getAttribute('aria-modal')).toBeNull();
    expect(dialog.getAttribute('aria-describedby')).toBeNull();
    expect(dialog.getAttribute('data-testid')).toBeNull();
    const boxes = dialog.querySelectorAll(':scope > .modal-box');
    expect(boxes.length).toBe(1);
    const classes = [...boxes[0].classList].filter((c) => !c.startsWith('svelte-'));
    expect(classes).toEqual(['modal-box', 'max-w-xl', 'self-start', 'mt-4', 'p-0', 'pt-1', 'sm:mt-[12vh]']);
    expect(dialog.querySelectorAll(':scope > form.modal-backdrop[method="dialog"]').length).toBe(1);
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(false);
  });

  it('the publish-all dialog keeps its dialog attributes', async () => {
    const screen = await render(CairnAdminShell, { data: shellData(), children: shellChild });
    await screen.getByRole('button', { name: 'Publish all (1)' }).click();
    await expect.poll(() => screen.container.querySelectorAll('dialog[open]').length).toBe(1);
    const dialog = openOne(screen.container);
    expect(dialog.id).toBe('cairn-shell-publish-all');
    expectRow(dialog, {
      ...plain,
      labelledby: 'cairn-shell-publish-all-title',
      labelText: 'Publish the whole site?',
      backdrop: true,
    });
  });

  it('the create dialog keeps its dialog attributes', async () => {
    const screen = await render(ConceptList, {
      data: { conceptId: 'posts', label: 'Posts', singular: 'Post', ...routingRule({ dated: true }),  entries: [], error: null, formError: null, publishedAll: null },
    });
    await screen.getByRole('button', { name: /new post/i }).first().click();
    const dialog = only(screen.container);
    await expect.poll(() => dialog.open).toBe(true);
    expectRow(dialog, {
      ...plain,
      labelledby: 'cairn-create-dialog-title',
      labelText: 'New Post',
      backdrop: true,
    });
  });
});
