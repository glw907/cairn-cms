// cairn-cms: a sample of a theme beside a list of choices, for setup's theme questions. The sample is a
// small page painted in the theme's own colors, on the theme's own ground, so it looks the same
// whatever colors the terminal has. It needs at least 256 of them.
import type { SampleColors, ThemeChoice } from '../setup/choices.js';
import { measureText } from './cells.js';
import { drawChoices, stackChoices, type Choice } from './choice-list.js';
import type { Look } from './look.js';
import { clipText, MARGIN, wrapRow, type Row } from './text.js';

/** A theme as a person would have it now, with the marked choice taken. */
export interface Sample {
  readonly siteName: string;
  readonly theme: ThemeChoice;
  /** The value for each option key. A key left out takes its default. */
  readonly chosen: Readonly<Record<string, string>>;
}

/** The narrowest window with the sample beside the list. In a narrower one it stands under the list. */
const BESIDE_COLUMNS = 80;
/** The cells the list takes when the sample stands beside it, with the gap between them. */
const LIST_WIDTH = 38;
/** The widest a sample gets. */
const MAX_WIDTH = 56;
/** The color depth, in bits, of a terminal with 256 colors. */
const DEPTH_256 = 8;

/** Draws a list with the sample of what the marked choice gives. */
export function drawSampledChoices(
  { choices, marked, sample }: { readonly choices: readonly Choice<unknown>[]; readonly marked: number; readonly sample: Sample },
  columns: number,
  look: Look,
): Row[] {
  if (look.depth < DEPTH_256) {
    return [
      ...drawChoices(choices, marked, look),
      { text: '' },
      { lead: MARGIN, text: look.paint('muted', "This terminal can't show the theme's colors.") },
    ];
  }
  const isBeside = columns >= BESIDE_COLUMNS;
  const lead = isBeside ? ' '.repeat(LIST_WIDTH) : MARGIN;
  const width = Math.min(columns - lead.length - MARGIN.length, MAX_WIDTH);
  const page = drawPage(sample, width, look);
  const notes = listNotes(sample)
    .flatMap((note) => wrapRow({ text: note }, width))
    .map((line) => ({ lead, text: look.paint('muted', line) }));
  if (isBeside) return [...placeBeside(stackChoices(choices, marked, LIST_WIDTH - MARGIN.length, look), page), ...notes];
  return [...drawChoices(choices, marked, look), { text: '' }, ...page.map((text) => ({ lead, text })), ...notes];
}

/** Says what the sample leaves out, so nobody waits for a choice to change it. */
function listNotes({ theme }: Sample): string[] {
  const defaults = JSON.stringify(theme.sampleColors('light'));
  const colorless = theme.options.filter(({ key, values }) =>
    values.every(({ value }) => JSON.stringify(theme.sampleColors('light', { [key]: value })) === defaults),
  );
  return [
    'The sample shows colors only. Fonts appear on your site.',
    ...colorless.map(({ label }) => `${label} doesn't appear in the sample.`),
  ];
}

/** Puts the page's lines to the right of the list's. */
function placeBeside(list: readonly string[], page: readonly string[]): Row[] {
  return Array.from({ length: Math.max(list.length, page.length) }, (_, index) => {
    const line = list[index] ?? '';
    return { text: line + ' '.repeat(LIST_WIDTH - measureText(line)) + (page[index] ?? '') };
  });
}

/** Paints the page as lines of one width: the site's name on a band, some writing, and the theme's main colors. */
function drawPage({ siteName, theme, chosen }: Sample, width: number, look: Look): string[] {
  const colors = theme.sampleColors(look.ground === 'dark' ? 'dark' : 'light', chosen);
  const on = (token: keyof SampleColors) => colorCode('background', colors[token], look);
  const write = (token: keyof SampleColors, text: string) => colorCode('text', colors[token], look) + text;
  const drawLine = (text = '', ground: keyof SampleColors = 'color-base-100') =>
    `${on(ground)}${MARGIN}${text}${' '.repeat(width - MARGIN.length - measureText(text))}\x1b[39;49m`;

  const name = clipText(siteName, { columns: width - 2 * MARGIN.length, lines: 1, ellipsis: look.marks.ellipsis });
  // A theme can use one color for two of these, and it shows once.
  const main = new Set([colors['color-primary'], colors['color-secondary'], colors['color-accent']]);
  const swatches = [...main].map(
    (hex) => `${colorCode('background', hex, look)}${' '.repeat(6)}${on('color-base-100')}${MARGIN}`,
  );
  return [
    drawLine(write('color-neutral-content', look.paint('title', name)), 'color-neutral'),
    drawLine(),
    drawLine(write('color-base-content', look.paint('title', 'A heading'))),
    drawLine(
      `${write('color-base-content', 'Body text looks like this. ')}${write('color-primary', '\x1b[4mA link.\x1b[24m')}`,
    ),
    drawLine(write('color-muted', 'A note in muted text.')),
    drawLine(),
    drawLine(swatches.join('')),
    drawLine(),
  ];
}

/** The levels of red, green, and blue in the 6 by 6 by 6 cube that most of the 256 colors come from. */
const CUBE_LEVELS = [0, 95, 135, 175, 215, 255];
/** The first of the 256 colors that is the same on every terminal. A person's own palette sets the 16 below it. */
const FIRST_FIXED = 16;

/** The red, green, and blue of each fixed color: the cube, and then 24 grays. */
const FIXED_COLORS: readonly (readonly number[])[] = [
  ...CUBE_LEVELS.flatMap((red) => CUBE_LEVELS.flatMap((green) => CUBE_LEVELS.map((blue) => [red, green, blue]))),
  ...Array.from({ length: 24 }, (_, index) => Array<number>(3).fill(8 + 10 * index)),
];

/** The sequence that starts a `#rrggbb` color, or the nearest one a terminal with 256 colors has. */
function colorCode(layer: 'text' | 'background', hex: string, { depth }: Look): string {
  const select = layer === 'text' ? 38 : 48;
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  if (depth > DEPTH_256) return `\x1b[${select};2;${channels.join(';')}m`;
  const distances = FIXED_COLORS.map((fixed) => Math.hypot(...fixed.map((level, index) => level - channels[index])));
  return `\x1b[${select};5;${FIRST_FIXED + distances.indexOf(Math.min(...distances))}m`;
}
