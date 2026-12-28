// cairn-cms: a sample of a theme beside a list of choices, for setup's theme questions. The sample is a
// small page painted in the theme's own colors, on the theme's own ground, so it looks the same
// whatever colors the terminal has. It needs at least 256 of them.
import { isDeepStrictEqual } from 'node:util';
import type { SampleColors, ThemeChoice } from '../setup/choices.js';
import { measureText } from './cells.js';
import { drawChoices, stackChoices, type Choice } from './choice-list.js';
import type { InputRoom } from './draw.js';
import { DEPTH_256, startColor, type Look } from './look.js';
import { BLANK, clipText, countLines, MARGIN, wrapRow, type Row } from './text.js';

/** A theme as a person would have it now, with the marked choice taken. */
export interface Sample {
  readonly siteName: string;
  readonly theme: ThemeChoice;
  /** The value for each option key. A key left out takes its default. */
  readonly chosen: Readonly<Record<string, string>>;
}

/** The least room with the sample beside the list. With less it stands under the list. */
const BESIDE_COLUMNS = 74;
/** The cells the list takes when the sample stands beside it, with the gap between them. */
const LIST_WIDTH = 36;
/** The widest a sample gets. */
const MAX_WIDTH = 56;

/** Draws a list with the sample of what the marked choice gives. The list is as wide without a sample as beside one. */
export function drawSampledChoices(
  { choices, marked, sample }: { readonly choices: readonly Choice<unknown>[]; readonly marked: number; readonly sample: Sample },
  room: InputRoom,
  look: Look,
): Row[] {
  const { columns, rows, isLastTry } = room;
  const isBeside = columns >= BESIDE_COLUMNS;
  const listColumns = isBeside ? LIST_WIDTH - MARGIN.length : columns;
  const drawList = (used: number, isDense = false) =>
    stackChoices(choices, marked, { columns: listColumns, rows: rows - used, isLastTry, isDense }, look)
      .flatMap((row) => wrapRow(row, listColumns))
      .map((text) => ({ text }));
  if (look.depth < DEPTH_256) {
    // One ink can come from the terminal or from the person's settings, so the line blames neither.
    const reason = look.depth === 1 ? "Setup isn't using color, so there's no sample." : "This terminal can't show the theme's colors.";
    const foot = [BLANK, { lead: MARGIN, text: look.paint('muted', reason) }];
    return [...drawList(countLines(foot, columns)), ...foot];
  }
  const lead = isBeside ? ' '.repeat(LIST_WIDTH) : MARGIN;
  const width = Math.min(columns - lead.length, MAX_WIDTH);
  const page = drawPage(sample, width, look);
  const notes = listNotes(sample)
    .flatMap((note) => wrapRow({ text: note }, width))
    .map((line) => ({ lead, text: look.paint('muted', line) }));
  // With the sample under it, the list has no blank lines, since the shortest window has no room for them.
  const shown = isBeside
    ? placeBeside(drawList(notes.length), page)
    : [...drawList(1 + page.length + notes.length, true), BLANK, ...page.map((text) => ({ lead, text }))];
  // The gap above the notes takes only a line that nothing else needs.
  const hasGap = countLines([...shown, BLANK, ...notes], columns) <= rows;
  const drawn = [...shown, ...(hasGap ? [BLANK] : []), ...notes];
  // The sample is the last thing to go.
  return isLastTry && countLines(drawn, columns) > rows ? drawChoices(choices, marked, room, look) : drawn;
}

/** Says what the sample leaves out, so nobody waits for a choice to change it. */
function listNotes({ theme }: Sample): string[] {
  const defaults = theme.sampleColors('light');
  const colorless = theme.options.filter(({ key, values }) =>
    values.every(({ value }) => isDeepStrictEqual(theme.sampleColors('light', { [key]: value }), defaults)),
  );
  return [
    'The sample shows colors only. Fonts appear on your site.',
    ...colorless.map(({ label }) => `${label} doesn't appear in the sample.`),
  ];
}

/** Puts the page's lines to the right of the list's. */
function placeBeside(list: readonly Row[], page: readonly string[]): Row[] {
  return Array.from({ length: Math.max(list.length, page.length) }, (_, index) => {
    const line = list[index]?.text ?? '';
    return { text: line + ' '.repeat(LIST_WIDTH - measureText(line)) + (page[index] ?? '') };
  });
}

/** Paints the page as lines of one width: the site's name on a band, some writing, and the theme's main colors. */
function drawPage({ siteName, theme, chosen }: Sample, width: number, look: Look): string[] {
  const colors = theme.sampleColors(look.ground === 'dark' ? 'dark' : 'light', chosen);
  const on = (token: keyof SampleColors) => startColor('background', colors[token], look);
  const write = (token: keyof SampleColors, text: string) => startColor('text', colors[token], look) + text;
  const drawLine = (text = '', ground: keyof SampleColors = 'color-base-100') =>
    `${on(ground)}${MARGIN}${text}${' '.repeat(width - MARGIN.length - measureText(text))}\x1b[39;49m`;

  const name = clipText(siteName, { columns: width - 2 * MARGIN.length, lines: 1, ellipsis: look.marks.ellipsis });
  // A theme can use one color for two of these, and it shows once.
  const main = new Set([colors['color-primary'], colors['color-secondary'], colors['color-accent']]);
  const swatches = [...main].map(
    (hex) => `${startColor('background', hex, look)}${' '.repeat(6)}${on('color-base-100')}${MARGIN}`,
  );
  return [
    drawLine(write('color-neutral-content', look.paint('strong', name)), 'color-neutral'),
    drawLine(),
    drawLine(write('color-base-content', look.paint('strong', 'A heading'))),
    drawLine(
      `${write('color-base-content', 'Body text looks like this. ')}${write('color-primary', '\x1b[4mA link.\x1b[24m')}`,
    ),
    drawLine(write('color-muted', 'A note in muted text.')),
    drawLine(),
    drawLine(swatches.join('')),
    drawLine(),
  ];
}
