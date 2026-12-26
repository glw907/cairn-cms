// cairn-cms: the rows more than one of setup's screens draws, so that each looks the same on all of them.
import type { Look } from './look.js';
import { MARGIN, type Row } from './text.js';

/** The cells a setting's label takes, with the gap before its value. */
export const LABEL_WIDTH = 18;

/** Draws the line that says which stage a screen belongs to, such as `1 of 4 · Site`, with a blank line on each side. */
export function drawStage(place: number, name: string, { marks, paint }: Look): Row[] {
  return [{ text: '' }, { lead: MARGIN, text: paint('muted', `${place} of 4 ${marks.sep} ${name}`) }, { text: '' }];
}

/** Draws the sign before the line a person's keys act on. */
export function drawPointer({ marks, paint }: Look): string {
  return `${MARGIN}${paint('accent', marks.pointer)} `;
}

/** Draws a setting on one line: its label, and its value beside it. */
export function drawSetting(label: string, value: string, { paint }: Look): Row {
  return { lead: MARGIN + paint('muted', label.padEnd(LABEL_WIDTH)), text: value };
}

/** Draws the keys that work on a screen, below a blank line. */
export function drawKeys(actions: readonly string[], { marks, paint }: Look): Row[] {
  return [{ text: '' }, { lead: MARGIN, text: paint('muted', actions.join(` ${marks.sep} `)) }];
}
