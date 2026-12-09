import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { ComponentProps } from 'svelte';
import compiledAdminCss from '../../../dist/admin/cairn-admin.css?inline';
import EditDesk from '../../lib/admin/EditDesk.svelte';
import { composite, contrastRatio, resolveColors, type RenderedPage } from '../unit/_canvas-color.js';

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
  // An earlier file can also leave the pointer where this unstyled band draws Publish, and the
  // hover opens Publish's tooltip over the Details button, so the pointer starts in a far corner.
  beforeEach(async () => {
    await page.viewport(1280, 720);
    const corner = document.createElement('div');
    corner.style.cssText = 'position: fixed; right: 0; bottom: 0; width: 4px; height: 4px';
    document.body.appendChild(corner);
    await userEvent.hover(corner);
    corner.remove();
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
    expect(ontoggledetails).toHaveBeenCalledWith(trigger.element());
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

// The component test runs inside the page, so the shared readback's `evaluate` calls its function
// in place.
const inPage: RenderedPage = {
  async evaluate<T, Arg>(fn: (arg: Arg) => T, arg?: Arg): Promise<T> {
    // `resolveColors` always passes its argument, so `arg` is set whenever `fn` reads it.
    return fn(arg as Arg);
  },
};

describe('EditDesk overflow button (compiled CSS)', () => {
  let sheet: HTMLStyleElement;

  beforeEach(() => {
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
      expect(getComputedStyle(button).opacity).toBe('1');
      const svg = button.querySelector('svg')!;
      const marks = [...svg.querySelectorAll<SVGGeometryElement>('circle, path')];
      expect(marks.length).toBeGreaterThan(0);
      const [background] = await resolveColors(inPage, [getComputedStyle(band).backgroundColor]);
      // Screen pixels per viewBox unit: the stroke is in viewBox units.
      const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
      for (const mark of marks) {
        const style = getComputedStyle(mark);
        const [stroke] = await resolveColors(inPage, [style.stroke]);
        const ratio = contrastRatio(composite(stroke!, background!), background!);
        expect(ratio, `${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(3);
        // A dot under 2px across antialiases to a far lighter gray than its stroke color, which is
        // what a read of the rendered pixels measures. The painted width is the geometry plus the
        // stroke's reach on each side.
        const painted = (mark.getBBox().width + parseFloat(style.strokeWidth)) * scale;
        expect(painted).toBeGreaterThanOrEqual(2);
      }
    } finally {
      band.remove();
    }
  });
});
