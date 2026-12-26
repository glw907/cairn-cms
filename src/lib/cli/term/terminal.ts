// cairn-cms: runs setup's screens. A screen is a view: a starting state, a function that draws a state,
// and one that moves the state on a key. This module joins a view to the keys and the drawing, and gives
// the terminal back however the view ends. It reads no global and never exits: the caller hands it the
// streams and gets a result.
import type { ReadStream, WriteStream } from 'node:tty';
import { createPainter, findRoom, readSize, type Size } from './draw.js';
import { listenForKeys, type Key } from './keys.js';
import { readLook, type Look } from './look.js';
import { MARGIN, type Row } from './text.js';

/** The smallest window a screen is drawn in. */
const FLOOR: Size = { columns: 60, rows: 24 };

const TOO_SMALL = `Make the window larger to continue. Setup needs at least ${FLOOR.columns} columns and ${FLOOR.rows} rows.`;

/** The exit code of a command stopped with Ctrl+C, by shell convention: 128 plus the signal's number. */
const STOPPED_CODE = 130;

/** The streams and environment the screens run on, such as `process.stdin`, `process.stdout`, and `process.env`. */
export interface TerminalStreams {
  readonly input: ReadStream;
  readonly output: WriteStream;
  readonly env: Readonly<Record<string, string | undefined>>;
}

/** A view's next state. An `answer` ends the view, after one last drawing of the new state. */
export type Next<State, Answer> = { readonly state: State } | { readonly state: State; readonly answer: Answer };

/** One screen, as plain functions of its state. */
export interface View<State, Answer> {
  readonly initial: State;
  /** Draws the state for the room the window has. While the view runs, its rows must fit once wrapped. The last drawing may be longer. */
  render(state: State, size: Size): readonly Row[];
  /** Moves the state on a key. */
  update(state: State, key: Key): Next<State, Answer>;
  /**
   * Starts work that moves the state without a key, such as a clock, after the first drawing. The signal
   * aborts when the view ends, and a move after that does nothing. A rejection ends the view.
   */
  start?(move: (next: (state: State) => Next<State, Answer>) => void, signal: AbortSignal): Promise<void>;
  /** The state to draw last when the person stops the view. Without it, the state stays as it is. */
  stop?(state: State): State;
}

/** How a view ended. A caller that ends on `stopped` exits with its code. */
export type Result<Answer> =
  | { readonly kind: 'finished'; readonly answer: Answer }
  | { readonly kind: 'stopped'; readonly code: typeof STOPPED_CODE };

/** A terminal that can draw screens. */
export interface Terminal {
  /** The colors and marks for this terminal, read once when it opens. */
  readonly look: Look;
  /**
   * Runs a view until it has an answer or the person stops it. Rejects with whatever the view throws.
   * The cursor and the input's mode are restored first in every case.
   */
  show<State, Answer>(view: View<State, Answer>): Promise<Result<Answer>>;
}

/**
 * Opens the terminal for setup's screens. It writes nothing, and it returns `undefined` when there's no
 * terminal to draw on: a stream is a pipe or a file, or `TERM` is `dumb`, which can't move its cursor.
 */
export function openTerminal(streams: TerminalStreams): Terminal | undefined {
  if (!streams.input.isTTY || !streams.output.isTTY || streams.env.TERM === 'dumb') return undefined;
  return { look: readLook(streams), show: (view) => showView(streams, view) };
}

function showView<State, Answer>({ input, output }: TerminalStreams, view: View<State, Answer>): Promise<Result<Answer>> {
  return new Promise((resolve, reject) => {
    const painter = createPainter(output);
    const ending = new AbortController();
    let state = view.initial;

    /** Gives the terminal back, then settles. */
    function end(settle: () => void): void {
      ending.abort();
      stopListening();
      output.off('resize', onResize);
      painter.end();
      settle();
    }

    /** Runs one event's work. A throw ends the view, and an event after the end does nothing. */
    function handle(work: () => void): void {
      if (ending.signal.aborted) return;
      try {
        work();
      } catch (err) {
        end(() => reject(err));
      }
    }

    function isTooSmall(): boolean {
      const { columns, rows } = readSize(output);
      return columns < FLOOR.columns || rows < FLOOR.rows;
    }

    /** Draws the state. The last drawing stays in the scrollback, so it's made at any size. */
    function draw(isLast = false): void {
      const tooSmall = isTooSmall() && !isLast;
      painter.paint(tooSmall ? [{ text: '' }, { lead: MARGIN, text: TOO_SMALL }] : view.render(state, findRoom(readSize(output))));
    }

    function move(next: (state: State) => Next<State, Answer>): void {
      handle(() => {
        const moved = next(state);
        const hasAnswer = 'answer' in moved;
        state = moved.state;
        draw(hasAnswer);
        if (hasAnswer) end(() => resolve({ kind: 'finished', answer: moved.answer }));
      });
    }

    const onResize = () => handle(() => draw());

    function onStop(): void {
      handle(() => {
        state = view.stop?.(state) ?? state;
        draw(true);
        end(() => resolve({ kind: 'stopped', code: STOPPED_CODE }));
      });
    }

    function onKey(key: Key): void {
      // A person can't see what a key would do while the screen isn't drawn.
      if (!isTooSmall()) move((current) => view.update(current, key));
    }

    async function start(): Promise<void> {
      try {
        await view.start?.(move, ending.signal);
      } catch (err) {
        if (!ending.signal.aborted) end(() => reject(err));
      }
    }

    const stopListening = listenForKeys(input, { onKey, onStop });
    output.on('resize', onResize);
    onResize();
    if (!ending.signal.aborted) void start();
  });
}
