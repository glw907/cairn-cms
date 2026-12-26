// cairn-cms: a list for setup's screens, where a person marks one of a few choices. The default choice
// stands first and starts out marked, so Enter alone takes it.
import { readCells, sumWidths } from './cells.js';
import type { Key } from './keys.js';
import type { Look } from './look.js';
import { drawPointer, LABEL_WIDTH } from './rows.js';
import { MARGIN, type Row } from './text.js';

/** One choice in a list. */
export interface Choice<Value> {
  readonly value: Value;
  readonly label: string;
  readonly description?: string;
}

/** The gap a label longer than the settings' keeps before the descriptions. */
const GAP = 2;

/** Moves the mark on Up or Down. The list has ends: a key that would pass one changes nothing. */
export function moveMark(marked: number, count: number, key: Key): number {
  if (key.kind !== 'key') return marked;
  if (key.name === 'up') return Math.max(marked - 1, 0);
  if (key.name === 'down') return Math.min(marked + 1, count - 1);
  return marked;
}

/** Draws the choices, one under the other, with their descriptions in the column of the settings' values. */
export function drawChoices(choices: readonly Choice<unknown>[], marked: number, look: Look): Row[] {
  const measure = (label: string) => sumWidths(readCells(label));
  const labelWidth = Math.max(LABEL_WIDTH - 2, ...choices.map(({ label }) => measure(label) + GAP));
  return choices.map(({ label, description }, index) => {
    const isMarked = index === marked;
    const lead = isMarked ? drawPointer(look) : `${MARGIN}  `;
    const name = isMarked ? look.paint('title', label) : label;
    if (description === undefined) return { lead, text: name };
    return { lead: lead + name + ' '.repeat(labelWidth - measure(label)), text: look.paint('muted', description) };
  });
}
