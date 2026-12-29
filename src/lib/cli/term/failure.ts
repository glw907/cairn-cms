// cairn-cms: the screen for a failure outside the Progress screen, such as a sign-in that Cloudflare refused.
// It takes no key and stays in the scrollback.
import { stripVTControlCharacters } from 'node:util';
import { drawFailure } from './progress.js';
import type { StepFailure } from './progress-state.js';
import { drawStage } from './rows.js';
import type { Result, Terminal } from './terminal.js';
import { MARGIN, type Row } from './text.js';

/** Shows why setup ended before it built anything, and finishes at once. */
export function showFailure({ look, show }: Terminal, failure: StepFailure): Promise<Result<undefined>> {
  const draw = (columns: number): Row[] => [
    ...drawStage({ title: "Setup didn't finish", columns }, look),
    // The output is another program's, and may hold colors.
    ...(failure.detail ? [{ lead: MARGIN, text: look.paint('muted', stripVTControlCharacters(failure.detail)) }] : []),
    ...drawFailure(failure, look),
  ];
  // The text may be taller than the window, which only a last drawing may be.
  return show<{ readonly isLast: boolean }, undefined>({
    initial: { isLast: false },
    render: ({ isLast }, { columns }) => (isLast ? draw(columns) : []),
    update: (state) => ({ state }),
    stop: () => ({ isLast: true }),
    start: async (move) => move(() => ({ state: { isLast: true }, answer: undefined })),
  });
}
