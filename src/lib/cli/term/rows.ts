// cairn-cms: the rows more than one of setup's screens draws, so that each looks the same on all of them.
import { measureText } from './cells.js';
import type { Look } from './look.js';
import { BLANK, MARGIN, type Row } from './text.js';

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

/** Draws the margin and the sign before the line a person's keys act on. */
export function drawPointer({ paint }: Look): string {
  return `${MARGIN}${paint('accent', '>')} `;
}

/** Says how many lines of a list are left out on one side, such as `↑ 4 more`. */
export function formatCount(count: number, side: 'above' | 'below', { marks }: Look): string {
  const arrow = marks[side];
  return arrow ? `${arrow} ${count} more` : `${marks.ellipsis} ${count} more ${side}`;
}

/** Draws a setting on one line: its label, and its value beside it. */
export function drawSetting(label: string, value: string, { paint }: Look): Row {
  return { lead: MARGIN + paint('muted', label.padEnd(LABEL_WIDTH)), text: value };
}

/** Paints each command a sentence names between backticks, and leaves the backticks out. */
export function paintCommands(sentence: string, { paint }: Look): string {
  return sentence.replaceAll(/`([^`]+)`/g, (_, command: string) => paint('code', command));
}

/** Paints a line of help, with each address in it as a link. An address ends at a space or at the end of the line. */
export function paintHelp(line: string, { paint, link }: Look): string {
  return line
    .split(/(https:\/\/\S+)/)
    .map((part) => (part.startsWith('https://') ? link(part) : part && paint('help', part)))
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
