// cairn-cms: setup's Progress screen. It lists the steps with a clock while the caller's run works, and
// what it says at the end stays in the scrollback. The list must fit the window while it's redrawn, so
// a long one shows the steps around the current one. The last drawing prints everything.
import { stripVTControlCharacters } from 'node:util';
import { pickFitting, type Size } from './draw.js';
import type { Look } from './look.js';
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
} from './progress-state.js';
import { drawCallout, drawKeys, drawSetting, drawStage, LABEL_WIDTH, paintCommands } from './rows.js';
import type { Result, Terminal } from './terminal.js';
import { BLANK, clipText, countLines, MARGIN, type Row } from './text.js';

/** How long the spinner holds each frame, in milliseconds. */
const FRAME_MS = 120;

/** Where the text under a step starts: below the step's label. */
const DETAIL_LEAD = `${MARGIN}  `;

/** The most lines a step's label takes while the list is redrawn. */
const NAME_LINES = 2;

/** What the Progress screen shows, and the work it shows. */
export interface ProgressOptions {
  readonly siteName: string;
  /** Every step of the run, in order. */
  readonly steps: readonly ProgressStep[];
  /** What a person who stops setup needs to know, such as how to go on later. A command stands between backticks. */
  readonly stopLine: string;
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
  const { siteName, steps, stopLine, run } = options;
  const startedAt = performance.now();
  const setClock = (state: ProgressState): ProgressState => ({ ...state, elapsed: performance.now() - startedAt });

  // What the run rejected with, kept until the ending is drawn.
  const faults: unknown[] = [];

  const result = await terminal.show<ProgressState, StepFailure | undefined>({
    initial: createProgress(steps),
    render: (state, size) =>
      state.phase === 'running' ? drawRunning(state, look, size) : drawEnd(state, { siteName, stopLine }, look, size),
    update: (state) => ({ state }),
    stop: (state) => ({ ...setClock(state), phase: 'stopped' }),
    async start(move, signal) {
      if (look.hasMotion) {
        const timer = setInterval(() => move((state) => ({ state: setClock(state) })), FRAME_MS);
        signal.addEventListener('abort', () => clearInterval(timer));
      }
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

/** Minutes and seconds, such as `5:12`. */
function formatClock(elapsed: number): string {
  const seconds = Math.floor(elapsed / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** The mark before a step's label. */
function drawMark({ status }: StepState, { marks, paint }: Look, frame: number): string {
  switch (status) {
    case 'not started':
      return paint('muted', marks.notStarted);
    case 'running':
      return paint('muted', marks.spinner[frame % marks.spinner.length]);
    case 'waiting':
      return paint('unknown', marks.held);
    case 'done':
      return paint('ok', marks.pass);
    case 'failed':
      return paint('failing', marks.failing);
  }
}

/** Draws a run in rows that fit the window. */
function drawRunning(state: ProgressState, look: Look, size: Size): readonly Row[] {
  const { columns, rows } = size;
  const { marks, hasMotion, paint } = look;
  // Plain output has no moving clock. The last drawing says how long the run took.
  const clock = hasMotion ? formatClock(state.elapsed) : undefined;
  const clip = (text: string, lines: number) =>
    clipText(text, { columns: columns - DETAIL_LEAD.length, lines, ellipsis: marks.ellipsis });

  const head = drawTop(state, { title: 'Setting up your site', clock }, columns, look);
  const foot = drawKeys(['Ctrl+C stop'], look);
  // Steps are left out only once the blank line above the title is gone.
  const room = rows - countLines([...head.slice(1), ...foot], columns);

  const frame = Math.floor(state.elapsed / FRAME_MS);
  const drawn = state.steps.map((step): Row[] => {
    const label = clip(step.label, NAME_LINES);
    const row = { lead: `${MARGIN}${drawMark(step, look, frame)} `, text: label };
    // The two lines kept back count the steps left out above and below.
    const clipDetail = (detail: string) => clip(detail, room - NAME_LINES - 2);
    if (step.status === 'waiting') return [row, { lead: DETAIL_LEAD, text: clipDetail(step.sentence) }];
    if (step.status !== 'running' || !step.detail) return [row];
    return [row, { lead: DETAIL_LEAD, text: paint('muted', clipDetail(step.detail)) }];
  });
  const fitted = fitSteps(drawn, findCurrent(state.steps), { columns, rows: room }, look);
  return pickFitting([[...head, ...fitted, ...foot]], size);
}

/** The step a person looks for: the one under way, or the next one. */
function findCurrent(steps: readonly StepState[]): number {
  const underWay = steps.findIndex(isUnderWay);
  const current = underWay === -1 ? steps.findIndex(({ status }) => status !== 'done') : underWay;
  return current === -1 ? steps.length - 1 : current;
}

/** Leaves out steps until the list fits, first from the top and then from the bottom, and says how many. */
function fitSteps(steps: readonly Row[][], current: number, room: Size, { marks, paint }: Look): Row[] {
  let from = 0;
  let to = steps.length;
  const drawCount = (count: number, where: string): Row => ({
    lead: MARGIN,
    text: paint('muted', `${marks.ellipsis} ${count} more ${count === 1 ? 'step' : 'steps'} ${where}`),
  });
  const draw = (): Row[] => [
    ...(from > 0 ? [drawCount(from, 'above')] : []),
    ...steps.slice(from, to).flat(),
    ...(to < steps.length ? [drawCount(steps.length - to, 'below')] : []),
  ];
  while (countLines(draw(), room.columns) > room.rows && to - from > 1) {
    if (from < current) from += 1;
    else to -= 1;
  }
  return draw();
}

/** Draws how a run ended, with every line of it. */
function drawEnd(
  state: ProgressState,
  { siteName, stopLine }: Pick<ProgressOptions, 'siteName' | 'stopLine'>,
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
      : step.status === 'done' && !isDone
        ? // Green would draw the eye from what went wrong.
          look.paint('muted', look.marks.pass)
        : drawMark(step, look, 0);
    const output = step.status === 'failed' ? step.failure.detail : undefined;
    return [
      { lead: `${MARGIN}${mark} `, text: step.label },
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
    ...(hasStopped ? [BLANK, { lead: MARGIN, text: paintCommands(stopLine, look) }] : []),
  ];
}

function drawFailure({ happened, did, left, do: toDo }: StepFailure, look: Look): Row[] {
  const { marks, paint } = look;
  return [
    BLANK,
    ...drawCallout(
      'failing',
      [
        drawSetting('What happened', happened, look),
        drawSetting('What setup did', did, look),
        ...(left ? [drawSetting('Left in place', left, look)] : []),
      ],
      look,
    ),
    { lead: `${MARGIN}${paint('accent', marks.fix)} ${paint('muted', 'What to do'.padEnd(LABEL_WIDTH - 2))}`, text: paintCommands(toDo, look) },
  ];
}
