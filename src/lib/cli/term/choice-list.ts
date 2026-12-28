// cairn-cms: a list for setup's screens, where a person marks one of a few choices. The default choice
// stands first and starts out marked, so Enter alone takes it.
import { measureText } from './cells.js';
import type { InputRoom, Size } from './draw.js';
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
  return scrollChoices(blocks, marked, room, look);
}

/** The room for a list. A dense one has no blank lines between its choices. */
interface ListRoom extends InputRoom {
  readonly isDense?: boolean;
}

/** Draws the choices for a narrow column, with each description under its label. A long list scrolls. */
export function stackChoices(choices: readonly Choice<unknown>[], marked: number, room: ListRoom, look: Look): Row[] {
  const blocks = choices.map(({ label, description }, index) => {
    const { lead, name, about } = paintChoice(label, description, index === marked, look);
    return [{ lead, text: name }, ...(about === undefined ? [] : [{ lead: UNMARKED_LEAD, text: about }])];
  });
  return scrollChoices(blocks, marked, room, look);
}

/** Paints a choice's label and description. The marked one has the pointer, and its description isn't muted. */
function paintChoice(label: string, description: string | undefined, isMarked: boolean, look: Look) {
  if (isMarked) return { lead: drawPointer(look), name: look.paint('heading', label), about: description };
  return { lead: UNMARKED_LEAD, name: label, about: description && look.paint('muted', description) };
}

/** Draws the line that stands for the rows a short window leaves out on one side. */
export function drawCount(count: number, side: 'above' | 'below', look: Look): Row {
  return { lead: UNMARKED_LEAD, text: look.paint('muted', formatCount(count, side, look)) };
}

/**
 * Leaves out the choices farthest from the marked one until the rest fit, and says how many are above and below.
 * It keeps {@link LEAST_CHOICES}, or only the marked one on the last try, so the list can still be too tall.
 */
function scrollChoices(
  blocks: readonly (readonly Row[])[],
  marked: number,
  { columns, rows, isLastTry, isDense }: ListRoom,
  look: Look,
): Row[] {
  // A blank line parts the choices once one of them takes more than one line, so that each still reads as one.
  const hasGaps = !isDense && blocks.some((block) => countLines(block, columns) > 1);
  const countChoices = (count: number, side: 'above' | 'below') => (count > 0 ? [drawCount(count, side, look)] : []);
  const draw = (from: number, to: number) => [
    ...countChoices(from, 'above'),
    ...blocks.slice(from, to).flatMap((block, index) => (hasGaps && index > 0 ? [BLANK, ...block] : block)),
    ...countChoices(blocks.length - to, 'below'),
  ];
  return foldAround({ count: blocks.length, kept: marked, least: isLastTry ? 1 : LEAST_CHOICES }, { columns, rows }, draw);
}

/** A list to fold: how many items it has, the one that stays in view, and the fewest it shows. */
interface Fold {
  readonly count: number;
  readonly kept: number;
  readonly least: number;
}

/**
 * Draws a list with the items farthest from the kept one left out, one at a time, until it fits the room or shows
 * its fewest. `draw` gets the first item to show and the one after the last, and draws the counts of the rest.
 */
export function foldAround({ count, kept, least }: Fold, { columns, rows }: Size, draw: (from: number, to: number) => Row[]): Row[] {
  let from = 0;
  let to = count;
  let drawn = draw(from, to);
  while (to - from > least && countLines(drawn, columns) > rows) {
    if (kept - from >= to - 1 - kept) from += 1;
    else to -= 1;
    drawn = draw(from, to);
  }
  return drawn;
}
