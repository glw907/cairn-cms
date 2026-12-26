// cairn-cms: a list for setup's screens, where a person marks one of a few choices. The default choice
// stands first and starts out marked, so Enter alone takes it.
import { measureText } from './cells.js';
import type { Key } from './keys.js';
import type { Look } from './look.js';
import { drawPointer, LABEL_WIDTH, POINTER_WIDTH } from './rows.js';
import { MARGIN, wrapRow, type Row } from './text.js';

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
    const name = isMarked ? look.paint('title', label) : label;
    if (description === undefined) return { lead, text: name };
    return { lead: lead + name + ' '.repeat(labelWidth - measureText(label)), text: look.paint('muted', description) };
  });
}

/**
 * Draws the choices as lines for a narrow column, with each description under its label and a blank line
 * before the next one. Without color, only that line sets a label apart from the description above it. Each
 * line starts and ends its own color, so a caller can put something to its right.
 */
export function stackChoices(choices: readonly Choice<unknown>[], marked: number, columns: number, look: Look): string[] {
  const draw = (text: string, role: 'title' | 'muted' | undefined, lead = UNMARKED_LEAD) =>
    wrapRow({ text }, columns - UNMARKED_LEAD.length).map(
      (line, index) => (index === 0 ? lead : UNMARKED_LEAD) + (role ? look.paint(role, line) : line),
    );
  return choices.flatMap(({ label, description }, index) => [
    ...(index > 0 && description !== undefined ? [''] : []),
    ...(index === marked ? draw(label, 'title', drawPointer(look)) : draw(label, undefined)),
    ...(description === undefined ? [] : draw(description, 'muted')),
  ]);
}
