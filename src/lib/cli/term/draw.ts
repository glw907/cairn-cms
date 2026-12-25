// cairn-cms: the one owner of what setup's screens write to the terminal. A screen draws inline, below
// whatever the terminal already shows, and each drawing replaces the last in place. The cursor rests on
// the last line drawn, so the way back to the first is the rows above that one. When the window's width
// changes, the terminal rewraps the lines on screen, and those rows are counted at the new width.
import type { WriteStream } from 'node:tty';
import { countRewrappedRows, wrapRow, type Row } from './text.js';

const HIDE_CURSOR = '\x1b[?25l';
const SHOW_CURSOR = '\x1b[?25h';
/** Asks the terminal to mark where a paste starts and ends, so its text isn't read as key presses. */
const MARK_PASTES = '\x1b[?2004h';
const STOP_MARKING_PASTES = '\x1b[?2004l';
const ERASE_BELOW = '\x1b[J';

/** Draws one screen on an output. */
export interface Painter {
  /** Hides the cursor, before the first drawing. */
  begin(): void;
  /** Draws the rows in place of the last ones drawn. */
  paint(rows: readonly Row[]): void;
  /** Leaves the last drawing in the scrollback, and shows the cursor on the line below it. */
  end(): void;
}

/** Starts a drawing at the cursor's line, which must be empty. */
export function createPainter(output: WriteStream): Painter {
  let drawn: readonly string[] = [];

  return {
    begin() {
      output.write(HIDE_CURSOR + MARK_PASTES);
    },
    paint(rows) {
      const { columns } = readSize(output);
      const lines = rows.flatMap((row) => wrapRow(row, columns));
      const above = drawn.slice(0, -1).reduce((sum, line) => sum + countRewrappedRows(line, columns), 0);
      const moveUp = above > 0 ? `\x1b[${above}A` : '';
      // The return at the end puts the cursor in the first column, which a rewrap leaves on its row.
      output.write(`${moveUp}\r${ERASE_BELOW}${lines.join('\r\n')}\r`);
      drawn = lines;
    },
    end() {
      output.write(`${drawn.length > 0 ? '\r\n' : ''}${STOP_MARKING_PASTES}${SHOW_CURSOR}`);
    },
  };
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
