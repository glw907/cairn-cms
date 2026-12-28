// cairn-cms: the rows more than one of setup's screens draws, so that each looks the same on all of them.
import type { Look } from './look.js';
import { MARGIN, type Row } from './text.js';

/** The cells a setting's label takes, with the gap before its value. */
export const LABEL_WIDTH = 18;

/** Draws the line that says which stage a screen belongs to, such as `1 of 4 · Site`, with a blank line on each side. */
export function drawStage(place: number, name: string, { marks, paint }: Look): Row[] {
  return [{ text: '' }, { lead: MARGIN, text: paint('muted', `${place} of 4 ${marks.sep} ${name}`) }, { text: '' }];
}

/** The cells the pointer takes, with the space after it. */
export const POINTER_WIDTH = 2;

/** Draws the margin and the sign before the line a person's keys act on. */
export function drawPointer({ paint }: Look): string {
  return `${MARGIN}${paint('accent', '>')} `;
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
export function drawKeys(actions: readonly string[], { marks, paint }: Look): Row[] {
  const drawn = actions.map((action) => {
    const keyEnd = action.indexOf(' ');
    return paint('key', action.slice(0, keyEnd)) + paint('muted', action.slice(keyEnd));
  });
  return [{ text: '' }, { lead: MARGIN, text: drawn.join(paint('muted', ` ${marks.sep} `)) }];
}
