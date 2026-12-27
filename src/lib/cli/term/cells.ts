// cairn-cms: how much room text takes in a terminal. A terminal draws in cells: most characters take
// one, a CJK letter or an emoji takes two, and a color or link sequence takes none. A string's length
// counts none of that, so everything that wraps a line or finds the cursor measures here.

/** One character as a reader sees it, or one color or link sequence, which takes no cells. */
export interface Cell {
  readonly text: string;
  readonly width: number;
}

/**
 * A color or style, or the start or end of a link (OSC 8), whose address the terminal never shows. A link's
 * sequence ends in `ESC \` or in BEL.
 */
const SEQUENCE = /(\x1b\[[\d;]*m|\x1b\]8;[^;\x07\x1b]*;[^\x07\x1b]*(?:\x07|\x1b\\))/;

const characters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/**
 * Letters that take two cells, from the East Asian Width property (Unicode Annex 11), which no regular
 * expression in JavaScript can name.
 */
const WIDE_LETTER =
  /^[\u1100-\u115f\u2329\u232a\u2e80-\u303e\u3041-\u3247\u3250-\ua4c6\ua960-\ua97c\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe19\ufe30-\ufe6b\uff01-\uff60\uffe0-\uffe6\u{17000}-\u{18d08}\u{1b000}-\u{1b2fb}\u{1f200}-\u{1f251}\u{20000}-\u{3fffd}]/u;

/** An emoji the terminal draws in color, by itself or because a variation selector asks for it. */
const EMOJI = /^(?:\p{Emoji_Presentation}|\p{Emoji}\ufe0f)/u;

/** A mark or joiner with no letter to sit on. */
const NO_WIDTH = /^[\p{Mark}\p{Default_Ignorable_Code_Point}]+$/u;

function characterWidth(character: string): number {
  if (NO_WIDTH.test(character)) return 0;
  return WIDE_LETTER.test(character) || EMOJI.test(character) ? 2 : 1;
}

/**
 * Splits a line into cells. A tab becomes a space and every other control character goes, since one
 * would move the cursor without the drawing code knowing.
 */
export function readCells(line: string): Cell[] {
  return line.split(SEQUENCE).flatMap((part, index) => {
    // `split` puts what the group matched at the odd places.
    if (index % 2 === 1) return [{ text: part, width: 0 }];
    const plain = part.replaceAll('\t', ' ').replace(/\p{Cc}/gu, '');
    return Array.from(characters.segment(plain), ({ segment }) => ({ text: segment, width: characterWidth(segment) }));
  });
}

/** The cells a run of cells takes together. */
export function sumWidths(cells: readonly Cell[]): number {
  return cells.reduce((sum, cell) => sum + cell.width, 0);
}

/** The cells a line takes on screen. */
export function measureText(line: string): number {
  return sumWidths(readCells(line));
}
