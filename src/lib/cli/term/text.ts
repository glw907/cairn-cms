// cairn-cms: the rows a screen is made of, wrapped to the window's width. Wrapping here, and not in the
// terminal, keeps each wrapped line in its own column.
import { measureText, readCells, sumWidths, type Cell } from './cells.js';
import { hasBackground, trackStyles, type OpenStyles } from './styles.js';

/** The space each screen leaves at the window's left edge. */
export const MARGIN = '  ';

/** Stands for a space where a line breaks only when it has no other place to. The screen shows a space, so a copy holds one. */
export const NO_BREAK = '\u00a0';

/** A line of a screen before it's wrapped. */
export interface Row {
  /** What stands left of the text, such as a margin and a mark. A wrapped line continues to the right of it. */
  readonly lead?: string;
  /**
   * A sign one cell wide that stands in place of the lead's first cell, on every wrapped line. The lead
   * must start with a margin.
   */
  readonly mark?: string;
  /** The text. A line break in it starts a new line under the first. */
  readonly text: string;
  /**
   * The start of the text, up to where the cursor shows. The cursor must stand on a character of the text,
   * since a terminal that rewraps the line keeps it there. The row must fit on one line.
   */
  readonly beforeCursor?: string;
  /**
   * Leaves the wrapping to the terminal, so that a person can copy a long link in one piece. Only for a screen that is
   * drawn once, since the row counts as one line however many it takes.
   */
  readonly isUnbroken?: boolean;
}

/** A row with nothing on it, which sets a screen's parts apart. */
export const BLANK: Row = { text: '' };

/** Puts cells back together as text. */
export function joinCells(cells: readonly Cell[]): string {
  return cells.map((cell) => cell.text).join('');
}

/**
 * Makes each line hold its own styles: what is open at a line's end is closed there and opened again at the
 * start of the next. A link opens again with the same sequence, so its pieces keep its id.
 */
function closeLines(lines: readonly string[]): string[] {
  const open: OpenStyles = new Map();
  return lines.map((line) => {
    const opening = [...open.values()].join('');
    for (const cell of readCells(line)) trackStyles(open, cell);
    return opening + line + [...open.keys()].join('');
  });
}

/** Makes one cell of each span on a background color that fits the room, so that no line break falls inside it. */
function joinTinted(cells: readonly Cell[], room: number): Cell[] {
  const joined: Cell[] = [];
  const open: OpenStyles = new Map();
  let span: Cell[] = [];
  for (const cell of cells) {
    const wasTinted = hasBackground(open);
    trackStyles(open, cell);
    if (!wasTinted && !hasBackground(open)) {
      joined.push(cell);
      continue;
    }
    span.push(cell);
    if (hasBackground(open)) continue;
    const width = sumWidths(span);
    joined.push(...(width <= room ? [{ text: joinCells(span), width }] : span));
    span = [];
  }
  return [...joined, ...span];
}

/** Finds the last space of a line, or its last one inside a command when it has no other. */
function findBreak(cells: readonly Cell[]): number {
  const texts = cells.map(({ text }) => text);
  const space = texts.lastIndexOf(' ');
  return space === -1 ? texts.lastIndexOf(NO_BREAK) : space;
}

/** Breaks one line at its last space that fits, or inside a word that is wider than the room. */
function wrapLine(line: string, room: number): string[] {
  const lines: string[] = [];
  let current: Cell[] = [];
  for (const cell of joinTinted(readCells(line), room)) {
    const isSpace = cell.text === ' ';
    while (current.length > 0 && sumWidths(current) + cell.width > room) {
      // A space that doesn't fit is itself the break.
      const space = isSpace ? -1 : findBreak(current);
      const end = space === -1 ? current.length : space;
      lines.push(joinCells(current.slice(0, end)));
      current = current.slice(end + 1);
    }
    const isLeftOverSpace = isSpace && current.length === 0 && lines.length > 0;
    if (!isLeftOverSpace) current.push(cell);
  }
  return [...lines, joinCells(current)];
}

/**
 * Wraps a row to the window's width. No text is dropped, each line after the first starts at the text's
 * column, and each line closes the styles it opens.
 */
export function wrapRow({ lead = '', mark = '', text, isUnbroken }: Row, columns: number): string[] {
  const leadCells = readCells(lead);
  const firstLead = mark + joinCells(mark ? leadCells.slice(1) : leadCells);
  const leadWidth = measureText(firstLead);
  const nextLead = mark + ' '.repeat(leadWidth - measureText(mark));
  const room = isUnbroken ? Infinity : Math.max(1, columns - leadWidth);
  // The text's lines are closed before they're wrapped, so that a span across a line break is two whole ones.
  const lines = closeLines(text.split(/\r\n|\r|\n/)).flatMap((line) => wrapLine(line, room));
  return closeLines(lines).map((line, index) => ((index === 0 ? firstLead : nextLead) + line).replaceAll(NO_BREAK, ' '));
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
