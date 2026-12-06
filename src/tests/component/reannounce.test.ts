// The shared re-announce counter behind the concept list's and the edit screen's live regions. A
// live region speaks only when its text changes, so these read the region's text across arrivals.
import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { tick } from 'svelte';
import Harness from './_ReannounceHarness.svelte';

const MESSAGE = 'This post could not be deleted. 1 entry links to it.';

function regionText(screen: { container: HTMLElement }): string {
  return screen.container.querySelector('[data-testid="region"]')?.textContent ?? '';
}

async function settle() {
  await tick();
  await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
  await tick();
}

describe('createReannounce', () => {
  it('changes the announced text when the same message arrives from a new source', async () => {
    const screen = await render(Harness, { source: { submit: 1 }, message: MESSAGE });
    await settle();
    const first = regionText(screen);
    expect(first.startsWith(MESSAGE)).toBe(true);

    await screen.rerender({ source: { submit: 2 }, message: MESSAGE });
    await settle();
    const second = regionText(screen);
    expect(second.startsWith(MESSAGE)).toBe(true);
    expect(second).not.toBe(first);
    // The difference is the zero-width mark alone, so the heard sentence is the same.
    expect(second.replace(/​/g, '')).toBe(first.replace(/​/g, ''));
  });

  it('leaves the announced text alone on the re-render its own bump causes', async () => {
    const source = { submit: 1 };
    const screen = await render(Harness, { source, message: MESSAGE });
    await settle();
    const first = regionText(screen);

    // Further frames and a rerender with the same source must not bump again: a bump that fired
    // on its own re-render would flip the text back and loop.
    await settle();
    await settle();
    expect(regionText(screen)).toBe(first);
    await screen.rerender({ source, message: MESSAGE });
    await settle();
    expect(regionText(screen)).toBe(first);
  });

  it('announces nothing when there is no message', async () => {
    const screen = await render(Harness, { source: { submit: 1 }, message: '' });
    await settle();
    expect(regionText(screen)).toBe('');

    await screen.rerender({ source: { submit: 2 }, message: '' });
    await settle();
    expect(regionText(screen)).toBe('');
  });

  it('speaks the message again on a bump with no new source', async () => {
    const screen = await render(Harness, { source: { submit: 1 }, message: MESSAGE });
    await settle();
    const first = regionText(screen);

    await screen.getByRole('button', { name: 'Bump' }).click();
    await settle();
    const second = regionText(screen);
    expect(second).not.toBe(first);
    expect(second.replace(/​/g, '')).toBe(MESSAGE);
  });
});
