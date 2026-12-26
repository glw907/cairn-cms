// cairn-cms: the rows a screen is made of, wrapped to the window's width. Wrapping here, and not in the
// terminal, keeps each wrapped line in its own column.
import { readCells, sumWidths, type Cell } from './cells.js';

/** The space each screen leaves at the window's left edge. */
export const MARGIN = '  ';

/** A line of a screen before it's wrapped. */
export interface Row {
  /** What stands left of the text, such as a margin and a mark. A wrapped line continues to the right of it. */
  readonly lead?: string;
  /** The text. A line break in it starts a new line under the first. */
  readonly text: string;
  /**
   * The start of the text, up to where the cursor shows. The cursor must stand on a character of the text,
   * since a terminal that rewraps the line keeps it there. The row must fit on one line.
   */
  readonly beforeCursor?: string;
}

/** A row with nothing on it, which sets a screen's parts apart. */
export const BLANK: Row = { text: '' };

/** Puts cells back together as text. */
export function joinCells(cells: readonly Cell[]): string {
  return cells.map((cell) => cell.text).join('');
}

/** Breaks one line at its last space that fits, or inside a word that is wider than the room. */
function wrapLine(line: string, room: number): string[] {
  const lines: string[] = [];
  let current: Cell[] = [];
  for (const cell of readCells(line)) {
    const isSpace = cell.text === ' ';
    while (current.length > 0 && sumWidths(current) + cell.width > room) {
      // A space that doesn't fit is itself the break.
      const space = isSpace ? -1 : current.map(({ text }) => text).lastIndexOf(' ');
      const end = space === -1 ? current.length : space;
      lines.push(joinCells(current.slice(0, end)));
      current = current.slice(end + 1);
    }
    const isLeftOverSpace = isSpace && current.length === 0 && lines.length > 0;
    if (!isLeftOverSpace) current.push(cell);
  }
  return [...lines, joinCells(current)];
}

/** Wraps a row to the window's width. No text is dropped, and each line after the first starts at the text's column. */
export function wrapRow({ lead = '', text }: Row, columns: number): string[] {
  const leadCells = readCells(lead);
  const leadWidth = sumWidths(leadCells);
  const room = Math.max(1, columns - leadWidth);
  return text
    .split(/\r\n|\r|\n/)
    .flatMap((line) => wrapLine(line, room))
    .map((line, index) => (index === 0 ? joinCells(leadCells) : ' '.repeat(leadWidth)) + line);
}

/** The lines rows take on screen. */
export function countLines(rows: readonly Row[], columns: number): number {
  return rows.reduce((sum, row) => sum + wrapRow(row, columns).length, 0);
}

/**
 * Wraps a text with no colors to a width, and cuts it at a number of lines. A text that was cut ends in
 * the ellipsis.
 */
export function clipText(
  text: string,
  { columns, lines, ellipsis }: { readonly columns: number; readonly lines: number; readonly ellipsis: string },
): string {
  const wrapped = wrapRow({ text }, columns);
  if (wrapped.length <= lines) return wrapped.join('\n');
  const last = readCells(wrapped[lines - 1]);
  while (sumWidths(last) + ellipsis.length > columns) last.pop();
  return [...wrapped.slice(0, lines - 1), joinCells(last).trimEnd() + ellipsis].join('\n');
}

/**
 * The rows a line already on screen takes after the window's width changes. A terminal moves a
 * two-cell character whole to the next row, so this can be more than the width divided by the columns.
 */
export function countRewrappedRows(line: string, columns: number): number {
  let rows = 1;
  let column = 0;
  for (const { width } of readCells(line)) {
    if (column + width > columns) {
      rows += 1;
      column = 0;
    }
    column += width;
  }
  return rows;
}
