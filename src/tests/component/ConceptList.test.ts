import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { tick } from 'svelte';
import ConceptList from '../../lib/admin/ConceptList.svelte';
import { FAILURE_NOTICE } from '../../lib/admin/refusal.js';
import { enhanceRuns, resetEnhance, settleEnhance } from './_app-forms.js';
// The compiled sheet's text (daisyUI's real .badge/.input/.btn sizing), injected only for the
// narrow/wide extremes suite below so its bounding-box measurements reflect production control
// footprints, never the UA-default widths an unstyled render leaves (the EditPage pattern).
import compiledAdminCss from '../../../dist/admin/cairn-admin.css?inline';
import { routingRule } from '../helpers/routing.js';

function data(over = {}) {
  // The default sort is newest-first, so the last entry (Post 12) leads page 1; the draft sits there
  // so the draft-badge assertion sees it on the default view.
  const entries = Array.from({ length: 12 }, (_, i) => ({
    id: `2026-05-${String(i + 1).padStart(2, '0')}-post-${i + 1}`,
    title: `Post ${String(i + 1).padStart(2, '0')}`,
    date: `2026-05-${String(i + 1).padStart(2, '0')}`,
    draft: i === 11,
    status: 'published' as const,
    summary: null,
  }));
  const base = { conceptId: 'posts', label: 'Posts', ...routingRule({ dated: true }),  entries, error: null, formError: null, publishedAll: null };
  const merged = { ...base, ...over };
  // The descriptor defaults `singular` to the label; mirror that here so an override of `label`
  // alone (e.g. Pages) carries through to the create affordances, unless a test sets `singular`.
  return { singular: merged.label, ...merged, ...over };
}

describe('ConceptList', () => {
  // The admin-toolkit organization pass's T6 adoption sweep: the header and toolbar band render
  // through the toolkit's own components, not a bespoke fork. Each assertion pins a structural
  // signature the toolkit component itself owns (PageHeader's mb-10 header, ListToolbar's own
  // wrapper class, Pagination's own wrapper class), so a regression back to a local fork trips it.
  it('renders its header, toolbar, and pager through the admin toolkit', async () => {
    const screen = await render(ConceptList, { data: data() });
    expect(screen.container.querySelector('header.mb-10')).not.toBeNull();
    expect(screen.container.querySelector('.toolkit-toolbar')).not.toBeNull();
    expect(screen.container.querySelector('.toolkit-pagination')).not.toBeNull();
  });

  it('renders entries as table rows linking to their editor', async () => {
    const screen = await render(ConceptList, { data: data() });
    // Newest-first, so Post 12 leads page 1.
    await expect.element(screen.getByRole('link', { name: 'Post 12' })).toHaveAttribute('href', '/admin/posts/2026-05-12-post-12');
  });

  it('carries a CSRF field in every POST form', async () => {
    const screen = await render(ConceptList, { data: data() });
    const postForms = screen.container.querySelectorAll('form[method="POST"]');
    const csrfFields = screen.container.querySelectorAll('form[method="POST"] input[name="csrf"]');
    expect(postForms.length).toBeGreaterThan(0);
    expect(csrfFields.length).toBe(postForms.length);
  });

  it('flags a draft row with a Hidden tag by the title', async () => {
    const screen = await render(ConceptList, { data: data() });
    await expect.element(screen.getByText('Hidden', { exact: true })).toBeInTheDocument();
  });

  it('renders the status chips through the toolkit, all three in the quiet register (second-generation grammar)', async () => {
    const entries = [
      { id: 'alpha', title: 'Alpha', date: '2026-05-03', draft: false, status: 'new' as const, summary: null },
      { id: 'beta', title: 'Beta', date: '2026-05-02', draft: false, status: 'edited' as const, summary: null },
      { id: 'gamma', title: 'Gamma', date: '2026-05-01', draft: false, status: 'published' as const, summary: null },
    ];
    const screen = await render(ConceptList, { data: data({ entries }) });
    const chip = (text: string) =>
      Array.from(screen.container.querySelectorAll('tbody .status-chip')).find(
        (el) => el.textContent?.trim() === text,
      );
    await expect.element(screen.getByText('New', { exact: true })).toBeInTheDocument();
    // The second-generation register grammar (https://github.com/glw907/cairn-cms/blob/pre-agent-first/docs/internal/probes/2026-08-26-chip-registers-v2.md)
    // fuses tone into the register and retires the status dot: the migration map sends
    // neutral/info/success to the quiet register, so New, Edited, and Published (none of them a
    // warning state) all take the toolkit's default quiet register, and the label TEXT alone
    // carries the distinction that a tone dot used to carry.
    expect(chip('New')?.classList.contains('status-chip-quiet')).toBe(true);
    expect(chip('Edited')?.classList.contains('status-chip-quiet')).toBe(true);
    expect(chip('Published')?.classList.contains('status-chip-quiet')).toBe(true);
  });

  it('composes the header and the toolbar on the F3 proximity scale', async () => {
    // The header is the page's one loose element (mb-10, the page-gap step, from the toolkit's
    // PageHeader); the toolbar belongs to the card below it (mb-3, the belongs-to-its-neighbor
    // step). Design arc 2026-07-15's F3 ruling; the scale itself is documented in cairn-admin.css.
    const screen = await render(ConceptList, { data: data() });
    const header = screen.container.querySelector('header')!;
    expect(header.classList.contains('mb-10')).toBe(true);
    const triageGroup = screen.container.querySelector('[role="radiogroup"][aria-label="Filter by publish state"]')!;
    const toolbarWrap = triageGroup.closest('.mb-3');
    expect(toolbarWrap).not.toBeNull();
  });

  it('announces a publish-all flash through a persistent polite region beside the alert', async () => {
    const screen = await render(ConceptList, { data: data({ publishedAll: 3 }) });
    // The always-mounted sr-only region carries the announcement (the EditPage pattern); a
    // fresh-inserted role element announces inconsistently, so the visible alert drops its role.
    const region = screen.container.querySelector('[aria-live="polite"]');
    expect(region?.textContent ?? '').toContain('Published 3 entries.');
    const alert = screen.container.querySelector('.alert-success');
    expect(alert?.textContent ?? '').toContain('Published 3 entries.');
    expect(alert?.getAttribute('role')).toBeNull();
  });

  describe('the lifecycle polite region', () => {
    const lifecycleRegion = (screen: Awaited<ReturnType<typeof render>>) =>
      screen.container.querySelectorAll('[aria-live="polite"]')[1];
    const refusedDelete = () => ({
      error: 'Cannot delete 2026-05-01-post-1: 1 entry links to it.',
      id: '2026-05-01-post-1',
      inboundLinks: [{ concept: 'posts', id: '2026-05-03-post-3', title: 'Post 03', permalink: '/posts/post-3' }],
    });

    // Each arm re-renders with a fresh object carrying the identical outcome, as a second submit
    // failing the same way would. A live region re-announces only when its text mutates.
    it.each([
      ['a publish-all bounce', { data: data({ formError: 'Save failed.' }) }, () => ({ data: data({ formError: 'Save failed.' }) }), 'Save failed.'],
      ['a load error', { data: data({ error: 'Could not load.' }) }, () => ({ data: data({ error: 'Could not load.' }) }), 'Could not load.'],
      ['a delete refusal', { data: data({ singular: 'Post' }), form: refusedDelete() }, () => ({ form: refusedDelete() }), 'This post could not be deleted. 1 entry now links to it.'],
    ])('re-announces a repeated identical %s', async (_arm, first, repeat, text) => {
      const screen = await render(ConceptList, first);
      await expect.poll(() => lifecycleRegion(screen).textContent ?? '').toContain(text);
      const before = lifecycleRegion(screen).textContent;
      await screen.rerender(repeat());
      expect(lifecycleRegion(screen).textContent ?? '').toContain(text);
      expect(lifecycleRegion(screen).textContent).not.toBe(before);
    });

    it('leaves a refused create out, since its alert takes focus', async () => {
      const screen = await render(ConceptList, { data: data(), form: { error: 'An entry with that address already exists.' } });
      expect(lifecycleRegion(screen).textContent ?? '').toBe('');
    });
  });

  it('hides the publish-all flash when zero entries were published', async () => {
    // A racing second admin can land first, leaving this redirect with publishedAll=0.
    const screen = await render(ConceptList, { data: data({ publishedAll: 0 }) });
    expect(screen.container.textContent ?? '').not.toContain('Published 0');
  });

  it('filters rows by a search query and shows a result count through the toolkit count line', async () => {
    const screen = await render(ConceptList, { data: data() });
    const search = screen.getByRole('searchbox', { name: /search/i });
    await search.fill('Post 03');
    await expect.element(screen.getByRole('link', { name: 'Post 03' })).toBeInTheDocument();
    await expect.element(screen.getByRole('link', { name: 'Post 01' })).not.toBeInTheDocument();
    const countLine = screen.container.querySelector('.toolkit-toolbar-count');
    expect(countLine?.textContent).toBe('1 posts');
  });

  it('shows a search-aware empty state when nothing matches', async () => {
    const screen = await render(ConceptList, { data: data() });
    await screen.getByRole('searchbox', { name: /search/i }).fill('no such title');
    await expect.element(screen.getByText(/no posts match/i)).toBeInTheDocument();
  });

  it('shows a first-run empty state when the concept has no entries', async () => {
    const screen = await render(ConceptList, { data: data({ entries: [] }) });
    await expect.element(screen.getByText(/no posts yet/i)).toBeInTheDocument();
  });

  it('paginates through the toolkit pager and exposes a page-size control', async () => {
    const screen = await render(ConceptList, { data: data() });
    // Default page size 10, so 12 entries paginate to two pages: page 1 shows 10 rows.
    await expect.element(screen.getByText(/showing 1.10 of 12 posts/i)).toBeInTheDocument();
    await screen.getByRole('button', { name: /next page/i }).click();
    await expect.element(screen.getByText(/showing 11.12 of 12 posts/i)).toBeInTheDocument();
  });

  describe('the page shown as the list changes size', () => {
    // `count` entries, newest first by date, so a shrink drops the oldest from the last page.
    const sized = (count: number) =>
      data({
        entries: Array.from({ length: count }, (_, i) => ({
          id: `entry-${i + 1}`,
          title: `Entry ${String(i + 1).padStart(2, '0')}`,
          date: `2026-04-${String(i + 1).padStart(2, '0')}`,
          draft: false,
          status: 'published' as const,
          summary: null,
        })),
      });
    async function onPageThree() {
      const screen = await render(ConceptList, { data: sized(25) });
      await screen.getByRole('button', { name: /next page/i }).click();
      await screen.getByRole('button', { name: /next page/i }).click();
      await expect.element(screen.getByText(/showing 21.25 of 25 posts/i)).toBeInTheDocument();
      return screen;
    }

    it('shows the last page when the list shrinks below the page asked for', async () => {
      const screen = await onPageThree();
      await screen.rerender({ data: sized(15) });
      await expect.element(screen.getByText(/showing 11.15 of 15 posts/i)).toBeInTheDocument();
    });

    it('stays on the page it shows when the list shrinks and grows back', async () => {
      const screen = await onPageThree();
      await screen.rerender({ data: sized(15) });
      await expect.element(screen.getByText(/showing 11.15 of 15 posts/i)).toBeInTheDocument();
      await screen.rerender({ data: sized(25) });
      await expect.element(screen.getByText(/showing 11.20 of 25 posts/i)).toBeInTheDocument();
    });

    it('opens the first page when an emptied list grows back', async () => {
      const screen = await onPageThree();
      await screen.rerender({ data: sized(0) });
      await expect.element(screen.getByText(/no posts yet/i)).toBeInTheDocument();
      await screen.rerender({ data: sized(25) });
      await expect.element(screen.getByText(/showing 1.10 of 25 posts/i)).toBeInTheDocument();
    });

    it('returns to page 1 on a page-size change and stays there when the list shrinks and grows', async () => {
      // 60 entries at 25 a page still have a page 3, so only the page asked for keeps page 1.
      const screen = await render(ConceptList, { data: sized(60) });
      await screen.getByRole('button', { name: /next page/i }).click();
      await screen.getByRole('button', { name: /next page/i }).click();
      await expect.element(screen.getByText(/showing 21.30 of 60 posts/i)).toBeInTheDocument();
      await screen.getByRole('combobox').selectOptions('25');
      await expect.element(screen.getByText(/showing 1.25 of 60 posts/i)).toBeInTheDocument();
      await screen.rerender({ data: sized(30) });
      await expect.element(screen.getByText(/showing 1.25 of 30 posts/i)).toBeInTheDocument();
    });
  });

  it('sorts by title when the Title header is toggled', async () => {
    const screen = await render(ConceptList, { data: data() });
    const header = screen.getByRole('button', { name: /sort by title/i });
    await header.click(); // ascending
    await header.click(); // descending
    const links = screen.container.querySelectorAll('tbody a');
    expect(links[0].textContent).toContain('Post 12');
  });

  it('shows an inline error when listing failed', async () => {
    const screen = await render(ConceptList, { data: data({ error: 'Could not load this content type from GitHub.', entries: [] }) });
    const visible = screen.container.querySelector('.alert-warning');
    expect(visible?.textContent ?? '').toContain('Could not load this content type from GitHub.');
  });

  describe('a refused create', () => {
    beforeEach(resetEnhance);

    const REFUSAL = 'An entry with that address already exists.';
    type Screen = Awaited<ReturnType<typeof render>>;

    /** Open the create dialog, fill the title, and submit; returns the dialog and its submit button. */
    async function submitCreate(screen: Screen) {
      await screen.getByRole('button', { name: /new posts/i }).first().click();
      const dialog = screen.container.querySelector<HTMLDialogElement>('dialog[aria-labelledby="cairn-create-dialog-title"]')!;
      await screen.getByLabelText('Title', { exact: true }).fill('My New Post');
      const create = dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!;
      create.click();
      await expect.poll(() => enhanceRuns.length).toBe(1);
      return { dialog, create };
    }
    const bannersOutside = (screen: Screen, dialog: HTMLElement) =>
      [...screen.container.querySelectorAll('.alert-error')].filter((el) => !dialog.contains(el));

    it('keeps the dialog open with its values, focuses the alert inside it, and leaves the banner out', async () => {
      const screen = await render(ConceptList, { data: data({ entries: [] }), form: null });
      const { dialog, create } = await submitCreate(screen);
      expect(create.disabled).toBe(true);
      expect(create.getAttribute('aria-busy')).toBe('true');

      settleEnhance({ type: 'failure', status: 409, data: { error: REFUSAL } });
      await screen.rerender({ data: data({ entries: [] }), form: { error: REFUSAL } });
      const alert = dialog.querySelector<HTMLElement>('.alert-error')!;
      expect(alert.textContent).toContain(REFUSAL);
      expect(alert.getAttribute('tabindex')).toBe('-1');
      await expect.poll(() => document.activeElement).toBe(alert);
      expect(dialog.open).toBe(true);
      await expect.element(screen.getByLabelText(/title/i)).toHaveValue('My New Post');
      await expect.poll(() => create.disabled).toBe(false);
      expect(bannersOutside(screen, dialog)).toHaveLength(0);

      // Closing hands the refusal nothing: no alert on reopening, and no banner takes it over.
      dialog.close();
      await expect.poll(() => dialog.querySelector('.alert-error')).toBeNull();
      expect(bannersOutside(screen, dialog)).toHaveLength(0);
      await screen.getByRole('button', { name: /new posts/i }).first().click();
      expect(dialog.querySelector('.alert-error')).toBeNull();
    });

    it('shows the failure notice inside the dialog for an error result', async () => {
      const screen = await render(ConceptList, { data: data({ entries: [] }), form: null });
      const { dialog, create } = await submitCreate(screen);
      settleEnhance({ type: 'error', error: new Error('boom') });
      await expect.poll(() => dialog.querySelector('.alert-error')?.textContent).toContain(FAILURE_NOTICE);
      await expect.poll(() => document.activeElement).toBe(dialog.querySelector('.alert-error'));
      expect(create.disabled).toBe(false);
      expect(bannersOutside(screen, dialog)).toHaveLength(0);
    });

    it('holds the working state and the result until update() settles', async () => {
      const screen = await render(ConceptList, { data: data({ entries: [] }), form: null });
      const { dialog, create } = await submitCreate(screen);
      let finishUpdate = () => {};
      settleEnhance({ type: 'failure', status: 409, data: { error: REFUSAL } }, () => new Promise<void>((resolve) => (finishUpdate = resolve)));
      await screen.rerender({ data: data({ entries: [] }), form: { error: REFUSAL } });
      await new Promise((r) => setTimeout(r, 50));
      expect(create.disabled).toBe(true);
      expect(dialog.querySelector('.alert-error')).toBeNull();

      finishUpdate();
      await expect.poll(() => dialog.querySelector('.alert-error')?.textContent).toContain(REFUSAL);
      expect(create.disabled).toBe(false);
    });

    it('reports an update() that rejects as the failure notice', async () => {
      const screen = await render(ConceptList, { data: data({ entries: [] }), form: null });
      const { dialog, create } = await submitCreate(screen);
      settleEnhance({ type: 'failure', status: 409, data: { error: REFUSAL } }, () => Promise.reject(new Error('load failed')));
      await expect.poll(() => dialog.querySelector('.alert-error')?.textContent).toContain(FAILURE_NOTICE);
      expect(create.disabled).toBe(false);
    });

    it('follows a redirect with a document load, and a back-forward-cache restore clears the working state', async () => {
      const nav = (window as unknown as { navigation: EventTarget }).navigation;
      const seen: string[] = [];
      const onNavigate = (event: Event) => {
        seen.push((event as Event & { destination: { url: string } }).destination.url);
        event.preventDefault();
      };
      nav.addEventListener('navigate', onNavigate);
      try {
        const screen = await render(ConceptList, { data: data({ entries: [] }), form: null });
        const { create } = await submitCreate(screen);
        settleEnhance({ type: 'redirect', status: 303, location: '/admin/posts/new-entry' });
        await expect.poll(() => seen.length).toBe(1);
        expect(seen[0]).toContain('/admin/posts/new-entry');
        expect(create.disabled).toBe(true);

        window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
        await expect.poll(() => create.disabled).toBe(false);
      } finally {
        nav.removeEventListener('navigate', onNavigate);
      }
    });

    it('shows a refusal that lands after the dialog closed in the page banner', async () => {
      const screen = await render(ConceptList, { data: data({ entries: [] }), form: null });
      const { dialog } = await submitCreate(screen);
      dialog.close();
      await expect.poll(() => dialog.open).toBe(false);

      settleEnhance({ type: 'failure', status: 409, data: { error: REFUSAL } });
      await screen.rerender({ data: data({ entries: [] }), form: { error: REFUSAL } });
      await expect.poll(() => bannersOutside(screen, dialog)[0]?.textContent).toContain(REFUSAL);
      expect(dialog.querySelector('.alert-error')).toBeNull();
    });

    // The lifecycle region: the second polite region, after the publish-all flash's.
    const politeRegion = (screen: Screen) => screen.container.querySelectorAll('[aria-live="polite"]')[1];

    it('announces a create refusal that lands after the dialog closed', async () => {
      // A refusal applies `form` and leaves the load as it was, so the list keeps one `data`.
      const listData = data({ entries: [] });
      const screen = await render(ConceptList, { data: listData, form: null });
      const { dialog } = await submitCreate(screen);
      dialog.close();
      await expect.poll(() => dialog.open).toBe(false);

      settleEnhance({ type: 'failure', status: 409, data: { error: REFUSAL } });
      await screen.rerender({ data: listData, form: { error: REFUSAL } });
      await expect.poll(() => politeRegion(screen).textContent ?? '').toContain(REFUSAL);
      expect(dialog.querySelector('.alert-error')).toBeNull();
    });

    it('keeps the polite region still when the dialog reopens after a late create refusal', async () => {
      const listData = data({ entries: [], formError: 'Publish all failed.' });
      const screen = await render(ConceptList, { data: listData, form: null });
      const { dialog } = await submitCreate(screen);
      dialog.close();
      await expect.poll(() => dialog.open).toBe(false);
      settleEnhance({ type: 'failure', status: 409, data: { error: REFUSAL } });
      await screen.rerender({ data: listData, form: { error: REFUSAL } });
      await expect.poll(() => politeRegion(screen).textContent ?? '').toContain(REFUSAL);
      const before = politeRegion(screen).textContent;

      await screen.getByRole('button', { name: /new posts/i }).first().click();
      await expect.poll(() => dialog.open).toBe(true);
      expect(politeRegion(screen).textContent).toBe(before);
    });

    it('hands the polite region back to a later load after a late create refusal', async () => {
      const listData = data({ entries: [] });
      const screen = await render(ConceptList, { data: listData, form: null });
      const { dialog } = await submitCreate(screen);
      dialog.close();
      await expect.poll(() => dialog.open).toBe(false);
      settleEnhance({ type: 'failure', status: 409, data: { error: REFUSAL } });
      await screen.rerender({ data: listData, form: { error: REFUSAL } });
      await expect.poll(() => politeRegion(screen).textContent ?? '').toContain(REFUSAL);

      await screen.rerender({ data: data({ entries: [], error: 'Could not load.' }), form: null });
      await expect.poll(() => politeRegion(screen).textContent ?? '').toContain('Could not load.');
    });

    it('announces a create error that lands after the dialog closed', async () => {
      const screen = await render(ConceptList, { data: data({ entries: [] }), form: null });
      const { dialog } = await submitCreate(screen);
      dialog.close();
      await expect.poll(() => dialog.open).toBe(false);

      settleEnhance({ type: 'error', error: new Error('boom') });
      await expect.poll(() => politeRegion(screen).textContent ?? '').toContain(FAILURE_NOTICE);
      expect(dialog.querySelector('.alert-error')).toBeNull();
    });

    it('shows a create error that lands after the dialog closed', async () => {
      const screen = await render(ConceptList, { data: data({ entries: [] }), form: null });
      const { dialog } = await submitCreate(screen);
      dialog.close();
      await expect.poll(() => dialog.open).toBe(false);

      settleEnhance({ type: 'error', error: new Error('boom') });
      await expect.poll(() => bannersOutside(screen, dialog)[0]?.textContent).toContain(FAILURE_NOTICE);
      expect(dialog.querySelector('.alert-error')).toBeNull();
    });

    // A delete refusal, as the list's `?/delete` returns it, and the words its banner leads with.
    const refusedDelete = () => ({
      error: 'Cannot delete 2026-05-01-post-1: 1 entry links to it.',
      id: '2026-05-01-post-1',
      inboundLinks: [{ concept: 'posts', id: '2026-05-03-post-3', title: 'Post 03', permalink: '/posts/post-3' }],
    });
    const DELETE_REFUSAL = 'could not be deleted.';

    it('leads with the later of a delete refusal and a late create message', async () => {
      // A late create error after a delete refusal leads the banner and the region.
      const listData = data();
      const screen = await render(ConceptList, { data: listData, form: refusedDelete() });
      await expect.poll(() => politeRegion(screen).textContent ?? '').toContain(DELETE_REFUSAL);
      const { dialog } = await submitCreate(screen);
      dialog.close();
      await expect.poll(() => dialog.open).toBe(false);
      settleEnhance({ type: 'error', error: new Error('boom') });
      await expect.poll(() => politeRegion(screen).textContent ?? '').toContain(FAILURE_NOTICE);
      expect(bannersOutside(screen, dialog)[0]?.textContent).toContain(FAILURE_NOTICE);

      // A delete refused after the late create message leads in its turn.
      await screen.rerender({ data: listData, form: refusedDelete() });
      await expect.poll(() => politeRegion(screen).textContent ?? '').toContain(DELETE_REFUSAL);
      expect(politeRegion(screen).textContent ?? '').not.toContain(FAILURE_NOTICE);
      expect(screen.container.textContent ?? '').not.toContain(FAILURE_NOTICE);
    });

    it('does not announce an older late message again', async () => {
      const listData = data();
      const screen = await render(ConceptList, { data: listData, form: null });
      const { dialog } = await submitCreate(screen);
      dialog.close();
      await expect.poll(() => dialog.open).toBe(false);
      settleEnhance({ type: 'error', error: new Error('boom') });
      await expect.poll(() => politeRegion(screen).textContent ?? '').toContain(FAILURE_NOTICE);

      // A delete refusal takes the region over, then a create refused inside the reopened dialog
      // clears it. The region must not fall back to the late error it spoke first.
      await screen.rerender({ data: listData, form: refusedDelete() });
      await expect.poll(() => politeRegion(screen).textContent ?? '').toContain(DELETE_REFUSAL);
      await screen.getByRole('button', { name: /new posts/i }).first().click();
      await expect.poll(() => dialog.open).toBe(true);
      dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      await expect.poll(() => enhanceRuns.length).toBe(2);
      settleEnhance({ type: 'failure', status: 409, data: { error: REFUSAL } });
      await screen.rerender({ data: listData, form: { error: REFUSAL } });
      await expect.poll(() => dialog.querySelector('.alert-error')?.textContent).toContain(REFUSAL);
      expect(politeRegion(screen).textContent ?? '').toBe('');
    });

    it('holds the banner and the region while a create request is in flight', async () => {
      // Kit's applyAction clears `form`, flushes, and only then sets the result, so this update
      // follows that order. Every text the region and the banner pass through is recorded: the
      // late error spoken first must not come back in the empty moment.
      const listData = data();
      const screen = await render(ConceptList, { data: listData, form: null });
      const { dialog } = await submitCreate(screen);
      dialog.close();
      await expect.poll(() => dialog.open).toBe(false);
      settleEnhance({ type: 'error', error: new Error('boom') });
      await expect.poll(() => politeRegion(screen).textContent ?? '').toContain(FAILURE_NOTICE);
      await screen.rerender({ data: listData, form: refusedDelete() });
      await expect.poll(() => politeRegion(screen).textContent ?? '').toContain(DELETE_REFUSAL);

      const seen: string[] = [];
      const observer = new MutationObserver(() => {
        seen.push(politeRegion(screen).textContent ?? '');
        seen.push(bannersOutside(screen, dialog).map((el) => el.textContent ?? '').join('|'));
      });
      observer.observe(screen.container, { subtree: true, childList: true, characterData: true });
      try {
        await screen.getByRole('button', { name: /new posts/i }).first().click();
        await expect.poll(() => dialog.open).toBe(true);
        dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
        await expect.poll(() => enhanceRuns.length).toBe(2);
        settleEnhance({ type: 'failure', status: 409, data: { error: REFUSAL } }, async () => {
          await screen.rerender({ data: listData, form: null });
          await tick();
          await screen.rerender({ data: listData, form: { error: REFUSAL } });
        });
        await expect.poll(() => dialog.querySelector('.alert-error')?.textContent).toContain(REFUSAL);
      } finally {
        observer.disconnect();
      }
      expect(seen.filter((text) => text.includes(FAILURE_NOTICE))).toEqual([]);
    });

    it('shows a create refusal in the dialog while it is open', async () => {
      const screen = await render(ConceptList, { data: data({ entries: [] }), form: null });
      const { dialog } = await submitCreate(screen);

      settleEnhance({ type: 'failure', status: 409, data: { error: REFUSAL } });
      await screen.rerender({ data: data({ entries: [] }), form: { error: REFUSAL } });
      await expect.poll(() => dialog.querySelector('.alert-error')?.textContent).toContain(REFUSAL);
      expect(dialog.open).toBe(true);
      // Its alert takes focus, which speaks it, so the polite region stays quiet.
      expect(politeRegion(screen).textContent ?? '').toBe('');
    });

    it('keeps the banner, with no focus taken, for a refusal that is not a create', async () => {
      const screen = await render(ConceptList, { data: data({ entries: [] }), form: { error: 'Publish all failed.' } });
      const dialog = screen.container.querySelector<HTMLDialogElement>('dialog')!;
      const banner = bannersOutside(screen, dialog)[0];
      expect(banner.textContent).toContain('Publish all failed.');
      expect(banner.hasAttribute('tabindex')).toBe(false);
      expect(document.activeElement).not.toBe(banner);
    });
  });

  it('opens a create dialog from the header New button and auto-derives the address', async () => {
    const screen = await render(ConceptList, { data: data({ entries: [] }) });
    await screen.getByRole('button', { name: /new posts/i }).first().click();
    const title = screen.getByLabelText(/title/i);
    await title.fill('My New Post');
    await expect.element(screen.getByLabelText(/address/i)).toHaveValue('my-new-post');
  });

  it('shows a date input defaulted to today for a dated concept in the create dialog', async () => {
    const screen = await render(ConceptList, { data: data({ entries: [] }) });
    await screen.getByRole('button', { name: /new posts/i }).first().click();
    const date = screen.getByLabelText('Date');
    await expect.element(date).toBeVisible();
    await expect.poll(() => (date.element() as HTMLInputElement).value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('omits the date input for a non-dated concept', async () => {
    const screen = await render(ConceptList, { data: data({ conceptId: 'pages', label: 'Pages', dated: false, entries: [] }) });
    await screen.getByRole('button', { name: /new pages/i }).first().click();
    expect(screen.container.querySelector('input[name="date"]')).toBeNull();
  });

  it('uses a date-free address placeholder for a dated concept in the create dialog', async () => {
    const screen = await render(ConceptList, { data: data({ entries: [] }) });
    await screen.getByRole('button', { name: /new posts/i }).first().click();
    await expect.element(screen.getByLabelText('Address')).toHaveAttribute('placeholder', 'my-entry');
  });

  // A non-routable concept has no address to give, so the create form asks for a name, matching
  // the edit screen's own Address-versus-Name treatment. Asking for an "Address" here would
  // promise the fragment a URL that the routable gate then 404s.
  it('asks for a name, not an address, when creating a non-routable entry', async () => {
    const screen = await render(
      ConceptList,
      { data: data({ conceptId: 'fragments', label: 'Fragments', singular: 'fragment', ...routingRule({ routable: false }),  entries: [] }) },
    );
    await screen.getByRole('button', { name: /new fragment/i }).first().click();
    await expect.element(screen.getByLabelText('Name')).toBeInTheDocument();
    expect(screen.container.querySelector('dialog')!.textContent ?? '').not.toMatch(/address/i);
  });

  it('offers a delete action per row', async () => {
    const screen = await render(ConceptList, { data: data() });
    // Newest-first puts Post 12 on page 1.
    await expect.element(screen.getByRole('button', { name: /delete post 12/i })).toBeInTheDocument();
  });

  it('mounts one shared delete dialog that a row trash opens and a second row retargets', async () => {
    const screen = await render(ConceptList, { data: data({ singular: 'Post' }) });
    expect(screen.container.querySelectorAll('[id="cairn-delete-dialog-title"]').length).toBe(1);
    expect(screen.container.querySelector('tbody form[action="?/delete"]')).toBeNull();
    const dialog = screen.container.querySelector('dialog[aria-labelledby="cairn-delete-dialog-title"]') as HTMLDialogElement;
    expect(dialog.open).toBe(false);
    await screen.getByRole('button', { name: 'Delete Post 12' }).click();
    await expect.poll(() => dialog.open).toBe(true);
    expect(dialog.querySelector('h2')?.textContent).toBe('Delete this post?');
    const id = () => (dialog.querySelector('input[name="id"]') as HTMLInputElement).value;
    expect(id()).toBe('2026-05-12-post-12');
    dialog.close();
    await screen.getByRole('button', { name: 'Delete Post 11' }).click();
    await expect.poll(() => id()).toBe('2026-05-11-post-11');
    expect(screen.container.querySelectorAll('[id="cairn-delete-dialog-title"]').length).toBe(1);
  });

  it('names the picked entry in the confirm and describes the dialog by it', async () => {
    const screen = await render(ConceptList, { data: data({ singular: 'Post' }) });
    const dialog = screen.container.querySelector('dialog[aria-labelledby="cairn-delete-dialog-title"]') as HTMLDialogElement;
    await screen.getByRole('button', { name: 'Delete Post 11' }).click();
    await expect.poll(() => dialog.open).toBe(true);
    const desc = dialog.querySelector(`#${dialog.getAttribute('aria-describedby')}`);
    expect(desc?.textContent).toContain('“Post 11” will be deleted. This cannot be undone.');
  });

  it('returns focus to the row button that opened the dialog, even when the click did not focus it', async () => {
    const screen = await render(ConceptList, { data: data({ singular: 'Post' }) });
    const dialog = screen.container.querySelector('dialog[aria-labelledby="cairn-delete-dialog-title"]') as HTMLDialogElement;
    const row2 = screen.getByRole('button', { name: 'Delete Post 11' }).element() as HTMLButtonElement;
    // A programmatic click leaves focus on the body, as Safari's mouse click does.
    (document.activeElement as HTMLElement | null)?.blur();
    row2.click();
    await expect.poll(() => dialog.open).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => dialog.open).toBe(false);
    expect(document.activeElement).toBe(row2);
  });

  it('does not close when the click lands outside the dialog box', async () => {
    const screen = await render(ConceptList, { data: data({ singular: 'Post' }) });
    const dialog = screen.container.querySelector('dialog[aria-labelledby="cairn-delete-dialog-title"]') as HTMLDialogElement;
    await screen.getByRole('button', { name: 'Delete Post 11' }).click();
    await expect.poll(() => dialog.open).toBe(true);
    expect(dialog.querySelector('.modal-backdrop')).toBeNull();
    dialog.click();
    expect(dialog.open).toBe(true);
  });

  it('retargets a refused-load dialog: another row confirms, the refused row shows its blockers', async () => {
    const form = {
      error: 'Cannot delete 2026-05-01-post-1: 1 entry links to it.',
      id: '2026-05-01-post-1',
      inboundLinks: [{ concept: 'posts', id: '2026-05-03-post-3', title: 'Post 03', permalink: '/posts/post-3' }],
    };
    const entries = [
      { id: 'a', title: 'Alpha', date: '2026-05-02', draft: false, status: 'published' as const, summary: null },
      { id: 'b', title: 'Bravo', date: '2026-05-01', draft: false, status: 'published' as const, summary: null },
    ];
    const screen = await render(ConceptList, {
      data: data({ singular: 'Post', entries }),
      form: { ...form, id: 'a' },
    });
    const dialog = screen.container.querySelector('dialog[aria-labelledby="cairn-delete-dialog-title"]') as HTMLDialogElement;
    // The refused row's trigger carries the entry name, like every other row's.
    await expect.element(screen.getByRole('button', { name: 'Delete Alpha' })).toBeInTheDocument();
    // On load the dialog targets the refused row and renders its blockers.
    expect(dialog.querySelector('form[action="?/delete"]')).toBeNull();
    expect(dialog.textContent).toContain('1 entry links here');
    await screen.getByRole('button', { name: 'Delete Bravo' }).click();
    await expect.poll(() => dialog.open).toBe(true);
    expect((dialog.querySelector('input[name="id"]') as HTMLInputElement).value).toBe('b');
    expect(dialog.textContent).not.toContain('links here');
    dialog.close();
    await screen.getByRole('button', { name: 'Delete Alpha' }).click();
    await expect.poll(() => dialog.querySelector('form[action="?/delete"]')).toBeNull();
    expect(dialog.textContent).toContain('1 entry links here');
  });

  // The triage layer: counts per state and the filter that narrows the rows. The filter logic is
  // the contract here; Task 7 dresses the controls to the mockup.
  function triageEntries() {
    return [
      { id: 'pub-1', title: 'Published One', date: '2026-05-10', draft: false, status: 'published' as const, summary: null },
      { id: 'pub-2', title: 'Published Two', date: '2026-05-09', draft: false, status: 'published' as const, summary: null },
      { id: 'edit-1', title: 'Edited One', date: '2026-05-08', draft: false, status: 'edited' as const, summary: null },
      { id: 'new-1', title: 'New One', date: '2026-05-07', draft: false, status: 'new' as const, summary: null },
      { id: 'hidden-1', title: 'Hidden One', date: '2026-05-06', draft: true, status: 'published' as const, summary: null },
    ];
  }

  it('the triage shows exact counts per state', async () => {
    const screen = await render(ConceptList, { data: data({ entries: triageEntries() }) });
    // 5 entries: 2 published, 1 edited, 1 new, 1 hidden draft (also published-status).
    // Published is every live entry, so the edited row counts in BOTH Unpublished changes and
    // Published. Hidden is orthogonal: the hidden-but-published row counts in BOTH Published and Hidden.
    await expect.element(screen.getByRole('radio', { name: /^all\d/i })).toMatchTextContent('5');
    await expect.element(screen.getByRole('radio', { name: /^unpublished changes/i })).toMatchTextContent('2');
    await expect.element(screen.getByRole('radio', { name: /^published/i })).toMatchTextContent('4');
    await expect.element(screen.getByRole('radio', { name: /^hidden/i })).toMatchTextContent('1');
  });

  it('Unpublished changes filters to new and edited rows', async () => {
    const screen = await render(ConceptList, { data: data({ entries: triageEntries() }) });
    await screen.getByRole('radio', { name: /^unpublished changes/i }).click();
    await expect.element(screen.getByRole('link', { name: 'Edited One' })).toBeInTheDocument();
    await expect.element(screen.getByRole('link', { name: 'New One' })).toBeInTheDocument();
    await expect.element(screen.getByRole('link', { name: 'Published One' })).not.toBeInTheDocument();
    await expect.element(screen.getByRole('link', { name: 'Published Two' })).not.toBeInTheDocument();
  });

  it('Published includes an edited live entry and leaves out a never-published one', async () => {
    const screen = await render(ConceptList, { data: data({ entries: triageEntries() }) });
    await screen.getByRole('radio', { name: /^published/i }).click();
    await expect.element(screen.getByRole('link', { name: 'Edited One' })).toBeInTheDocument();
    await expect.element(screen.getByRole('link', { name: 'Published One' })).toBeInTheDocument();
    await expect.element(screen.getByRole('link', { name: 'New One' })).not.toBeInTheDocument();
  });

  it('Hidden composes with the partition (Published + Hidden = published and hidden)', async () => {
    const screen = await render(ConceptList, { data: data({ entries: triageEntries() }) });
    const published = screen.getByRole('radio', { name: /^published/i });
    await published.click();
    await screen.getByRole('radio', { name: /^hidden/i }).click();
    // Only the published-AND-hidden row survives both axes.
    await expect.element(screen.getByRole('link', { name: 'Hidden One' })).toBeInTheDocument();
    await expect.element(screen.getByRole('link', { name: 'Published One' })).not.toBeInTheDocument();
    await expect.element(screen.getByRole('link', { name: 'Published Two' })).not.toBeInTheDocument();
    // The Hidden filter does not replace the partition: Published stays checked.
    await expect.element(published).toHaveAttribute('aria-checked', 'true');
  });

  it('search narrows within the active filter', async () => {
    const entries = [
      { id: 'pub-1', title: 'Apple Published', date: '2026-05-10', draft: false, status: 'published' as const, summary: null },
      { id: 'pub-2', title: 'Banana Published', date: '2026-05-09', draft: false, status: 'published' as const, summary: null },
      { id: 'new-1', title: 'Apple New', date: '2026-05-08', draft: false, status: 'new' as const, summary: null },
    ];
    const screen = await render(ConceptList, { data: data({ entries }) });
    await screen.getByRole('radio', { name: /^published/i }).click();
    await screen.getByRole('searchbox', { name: /search/i }).fill('Apple');
    await expect.element(screen.getByRole('link', { name: 'Apple Published' })).toBeInTheDocument();
    // Filtered out by the publish state, even though it matches the query.
    await expect.element(screen.getByRole('link', { name: 'Apple New' })).not.toBeInTheDocument();
    // Filtered out by the query, even though it matches the publish state.
    await expect.element(screen.getByRole('link', { name: 'Banana Published' })).not.toBeInTheDocument();
  });

  it('All is the default and shows every row', async () => {
    const screen = await render(ConceptList, { data: data({ entries: triageEntries() }) });
    const all = screen.getByRole('radio', { name: /^all\d/i });
    await expect.element(all).toHaveAttribute('aria-checked', 'true');
    await expect.element(screen.getByRole('link', { name: 'Published One' })).toBeInTheDocument();
    await expect.element(screen.getByRole('link', { name: 'Edited One' })).toBeInTheDocument();
    await expect.element(screen.getByRole('link', { name: 'New One' })).toBeInTheDocument();
    await expect.element(screen.getByRole('link', { name: 'Hidden One' })).toBeInTheDocument();
  });

  it('surfaces a refused delete from the flat action result', async () => {
    const form = {
      error: 'Cannot delete 2026-05-01-post-1: 1 entry links to it.',
      id: '2026-05-01-post-1',
      inboundLinks: [
        { concept: 'posts', id: '2026-05-03-post-3', title: 'Post 03', permalink: '/posts/post-3' },
      ],
    };
    // `singular` set apart from `label` ("Post" vs "Posts") makes a wrong plural-noun render
    // unambiguous: task 3's defect rendered "This posts could not be deleted."
    const screen = await render(ConceptList, { data: data({ singular: 'Post' }), form });
    // The visible refusal banner names the blocker count and the linking entry. It carries no
    // role="alert", so scope the assertion to the .alert-error banner element rather than the alert
    // role, which also keeps it off the entry's own list row.
    const banner = screen.container.querySelector('.alert-error');
    expect(banner?.textContent ?? '').toContain('This post could not be deleted.');
    expect(banner?.querySelector('a')?.textContent ?? '').toContain('Post 03');
  });

  // One inbound link: the banner and the lifecycle polite region both read the singular count sentence.
  const oneLinkRefusal = () => ({
    data: data({ singular: 'Post' }),
    form: {
      error: 'Cannot delete 2026-05-01-post-1: 1 entry links to it.',
      id: '2026-05-01-post-1',
      inboundLinks: [{ concept: 'posts', id: '2026-05-03-post-3', title: 'Post 03', permalink: '/posts/post-3' }],
    },
  });
  const refusalLines = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('.alert-error p')).map((p) => p.textContent);

  it('shows the list its delete refusal with one inbound link as 1 entry now links to it', async () => {
    const screen = await render(ConceptList, oneLinkRefusal());
    expect(refusalLines(screen.container)).toEqual([
      'This post could not be deleted.',
      '1 entry now links to it. Remove or repoint the link listed below, then delete again.',
    ]);
  });

  it('announces the list its delete refusal in the same words', async () => {
    const screen = await render(ConceptList, oneLinkRefusal());
    const region = screen.container.querySelectorAll('[aria-live="polite"]')[1];
    await expect.poll(() => region.textContent ?? '').toContain(refusalLines(screen.container).join(' '));
  });

  it('announces a delete refusal that arrives with no list of blockers', async () => {
    const error = "Cannot delete post-1: 1 entry references it. Another editor has unpublished edits in 1 entry you can't open.";
    const screen = await render(ConceptList, { data: data(), form: { error, inboundLinks: [], id: 'post-1' } });
    const region = screen.container.querySelectorAll('[aria-live="polite"]')[1];
    await expect.poll(() => region.textContent ?? '').toContain(error);
  });

  it('surfaces a refused fragment delete from the list with the include copy family, not the link family', async () => {
    const form = {
      error: 'Cannot delete welcome: 1 entry includes it. Remove the include first.',
      id: 'welcome',
      inboundLinks: [
        { concept: 'posts', id: '2026-05-03-post-3', title: 'Post 03', permalink: '/posts/post-3' },
      ],
      inboundKind: 'include' as const,
    };
    const entries = [
      { id: 'welcome', title: 'Welcome', date: null, draft: false, status: 'published' as const, summary: null },
    ];
    // `label` plural ("Fragments") against `singular` ("Fragment") makes a wrong plural-noun
    // render unambiguous, the same defect the post-concept case above pins.
    const screen = await render(ConceptList, {
      data: data({ conceptId: 'fragments', label: 'Fragments', singular: 'Fragment', dated: false, entries }),
      form,
    });
    const banner = screen.container.querySelector('.alert-error');
    expect(banner?.textContent ?? '').toContain('This fragment could not be deleted.');
    expect(banner?.textContent ?? '').toMatch(/1 entry includes it/i);
    expect(banner?.textContent ?? '').toMatch(/remove the include first/i);
    expect(banner?.textContent ?? '').not.toMatch(/link to it/i);
    expect(banner?.textContent ?? '').not.toMatch(/repoint/i);
    expect(banner?.querySelector('a')?.textContent ?? '').toContain('Post 03');
    // The list's one DeleteDialog also threads the include kind for the refused row, so its
    // blocked-view copy (rendered into the DOM even while the dialog is unopened) matches the
    // banner rather than the link family's "repoint" wording.
    expect(screen.container.querySelectorAll('[id="cairn-delete-dialog-title"]').length).toBe(1);
    const rowDialog = screen.container.querySelector('dialog[aria-labelledby="cairn-delete-dialog-title"]');
    expect(rowDialog?.textContent ?? '').toMatch(/included by 1 entry/i);
    expect(rowDialog?.textContent ?? '').not.toMatch(/repoint/i);
  });

  it("surfaces a refused create's fail() error read from form, not only from data.formError", async () => {
    // A create refusal (a bad slug or an address collision) now answers in place through `form`,
    // not a ?error= redirect read back into `data.formError`; the create dialog posts from this
    // very route, so the message must reach the list without a navigation.
    const screen = await render(ConceptList, {
      data: data(),
      form: { error: 'An entry with that address already exists.' },
    });
    const banner = screen.container.querySelector('.alert-error');
    expect(banner?.textContent ?? '').toContain('An entry with that address already exists.');
  });

  // The density ruling (design arc 2026-07-15): rows are one line, so the summary stays off the
  // office list even when the entry carries one (it still serves the edit page's Details).
  it('a row stays one line: the summary never renders on the list', async () => {
    const entries = [
      { id: 'alpha', title: 'Alpha', date: '2026-05-03', draft: false, status: 'published' as const, summary: 'A short blurb.' },
    ];
    const screen = await render(ConceptList, { data: data({ entries }) });
    await expect.element(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.container.querySelector('[data-summary]')).toBeNull();
    expect(screen.container.textContent).not.toContain('A short blurb.');
  });

  it('a row without a summary renders no summary line', async () => {
    const entries = [
      { id: 'alpha', title: 'Alpha', date: '2026-05-03', draft: false, status: 'published' as const, summary: null },
    ];
    const screen = await render(ConceptList, { data: data({ entries }) });
    const row = screen.container.querySelector('tbody tr')!;
    expect(row.querySelector('[data-summary]')).toBeNull();
  });

  it('marks the active filter by more than color', async () => {
    const screen = await render(ConceptList, { data: data({ entries: triageEntries() }) });
    const published = screen.getByRole('radio', { name: /^published/i });
    await published.click();
    // The non-color cue: aria-checked plus a check glyph inside the active segment.
    await expect.element(published).toHaveAttribute('aria-checked', 'true');
    expect(published.element().querySelector('svg')).not.toBeNull();
    // An inactive segment carries no check glyph (its state is not color alone, it has no svg).
    const all = screen.getByRole('radio', { name: /^all\d/i });
    expect(all.element().querySelector('svg')).toBeNull();
  });

  it('a hidden entry carries the Hidden tag, not a Hidden badge in the status cell', async () => {
    const entries = [
      { id: 'hidden-1', title: 'Hidden One', date: '2026-05-06', draft: true, status: 'edited' as const, summary: null },
    ];
    const screen = await render(ConceptList, { data: data({ entries }) });
    const row = screen.container.querySelector('tbody tr')!;
    // The status cell holds only the publish-state badge: Edited, no second Hidden pill.
    const badges = Array.from(row.querySelectorAll('.badge')).map((el) => el.textContent?.trim());
    expect(badges).toContain('Edited');
    expect(badges).not.toContain('Hidden');
    // The eye-off Hidden tag sits by the title, outside the badge set.
    await expect.element(screen.getByText('Hidden', { exact: true })).toBeInTheDocument();
  });

  it('opens the create dialog from the trailing New row', async () => {
    const entries = [
      { id: 'alpha', title: 'Alpha', date: '2026-05-03', draft: false, status: 'published' as const, summary: null },
    ];
    const screen = await render(ConceptList, { data: data({ entries }) });
    // Two "New Posts" affordances exist (the header button and the trailing row); the foot row is last.
    const news = screen.getByRole('button', { name: /new posts/i });
    await news.last().click();
    await expect.element(screen.getByLabelText('Title', { exact: true })).toBeVisible();
  });

  // Task 3: the singular label dresses the create affordances ("New post"), so the act of making one
  // new item reads in the singular while the collection-level copy stays plural.
  it('uses the singular label at the three create affordances', async () => {
    const entries = [
      { id: 'alpha', title: 'Alpha', date: '2026-05-03', draft: false, status: 'published' as const, summary: null },
    ];
    const screen = await render(ConceptList, { data: data({ entries, singular: 'post' }) });
    // The header button and the trailing foot row both read "New post" (exact, so "New Posts"
    // never matches). getByRole name matching is case-sensitive under exact.
    const headerButton = screen.getByRole('button', { name: 'New post', exact: true }).first();
    await expect.element(headerButton).toBeInTheDocument();
    const trailingRow = screen.getByRole('button', { name: 'New post', exact: true }).last();
    await expect.element(trailingRow).toBeInTheDocument();
    // The create dialog title reads "New post" too.
    await headerButton.click();
    await expect.element(screen.getByRole('heading', { name: 'New post', exact: true })).toBeInTheDocument();
    // The collection-level copy stays plural: the page heading is the label.
    await expect.element(screen.getByRole('heading', { name: 'Posts', level: 1 })).toBeInTheDocument();
  });

  it('falls back to the plural label at the create affordances without a singular', async () => {
    const entries = [
      { id: 'alpha', title: 'Alpha', date: '2026-05-03', draft: false, status: 'published' as const, summary: null },
    ];
    // A concept that declares no `singular` gets the label from its descriptor, so the create
    // controls read "New Posts".
    const screen = await render(ConceptList, { data: data({ entries, singular: 'Posts' }) });
    await expect.element(screen.getByRole('button', { name: 'New Posts' }).first()).toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: 'New Posts' }).last()).toBeInTheDocument();
    await screen.getByRole('button', { name: 'New Posts' }).first().click();
    await expect.element(screen.getByRole('heading', { name: 'New Posts' })).toBeInTheDocument();
  });

  it('clears the search from the no-match state', async () => {
    const screen = await render(ConceptList, { data: data() });
    const search = screen.getByRole('searchbox', { name: /search/i });
    await search.fill('no such title');
    await expect.element(screen.getByText(/no posts match/i)).toBeInTheDocument();
    await screen.getByRole('button', { name: /clear search/i }).click();
    // The query clears, so every row returns.
    await expect.element(screen.getByRole('link', { name: 'Post 12' })).toBeInTheDocument();
    await expect.element(search).toHaveValue('');
  });

  // Task 3 (audit finding 8): the narrow (320) list row recomposes so the title column carries the
  // freed width, the header search never collapses to an icon and a stray letter, and the Pending
  // edits filter chip stays on one line. The compiled sheet carries daisyUI's real .table/.input/
  // .badge sizing (the EditPage phone-width pattern), so these measurements reflect production
  // footprints, not the UA-default widths an unstyled render leaves.
  describe('office composition at 320px (audit finding 8)', () => {
    let sheet: HTMLStyleElement;

    beforeAll(() => {
      document.documentElement.setAttribute('data-theme', 'cairn-admin');
      sheet = document.createElement('style');
      sheet.textContent = compiledAdminCss;
      document.head.appendChild(sheet);
    });

    afterAll(async () => {
      document.documentElement.removeAttribute('data-theme');
      sheet.remove();
      // Restore a normal-width viewport so a later test file's default layout assumptions hold.
      await page.viewport(1280, 720);
    });

    // Mirrors the office shell's own content padding (main's p-4, 16px each side), so the measured
    // columns reflect the real frame the list renders inside rather than an unconstrained test root.
    function pad320(container: HTMLElement) {
      container.style.padding = '16px';
      container.style.boxSizing = 'border-box';
      container.style.width = '320px';
    }

    it('gives the title column the majority of the row width, not the 7-10 character starve', async () => {
      await page.viewport(320, 700);
      const screen = await render(ConceptList, { data: data() });
      pad320(screen.container);
      const row = screen.container.querySelector('tbody tr')!;
      // The Date column drops below sm (a hidden zero-width cell), so filter it out rather than
      // index by position: Title, Status, Delete are the three visible columns at 320.
      const cells = Array.from(row.querySelectorAll('td')).filter((c) => !c.classList.contains('hidden'));
      const rowWidth = row.getBoundingClientRect().width;
      const titleWidth = cells[0].getBoundingClientRect().width;
      const statusWidth = cells[1].getBoundingClientRect().width;
      const deleteWidth = cells[2].getBoundingClientRect().width;
      // The toolkit's StatusChip costs the Status column a few px more than the old bespoke pill
      // (its 5rem min-width floor at sm), so the title's own share settles just under half rather
      // than just over it; it still dwarfs both narrow neighbor columns, which is the real
      // 7-10-character-starve signal this test guards.
      expect(titleWidth / rowWidth).toBeGreaterThan(0.45);
      expect(statusWidth).toBeLessThan(titleWidth);
      expect(deleteWidth).toBeLessThan(titleWidth);
      // The delete column keeps its w-12 footprint (the design system's fixed action column).
      const deleteHeader = screen.container.querySelector('thead th:last-child')!;
      expect(deleteHeader.className).toContain('w-12');
    });

    it('keeps the search input at full row width, never collapsing to an icon and a stray letter', async () => {
      await page.viewport(320, 700);
      const screen = await render(ConceptList, { data: data() });
      pad320(screen.container);
      const input = screen.container.querySelector('input[type="search"]') as HTMLInputElement;
      // A collapsed search shrinks to a sliver (the reported "icon plus a stray S"); the full-width
      // narrow row keeps it wide enough to show its placeholder text.
      expect(input.getBoundingClientRect().width).toBeGreaterThan(200);
    });

    it('keeps the Unpublished changes filter chip on one line', async () => {
      await page.viewport(320, 700);
      const screen = await render(ConceptList, { data: data({ entries: triageEntries() }) });
      pad320(screen.container);
      const pending = screen.getByRole('radio', { name: /^unpublished changes/i });
      const rect = (await pending.element()).getBoundingClientRect();
      // The toolkit's segmented option is a real btn-sm, sized by the shared --size-field step
      // every other toolbar/pagination button already uses, taller than the old bespoke pill; a
      // wrapped two-line label would roughly double even that height, which this still catches.
      expect(rect.height).toBeLessThanOrEqual(40);
    });

    // daisyUI's `.alert` is `display: grid`, and `flex-col` did nothing, so the
    // refused-delete banner's title, body paragraph, and link list laid out as separate grid
    // columns, crushing the body into a narrow sliver at 320. `max-sm:grid-flow-row
    // max-sm:grid-cols-1` stacks them into one full-width column below `sm`.
    it('spans the refused-delete banner body across the alert width at 320, not a crushed column', async () => {
      await page.viewport(320, 700);
      const form = {
        error: 'Cannot delete 2026-05-01-post-1: 1 entry links to it.',
        id: '2026-05-01-post-1',
        inboundLinks: [
          { concept: 'posts', id: '2026-05-03-post-3', title: 'Post 03', permalink: '/posts/post-3' },
        ],
      };
      const screen = await render(ConceptList, { data: data(), form });
      pad320(screen.container);
      const banner = screen.container.querySelector('.alert-error')!;
      const body = banner.querySelector('p:nth-of-type(2)')!;
      const bannerWidth = banner.getBoundingClientRect().width;
      const bodyWidth = body.getBoundingClientRect().width;
      // A crushed column measured about 60px against a roughly 290px banner (well under half);
      // spanning the alert keeps the body within a small margin of the banner's own content width.
      expect(bodyWidth).toBeGreaterThan(bannerWidth * 0.75);
    });

    // S3 Q14: the admin omits global Preflight, so a bare <p> kept the browser's own UA block
    // margin, which does not collapse between CSS grid items and so stacked on top of the grid's
    // own 1rem gap, roughly tripling the title-to-body space. `m-0` on every stacked <p> leaves
    // the grid's own gap as the only space between them.
    it('carries no margin on the refused-delete banner\'s stacked title and body paragraphs', async () => {
      const form = {
        error: 'Cannot delete 2026-05-01-post-1: 1 entry links to it.',
        id: '2026-05-01-post-1',
        inboundLinks: [
          { concept: 'posts', id: '2026-05-03-post-3', title: 'Post 03', permalink: '/posts/post-3' },
        ],
      };
      const screen = await render(ConceptList, { data: data(), form });
      const banner = screen.container.querySelector('.alert-error')!;
      const paragraphs = banner.querySelectorAll('p');
      expect(paragraphs.length).toBeGreaterThan(0);
      for (const p of paragraphs) {
        expect(getComputedStyle(p).marginBlockStart).toBe('0px');
        expect(getComputedStyle(p).marginBlockEnd).toBe('0px');
      }
    });
  });

  // Task 6 (audit finding 10): the mechanical polish tail. The compiled sheet carries daisyUI's
  // real .table/.badge sizing, the same reason the 320px suite above injects it.
  describe('mechanical polish tail (audit finding 10)', () => {
    let sheet: HTMLStyleElement;

    beforeAll(() => {
      sheet = document.createElement('style');
      sheet.textContent = compiledAdminCss;
      document.head.appendChild(sheet);
    });

    afterAll(async () => {
      document.documentElement.removeAttribute('data-theme');
      sheet.remove();
      // Restore a normal-width viewport so a later test file's default layout assumptions hold.
      await page.viewport(1280, 720);
    });

    it('never wraps the date column to two lines, whatever the day carries a one- or two-digit day', async () => {
      // The Date column is hidden below sm (640px) and shows at sm and up; a desktop width is
      // where the reported wrap actually happened.
      await page.viewport(1024, 720);
      document.documentElement.setAttribute('data-theme', 'cairn-admin');
      const entries = [
        { id: 'june', title: 'June entry', date: '2026-06-01', draft: false, status: 'published' as const, summary: null },
        { id: 'may', title: 'May entry', date: '2026-05-18', draft: false, status: 'published' as const, summary: null },
      ];
      const screen = await render(ConceptList, { data: data({ entries }) });
      const cells = screen.container.querySelectorAll('td.tabular-nums');
      expect(cells.length).toBe(2);
      for (const cell of cells) {
        // The cell carries vertical padding regardless of line count, so height alone does not
        // signal a wrap; a Range over the text node's own rendered rects does, directly counting
        // line boxes.
        const textNode = cell.firstChild!;
        const range = document.createRange();
        range.selectNodeContents(textNode);
        expect(range.getClientRects().length).toBe(1);
      }
    });

    // The audit's finding 10 fix (a filled badge distinct from its own card) is superseded by the
    // toolkit's StatusChip: the second-generation quiet register tints the chip's own ground
    // directly (https://github.com/glw907/cairn-cms/blob/pre-agent-first/docs/internal/probes/2026-08-26-chip-registers-v2.md), rather than carrying a
    // separate dot glyph. StatusChip's own component and tuning suites cover the register/contrast
    // contract; this asserts only that ConceptList renders a real, painted fill rather than a
    // transparent one in dark mode.
    it('renders the Published status chip with a real, visible fill in dark mode', async () => {
      document.documentElement.setAttribute('data-theme', 'cairn-admin-dark');
      const entries = [{ id: 'pub', title: 'Pub entry', date: '2026-05-01', draft: false, status: 'published' as const, summary: null }];
      const screen = await render(ConceptList, { data: data({ entries }) });
      const chip = screen.container.querySelector('tbody .status-chip')!;
      expect(getComputedStyle(chip).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    });
  });
});
