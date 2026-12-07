import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ComponentProps } from 'svelte';
import EditActionBar from '../../lib/admin/EditActionBar.svelte';

// The bottom action bar and the zen chip in isolation: which one shows, which one a reader can
// reach, and the chip staying mounted through its exit fade.

type Props = ComponentProps<typeof EditActionBar>;

function submit(over: Partial<Props['submit']> = {}): Props['submit'] {
  return {
    dirty: false,
    saveBlocked: false,
    busy: false,
    saving: false,
    publishing: false,
    publishActionable: true,
    publishFormAction: '?/publish',
    publishGuardReason: undefined,
    publishGuardName: undefined,
    onPublishClick: () => {},
    ...over,
  };
}

function props(over: Partial<Props> = {}): Props {
  return { submit: submit(), narrow: true, zen: false, onexitzen: vi.fn(), ...over };
}

const bar = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('[data-testid="cairn-edit-actionbar"]');
const chip = (container: HTMLElement) => container.querySelector<HTMLElement>('.cairn-zen-chip');

describe('EditActionBar', () => {
  it('renders the bar below sm, reachable, with Save and Publish', async () => {
    const screen = await render(EditActionBar, props());
    expect(bar(screen.container)!.inert).toBe(false);
    await expect.element(screen.getByRole('button', { name: 'Publish' })).toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    expect(chip(screen.container)).toBeNull();
  });

  it('keeps the bar inert at sm and up, so only the band pair is reachable', async () => {
    const screen = await render(EditActionBar, props({ narrow: false }));
    expect(bar(screen.container)!.inert).toBe(true);
    await expect.element(screen.getByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });

  it('shows the spinner wording while a save runs', async () => {
    const screen = await render(EditActionBar, props({ submit: submit({ busy: true, saving: true }) }));
    expect(bar(screen.container)!.textContent).toContain('Saving…');
  });

  it('swaps the bar for the chip under zen, with the save state and the way out', async () => {
    const onexitzen = vi.fn();
    const screen = await render(EditActionBar, props({ zen: true, onexitzen, submit: submit({ dirty: true }) }));
    expect(bar(screen.container)).toBeNull();
    expect(chip(screen.container)!.textContent).toContain('Unsaved changes');
    await screen.getByRole('button', { name: /Exit zen/ }).click();
    expect(onexitzen).toHaveBeenCalledOnce();
  });

  it('keeps the chip mounted and inert through its exit fade, then unmounts it', async () => {
    const screen = await render(EditActionBar, props({ zen: true }));
    expect(chip(screen.container)!.textContent).toContain('Saved');
    await screen.rerender(props({ zen: false }));
    const leaving = chip(screen.container);
    expect(leaving).not.toBeNull();
    expect(leaving!.inert).toBe(true);
    await expect.poll(() => chip(screen.container)).toBeNull();
  });
});
