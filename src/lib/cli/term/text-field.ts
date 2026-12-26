// cairn-cms: a one-line text field for setup's screens. A terminal sends some characters in parts: an
// emoji and its variation selector arrive as two keys. So the field holds its value as one string, and
// splits it into characters again on every change.
import { readCells, type Cell } from './cells.js';
import type { Key } from './keys.js';
import type { Row } from './text.js';

/** A field's value and the place in it where typing goes. */
export interface TextField {
  readonly value: string;
  /** An offset into the value, always between two characters as a reader sees them. */
  readonly cursor: number;
}

/** What one line can't hold: line breaks, and every other control character. */
const NOT_ON_A_LINE = /[\p{Cc}\p{Zl}\p{Zp}]/gu;

/** Makes a field with the cursor after its value. */
export function createTextField(value = ''): TextField {
  return { value, cursor: value.length };
}

/** Changes a field on a key. A key that means nothing to a field changes nothing. */
export function updateTextField(field: TextField, key: Key): TextField {
  const { value, cursor } = field;
  const before = value.slice(0, cursor);
  const after = value.slice(cursor);
  if (key.kind === 'text') {
    const added = key.text.replace(NOT_ON_A_LINE, '');
    return placeCursor(before + added + after, cursor + added.length);
  }
  const previous = cursor - (readCells(before).at(-1)?.text.length ?? 0);
  const next = cursor + (readCells(after).at(0)?.text.length ?? 0);
  switch (key.name) {
    case 'left':
      return { value, cursor: previous };
    case 'right':
      return { value, cursor: next };
    case 'home':
      return { value, cursor: 0 };
    case 'end':
      return { value, cursor: value.length };
    case 'backspace':
      return placeCursor(value.slice(0, previous) + after, previous);
    case 'delete':
      return placeCursor(before + value.slice(next), cursor);
    default:
      return field;
  }
}

/** Puts the cursor at an offset, or after the character the offset falls inside: a change can join two into one. */
function placeCursor(value: string, offset: number): TextField {
  let cursor = 0;
  for (const { text } of readCells(value)) {
    if (cursor >= offset) break;
    cursor += text.length;
  }
  return { value, cursor };
}

/** Draws the part of the value around the cursor that fits a width, with room for the cursor after it. */
export function drawTextField({ value, cursor }: TextField, columns: number): Pick<Row, 'text' | 'beforeCursor'> {
  const before = readCells(value.slice(0, cursor));
  const after = readCells(value.slice(cursor));
  const read = (cells: readonly Cell[]) => cells.map(({ text }) => text).join('');

  let room = columns - 1;
  let from = before.length;
  while (from > 0 && before[from - 1].width <= room) {
    from -= 1;
    room -= before[from].width;
  }
  let to = 0;
  while (to < after.length && after[to].width <= room) {
    room -= after[to].width;
    to += 1;
  }
  const beforeCursor = read(before.slice(from));
  return { text: `${beforeCursor}${read(after.slice(0, to))} `, beforeCursor };
}
