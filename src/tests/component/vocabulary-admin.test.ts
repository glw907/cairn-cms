import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import compiledAdminCss from '../../../dist/admin/cairn-admin.css?inline';
import VocabularyAdmin from '../../lib/admin/VocabularyAdmin.svelte';
import { enhanceRuns, resetEnhance, settleEnhance } from './_app-forms.js';
import type { VocabularyData } from '../../lib/sveltekit/content-routes.js';

// SAFE_TAG_VALUE is the engine's slug shape; the screen derives the same value on add.
const SAFE_TAG_VALUE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// A two-entry vocabulary: "Snow report" is in use (8 posts), "Gear" is unused. One unlisted seed
// candidate ("Trip reports", in use on 3 posts) sits in the seed section.
function data(over: Partial<VocabularyData> = {}): VocabularyData {
  return {
    vocabulary: [
      { value: 'snow-report', label: 'Snow report' },
      { value: 'gear', label: 'Gear' },
    ],
    usage: { 'snow-report': 8, gear: 0 },
    unlisted: [{ value: 'trip-reports', count: 3 }],
    version: 'v1',
    ...over,
    saved: over.saved ?? false,
  };
}

// The posted working copy: the hidden `vocabulary` JSON field's parsed value.
function postedVocabulary(container: Element): { value: string; label: string }[] {
  const field = container.querySelector<HTMLInputElement>('input[name="vocabulary"]')!;
  return JSON.parse(field.value);
}

describe('VocabularyAdmin: the saved confirmation', () => {
  it('shows the alert and announces Tags saved. through a status region filled after mount', async () => {
    const screen = await render(VocabularyAdmin, { data: data({ saved: true }) });
    expect(screen.container.querySelector('.alert-success')?.textContent).toContain('Tags saved.');
    const status = screen.container.querySelector('[role="status"]')!;
    await expect.poll(() => status.textContent).toContain('Tags saved.');
    expect(status.querySelector('.alert')).toBeNull();
  });

  it('empties the region when a same-route navigation drops the saved flag', async () => {
    const screen = await render(VocabularyAdmin, { data: data({ saved: true }) });
    const status = screen.container.querySelector('[role="status"]')!;
    await expect.poll(() => status.textContent).toContain('Tags saved.');
    await screen.rerender({ data: data({ saved: false }) });
    await expect.poll(() => status.textContent).toBe('');
  });

  it('keeps the region mounted and empty when nothing was saved', async () => {
    const screen = await render(VocabularyAdmin, { data: data({ saved: false }) });
    expect(screen.container.querySelector('.alert-success')).toBeNull();
    const status = screen.container.querySelector('[role="status"]');
    expect(status).not.toBeNull();
    expect(status?.textContent).toBe('');
  });
});

describe('VocabularyAdmin', () => {
  it('renders its header through the admin toolkit, meta line carrying the lede', async () => {
    // The admin-toolkit organization pass's T7 adoption sweep: the header band renders through
    // PageHeader, not a bespoke fork; the ledger below stays its own hand-rolled grid.
    const screen = await render(VocabularyAdmin, { data: data() });
    const header = screen.container.querySelector('header.mb-10');
    expect(header).not.toBeNull();
    expect(header?.textContent).toContain('A tag groups related entries.');
  });

  it('renders each entry with its label and its in-use count', async () => {
    const screen = await render(VocabularyAdmin, { data: data() });
    // The labels ride editable rename inputs, named by the immutable slug so the accessible name is
    // stable mid-edit; the in-use count reads on the in-use row.
    await expect.element(screen.getByLabelText('Tag name (snow-report)')).toHaveValue('Snow report');
    await expect.element(screen.getByLabelText('Tag name (gear)')).toHaveValue('Gear');
    expect(screen.container.textContent).toContain('8 entries');
  });

  it('flows a rename into the posted vocabulary JSON (the deep bind:value path)', async () => {
    const screen = await render(VocabularyAdmin, { data: data() });
    const rename = screen.container.querySelector<HTMLInputElement>(
      'input[aria-label="Tag name (gear)"]',
    )!;
    await userEvent.fill(rename, 'Equipment');
    const posted = postedVocabulary(screen.container);
    // The slug stays immutable; only the label changes, and it reaches the posted payload.
    expect(posted).toContainEqual({ value: 'gear', label: 'Equipment' });
  });

  it('guards the in-use delete with aria-disabled (not native disabled), names the count, and does not remove the row', async () => {
    const screen = await render(VocabularyAdmin, { data: data() });
    const guarded = screen.container.querySelector<HTMLButtonElement>(
      'button[aria-disabled="true"][data-value="snow-report"]',
    )!;
    // Guarded, not native-disabled: AT can still reach it and learn why.
    expect(guarded).not.toBeNull();
    expect(guarded.hasAttribute('disabled')).toBe(false);
    expect(guarded.getAttribute('aria-label')).toMatch(/8/);
    // Activating it appends nothing and removes nothing: the route would reject this delete. A direct
    // native click fires the onclick (Playwright's userEvent refuses an aria-disabled target as
    // not-enabled, which is itself the guard's keyboard/pointer signal); the handler must no-op.
    guarded.click();
    expect(postedVocabulary(screen.container).map((e) => e.value)).toContain('snow-report');
  });

  it('the unused delete is enabled and removes the row from the working copy', async () => {
    const screen = await render(VocabularyAdmin, { data: data() });
    const del = screen.container.querySelector<HTMLButtonElement>('button[data-value="gear"]')!;
    expect(del.getAttribute('aria-disabled')).not.toBe('true');
    await userEvent.click(del);
    expect(postedVocabulary(screen.container).map((e) => e.value)).not.toContain('gear');
  });

  it('previews a clean slug and appends it on add', async () => {
    const screen = await render(VocabularyAdmin, { data: data({ vocabulary: [], usage: {}, unlisted: [] }) });
    const input = screen.container.querySelector<HTMLInputElement>('input[name="new-label"]')!;
    await userEvent.fill(input, 'Trip Reports');
    // The live preview shows the derived slug.
    expect(screen.container.textContent).toContain('trip-reports');
    await userEvent.click(screen.getByRole('button', { name: /add tag/i }));
    const posted = postedVocabulary(screen.container);
    expect(posted).toEqual([{ value: 'trip-reports', label: 'Trip Reports' }]);
    expect(posted[0].value).toMatch(SAFE_TAG_VALUE);
  });

  it('rejects a label deriving to an empty or invalid slug and appends nothing', async () => {
    const screen = await render(VocabularyAdmin, { data: data({ vocabulary: [], usage: {}, unlisted: [] }) });
    const input = screen.container.querySelector<HTMLInputElement>('input[name="new-label"]')!;
    const add = screen.getByRole('button', { name: /add tag/i });
    for (const bad of ['!!!', '   ']) {
      await userEvent.fill(input, bad);
      await userEvent.click(add);
      expect(postedVocabulary(screen.container)).toEqual([]);
    }
  });

  it('rejects a second label that collides with an existing value', async () => {
    const screen = await render(VocabularyAdmin, { data: data({ vocabulary: [], usage: {}, unlisted: [] }) });
    const input = screen.container.querySelector<HTMLInputElement>('input[name="new-label"]')!;
    const add = screen.getByRole('button', { name: /add tag/i });
    await userEvent.fill(input, 'Trip Reports');
    await userEvent.click(add);
    // A distinct label that derives to the same slug ("trip reports" -> trip-reports) collides.
    await userEvent.fill(input, 'trip reports');
    await userEvent.click(add);
    expect(postedVocabulary(screen.container)).toEqual([{ value: 'trip-reports', label: 'Trip Reports' }]);
  });

  it('names Add to list with its visible text first', async () => {
    const screen = await render(VocabularyAdmin, { data: data() });
    const seed = screen.container.querySelector<HTMLButtonElement>('button[data-seed="trip-reports"]')!;
    expect(seed.textContent?.trim()).toBe('Add to list');
    expect(seed.getAttribute('aria-label')).toBe('Add to list, Trip reports');
  });

  it('puts the empty state heading at h2, level with the screen sections', async () => {
    const screen = await render(VocabularyAdmin, { data: data({ vocabulary: [], usage: {}, unlisted: [] }) });
    await expect.element(screen.getByRole('heading', { level: 2, name: 'No tags yet' })).toBeInTheDocument();
  });

  it('seeds an unlisted candidate into the posted vocabulary', async () => {
    const screen = await render(VocabularyAdmin, { data: data() });
    expect(postedVocabulary(screen.container).map((e) => e.value)).not.toContain('trip-reports');
    const seed = screen.container.querySelector<HTMLButtonElement>('button[data-seed="trip-reports"]')!;
    await userEvent.click(seed);
    const posted = postedVocabulary(screen.container);
    expect(posted).toContainEqual({ value: 'trip-reports', label: 'Trip reports' });
    // A seeded candidate leaves the seed section (seedCandidates shrinks).
    await expect
      .poll(() => screen.container.querySelector('button[data-seed="trip-reports"]'))
      .toBeNull();
  });

  it('posts the working copy as a hidden vocabulary JSON field with a CSRF field to ?/vocabularySave', async () => {
    const screen = await render(VocabularyAdmin, { data: data() });
    const form = screen.container.querySelector<HTMLFormElement>('form[action="?/vocabularySave"]')!;
    expect(form).not.toBeNull();
    expect(form.getAttribute('method')?.toUpperCase()).toBe('POST');
    expect(form.querySelector('input[name="csrf"]')).not.toBeNull();
    expect(form.querySelector('input[name="vocabulary"]')).not.toBeNull();
    expect(postedVocabulary(screen.container).map((e) => e.value)).toEqual(['snow-report', 'gear']);
  });

  it('the always-present role=status region narrates a change after an add and after a seed', async () => {
    const screen = await render(VocabularyAdmin, { data: data({ vocabulary: [], usage: {}, unlisted: [{ value: 'trip-reports', count: 3 }] }) });
    const live = screen.container.querySelector<HTMLElement>('[data-testid="vocab-mutation-live"]')!;
    expect(live).not.toBeNull();
    expect(live.textContent?.trim()).toBe('');
    // An add narrates.
    const input = screen.container.querySelector<HTMLInputElement>('input[name="new-label"]')!;
    await userEvent.fill(input, 'Gear');
    await userEvent.click(screen.getByRole('button', { name: /add tag/i }));
    await expect.poll(() => live.textContent).toContain('Gear');
    // A seed narrates a fresh change.
    const seed = screen.container.querySelector<HTMLButtonElement>('button[data-seed="trip-reports"]')!;
    await userEvent.click(seed);
    await expect.poll(() => live.textContent).toContain('Trip reports');
  });

  it('carries no retired muted/subtle bracket token in the rendered markup', async () => {
    const screen = await render(VocabularyAdmin, { data: data() });
    expect(screen.container.innerHTML).not.toContain('var(--color-muted)');
    expect(screen.container.innerHTML).not.toContain('var(--color-subtle)');
  });

  it('renders nothing for a query-derived error now that data.error is gone from the load', async () => {
    // A deliberate excess key: `data.error` no longer exists on the load's real shape, so this
    // proves a stray one is ignored rather than resurrected as a rendered alert. Held in a
    // variable, not an inline literal, so the excess key does not trip an excess-property error.
    const dataWithStaleError = { ...data(), error: 'Something went wrong and your changes were not saved.' };
    const screen = await render(VocabularyAdmin, { data: dataWithStaleError });
    const alert = screen.container.querySelector('.alert-error');
    expect(alert).toBeNull();
  });

  it('surfaces a refused save\'s fail() error read from form, not only from data', async () => {
    // A validation or conflict refusal now answers in place through `form`, not a ?error= redirect
    // read back into `data.error`; the shell must wire `form` through for the message to reach here.
    const screen = await render(VocabularyAdmin, {
      data: data(),
      form: { error: 'Someone else changed these settings. Saving again replaces their change.' },
    });
    const alert = screen.container.querySelector('.alert-error');
    expect(alert?.textContent).toContain('Someone else changed these settings. Saving again replaces their change.');
  });

  it('answers a refused save in place: the renamed tag survives and the alert takes focus', async () => {
    resetEnhance();
    const screen = await render(VocabularyAdmin, { data: data(), form: null });
    const name = screen.getByRole('textbox', { name: 'Tag name (gear)' });
    await name.fill('');
    const save = screen.container.querySelector<HTMLButtonElement>('form button[type="submit"]')!;
    save.click();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    expect(save.getAttribute('aria-disabled')).toBe('true');

    settleEnhance({ type: 'failure', status: 400, data: { error: 'Each vocabulary entry needs a non-empty label' } });
    await screen.rerender({ data: data(), form: { error: 'Each vocabulary entry needs a non-empty label' } });
    const alert = screen.container.querySelector<HTMLElement>('.alert-error')!;
    await expect.poll(() => document.activeElement).toBe(alert);
    await expect.element(name).toHaveValue('');
    expect(postedVocabulary(screen.container).map((e) => e.label)).toEqual(['Snow report', '']);
    await expect.poll(() => save.hasAttribute('aria-disabled')).toBe(false);
  });

  it('shows the empty state with no tags, and the seed hint when candidates exist', async () => {
    const bare = await render(VocabularyAdmin, { data: data({ vocabulary: [], usage: {}, unlisted: [] }) });
    await expect.element(bare.getByText('No tags yet')).toBeInTheDocument();
    await expect.element(bare.getByText('Add your first tag above, and every editor can pick it.')).toBeInTheDocument();
    expect(bare.container.textContent).not.toContain('Your tags');
    bare.unmount();

    const seeded = await render(VocabularyAdmin, { data: data({ vocabulary: [], usage: {} }) });
    await expect
      .element(seeded.getByText('Add your first tag above, or seed from tags already on your entries.'))
      .toBeInTheDocument();
  });

  it('offers Save only while tags exist or a saved list exists', async () => {
    const fresh = await render(VocabularyAdmin, { data: data({ vocabulary: [], usage: {}, unlisted: [] }) });
    expect(fresh.container.querySelector('button[type="submit"]')).toBeNull();
    fresh.unmount();

    const saved = await render(VocabularyAdmin, {
      data: data({ vocabulary: [{ value: 'gear', label: 'Gear' }], usage: { gear: 0 }, unlisted: [] }),
    });
    await userEvent.click(saved.getByRole('button', { name: 'Remove Gear' }));
    await expect.element(saved.getByText('No tags yet')).toBeInTheDocument();
    expect(saved.container.querySelector('button[type="submit"]')).not.toBeNull();
    expect(postedVocabulary(saved.container)).toEqual([]);
  });
});

describe('VocabularyAdmin focus', () => {
  it('moves focus to the add control when the last tag is removed', async () => {
    const screen = await render(VocabularyAdmin, {
      data: data({ vocabulary: [{ value: 'gear', label: 'Gear' }], usage: { gear: 0 }, unlisted: [] }),
    });
    await userEvent.click(screen.getByRole('button', { name: 'Remove Gear' }));
    await expect.element(screen.getByText('No tags yet')).toBeInTheDocument();
    const add = screen.container.querySelector('#cairn-vocab-new-label');
    await expect.poll(() => document.activeElement === add).toBe(true);
  });

  it('moves focus to the next tag when a middle tag is removed', async () => {
    const screen = await render(VocabularyAdmin, {
      data: data({
        vocabulary: [
          { value: 'gear', label: 'Gear' },
          { value: 'maps', label: 'Maps' },
          { value: 'trips', label: 'Trips' },
        ],
        usage: { gear: 0, maps: 0, trips: 0 },
        unlisted: [],
      }),
    });
    await userEvent.click(screen.getByRole('button', { name: 'Remove Maps' }));
    await expect.poll(() => screen.container.querySelector('button[data-value="maps"]')).toBeNull();
    const next = screen.container.querySelector('button[data-value="trips"]');
    await expect.poll(() => document.activeElement).toBe(next);
  });
});

// The layout suite renders against the compiled sheet under the admin theme, since the reserved
// height, the wrap, and the fold all come from utilities an unstyled render never applies.
describe('VocabularyAdmin layout (compiled CSS)', () => {
  let sheet: HTMLStyleElement;

  beforeAll(() => {
    document.documentElement.setAttribute('data-theme', 'cairn-admin');
    sheet = document.createElement('style');
    sheet.textContent = compiledAdminCss;
    document.head.appendChild(sheet);
  });

  afterAll(() => {
    document.documentElement.removeAttribute('data-theme');
    sheet.remove();
  });

  it('reserves no height for an empty tag status line', async () => {
    const screen = await render(VocabularyAdmin, { data: data() });
    const live = screen.getByTestId('vocab-mutation-live').element() as HTMLElement;
    expect(live.textContent?.trim()).toBe('');
    expect(live.getBoundingClientRect().height).toBe(0);
    const style = getComputedStyle(live);
    expect(parseFloat(style.marginTop) + parseFloat(style.marginBottom)).toBe(0);
  });

  it('keeps the tag status line in the page as a live region', async () => {
    const screen = await render(VocabularyAdmin, { data: data() });
    const live = screen.getByTestId('vocab-mutation-live').element() as HTMLElement;
    // Rendered and exposed while empty, so a screen reader is already watching it when the first
    // change lands: display none or visibility hidden would drop it from the accessibility tree.
    expect(live.getAttribute('role')).toBe('status');
    expect(live.getAttribute('aria-live')).toBe('polite');
    expect(getComputedStyle(live).display).not.toBe('none');
    expect(getComputedStyle(live).visibility).toBe('visible');

    await userEvent.fill(screen.getByRole('textbox', { name: 'Add a tag' }), 'Weather notes');
    await userEvent.click(screen.getByRole('button', { name: 'Add tag' }));
    await expect.poll(() => live.textContent?.trim()).not.toBe('');
    expect(screen.getByTestId('vocab-mutation-live').element()).toBe(live);
    expect(live.getBoundingClientRect().height).toBeGreaterThan(0);
  });

  it('keeps a hyphenated tag on one line at 320', async () => {
    await page.viewport(320, 720);
    try {
      const screen = await render(VocabularyAdmin, {
        data: data({
          vocabulary: [{ value: 'weather-notes', label: 'Weather notes' }],
          usage: { 'weather-notes': 2 },
          unlisted: [{ value: 'trail-conditions-update', count: 1 }],
        }),
      });
      const codes = [...screen.container.querySelectorAll('code')].filter(
        (code) => getComputedStyle(code).display !== 'none' && (code.textContent ?? '').includes('-'),
      );
      // The ledger's stacked meta line and the seed row each show one.
      expect(codes.map((code) => code.textContent)).toEqual(['weather-notes', 'trail-conditions-update']);
      for (const code of codes) {
        const range = document.createRange();
        range.selectNodeContents(code);
        const lineTops = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
        expect(lineTops.size, code.textContent ?? '').toBe(1);
      }
    } finally {
      await page.viewport(1280, 720);
    }
  });

  it('keeps Save in view on an empty Tags screen at 1440 by 900', async () => {
    await page.viewport(1440, 900);
    // The shell's band and the page's top padding sit above the screen: a 64px topbar and the
    // main region's 32px.
    const frame = document.createElement('div');
    frame.style.paddingTop = '96px';
    document.body.appendChild(frame);
    try {
      const screen = await render(VocabularyAdmin, {
        target: frame,
        props: {
          data: data({
            vocabulary: [{ value: 'gear', label: 'Gear' }],
            usage: { gear: 0 },
            unlisted: [
              { value: 'trip-reports', count: 3 },
              { value: 'snow-report', count: 2 },
            ],
          }),
        },
      });
      await userEvent.click(screen.getByRole('button', { name: 'Remove Gear' }));
      await expect.element(screen.getByText('No tags yet')).toBeInTheDocument();
      await expect.element(screen.getByText('Already on your entries')).toBeInTheDocument();
      const save = screen.getByRole('button', { name: 'Save changes' }).element();
      expect(save.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
    } finally {
      frame.remove();
      await page.viewport(1280, 720);
    }
  });
});
