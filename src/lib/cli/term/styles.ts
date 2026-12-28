// cairn-cms: which styles and links are open at a place in a line, so that a line cut in two can close
// them at its end and open them again on the next.
import type { Cell } from './cells.js';

/** The sequences that opened what is still open, each under the sequence that closes it. */
export type OpenStyles = Map<string, string>;

const LINK = /^\x1b\]8;[^;]*;(.*?)(?:\x07|\x1b\\)$/;
const END_LINK = '\x1b]8;;\x1b\\';
const STYLE = /^\x1b\[([\d;]*)m$/;

/** The code that ends each weight and line style. Bold and dim share one. */
const STYLE_ENDS: Readonly<Record<number, number>> = { 1: 22, 2: 22, 3: 23, 4: 24, 5: 25, 6: 25, 7: 27, 8: 28, 9: 29 };
const END_WEIGHT = 22;
const END_COLOR = 39;
const END_BACKGROUND = 49;

function formatStyle(code: number | string): string {
  return `\x1b[${code}m`;
}

/** The code that ends what a code starts, or nothing when the code starts nothing. */
function findEnd(code: number): number | undefined {
  if ((code >= 30 && code <= 38) || (code >= 90 && code <= 97)) return END_COLOR;
  if ((code >= 40 && code <= 48) || (code >= 100 && code <= 107)) return END_BACKGROUND;
  return STYLE_ENDS[code];
}

/** Updates what is open for one cell. A cell that is a character changes nothing. */
export function trackStyles(open: OpenStyles, { text }: Cell): void {
  const address = LINK.exec(text)?.[1];
  if (address === '') open.delete(END_LINK);
  else if (address !== undefined) open.set(END_LINK, text);

  const codes = STYLE.exec(text)?.[1].split(';') ?? [];
  while (codes.length > 0) {
    const code = Number(codes.shift());
    if (code === 0) {
      // A reset ends every style, and no link.
      for (const end of open.keys()) if (end !== END_LINK) open.delete(end);
      continue;
    }
    const end = findEnd(code);
    if (end === undefined) {
      open.delete(formatStyle(code));
      continue;
    }
    // 38 and 48 take the color from the codes after them: `2;red;green;blue` or `5;number`.
    const color = code === 38 || code === 48 ? codes.splice(0, codes[0] === '2' ? 4 : 2) : [];
    const key = formatStyle(end);
    // Bold and dim can both be open. Any other style replaces the one it shares an end with.
    const kept = end === END_WEIGHT ? (open.get(key) ?? '') : '';
    open.set(key, kept + formatStyle([code, ...color].join(';')));
  }
}

/** Whether the text at this place stands on a background color. */
export function hasBackground(open: OpenStyles): boolean {
  return open.has(formatStyle(END_BACKGROUND));
}
