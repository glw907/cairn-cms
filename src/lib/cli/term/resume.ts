// cairn-cms: the screen that opens setup in a folder where an earlier run stopped. It says where setup goes on, and
// it asks nothing again.
import { pickFitting, type Size } from './draw.js';
import { isKey } from './keys.js';
import type { Look } from './look.js';
import type { ProgressStep } from './progress-state.js';
import { drawKeys, drawSetting, drawStage } from './rows.js';
import type { Result, Terminal } from './terminal.js';
import { BLANK, MARGIN, type Row } from './text.js';

/** What the screen says about the earlier run. */
export interface ResumeOptions {
  readonly siteName: string;
  /** Every step of the run, in order. */
  readonly steps: readonly ProgressStep[];
  /** How many of the steps finished, counted from the first. It must be fewer than all of them. */
  readonly finished: number;
}

/** Shows where setup goes on, until the person continues or stops. */
export function showResume({ look, show }: Terminal, options: ResumeOptions): Promise<Result<undefined>> {
  return show<{ readonly isOver: boolean }, undefined>({
    initial: { isOver: false },
    render: ({ isOver }, size) => drawResume(options, isOver, size, look),
    update: (state, key) => (isKey(key, 'enter') ? { state: { isOver: true }, answer: undefined } : { state }),
    stop: () => ({ isOver: true }),
  });
}

function drawResume({ siteName, steps, finished }: ResumeOptions, isOver: boolean, size: Size, look: Look): readonly Row[] {
  const next = look.paint('strong', steps[finished].label);
  const drawn = [
    ...drawStage({ title: 'Continue setting up', stage: { name: 'Build', share: finished / steps.length }, columns: size.columns }, look),
    drawSetting('Site name', siteName, look),
    BLANK,
    { lead: MARGIN, text: `Setup stopped earlier. It finished ${finished} of ${steps.length} steps.` },
  ];
  // The last drawing names no key, since none works by then.
  if (isOver) return drawn;
  return pickFitting([[...drawn, { lead: MARGIN, text: `Press Enter to continue from ${next}.` }, ...drawKeys(['Enter continue', 'Ctrl+C stop'], look)]], size);
}
