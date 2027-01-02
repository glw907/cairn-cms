// cairn-cms: setup's Progress screen. It lists the steps with a clock while the caller's run works, and
// what it says at the end stays in the scrollback. The list must fit the window while it's redrawn, so
// a long one folds around the current step. The last drawing prints everything.
import { stripVTControlCharacters } from 'node:util';
import { pickFitting, type Size } from './draw.js';
import type { Look } from './look.js';
import { animate, countLeft, drawSpinner, formatClock } from './motion.js';
import {
  applyEvent,
  createProgress,
  findFailure,
  isUnderWay,
  type ProgressState,
  type ProgressStep,
  type SetupEvent,
  type StepFailure,
  type StepState,
  type Wait,
} from './progress-state.js';
import { drawCallout, drawHeading, drawKeys, drawLeft, drawSetting, drawSettingList, drawStage, foldAround, paintCommands, splitLines } from './rows.js';
import type { Result, Terminal } from './terminal.js';
import { BLANK, clipText, countLines, MARGIN, type Row } from './text.js';

/** Where the text under a step starts: below the step's label. */
const DETAIL_LEAD = `${MARGIN}  `;

/** The most lines a step's label takes while the list is redrawn. */
const NAME_LINES = 2;

/** How long before an approval stops working its countdown shows, in milliseconds. */
const COUNTDOWN_MS = 5 * 60_000;

/** What the Progress screen shows, and the work it shows. */
export interface ProgressOptions {
  readonly siteName: string;
  /** Every step of the run, in order. */
  readonly steps: readonly ProgressStep[];
  /** What a person who stops setup needs to know, such as how to go on later. A command stands between backticks. */
  readonly stopLine: string;
  /**
   * Lists what the run has left in place so far, a line for each thing, marked up as `paintSentence` reads it. It's called when the person stops setup,
   * and its lines stand under the stop line.
   */
  listLeft?(): readonly string[];
  /**
   * Does the work, reports each event, and resolves when it's over. A step that fails is reported as
   * `step_failed`, and the promise still resolves. A rejection is a fault in the run, and the screen
   * rejects with it. The signal aborts when the person stops setup, and the screen doesn't wait for the
   * run after that.
   */
  run(report: (event: SetupEvent) => void, signal: AbortSignal): Promise<void>;
}

/** Shows a run of setup's steps until it's over or the person stops it. The answer is the step's failure, if one failed. */
export async function showProgress(
  terminal: Terminal,
  options: ProgressOptions,
): Promise<Result<StepFailure | undefined>> {
  const { look } = terminal;
  const { steps, run } = options;
  const startedAt = performance.now();
  const setClock = (state: ProgressState): ProgressState => ({ ...state, elapsed: performance.now() - startedAt, now: Date.now() });

  // What the run rejected with, kept until the ending is drawn.
  const faults: unknown[] = [];

  const result = await terminal.show<ProgressState, StepFailure | undefined>({
    initial: createProgress(steps),
    render: (state, size) =>
      state.phase === 'running' ? drawRunning(state, look, size) : drawEnd(state, options, look, size),
    update: (state) => ({ state }),
    stop: (state) => ({ ...setClock(state), phase: 'stopped' }),
    async start(move, signal) {
      animate(look, signal, () => move((state) => ({ state: setClock(state) })));
      try {
        await run((event) => move((state) => ({ state: applyEvent(state, event) })), signal);
      } catch (err) {
        // A run may reject because it was stopped, and a stop is no fault.
        if (!signal.aborted) faults.push(err);
      }
      // One move for every ending. An ending can be taller than the window, and only the last drawing may be.
      move((state) => ({ state: { ...setClock(state), phase: 'ended' }, answer: findFailure(state) }));
    },
  });
  if (faults.length > 0) throw faults[0];
  return result;
}

/** Draws the title and the stage line, which fills as the steps finish. */
function drawTop(
  { steps }: ProgressState,
  { title, clock, hasFailed }: { readonly title: string; readonly clock?: string; readonly hasFailed?: boolean },
  columns: number,
  look: Look,
): Row[] {
  const share = steps.filter(({ status }) => status === 'done').length / steps.length;
  return drawStage({ title, stage: { name: 'Build', share, hasFailed, clock }, columns }, look);
}

/** The mark before a step's label. */
function drawMark({ status }: StepState, look: Look, elapsed: number): string {
  const { marks, paint } = look;
  switch (status) {
    case 'not started':
      return paint('muted', marks.notStarted);
    case 'running':
      return drawSpinner(elapsed, look);
    case 'waiting':
      return paint('unknown', marks.held);
    case 'done':
      return paint('ok', marks.pass);
    case 'failed':
      return paint('failing', marks.failing);
  }
}

/**
 * Draws a step's mark and label. The label of a step a person looks for is bold: one under way, cut short, or
 * failed. A step to come is muted.
 */
function drawStep(step: StepState, label: string, mark: string, { paint }: Look): Row {
  const lead = `${MARGIN}${mark} `;
  if (isUnderWay(step) || step.status === 'failed') return { lead, text: paint('strong', label) };
  return { lead, text: step.status === 'not started' ? paint('muted', label) : label };
}

/** Draws a run in rows that fit the window. */
function drawRunning(state: ProgressState, look: Look, size: Size): readonly Row[] {
  const { columns, rows } = size;
  const { marks, hasMotion, paint } = look;
  // Plain output has no moving clock, and no countdown either. The last drawing says how long the run took.
  const clock = hasMotion ? formatClock(state.elapsed) : undefined;
  const clip = (text: string, lines: number) =>
    clipText(text, { columns: columns - DETAIL_LEAD.length, lines, ellipsis: marks.ellipsis });

  const head = drawTop(state, { title: 'Setting up your site', clock }, columns, look);
  const foot = drawKeys(['Ctrl+C stop'], look);
  // Steps are left out only once the blank line above the title is gone.
  const room = rows - countLines([...head.slice(1), ...foot], columns);

  // Two lines are kept back to count the steps left out above and below.
  const detailLines = room - NAME_LINES - 2;
  const drawn = state.steps.map((step, index): Row[] => {
    const row = drawStep(step, clip(step.label, NAME_LINES), drawMark(step, look, state.elapsed), look);
    if (step.status === 'waiting') {
      // A blank line parts the callout from the steps. The last step has the one above the keys.
      const gap = index < state.steps.length - 1 ? [BLANK] : [];
      return [row, BLANK, ...drawWait(step.wait, hasMotion ? state.now : undefined, { columns, rows: detailLines - 1 - gap.length }, look), ...gap];
    }
    if (step.status !== 'running' || !step.detail) return [row];
    return [row, { lead: DETAIL_LEAD, text: paint('muted', clip(step.detail, detailLines)) }];
  });
  const fold = { count: drawn.length, kept: findCurrent(state.steps), least: 1, lead: MARGIN };
  const fitted = foldAround(fold, { columns, rows: room }, look, (from, to) => drawn.slice(from, to).flat());
  return pickFitting([[...head, ...fitted, ...foot]], size);
}

/** The step a person looks for: the one under way, or the next one. */
function findCurrent(steps: readonly StepState[]): number {
  const underWay = steps.findIndex(isUnderWay);
  const current = underWay === -1 ? steps.findIndex(({ status }) => status !== 'done') : underWay;
  return current === -1 ? steps.length - 1 : current;
}

/**
 * Draws what a step waits for as a callout, with each address as a link on a line of its own, and the time left once
 * it's short. Without a time of day there's no time left to show. A sentence too long for the lines is cut, and an address never is.
 */
function drawWait({ sentence, link, until }: Wait, now: number | undefined, { columns, rows }: Size, look: Look): Row[] {
  const named = splitLines(sentence);
  const parts = link === undefined || named.some(({ text }) => text === link) ? named : [...named, { text: link, isAddress: true }];
  const links = parts.filter(({ isAddress }) => isAddress);
  const left = until && now !== undefined ? countLeft(until, now) : Infinity;
  const countdown = left <= COUNTDOWN_MS ? [`${look.paint('strong', formatClock(left))} left`] : [];
  // A blank line stands between any two parts.
  const blanks = parts.length + countdown.length - 1;
  const taken = countLines([...links.map(({ text }) => text), ...countdown].map((text) => ({ lead: MARGIN, text })), columns) + blanks;
  const lines = Math.max(1, Math.floor((rows - taken) / (parts.length - links.length)));
  const clip = (text: string) => clipText(text, { columns: columns - MARGIN.length, lines, ellipsis: look.marks.ellipsis });
  const drawn = parts.map((part) => (part.isAddress ? look.link(part.text) : clip(part.text)));
  const text = [...drawn, ...countdown].join('\n\n');
  return drawCallout('unknown', [{ lead: MARGIN, text }], look);
}

/** Draws how a run ended, with every line of it. */
function drawEnd(
  state: ProgressState,
  { siteName, stopLine, listLeft }: ProgressOptions,
  look: Look,
  { columns }: Size,
): Row[] {
  const failure = findFailure(state);
  const isDone = state.steps.every(({ status }) => status === 'done');
  // Ctrl+C can come after the last step, or after a failure, and then it isn't what ended setup.
  const hasStopped = state.phase === 'stopped' && !isDone && failure === undefined;
  const title = isDone ? 'Your site is set up' : hasStopped ? 'Setup stopped' : "Setup didn't finish";
  const steps = state.steps.flatMap((step): Row[] => {
    const isCutShort = isUnderWay(step);
    // The screen doesn't wait for a step it cuts short, so it can't say whether the step's work finished.
    const mark = isCutShort
      ? look.paint('muted', look.marks.notStarted)
      : step.status === 'done' && hasStopped
        ? // Green would draw the eye from what to do next.
          look.paint('muted', look.marks.pass)
        : drawMark(step, look, 0);
    const output = step.status === 'failed' ? step.failure.detail : undefined;
    return [
      drawStep(step, step.label, mark, look),
      ...(isCutShort ? [{ lead: DETAIL_LEAD, text: look.paint('muted', 'This step may not have finished.') }] : []),
      // The output is another program's, and may hold colors.
      ...(output ? [{ lead: DETAIL_LEAD, text: look.paint('muted', stripVTControlCharacters(output)) }] : []),
    ];
  });
  return [
    ...drawTop(state, { title, clock: formatClock(state.elapsed), hasFailed: !isDone && !hasStopped }, columns, look),
    drawSetting('Site name', siteName, look),
    BLANK,
    ...steps,
    ...(failure ? drawFailure(failure, look) : []),
    ...(hasStopped ? [...drawToDo(stopLine, look), ...drawLeft(listLeft?.() ?? [], look)] : []),
  ];
}

/** What npm prints after a command that failed is about the command, so it reads like a second fault. */
const NPM_NOTE = 'npm can print error lines after this. They add nothing new, so you can ignore them.';

/** Draws the four parts of a failure, each with every line of it, and a note about npm's lines. */
export function drawFailure({ happened, did, left, do: toDo }: StepFailure, look: Look): Row[] {
  return [
    BLANK,
    ...drawCallout(
      'failing',
      [
        drawSetting('What happened', happened, look),
        drawSetting('What setup did', did, look),
        ...(left ? drawSettingList('Left in place', left.split('\n'), look) : []),
      ],
      look,
    ),
    ...drawToDo(toDo, look),
    BLANK,
    { lead: MARGIN, text: NPM_NOTE },
  ];
}

/** Draws what the person can do next under its heading. */
function drawToDo(sentence: string, look: Look): Row[] {
  return [BLANK, ...drawHeading('What to Do', look), { lead: MARGIN, text: paintCommands(sentence, look) }];
}
