import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { ComponentProps } from 'svelte';
import compiledAdminCss from '../../../dist/admin/cairn-admin.css?inline';
import EditDesk from '../../lib/admin/EditDesk.svelte';

// The desk band in isolation: the status cluster, the overflow menu's picks, and the lifecycle
// pair, each driven by plain props the way EditPage hands its state modules down.

type Props = ComponentProps<typeof EditDesk>;

function props(over: Partial<Props> = {}): Props {
  return {
    data: {
      conceptId: 'posts',
      id: '2026-05-hello',
      label: 'Posts',
      title: 'Hello',
      frontmatter: { title: 'Hello' },
      pending: false,
      published: true,
    },
    submit: {
      dirty: false,
      saveState: 'Saved',
      saveBlocked: true,
      busy: false,
      saving: false,
      publishing: false,
      publishActionable: false,
      publishFormAction: '?/publish',
      publishGuardReason: 'Nothing new to publish',
      publishGuardName: 'Publish: nothing new to publish',
      onPublishClick: (e: MouseEvent) => e.preventDefault(),
    },
    tidy: { tidyApplied: false, undoTidy: () => {} },
    narrow: false,
    detailsOpen: false,
    ontoggledetails: () => {},
    ondiscard: () => {},
    ondelete: () => {},
    ...over,
  };
}

describe('EditDesk', () => {
  // The band's quiet pair and lifecycle pair hide below sm, and an earlier test file can leave the
  // shared browser at a phone width, so each test starts wide.
  beforeEach(async () => {
    await page.viewport(1280, 720);
  });

  it('shows the status, the Hidden badge, and the save state at sm and up', async () => {
    const base = props();
    const screen = await render(EditDesk, {
      ...base,
      data: { ...base.data, frontmatter: { title: 'Hello', draft: true } },
    });
    const text = screen.container.textContent ?? '';
    expect(text).toContain('Published');
    expect(text).toContain('Hidden');
    expect(text).toContain('Saved');
  });

  it('folds the status into one pill below sm, named by every signal it carries', async () => {
    const base = props();
    const screen = await render(EditDesk, {
      ...base,
      narrow: true,
      data: { ...base.data, frontmatter: { title: 'Hello', draft: true } },
      submit: { ...base.submit, dirty: true, saveState: 'Unsaved changes' },
    });
    await expect
      .element(screen.getByRole('status', { name: 'Published, hidden, unsaved changes' }))
      .toBeInTheDocument();
    await expect.element(screen.getByRole('link', { name: 'Back to Posts' })).toBeInTheDocument();
  });

  it('reads Edited for a pending branch over a published copy, and New before the first landing', async () => {
    const base = props();
    const edited = await render(EditDesk, { ...base, data: { ...base.data, pending: true } });
    expect(edited.container.textContent).toContain('Edited');
    edited.unmount();
    const fresh = await render(EditDesk, { ...base, data: { ...base.data, pending: true, published: false } });
    expect(fresh.container.textContent).toContain('New');
  });

  it('hands the More actions button to the delete callback as the focus origin', async () => {
    const ondelete = vi.fn();
    const screen = await render(EditDesk, props({ ondelete }));
    const trigger = screen.getByRole('button', { name: 'More actions' });
    await trigger.click();
    await screen.getByRole('button', { name: 'Delete' }).click();
    expect(ondelete).toHaveBeenCalledWith(trigger.element());
  });

  it('offers Discard changes only while a pending branch exists', async () => {
    const ondiscard = vi.fn();
    const base = props({ ondiscard });
    const clean = await render(EditDesk, base);
    expect(clean.container.textContent).not.toContain('Discard changes');
    clean.unmount();
    const pending = await render(EditDesk, { ...base, data: { ...base.data, pending: true } });
    const trigger = pending.getByRole('button', { name: 'More actions' });
    await trigger.click();
    await pending.getByRole('button', { name: 'Discard changes' }).click();
    expect(ondiscard).toHaveBeenCalledWith(trigger.element());
  });

  it('toggles the details panel from its trigger and mirrors its state', async () => {
    const ontoggledetails = vi.fn();
    const screen = await render(EditDesk, props({ ontoggledetails, detailsOpen: true }));
    const trigger = screen.getByRole('button', { name: 'Details', exact: true });
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'true');
    await trigger.click();
    expect(ontoggledetails).toHaveBeenCalledOnce();
  });

  it('guards Publish and sleeps Save on a clean, published entry', async () => {
    const screen = await render(EditDesk, props());
    const publish = screen.getByRole('button', { name: 'Publish: nothing new to publish' });
    await expect.element(publish).toHaveAttribute('aria-disabled', 'true');
    const save = screen.container.querySelector<HTMLButtonElement>(
      'button[type="submit"]:not([formaction]):not(.sr-only)',
    )!;
    expect(save.disabled).toBe(true);
  });

  it('enables both lifecycle buttons when there is something to save and publish', async () => {
    const base = props();
    const screen = await render(EditDesk, {
      ...base,
      submit: {
        ...base.submit,
        saveBlocked: false,
        publishActionable: true,
        publishGuardReason: undefined,
        publishGuardName: undefined,
      },
    });
    const publish = screen.getByRole('button', { name: 'Publish', exact: true });
    await expect.element(publish).not.toHaveAttribute('aria-disabled');
    const save = screen.container.querySelector<HTMLButtonElement>(
      'button[type="submit"]:not([formaction]):not(.sr-only)',
    )!;
    expect(save.disabled).toBe(false);
  });

  it('shows the Undo tidy chip after an apply and calls back on its button', async () => {
    const undoTidy = vi.fn();
    const screen = await render(EditDesk, props({ tidy: { tidyApplied: true, undoTidy } }));
    await screen.getByRole('button', { name: 'Undo tidy' }).click();
    expect(undoTidy).toHaveBeenCalledOnce();
  });
});

// Resolves any CSS color the browser accepts (the theme writes oklch) to sRGB channels by painting
// it on a canvas, then applies the WCAG 2 relative luminance formula.
function luminance(color: string): number {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('2d')!;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('EditDesk overflow button (compiled CSS)', () => {
  let sheet: HTMLStyleElement;

  beforeEach(async () => {
    await page.viewport(1280, 720);
    document.documentElement.setAttribute('data-theme', 'cairn-admin');
    sheet = document.createElement('style');
    sheet.textContent = compiledAdminCss;
    document.head.appendChild(sheet);
  });

  afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
    sheet.remove();
  });

  it('draws the overflow button at 3 to 1 or better against the band in the light theme', async () => {
    // The desk renders into the shell's topbar, a `navbar bg-base-100` band.
    const band = document.createElement('div');
    band.className = 'navbar bg-base-100';
    document.body.appendChild(band);
    try {
      const screen = await render(EditDesk, { target: band, props: props() });
      const button = screen.getByRole('button', { name: 'More actions' }).element() as HTMLElement;
      // At rest: not hovered, not focused, menu closed.
      expect(button.matches(':hover, :focus')).toBe(false);
      expect(button.getAttribute('aria-expanded')).toBe('false');
      const svg = button.querySelector('svg')!;
      const marks = [...svg.querySelectorAll<SVGGeometryElement>('circle, path')];
      expect(marks.length).toBeGreaterThan(0);
      const background = getComputedStyle(band).backgroundColor;
      // Screen pixels per viewBox unit: the stroke is in viewBox units.
      const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
      for (const mark of marks) {
        const style = getComputedStyle(mark);
        const ratio = contrast(style.stroke, background);
        console.info(`overflow glyph contrast ${ratio.toFixed(2)}:1`);
        expect(ratio).toBeGreaterThanOrEqual(3);
        // A dot under 2px across antialiases to a far lighter gray than its stroke color, which is
        // what a read of the rendered pixels measures. The painted width is the geometry plus the
        // stroke's reach on each side.
        const painted = (mark.getBBox().width + parseFloat(style.strokeWidth)) * scale;
        expect(painted).toBeGreaterThanOrEqual(2);
      }
      expect(getComputedStyle(button).opacity).toBe('1');
    } finally {
      band.remove();
    }
  });
});
