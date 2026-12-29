// cairn-cms: a screen that is drawn once, takes no key, and stays in the scrollback.
import type { Size } from './draw.js';
import type { Result, Terminal } from './terminal.js';
import type { Row } from './text.js';

/** Draws a page once and finishes. The page may be taller than the window. */
export function showOnce({ show }: Terminal, draw: (size: Size) => Row[]): Promise<Result<undefined>> {
  // Only a last drawing may be taller than the window, so nothing is drawn before it.
  return show<{ readonly isLast: boolean }, undefined>({
    initial: { isLast: false },
    render: ({ isLast }, size) => (isLast ? draw(size) : []),
    update: (state) => ({ state }),
    // Ctrl+C typed before the drawing must not lose the page.
    stop: () => ({ isLast: true }),
    start: async (move) => move(() => ({ state: { isLast: true }, answer: undefined })),
  });
}
