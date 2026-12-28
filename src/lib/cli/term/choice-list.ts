// cairn-cms: a list for setup's screens, where a person marks one of a few choices. The default choice
// stands first and starts out marked, so Enter alone takes it.
import { measureText } from './cells.js';
import type { InputRoom } from './draw.js';
import type { Key } from './keys.js';
import type { Look } from './look.js';
import { drawPointer, formatCount, LABEL_WIDTH, POINTER_WIDTH } from './rows.js';
import { BLANK, countLines, MARGIN, type Row } from './text.js';

/** One choice in a list. */
export interface Choice<Value> {
  readonly value: Value;
  readonly label: string;
  readonly description?: string;
}

/** The gap a label longer than the settings' keeps before the descriptions. */
const GAP = 2;

/** The fewest choices a long list shows, unless the screen has nothing else to give up. */
const LEAST_CHOICES = 5;

/** Stands before a line that isn't marked, in place of the pointer. */
export const UNMARKED_LEAD = MARGIN + ' '.repeat(POINTER_WIDTH);

/** Moves the mark on Up or Down. The list has ends: a key that would pass one changes nothing. */
export function moveMark(marked: number, count: number, key: Key): number {
  if (key.kind !== 'key') return marked;
  if (key.name === 'up') return Math.max(marked - 1, 0);
  if (key.name === 'down') return Math.min(marked + 1, count - 1);
  return marked;
}

/** Draws each choice on a line, with its description in the column of the settings' values. A long list scrolls. */
export function drawChoices(choices: readonly Choice<unknown>[], marked: number, room: InputRoom, look: Look): Row[] {
  const labelWidth = Math.max(LABEL_WIDTH - POINTER_WIDTH, ...choices.map(({ label }) => measureText(label) + GAP));
  const blocks = choices.map(({ label, description }, index) => {
    const { lead, name, about } = paintChoice(label, description, index === marked, look);
    if (about === undefined) return [{ lead, text: name }];
    return [{ lead: lead + name + ' '.repeat(labelWidth - measureText(label)), text: about }];
  });
  return scrollChoices(blocks, marked, { ...room, hasGaps: hasWrapped(blocks, room.columns) }, look);
}

/**
 * Draws the choices for a narrow column, with each description under its label. `isDense` leaves out the blank
 * lines between them. A long list scrolls.
 */
export function stackChoices(
  choices: readonly Choice<unknown>[],
  marked: number,
  { isDense = false, ...room }: InputRoom & { readonly isDense?: boolean },
  look: Look,
): Row[] {
  const blocks = choices.map(({ label, description }, index) => {
    const { lead, name, about } = paintChoice(label, description, index === marked, look);
    return [{ lead, text: name }, ...(about === undefined ? [] : [{ lead: UNMARKED_LEAD, text: about }])];
  });
  return scrollChoices(blocks, marked, { ...room, hasGaps: !isDense && hasWrapped(blocks, room.columns) }, look);
}

/** Paints a choice's label and description. The marked one has the pointer, and its description isn't muted. */
function paintChoice(label: string, description: string | undefined, isMarked: boolean, look: Look) {
  if (isMarked) return { lead: drawPointer(look), name: look.paint('heading', label), about: description };
  return { lead: UNMARKED_LEAD, name: label, about: description && look.paint('muted', description) };
}

/** Whether a choice takes more than one line. A blank line then parts the choices, so that each still reads as one. */
function hasWrapped(blocks: readonly (readonly Row[])[], columns: number): boolean {
  return blocks.some((block) => countLines(block, columns) > 1);
}

/**
 * Leaves out the choices farthest from the marked one until the rest fit, and says how many are above and below.
 * It keeps {@link LEAST_CHOICES}, so the list can still be too tall.
 */
function scrollChoices(
  blocks: readonly (readonly Row[])[],
  marked: number,
  { columns, rows, isLastTry, hasGaps }: InputRoom & { readonly hasGaps: boolean },
  look: Look,
): Row[] {
  let from = 0;
  let to = blocks.length;
  const drawCount = (count: number, side: 'above' | 'below'): Row[] =>
    count > 0 ? [{ lead: UNMARKED_LEAD, text: look.paint('muted', formatCount(count, side, look)) }] : [];
  const draw = () => [
    ...drawCount(from, 'above'),
    ...blocks.slice(from, to).flatMap((block, index) => (hasGaps && index > 0 ? [BLANK, ...block] : block)),
    ...drawCount(blocks.length - to, 'below'),
  ];
  const least = isLastTry ? 1 : LEAST_CHOICES;
  while (to - from > least && countLines(draw(), columns) > rows) {
    if (marked - from >= to - 1 - marked) from += 1;
    else to -= 1;
  }
  return draw();
}
