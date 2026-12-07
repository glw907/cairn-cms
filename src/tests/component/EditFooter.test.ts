import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ComponentProps } from 'svelte';
import EditFooter from '../../lib/admin/EditFooter.svelte';

// The editor card's footer in isolation: the two counts, the posture pair, and the writing-mode
// toggles, each pressed state carrying its check glyph beside the tint.

type Props = ComponentProps<typeof EditFooter>;

function prefs(over: Partial<Props['prefs']> = {}) {
  return {
    surface: 'prose' as Props['prefs']['surface'],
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
    wordLabel: '12 words',
    diagnosticsCounts: { spelling: 0, style: 0 },
    prefs: prefs(),
    spellcheck: true,
    offersSpellcheckToggle: true,
    setZen: vi.fn(),
    ...over,
  };
}

const issueCount = (container: HTMLElement) =>
  container.querySelector('[data-testid="cairn-issue-count"]')?.textContent;

describe('EditFooter', () => {
  it('shows the word count and words the issue count', async () => {
    const none = await render(EditFooter, props());
    expect(none.container.textContent).toContain('12 words');
    expect(issueCount(none.container)).toBe('Nothing to review');
    none.unmount();
    const one = await render(EditFooter, props({ diagnosticsCounts: { spelling: 1, style: 0 } }));
    expect(issueCount(one.container)).toBe('1 to review');
    one.unmount();
    const several = await render(EditFooter, props({ diagnosticsCounts: { spelling: 2, style: 3 } }));
    expect(issueCount(several.container)).toBe('5 to review');
  });

  it('draws one check glyph per pressed control', async () => {
    const screen = await render(
      EditFooter,
      props({ prefs: prefs({ surface: 'markup', focusMode: true }), spellcheck: true }),
    );
    const pressed = screen.container.querySelectorAll('button[aria-pressed="true"]');
    expect([...pressed].map((b) => b.textContent?.trim())).toEqual(['Wide', 'Focus mode', 'Spellcheck']);
    for (const button of pressed) expect(button.querySelectorAll('svg')).toHaveLength(1);
    const unpressed = screen.container.querySelectorAll('button[aria-pressed="false"]');
    for (const button of unpressed) expect(button.querySelector('svg')).toBeNull();
  });

  it('sets the posture and flips each mode through its callback', async () => {
    const p = prefs();
    const setZen = vi.fn();
    const screen = await render(EditFooter, props({ prefs: p, setZen }));
    await screen.getByRole('button', { name: 'Wide' }).click();
    expect(p.setSurface).toHaveBeenCalledWith('markup');
    await screen.getByRole('button', { name: 'Focus mode' }).click();
    expect(p.setFocusMode).toHaveBeenCalledWith(true);
    await screen.getByRole('button', { name: 'Typewriter' }).click();
    expect(p.setTypewriter).toHaveBeenCalledWith(true);
    await screen.getByRole('button', { name: 'Spellcheck' }).click();
    expect(p.setSpellcheck).toHaveBeenCalledWith(false);
    await screen.getByRole('button', { name: 'Zen' }).click();
    expect(setZen).toHaveBeenCalledWith(true);
  });

  it('drops the Spellcheck toggle under a mounting context override', async () => {
    const screen = await render(EditFooter, props({ offersSpellcheckToggle: false }));
    await expect.element(screen.getByRole('button', { name: 'Spellcheck' })).not.toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: 'Typewriter' })).toBeInTheDocument();
  });
});
