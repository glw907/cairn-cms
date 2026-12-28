// cairn-cms: the one owner of what setup's screens write to the terminal. A screen draws inline, below
// whatever the terminal already shows, and each drawing replaces the last in place. The cursor rests in
// the text field, or on the last line of a drawing with no field, so the way back to the first line is
// the rows above it. When the window's width changes, the terminal rewraps the lines on screen, and
// those rows are counted at the new width.
import type { WriteStream } from 'node:tty';
import { isDeepStrictEqual } from 'node:util';
import { measureText } from './cells.js';
import { BLANK, countLines, countRewrappedRows, MARGIN, wrapRow, type Row } from './text.js';

const HIDE_CURSOR = '\x1b[?25l';
const SHOW_CURSOR = '\x1b[?25h';
/** Asks the terminal to mark where a paste starts and ends, so its text isn't read as key presses. */
const MARK_PASTES = '\x1b[?2004h';
const STOP_MARKING_PASTES = '\x1b[?2004l';
const ERASE_BELOW = '\x1b[J';

/** The lines on screen, and where the cursor rests among them. */
interface Drawing {
  readonly lines: readonly string[];
  readonly cursorLine: number;
  /** What the cursor's line holds left of the cursor. A drawing with no field has none, and hides the cursor. */
  readonly beforeCursor?: string;
}

/** Draws one screen on an output. */
export interface Painter {
  /**
   * Draws the rows in place of the last ones drawn. A drawing that would change nothing writes nothing, so a clock
   * doesn't clear the link a person is selecting.
   */
  paint(rows: readonly Row[]): void;
  /** Leaves the last drawing in the scrollback, and shows the cursor on the line below it. */
  end(): void;
}

/** Hides the cursor and starts a drawing at its line, which must be empty. A caller must call `end`. */
export function createPainter(output: WriteStream): Painter {
  let drawn: Drawing = layOut([], 1);
  let drawnSize: Size | undefined;
  output.write(HIDE_CURSOR + MARK_PASTES);

  return {
    paint(rows) {
      const size = readSize(output);
      const next = layOut(rows, findRoom(size).columns);
      if (isDeepStrictEqual([next, size], [drawn, drawnSize])) return;
      const hide = drawn.beforeCursor === undefined ? '' : HIDE_CURSOR;
      // The return at the end puts the cursor in the first column, which a rewrap leaves on its row.
      const lines = `\r${ERASE_BELOW}${next.lines.join('\r\n')}\r`;
      output.write(hide + move(countRowsAbove(drawn, size.columns), 'A') + lines + placeCursor(next));
      drawn = next;
      drawnSize = size;
    },
    end() {
      const toLastLine = move(drawn.lines.length - 1 - drawn.cursorLine, 'B');
      output.write(`${toLastLine}${drawn.lines.length > 0 ? '\r\n' : ''}${STOP_MARKING_PASTES}${SHOW_CURSOR}`);
    },
  };
}

/** Moves the cursor up (`A`), down (`B`), or right (`C`). A terminal reads a move by zero as a move by one. */
function move(count: number, direction: 'A' | 'B' | 'C'): string {
  return count > 0 ? `\x1b[${count}${direction}` : '';
}

/** Wraps the rows, and finds the cursor's place among the lines. */
function layOut(rows: readonly Row[], columns: number): Drawing {
  const wrapped = rows.map((row) => wrapRow(row, columns));
  const lines = wrapped.flat();
  const field = rows.findIndex(({ beforeCursor }) => beforeCursor !== undefined);
  if (field === -1) return { lines, cursorLine: Math.max(lines.length - 1, 0) };
  const { lead = '', beforeCursor } = rows[field];
  return { lines, cursorLine: wrapped.slice(0, field).flat().length, beforeCursor: `${lead}${beforeCursor}` };
}

/** Goes from the start of the last line to the cursor's place, and shows the cursor there. */
function placeCursor({ lines, cursorLine, beforeCursor }: Drawing): string {
  if (beforeCursor === undefined) return '';
  return move(lines.length - 1 - cursorLine, 'A') + move(measureText(beforeCursor), 'C') + SHOW_CURSOR;
}

/** The rows on screen above the cursor's, at the window's width now. */
function countRowsAbove({ lines, cursorLine, beforeCursor = '' }: Drawing, columns: number): number {
  const above = lines.slice(0, cursorLine).reduce((sum, line) => sum + countRewrappedRows(line, columns), 0);
  // The space stands for the character under the cursor, which can be the first on its row.
  return above + countRewrappedRows(`${beforeCursor} `, columns) - 1;
}

/** The window's size in cells. */
export interface Size {
  readonly columns: number;
  readonly rows: number;
}

/** Reads the window's size. Some terminals report zero until they're laid out, which reads as 80 by 24. */
export function readSize(output: WriteStream): Size {
  return { columns: output.columns || 80, rows: output.rows || 24 };
}

/** The room for a field or a list, with the rest of its screen already counted. */
export interface InputRoom extends Size {
  /** True once the screen has nothing else to give up. A list may then drop its sample, or show fewer choices. */
  readonly isLastTry?: boolean;
}

/** The part of a window a screen draws in, which leaves a margin at the right edge like the one at the left. */
export function findRoom({ columns, rows }: Size): Size {
  return { columns: Math.max(1, columns - MARGIN.length), rows };
}

/**
 * Takes the first drawing that fits the room, or the last one when none does. A drawing after the first has less in it,
 * so the blank line above the title goes before anything else: only the first drawing can keep it.
 */
export function pickFitting(drawings: readonly (readonly Row[])[], { columns, rows }: Size): readonly Row[] {
  const tight = drawings.map((drawing) => (drawing[0] === BLANK ? drawing.slice(1) : drawing));
  return [drawings[0], ...tight].find((drawing) => countLines(drawing, columns) <= rows) ?? tight[tight.length - 1];
}

/** The rows above and below a field or a list. */
export interface Frame {
  readonly before: readonly Row[];
  readonly after: readonly Row[];
}

/**
 * Draws a field or a list in the first frame that leaves it enough room, or in the last one when none does. The frames
 * go from the fullest to the emptiest. The blank line above the title goes first, as in {@link pickFitting}. Each
 * drawing waits for the ones before it to fail, since a long list is slow to measure.
 */
export function fitInput(frames: readonly Frame[], { columns, rows }: Size, drawInput: (room: InputRoom) => readonly Row[]): readonly Row[] {
  const tight = frames.map(({ before, after }) => ({ before: before[0] === BLANK ? before.slice(1) : before, after }));
  const tries = [frames[0], ...tight];
  let drawn: readonly Row[] = [];
  for (const [index, { before, after }] of tries.entries()) {
    const left = rows - countLines([...before, ...after], columns);
    drawn = [...before, ...drawInput({ columns, rows: left, isLastTry: index === tries.length - 1 }), ...after];
    if (countLines(drawn, columns) <= rows) break;
  }
  return drawn;
}
