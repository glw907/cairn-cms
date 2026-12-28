// cairn-cms: runs setup's screens. A screen is a view: a starting state, a function that draws a state,
// and one that moves the state on a key. This module joins a view to the keys and the drawing, and gives
// the terminal back however the view ends. It reads no global and never exits: the caller hands it the
// streams and gets a result.
import type { ReadStream, WriteStream } from 'node:tty';
import { createPainter, findRoom, readSize, type Size } from './draw.js';
import { askBackground, pickGround } from './ground.js';
import { createKeyReader, type Key, type KeyReader } from './keys.js';
import { DEPTH_256, readLook, readNamedGround, type Ground, type Look } from './look.js';
import { drawCallout } from './rows.js';
import { BLANK, MARGIN, type Row } from './text.js';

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

/**
 * Work that moves a view without a key, such as a clock or a request. The signal aborts when the view ends or other
 * work takes this one's place, and a move after that does nothing. A rejection before that ends the view.
 */
export type Work<State, Answer> = (move: (next: (state: State) => Next<State, Answer>) => void, signal: AbortSignal) => Promise<void>;

/**
 * A view's next state. `work` starts after the state is drawn, in place of the work under way. An `answer` ends the
 * view, after one last drawing of the new state.
 */
export type Next<State, Answer> =
  | { readonly state: State; readonly work?: Work<State, Answer> }
  | { readonly state: State; readonly answer: Answer };

/** One screen, as plain functions of its state. */
export interface View<State, Answer> {
  readonly initial: State;
  /** Draws the state for the room the window has. While the view runs, its rows must fit once wrapped. The last drawing may be longer. */
  render(state: State, size: Size): readonly Row[];
  /** Moves the state on a key. */
  update(state: State, key: Key): Next<State, Answer>;
  /** The work to start after the first drawing. */
  readonly start?: Work<State, Answer>;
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

/** How to learn the terminal's background. */
export interface TerminalOptions {
  /** Whether to ask the terminal for its background color. False writes nothing before the first screen. */
  readonly query?: boolean;
  /** The ground to draw on as if the terminal had answered with it, for a capture. The terminal isn't asked. */
  readonly ground?: Exclude<Ground, 'unknown'>;
}

/**
 * Opens the terminal for setup's screens. It resolves to `undefined`, with nothing written, when there's no
 * terminal to draw on: a stream is a pipe or a file, or `TERM` is `dumb`, which can't move its cursor.
 *
 * It asks the terminal for its background color, unless `CAIRN_THEME` names the ground or there are too few
 * colors for the answer to matter. A terminal that answers nothing takes 1 second. Keys typed meanwhile go to
 * the first screen. After Ctrl+C meanwhile, every `show` resolves at once as stopped.
 */
export async function openTerminal(
  streams: TerminalStreams,
  { query = true, ground }: TerminalOptions = {},
): Promise<Terminal | undefined> {
  const { input, output, env } = streams;
  if (!input.isTTY || !output.isTTY || env.TERM === 'dumb') return undefined;
  const keys = createKeyReader(input);
  const openWith = (drawn: Look): Terminal => ({ look: drawn, show: (view) => showView(output, keys, drawn, view) });
  const look = readLook(streams, ground);
  const canAsk = query && ground === undefined && readNamedGround(env) === undefined && look.depth >= DEPTH_256;
  if (!canAsk) return openWith(look);

  const { background, isStopped } = await askBackground(output, keys);
  if (isStopped) return { look, show: async () => ({ kind: 'stopped', code: STOPPED_CODE }) };
  if (background === undefined) return openWith(look);
  return openWith(readLook(streams, pickGround(background, look.depth)));
}

function showView<State, Answer>(
  output: WriteStream,
  keys: KeyReader,
  look: Look,
  view: View<State, Answer>,
): Promise<Result<Answer>> {
  return new Promise((resolve, reject) => {
    const painter = createPainter(output);
    const ending = new AbortController();
    let working = new AbortController();
    let state = view.initial;

    /** Gives the terminal back, then settles. */
    function end(settle: () => void): void {
      ending.abort();
      working.abort();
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
      const callout = () => [BLANK, ...drawCallout('unknown', [{ lead: MARGIN, text: TOO_SMALL }], look)];
      painter.paint(tooSmall ? callout() : view.render(state, findRoom(readSize(output))));
    }

    function move(next: (state: State) => Next<State, Answer>): void {
      handle(() => {
        const moved = next(state);
        const hasAnswer = 'answer' in moved;
        state = moved.state;
        draw(hasAnswer);
        if (hasAnswer) end(() => resolve({ kind: 'finished', answer: moved.answer }));
        else if (moved.work) void startWork(moved.work);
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

    async function startWork(work: Work<State, Answer>): Promise<void> {
      working.abort();
      working = new AbortController();
      const { signal } = working;
      try {
        await work((next) => {
          if (!signal.aborted) move(next);
        }, signal);
      } catch (err) {
        if (!signal.aborted) end(() => reject(err));
      }
    }

    const stopListening = keys.listen({ onKey, onStop });
    output.on('resize', onResize);
    onResize();
    if (!ending.signal.aborted && view.start) void startWork(view.start);
  });
}
