// cairn-cms: the rows more than one of setup's screens draws, so that each looks the same on all of them.
import { measureText } from './cells.js';
import type { Size } from './draw.js';
import type { Look } from './look.js';
import { BLANK, countLines, MARGIN, NO_BREAK, type Row } from './text.js';

/** The cells a setting's label takes, with the gap before its value. */
export const LABEL_WIDTH = 17;

/** The stages of setup, in order. The stage line draws a segment for each. */
export const STAGE_NAMES = ['Site', 'Accounts', 'Review', 'Build'] as const;

/** One of the stages of setup. */
export type StageName = (typeof STAGE_NAMES)[number];

/** Where a screen is in setup. */
interface Stage {
  readonly name: StageName;
  /** How much of the stage is done, from 0 to 1. */
  readonly share: number;
  readonly hasFailed?: boolean;
  /** The time since the stage started, such as `2:10`. */
  readonly clock?: string;
}

/** What the top of a screen shows. */
interface StageOptions {
  readonly title: string;
  /** Left out on a screen that comes before the first stage. */
  readonly stage?: Stage;
  /** The cells the screen draws in, with the margin at the left. */
  readonly columns: number;
}

/**
 * Draws the top of a screen: its title in capitals, with the stage's place at the right end of the row, such as
 * `1 of 4 · Site`, and the stage line below it. A blank line stands above and below.
 */
export function drawStage({ title, stage, columns }: StageOptions, look: Look): Row[] {
  const { marks, paint } = look;
  const width = columns - MARGIN.length;
  const name = title.toUpperCase();
  const facts = stage ? [`${STAGE_NAMES.indexOf(stage.name) + 1} of ${STAGE_NAMES.length}`, stage.name, ...(stage.clock ? [stage.clock] : [])] : [];
  const place = facts.join(` ${marks.sep} `);
  // A last drawing can be in a window too narrow for both. The place then wraps under the title.
  const gap = ' '.repeat(Math.max(2, width - measureText(name) - measureText(place)));
  return [
    BLANK,
    { lead: MARGIN, text: paint('heading', name) + (place && gap + paint('muted', place)) },
    { lead: MARGIN, text: drawStageLine(stage, width, look) },
    BLANK,
  ];
}

/** Draws a segment for each stage, one space apart. The first ones take the cells left over. */
function drawStageLine(stage: Stage | undefined, width: number, { marks, paint }: Look): string {
  const count = STAGE_NAMES.length;
  const room = width - (count - 1);
  const current = stage ? STAGE_NAMES.indexOf(stage.name) : -1;
  return STAGE_NAMES.map((_, index) => {
    const cells = Math.max(1, Math.floor((room + count - 1 - index) / count));
    const isCurrent = index === current;
    // The current stage shows at least one cell, so that it differs from a stage that hasn't started.
    const started = isCurrent && stage ? Math.max(1, Math.round(cells * stage.share)) : cells;
    const done = index <= current ? started : 0;
    const role = isCurrent && stage?.hasFailed ? 'failing' : 'accent';
    return (done > 0 ? paint(role, marks.heavy.repeat(done)) : '') + (done < cells ? paint('muted', marks.thin.repeat(cells - done)) : '');
  }).join(' ');
}

/** Draws the heading of a part of a screen, with a blank line under it. */
export function drawHeading(text: string, { paint }: Look): Row[] {
  return [{ lead: MARGIN, text: paint('heading', text) }, BLANK];
}

/** Sets rows apart as a callout, with a sign in the first column beside every line of them. */
export function drawCallout(role: 'unknown' | 'failing', rows: readonly Row[], { marks, paint }: Look): Row[] {
  return rows.map((row) => ({ ...row, mark: paint(role, marks.margin) }));
}

/** The cells the pointer takes, with the space after it. */
export const POINTER_WIDTH = 2;

/** Stands before a line that isn't marked, in place of the pointer. */
export const UNMARKED_LEAD = MARGIN + ' '.repeat(POINTER_WIDTH);

/** Draws the margin and the sign before the line a person's keys act on. */
export function drawPointer({ paint }: Look): string {
  return `${MARGIN}${paint('accent', '>')} `;
}

/** Says how many lines of a list are left out on one side, such as `↑ 4 more`. */
function formatCount(count: number, side: 'above' | 'below', { marks }: Look): string {
  const arrow = marks[side];
  return arrow ? `${arrow} ${count} more` : `${marks.ellipsis} ${count} more ${side}`;
}

/** Draws the line that stands for the rows a short window leaves out on one side. */
export function drawCount(count: number, side: 'above' | 'below', look: Look, lead = UNMARKED_LEAD): Row {
  return { lead, text: look.paint('muted', formatCount(count, side, look)) };
}

/** A list to fold. */
interface Fold {
  readonly count: number;
  /** The item that stays in view. */
  readonly kept: number;
  /** The fewest items to show, even when they don't fit. */
  readonly least: number;
  /** Stands before each count, so that its sign is in the column of the items' signs. */
  readonly lead: string;
}

/**
 * Leaves out the items farthest from the kept one, one at a time, until the list fits or shows its fewest, and says
 * how many are above and below. `draw` gets the first item to show and the one after the last.
 */
export function foldAround(
  { count, kept, least, lead }: Fold,
  { columns, rows }: Size,
  look: Look,
  draw: (from: number, to: number) => readonly Row[],
): Row[] {
  const countItems = (left: number, side: 'above' | 'below') => (left > 0 ? [drawCount(left, side, look, lead)] : []);
  const drawFold = (from: number, to: number) => [...countItems(from, 'above'), ...draw(from, to), ...countItems(count - to, 'below')];
  let from = 0;
  let to = count;
  let drawn = drawFold(from, to);
  while (to - from > least && countLines(drawn, columns) > rows) {
    if (kept - from >= to - 1 - kept) from += 1;
    else to -= 1;
    drawn = drawFold(from, to);
  }
  return drawn;
}

/** Draws a setting on one line: its label, and its value beside it. */
export function drawSetting(label: string, value: string, { paint }: Look): Row {
  return { lead: MARGIN + paint('muted', label.padEnd(LABEL_WIDTH)), text: value };
}

/**
 * Draws a setting with several values, one under the other, and a bullet for each. The bullets stand in the gap after
 * the label, so that the text keeps the column of the other settings. {@link paintSentence} reads the lines.
 */
export function drawSettingList(label: string, lines: readonly string[], look: Look): Row[] {
  return lines.map((line, index) => {
    const shown = (index === 0 ? label : '').padEnd(LABEL_WIDTH - BULLET_WIDTH);
    return { lead: MARGIN + look.paint('muted', shown) + drawBulletMark(look), text: paintSentence(line, look) };
  });
}

/** Paints each command a sentence names between backticks, and leaves the backticks out. A command that fits a line stays on one. */
export function paintCommands(sentence: string, { paint }: Look): string {
  return sentence.replaceAll(/`([^`]+)`/g, (_, command: string) => paint('code', command.replaceAll(' ', NO_BREAK)));
}

/** Splits a sentence at its addresses. A period or a comma after an address isn't part of it. */
function splitAddresses(sentence: string): { readonly text: string; readonly isAddress: boolean }[] {
  return sentence
    .split(/(https?:\/\/\S+?)(?=[.,]?(?:\s|$))/)
    .map((text, index) => ({ text, isAddress: index % 2 === 1 }))
    .filter(({ text }) => text !== '');
}

/** Splits a sentence so that each address gets a line of its own. The punctuation and the spaces beside it go with the break. */
export function splitLines(sentence: string): { readonly text: string; readonly isAddress: boolean }[] {
  return splitAddresses(sentence)
    .map(({ text, isAddress }) => ({ text: isAddress ? text : text.replace(/^[.,]?\s*/, '').trimEnd(), isAddress }))
    .filter(({ text }) => text !== '');
}

/**
 * Paints a sentence of an ending. A command between backticks is code, a name between double asterisks is bold, and
 * each address is a link on a line of its own.
 */
export function paintSentence(sentence: string, look: Look): string {
  return splitLines(sentence)
    .map(({ text, isAddress }) => (isAddress ? look.link(text) : paintNames(paintCommands(text, look), look)))
    .join('\n');
}

function paintNames(text: string, { paint }: Look): string {
  return text.replaceAll(/\*\*(.+?)\*\*/g, (_, name: string) => paint('strong', name));
}

/** The cells a bullet takes, with the gap after it. */
const BULLET_WIDTH = 2;

/** Draws the bullet that opens an entry of a list. */
function drawBulletMark({ marks, paint }: Look): string {
  return `${paint('accent', marks.bullet)} `;
}

/** Draws one entry of a bulleted list. */
export function drawBullet(text: string, look: Look): Row {
  return { lead: MARGIN + drawBulletMark(look), text };
}

/**
 * Draws what setup left in place under its heading, a bullet for each line that {@link paintSentence} reads. Without
 * lines it draws nothing.
 */
export function drawLeft(lines: readonly string[], look: Look): Row[] {
  if (lines.length === 0) return [];
  const drawn = lines.map((line) => drawBullet(paintSentence(line, look), look));
  return [BLANK, ...drawHeading('What Setup Left in Place', look), ...drawn];
}

/** Paints a line of help, with each address in it as a link. */
export function paintHelp(line: string, { paint, link }: Look): string {
  return splitAddresses(line)
    .map(({ text, isAddress }) => (isAddress ? link(text) : paint('help', text)))
    .join('');
}

/** Draws the keys that work on a screen, below a blank line. Each action starts with its key, such as `Enter continue`. */
export function drawKeys(actions: readonly string[], { paint }: Look): Row[] {
  const drawn = actions.map((action) => {
    const keyEnd = action.indexOf(' ');
    return paint('key', action.slice(0, keyEnd)) + paint('muted', action.slice(keyEnd));
  });
  return [BLANK, { lead: MARGIN, text: drawn.join('   ') }];
}
