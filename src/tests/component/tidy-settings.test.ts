// Task 15: the two-tier tidy settings screen. The visibility gate must be truthful: when
// tidy is disabled the editor tier is ABSENT (not disabled), no convention control sits in the tab
// order, and the honest gate note renders; when enabled-with-key the convention list renders with the
// check-and-tint toggles and the radiogroup variant choosers, and a toggle updates the summary
// role="status" region. The "reset to safe default" control returns the safe resting state.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import compiledAdminCss from '../../../dist/admin/cairn-admin.css?inline';
import CairnTidySettings from '../../lib/admin/CairnTidySettings.svelte';
import { enhanceRuns, resetEnhance, settleEnhance } from './_app-forms.js';
import { resolveTidyConventions, type TidyConventions } from '../../lib/nav/site-config.js';
import type { SettingsData } from '../../lib/sveltekit/content-routes.js';

function data(over: Partial<SettingsData> = {}): SettingsData {
  return {
    enabled: true,
    tidyEnabled: true,
    keyConfigured: true,
    keyStatus: 'valid',
    model: 'claude-sonnet-5',
    modelLabel: 'Claude Sonnet 5',
    conventions: resolveTidyConventions(undefined),
    version: 'v1',
    saved: false,
    ...over,
  };
}

function conventions(over: Partial<TidyConventions> = {}): TidyConventions {
  return { ...resolveTidyConventions(undefined), ...over };
}

describe('CairnTidySettings: the saved status region', () => {
  it('mounts before a save happens, empty', async () => {
    const screen = await render(CairnTidySettings, {
      data: data({ enabled: false, tidyEnabled: false, keyConfigured: false, keyStatus: 'missing', saved: false }),
    });
    const status = screen.container.querySelector('[role="status"]');
    expect(status).not.toBeNull();
    expect(status?.textContent).toBe('');
  });

  it('fills with the confirmation once saved is true', async () => {
    const screen = await render(CairnTidySettings, {
      data: data({ enabled: false, tidyEnabled: false, keyConfigured: false, keyStatus: 'missing', saved: true }),
    });
    const saved = "Tidy settings saved. They apply after your site's next deploy.";
    // The visible alert renders in the document; the region is filled after mount, a real mutation
    // an assistive technology can voice (an alert present at parse is not announced).
    expect(screen.container.querySelector('.alert-success')?.textContent).toContain(saved);
    const status = screen.container.querySelector('[role="status"]')!;
    await expect.poll(() => status.textContent).toContain(saved);
    expect(status.querySelector('.alert')).toBeNull();
  });

  it('empties the region when a same-route navigation drops the saved flag', async () => {
    const screen = await render(CairnTidySettings, { data: data({ saved: true }) });
    const status = screen.container.querySelector('[role="status"]')!;
    await expect.poll(() => status.textContent).toContain('saved');
    await screen.rerender({ data: data({ saved: false }) });
    await expect.poll(() => status.textContent).toBe('');
  });
});

describe('CairnTidySettings: the visibility gate (tidy disabled)', () => {
  it('renders the honest gate region and no editor-tier section', async () => {
    const screen = await render(CairnTidySettings, {
      data: data({ enabled: false, tidyEnabled: false, keyConfigured: false, keyStatus: 'missing' }),
    });
    // The gate is a labelled region.
    await expect.element(screen.getByRole('region', { name: /tidy is not set up/i })).toBeInTheDocument();
    // The spellcheck reassurance is present.
    await expect.element(screen.getByText(/spellcheck is already working/i)).toBeInTheDocument();
    // No editor-tier section.
    expect(screen.container.querySelector('form[action="?/settingsSave"]')).toBeNull();
  });

  it('puts no convention control in the tab order (absent, not disabled)', async () => {
    const screen = await render(CairnTidySettings, { data: data({ enabled: false, tidyEnabled: false, keyConfigured: false, keyStatus: 'missing' }) });
    // No check-and-tint toggle (aria-pressed) anywhere: the convention list is gone, not disabled.
    expect(screen.container.querySelectorAll('[aria-pressed]').length).toBe(0);
    // No radiogroup variant chooser either.
    expect(screen.container.querySelectorAll('[role="radiogroup"]').length).toBe(0);
    // And no disabled controls teasing the gated config.
    expect(screen.container.querySelectorAll('button[disabled]').length).toBe(0);
  });
});

describe('CairnTidySettings: the editor tier (enabled with key)', () => {
  it('renders its header and the section-count pills through the admin toolkit', async () => {
    // The admin-toolkit organization pass's T7 adoption sweep: the header band renders through
    // PageHeader; the Style conventions count renders through StatusChip (a `status`
    // dot, never a bespoke rounded-full pill), still inside its own live region.
    const screen = await render(CairnTidySettings, { data: data() });
    expect(screen.container.querySelector('header.mb-10')).not.toBeNull();
    const countPill = screen.container.querySelector('[role="status"] .status-chip');
    expect(countPill).not.toBeNull();
    expect(countPill?.closest('[role="status"][aria-live="polite"]')).not.toBeNull();
  });

  // S3 Q11: the "sm" size's 5rem width floor, kept deliberately for a longer generic label
  // elsewhere, read as a wide, mostly-empty gray bar next to a two-or-three-character "On"/"2 on"
  // heading pill. "xs" carries no floor of its own, sizing the pill to its own short content.
  it('sizes the Style heading pill to its content, not the sm floor', async () => {
    const screen = await render(CairnTidySettings, { data: data() });
    const pills = screen.container.querySelectorAll('h2 .status-chip');
    expect(pills.length).toBe(1);
    for (const pill of pills) {
      expect(pill.classList.contains('status-chip-xs')).toBe(true);
      expect(pill.classList.contains('badge-sm')).toBe(false);
    }
  });

  it('renders the read-only developer facts including the model', async () => {
    const screen = await render(CairnTidySettings, { data: data() });
    // Two copies of the pill exist (one per breakpoint, only one visible at a time via
    // hidden/sm:hidden), so assert on raw text content rather than a role/text query that
    // would find both.
    expect(screen.container.textContent).toMatch(/set by your developer/i);
    await expect.element(screen.getByText(/Claude Sonnet/)).toBeInTheDocument();
    // The form exists, so the editor tier is present.
    expect(screen.container.querySelector('form[action="?/settingsSave"]')).not.toBeNull();
  });

  it('renders the check-and-tint toggles and the style rows at rest', async () => {
    const screen = await render(CairnTidySettings, { data: data() });
    // The objective fixes carry no control: tidy always applies them.
    expect(screen.container.querySelector('[aria-label="Fixes"]')).toBeNull();
    // A style row toggle is off at rest.
    await expect.element(screen.getByRole('button', { name: 'Oxford comma' })).toHaveAttribute('aria-pressed', 'false');
    // No variant chooser is open at rest (every style off).
    expect(screen.container.querySelectorAll('[role="radiogroup"]').length).toBe(0);
    // A pressed on/off toggle carries the neutral pressed pair, never a primary tint (the design
    // arc's accent reservation, 2026-07-15): weight and a neutral wash mark the active state.
    await screen.getByRole('button', { name: 'Oxford comma' }).click();
    const pressed = screen.container.querySelector('[aria-label="Oxford comma"]');
    expect(pressed?.className).toContain('bg-base-content/[0.07]');
    expect(pressed?.className).not.toContain('bg-primary');
    expect(pressed?.className).not.toContain('text-primary');
  });

  it('renders the example diff chips colorless: muted strikethrough deletion, semibold insertion', async () => {
    // Same grammar TidyReview pins (the design arc's accent reservation, 2026-07-15): no red, no
    // green. A deletion is muted with line-through on the neutral del-run wash; an insertion is
    // semibold body ink on the neutral add-run wash.
    const screen = await render(CairnTidySettings, { data: data() });
    const del = screen.container.querySelector<HTMLElement>('.line-through');
    expect(del).not.toBeNull();
    expect(del?.className).toContain('text-muted');
    expect(del?.className).not.toMatch(/error-ink|text-error/);
    const add = del?.nextElementSibling?.nextElementSibling as HTMLElement | undefined;
    expect(add?.className).toContain('font-semibold');
    expect(add?.className).toContain('text-base-content');
    expect(add?.className).not.toMatch(/positive-ink|text-success/);
  });

  it('reveals a radiogroup variant chooser when a multi-position row is turned on', async () => {
    const screen = await render(CairnTidySettings, { data: data() });
    await screen.getByRole('button', { name: 'Time format' }).click();
    // The pick-one chooser is a radiogroup with radios carrying aria-checked, never aria-pressed.
    const group = screen.container.querySelector('[role="radiogroup"]')!;
    expect(group).not.toBeNull();
    const radios = group.querySelectorAll('[role="radio"]');
    expect(radios.length).toBe(3);
    // The first variant is checked by default; it is the only tab stop.
    expect(radios[0].getAttribute('aria-checked')).toBe('true');
    expect(radios[0].getAttribute('tabindex')).toBe('0');
    expect(radios[1].getAttribute('tabindex')).toBe('-1');
    // No radio carries aria-pressed (that is only the binary on/off).
    expect(group.querySelectorAll('[role="radio"][aria-pressed]').length).toBe(0);
  });

  // S3 Q20: the container's own overflow-hidden clipped a keyboard focus ring on either end
  // radio, drawn outside its own border box. Each end radio now rounds its own outer corner
  // directly, so the container carries no clip at all.
  it('rounds the variant radiogroup end buttons directly instead of clipping the container', async () => {
    const screen = await render(CairnTidySettings, { data: data() });
    await screen.getByRole('button', { name: 'Time format' }).click();
    const group = screen.container.querySelector('[role="radiogroup"]')!;
    expect(group.className).not.toContain('overflow-hidden');
    const radios = group.querySelectorAll('[role="radio"]');
    expect(radios[0].className).toContain('rounded-l-field');
    expect(radios[radios.length - 1].className).toContain('rounded-r-field');
  });

  it('updates the summary role=status region when a convention is toggled', async () => {
    const screen = await render(CairnTidySettings, { data: data() });
    // Oxford comma is off at rest, so the summary leaves commas alone.
    const summary = screen.container.querySelector('[role="status"][aria-live="polite"]')!;
    expect(summary.textContent).toMatch(/leaves alone.*commas/i);
    await screen.getByRole('button', { name: 'Oxford comma' }).click();
    // Now the summary names commas in the fix clause and drops them from "leaves alone".
    await expect.element(screen.getByRole('button', { name: 'Oxford comma' })).toHaveAttribute('aria-pressed', 'true');
    expect(summary.textContent).toMatch(/will fix.*commas/i);
  });

  it('the reset control returns the safe resting state', async () => {
    // Start with several style conventions on.
    const screen = await render(CairnTidySettings, {
      data: data({ conventions: conventions({ oxfordComma: 'always', timeFormat: '5 PM', smartQuotes: true }) }),
    });
    await expect.element(screen.getByRole('button', { name: 'Oxford comma' })).toHaveAttribute('aria-pressed', 'true');
    await screen.getByRole('button', { name: /reset to typos only/i }).click();
    // Every style and advanced toggle off.
    await expect.element(screen.getByRole('button', { name: 'Oxford comma' })).toHaveAttribute('aria-pressed', 'false');
    await expect.element(screen.getByRole('button', { name: 'Time format' })).toHaveAttribute('aria-pressed', 'false');
    // The reset collapses every variant chooser too.
    expect(screen.container.querySelectorAll('[role="radiogroup"]').length).toBe(0);
    // The committed payload reflects the reset.
    const field = screen.container.querySelector<HTMLInputElement>('input[name="conventions"]')!;
    expect(JSON.parse(field.value)).toEqual({ enDashRanges: false, smartQuotes: false, brandCaps: false });
  });

  it('posts the live conventions in the hidden field', async () => {
    const screen = await render(CairnTidySettings, { data: data() });
    await screen.getByRole('button', { name: 'Oxford comma' }).click();
    const field = screen.container.querySelector<HTMLInputElement>('input[name="conventions"]')!;
    expect(JSON.parse(field.value).oxfordComma).toBe('always');
  });

  it('surfaces a refused save\'s fail() error read from form, not only from data', async () => {
    // A validation or conflict refusal now answers in place through `form`, not a ?error= redirect
    // read back into `data.error`; the shell must wire `form` through for the message to reach here.
    const screen = await render(CairnTidySettings, {
      data: data(),
      form: { error: 'Someone else changed these settings. Saving again replaces their change.' },
    });
    const alert = screen.container.querySelector('.alert-error');
    expect(alert?.textContent).toContain('Someone else changed these settings. Saving again replaces their change.');
  });
});

describe('CairnTidySettings: a refused save', () => {
  beforeEach(resetEnhance);

  it('answers in place: the changed toggle survives, the alert takes focus, Save frees up', async () => {
    const screen = await render(CairnTidySettings, { data: data(), form: null });
    const toggle = screen.getByRole('button', { name: 'Oxford comma' });
    await toggle.click();
    const save = screen.container.querySelector<HTMLButtonElement>('form button[type="submit"]')!;
    save.click();
    await expect.poll(() => enhanceRuns.length).toBe(1);
    expect(save.getAttribute('aria-disabled')).toBe('true');
    expect(save.getAttribute('aria-busy')).toBe('true');

    settleEnhance({ type: 'failure', status: 400, data: { error: 'Those conventions could not be saved.' } });
    await screen.rerender({ data: data(), form: { error: 'Those conventions could not be saved.' } });
    const alert = screen.container.querySelector<HTMLElement>('.alert-error')!;
    expect(alert.getAttribute('tabindex')).toBe('-1');
    await expect.poll(() => document.activeElement).toBe(alert);
    await expect.element(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => save.hasAttribute('aria-disabled')).toBe(false);
  });
});

describe('CairnTidySettings: the broken-key state (save-500-honest-errors, Task 5)', () => {
  it('renders a distinct broken-key region, not the missing-setup gate, when the probe confirms invalid', async () => {
    const screen = await render(CairnTidySettings, {
      data: data({ enabled: false, keyConfigured: true, keyStatus: 'invalid' }),
    });
    // A distinct labelled region names the broken key, not the "not set up yet" gate.
    await expect.element(screen.getByRole('region', { name: /key isn.t working/i })).toBeInTheDocument();
    expect(screen.container.querySelector('[aria-label="Tidy is not set up"]')).toBeNull();
    // No editor-tier section either: the gate stays closed.
    expect(screen.container.querySelector('form[action="?/settingsSave"]')).toBeNull();
  });

  it('keeps the editor tier open when the probe is unverifiable ("unknown"), never punishing it', async () => {
    const screen = await render(CairnTidySettings, {
      data: data({ enabled: true, keyConfigured: true, keyStatus: 'unknown' }),
    });
    expect(screen.container.querySelector('form[action="?/settingsSave"]')).not.toBeNull();
  });
});

// The layout half needs the compiled sheet's real utilities, so this suite injects it and sets the
// admin theme, the same seam the media library's width suites use.
describe('CairnTidySettings: the Not yet available note at a phone width', () => {
  let sheet: HTMLStyleElement;

  beforeEach(() => {
    document.documentElement.setAttribute('data-theme', 'cairn-admin');
    sheet = document.createElement('style');
    sheet.textContent = compiledAdminCss;
    document.head.appendChild(sheet);
  });

  afterEach(async () => {
    document.documentElement.removeAttribute('data-theme');
    sheet.remove();
    await page.viewport(1280, 720);
  });

  it('stacks a Not yet available row under its label at 320', async () => {
    await page.viewport(320, 720);
    const screen = await render(CairnTidySettings, { data: data() });
    const note = [...screen.container.querySelectorAll('.border-dashed')].find((el) =>
      (el.textContent ?? '').includes('Not yet available'),
    )!;
    const rows = [...note.querySelectorAll('li')];
    expect(rows.length).toBe(2);
    for (const row of rows) {
      const [label, , description] = [...row.children] as HTMLElement[];
      const labelBox = label.getBoundingClientRect();
      const descriptionBox = description.getBoundingClientRect();
      // Under the label, from the same left edge, and as wide as the row: a squeezed column
      // beside the label would start right of it and take a fraction of the width.
      expect(descriptionBox.top).toBeGreaterThanOrEqual(labelBox.bottom - 1);
      expect(Math.abs(descriptionBox.left - labelBox.left)).toBeLessThanOrEqual(1);
      expect(descriptionBox.width).toBeGreaterThan(row.getBoundingClientRect().width * 0.9);
    }
  });
});
