// cairn-cms: a list for setup's screens, where a person marks one of a few choices. The default choice
// stands first and starts out marked, so Enter alone takes it.
import { measureText } from './cells.js';
import type { Key } from './keys.js';
import type { Look } from './look.js';
import { drawPointer, LABEL_WIDTH, POINTER_WIDTH } from './rows.js';
import { BLANK, countLines, MARGIN, wrapRow, type Row } from './text.js';

/** One choice in a list. */
export interface Choice<Value> {
  readonly value: Value;
  readonly label: string;
  readonly description?: string;
}

/** The gap a label longer than the settings' keeps before the descriptions. */
const GAP = 2;

/** Stands before a line that isn't marked, in place of the pointer. */
export const UNMARKED_LEAD = MARGIN + ' '.repeat(POINTER_WIDTH);

/** Moves the mark on Up or Down. The list has ends: a key that would pass one changes nothing. */
export function moveMark(marked: number, count: number, key: Key): number {
  if (key.kind !== 'key') return marked;
  if (key.name === 'up') return Math.max(marked - 1, 0);
  if (key.name === 'down') return Math.min(marked + 1, count - 1);
  return marked;
}

/** Draws the choices, one under the other, with their descriptions in the column of the settings' values. */
export function drawChoices(choices: readonly Choice<unknown>[], marked: number, look: Look): Row[] {
  const labelWidth = Math.max(LABEL_WIDTH - POINTER_WIDTH, ...choices.map(({ label }) => measureText(label) + GAP));
  return choices.map(({ label, description }, index) => {
    const isMarked = index === marked;
    const lead = isMarked ? drawPointer(look) : UNMARKED_LEAD;
    const name = isMarked ? look.paint('heading', label) : label;
    if (description === undefined) return { lead, text: name };
    return { lead: lead + name + ' '.repeat(labelWidth - measureText(label)), text: look.paint('muted', description) };
  });
}

/** Puts a blank line between the choices when one of them wraps, so that each still reads as one. */
export function spaceChoices(choices: readonly Row[], columns: number): Row[] {
  if (countLines(choices, columns) === choices.length) return [...choices];
  return choices.flatMap((choice, index) => (index > 0 ? [BLANK, choice] : [choice]));
}

/**
 * Draws the choices as lines for a narrow column, with each description under its label. When a choice takes
 * more than one line, a blank line stands before the next one: without color, nothing else sets them apart.
 * Each line starts and ends its own color, so a caller can put something to its right.
 */
export function stackChoices(choices: readonly Choice<unknown>[], marked: number, columns: number, look: Look): string[] {
  const draw = (text: string, role: 'heading' | 'muted' | undefined, lead = UNMARKED_LEAD) =>
    wrapRow({ text }, columns - UNMARKED_LEAD.length).map(
      (line, index) => (index === 0 ? lead : UNMARKED_LEAD) + (role ? look.paint(role, line) : line),
    );
  const blocks = choices.map(({ label, description }, index) => [
    ...(index === marked ? draw(label, 'heading', drawPointer(look)) : draw(label, undefined)),
    ...(description === undefined ? [] : draw(description, 'muted')),
  ]);
  const hasGaps = blocks.some((lines) => lines.length > 1);
  return blocks.flatMap((lines, index) => (hasGaps && index > 0 ? ['', ...lines] : lines));
}
