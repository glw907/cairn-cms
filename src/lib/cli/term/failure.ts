// cairn-cms: the screen for a failure outside the Progress screen, such as a sign-in that Cloudflare refused.
// It takes no key and stays in the scrollback.
import { stripVTControlCharacters } from 'node:util';
import { showOnce } from './once.js';
import { drawFailure } from './progress.js';
import type { StepFailure } from './progress-state.js';
import { drawStage } from './rows.js';
import type { Result, Terminal } from './terminal.js';
import { MARGIN, type Row } from './text.js';

/** Shows why setup ended before it built anything, and finishes at once. */
export function showFailure(terminal: Terminal, failure: StepFailure): Promise<Result<undefined>> {
  const { look } = terminal;
  const draw = (columns: number): Row[] => [
    ...drawStage({ title: "Setup didn't finish", columns }, look),
    // The output is another program's, and may hold colors.
    ...(failure.detail ? [{ lead: MARGIN, text: look.paint('muted', stripVTControlCharacters(failure.detail)) }] : []),
    ...drawFailure(failure, look),
  ];
  return showOnce(terminal, ({ columns }) => draw(columns));
}
