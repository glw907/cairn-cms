import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ComponentProps } from 'svelte';
import EditInsertControls from '../../lib/admin/EditInsertControls.svelte';

// The toolbar's host controls in isolation: the Insert group's triggers, their disabled and
// guarded states, and the More popover's fold-in toggles, each driven by plain props the way
// EditPage hands its state modules down.

type Props = ComponentProps<typeof EditInsertControls>;

function prefs(over: Partial<Props['prefs']> = {}): Props['prefs'] {
  return {
    surface: 'prose',
    focusMode: false,
    typewriter: false,
    zen: false,
    setSurface: vi.fn(),
    setFocusMode: vi.fn(),
    setTypewriter: vi.fn(),
    setSpellcheck: vi.fn(),
    ...over,
  };
}

function props(over: Partial<Props> = {}): Props {
  return {
    format: vi.fn(),
    preview: { mode: 'write', setMode: vi.fn(), device: 'desktop', setDevice: vi.fn() },
    prefs: prefs(),
    spellcheck: true,
    offersSpellcheckToggle: true,
    setZen: vi.fn(),
    wordLabel: '12 words',
    insertDisabled: false,
    hasComponents: true,
    fragmentPickerAvailable: true,
    tidyEnabled: true,
    blockEdit: { editBlockReason: 'Place the cursor in an editable block to edit it', editBlockUnavailable: true, editBlock: vi.fn() },
    tidy: { tidyBusy: false, runTidy: vi.fn() },
    figure: { figureLabel: 'Wrap the image at the cursor in a figure', figureAvailable: true },
    oninsertblock: vi.fn(),
    onweblink: vi.fn(),
    onlinkpage: vi.fn(),
    onfragment: vi.fn(),
    onimage: vi.fn(),
    onfigure: vi.fn(),
    onhelp: vi.fn(),
    ...over,
  };
}

describe('EditInsertControls', () => {
  it('opens each dialog through its own callback', async () => {
    const p = props();
    const screen = await render(EditInsertControls, p);
    await screen.getByRole('button', { name: 'Insert block' }).click();
    expect(p.oninsertblock).toHaveBeenCalledOnce();
    await screen.getByRole('button', { name: 'Web link (Ctrl+K)' }).click();
    expect(p.onweblink).toHaveBeenCalledOnce();
    await screen.getByRole('button', { name: 'Link to page' }).click();
    expect(p.onlinkpage).toHaveBeenCalledOnce();
    await screen.getByRole('button', { name: 'Include a fragment' }).click();
    expect(p.onfragment).toHaveBeenCalledOnce();
    await screen.getByRole('button', { name: 'Insert image' }).click();
    expect(p.onimage).toHaveBeenCalledOnce();
    await screen.getByRole('button', { name: 'Tidy' }).click();
    expect(p.tidy.runTidy).toHaveBeenCalledOnce();
    await screen.getByRole('button', { name: 'Wrap the image at the cursor in a figure' }).click();
    expect(p.onfigure).toHaveBeenCalledOnce();
  });

  it('hides the block, fragment, and Tidy triggers the site does not offer', async () => {
    const screen = await render(
      EditInsertControls,
      props({ hasComponents: false, fragmentPickerAvailable: false, tidyEnabled: false }),
    );
    for (const name of ['Insert block', 'Edit block', 'Include a fragment', 'Tidy']) {
      expect(screen.container.querySelector(`button[aria-label="${name}"]`)).toBeNull();
    }
    await expect.element(screen.getByRole('button', { name: 'Insert image' })).toBeInTheDocument();
  });

  it('disables the insert triggers and guards the caret controls with aria-disabled', async () => {
    const screen = await render(
      EditInsertControls,
      props({ insertDisabled: true, figure: { figureLabel: 'Place the cursor on an image to add a figure', figureAvailable: false } }),
    );
    for (const name of ['Insert block', 'Web link (Ctrl+K)', 'Link to page', 'Include a fragment', 'Insert image', 'Tidy']) {
      await expect.element(screen.getByRole('button', { name, exact: true })).toBeDisabled();
    }
    for (const name of ['Edit block', 'Place the cursor on an image to add a figure']) {
      const button = screen.getByRole('button', { name, exact: true });
      await expect.element(button).toHaveAttribute('aria-disabled', 'true');
      expect((button.element() as HTMLButtonElement).disabled).toBe(false);
    }
  });

  it('folds the writing controls into the More popover, each pick closing it', async () => {
    const p = prefs({ surface: 'markup', focusMode: true });
    const setZen = vi.fn();
    const preview = { mode: 'write' as const, setMode: vi.fn(), device: 'desktop' as const, setDevice: vi.fn() };
    const screen = await render(EditInsertControls, props({ prefs: p, setZen, preview }));
    const more = screen.getByRole('button', { name: 'More formatting' });
    await more.click();
    await expect.element(screen.getByRole('button', { name: 'Zen' })).toBeInTheDocument();
    const menu = screen.container.querySelector('#cairn-more-formatting-menu') as HTMLElement;
    const pressed = [...menu.querySelectorAll('button[aria-pressed="true"]')].map((b) => b.textContent?.trim());
    expect(pressed).toEqual(['Write', 'Wide', 'Focus mode', 'Spellcheck']);
    expect(menu.textContent).toContain('12 words');
    (menu.querySelector('button[aria-pressed="false"]') as HTMLButtonElement).click();
    expect(preview.setMode).toHaveBeenCalledWith('preview');
    await expect.element(more).toHaveAttribute('aria-expanded', 'false');
    await more.click();
    await screen.getByRole('button', { name: 'Zen' }).click();
    expect(setZen).toHaveBeenCalledWith(true);
  });

  it('drops the Spellcheck pick under a mounting override', async () => {
    const screen = await render(EditInsertControls, props({ offersSpellcheckToggle: false }));
    await screen.getByRole('button', { name: 'More formatting' }).click();
    await expect.element(screen.getByRole('button', { name: 'Zen' })).toBeInTheDocument();
    const labels = [...screen.container.querySelectorAll('#cairn-more-formatting-menu button[aria-pressed]')].map((b) =>
      b.textContent?.trim(),
    );
    expect(labels).not.toContain('Spellcheck');
    expect(labels).toContain('Typewriter');
  });
});
