import { describe, it, expect, afterEach, vi } from 'vitest';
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
