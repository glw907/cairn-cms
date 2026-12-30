// A terminal in memory, for tests of setup's screens.
import { PassThrough } from 'node:stream';
import { setImmediate } from 'node:timers/promises';
import { WriteStream, type ReadStream } from 'node:tty';
import { stripVTControlCharacters } from 'node:util';
import { expect } from 'vitest';
export { measureText } from '../../lib/cli/term/cells.js';
import { openTerminal, type Terminal, type TerminalOptions, type TerminalStreams, type View } from '../../lib/cli/term/index.js';
import type { Key } from '../../lib/cli/term/keys.js';

/** The environment of a terminal with every color and Unicode marks. */
export const TRUE_COLOR = { TERM: 'xterm-kitty', COLORTERM: 'truecolor', LANG: 'en_US.UTF-8' };
/** The dark look, with the start of text in its colors. */
export const DARK = { ...TRUE_COLOR, CAIRN_THEME: 'dark' };
export const VIOLET = '\x1b[38;2;185;165;251m';
export const RED = '\x1b[38;2;255;142;134m';
export const AMBER = '\x1b[38;2;247;172;77m';
export const MUTED = '\x1b[38;2;168;164;158m';
export const ENTER = '\r';
export const UP = '\x1b[A';
export const DOWN = '\x1b[B';
/** Backspaces enough to empty a field. */
export const CLEAR = '\x7f'.repeat(40);
export const CTRL_C = '\x03';
/** Escape with an arrow right behind it, which reads as Escape alone without the wait for the rest of a sequence. */
export const ESCAPE = `\x1b${UP}`;
export const HIDE_CURSOR = '\x1b[?25l';
/** The request for the background color. */
export const ASK_BACKGROUND = '\x1b]11;?\x1b\\';
const SHOW_CURSOR = '\x1b[?25h';

interface FakeOptions {
  columns?: number;
  rows?: number;
  env?: Record<string, string | undefined>;
  /** What the terminal sends when it's asked for its background, each in a read of its own. Without it, nobody asks. */
  reply?: readonly string[];
}

/** A terminal's two streams, with each write kept and the input's mode readable. */
export function fakeTerminal({ columns = 80, rows = 24, env = {}, reply }: FakeOptions = {}) {
  const writes: string[] = [];
  const input = Object.assign(new PassThrough(), {
    isTTY: true,
    isRaw: false,
    setRawMode(mode: boolean) {
      this.isRaw = mode;
      return this;
    },
  });
  const output = Object.assign(new PassThrough(), {
    isTTY: true,
    // Node's own, which reads the environment it's handed.
    getColorDepth: WriteStream.prototype.getColorDepth,
    columns,
    rows,
    write(text: string) {
      writes.push(text);
      if (text.includes(ASK_BACKGROUND)) for (const read of reply ?? []) input.write(read);
      return true;
    },
  });
  const listWritten = () => writes.filter((text) => text.includes('\x1b[J'));
  /** The lines of each drawing, without the sequences that place it. */
  const listDrawings = () => listWritten().map((text) => text.split('\x1b[J')[1].replace(/\r(\x1b\[\??\d+[ACh])*$/, '').split('\r\n'));
  return {
    writes,
    input,
    output,
    env,
    isAsked: reply !== undefined,
    listDrawings,
    /** The lines of the last drawing. */
    lastLines: () => listDrawings().at(-1) ?? [],
    /** Where the last drawing shows the cursor, as a line's index and a column, or nothing when it's hidden. */
    readCursor() {
      const place = /\r(?:\x1b\[(\d+)A)?(?:\x1b\[(\d+)C)?\x1b\[\?25h$/.exec(listWritten().at(-1) ?? '');
      if (!place) return undefined;
      const [, up = '0', column = '0'] = place;
      return { line: this.lastLines().length - 1 - Number(up), column: Number(column) };
    },
    resize(size: { columns?: number; rows?: number }) {
      Object.assign(output, size);
      output.emit('resize');
    },
  };
}

export type FakeTerminal = ReturnType<typeof fakeTerminal>;

/** The lines of the last drawing, with no color or weight. */
export function readPlainLines({ lastLines }: FakeTerminal): string[] {
  return lastLines().map((line) => stripVTControlCharacters(line));
}

/** The screen on one line, so that a wrapped sentence reads whole. */
export function readSentences(fake: FakeTerminal): string {
  return readPlainLines(fake).join(' ').replaceAll(/[\s▌]+/g, ' ');
}

/** The fake as the streams a caller hands over. It carries only the members the terminal reads, not a whole tty stream. */
export function asStreams({ input, output, env }: Pick<FakeTerminal, 'input' | 'output' | 'env'>): TerminalStreams {
  return { input: input as unknown as ReadStream, output: output as unknown as WriteStream, env };
}

/** Opens the screens' terminal on the fake streams, or returns nothing when they don't pass for a terminal. */
export function tryOpen(fake: FakeTerminal, options: TerminalOptions = {}): Promise<Terminal | undefined> {
  return openTerminal(asStreams(fake), { query: fake.isAsked, ...options });
}

/** Opens the screens' terminal on the fake streams, for a test that needs one. */
export async function open(fake: FakeTerminal, options?: TerminalOptions): Promise<Terminal> {
  const terminal = await tryOpen(fake, options);
  if (terminal === undefined) throw new Error('the fake terminal did not open');
  return terminal;
}

/** Sends each input in a read of its own, and waits for the drawing it leads to. */
export async function sendKeys({ input }: FakeTerminal, inputs: readonly string[]): Promise<void> {
  for (const text of inputs) {
    input.write(text);
    await setImmediate();
  }
}

/** Shows a view that never answers, and collects the keys it's handed. */
export function collectKeys(terminal: Terminal) {
  const keys: Key[] = [];
  const view: View<null, never> = {
    initial: null,
    render: () => [{ text: '' }],
    update(state, key) {
      keys.push(key);
      return { state };
    },
  };
  return { keys, result: terminal.show(view) };
}

/** What a test does with a screen that holds the terminal until it has an answer. */
export function drive(fake: FakeTerminal, result: Promise<unknown>) {
  return {
    send: (...inputs: string[]) => sendKeys(fake, inputs),
    /** The label on the marked row. */
    readMarked: () => readPlainLines(fake).flatMap((line) => /^ {2}> (.+?) ?(?: {2}.*)?$/.exec(line)?.[1] ?? []),
    /** The label of the question being asked, which is the first line in bold under the title. */
    readAsked: () => readPlainLines(fake).filter((_, index) => fake.lastLines()[index].includes('\x1b[1m'))[1]?.trim(),
    async stop() {
      fake.input.write(CTRL_C);
      expect(await result).toEqual({ kind: 'stopped', code: 130 });
      expectGivenBack(fake);
    },
  };
}

/** The cursor shows, the input is out of raw mode, and nothing still listens. */
export function expectGivenBack(fake: FakeTerminal): void {
  const written = fake.writes.join('');
  expect(written.lastIndexOf(SHOW_CURSOR)).toBeGreaterThan(written.lastIndexOf(HIDE_CURSOR));
  expect(written.lastIndexOf('\x1b[?2004l')).toBeGreaterThan(written.lastIndexOf('\x1b[?2004h'));
  expect(fake.input.isRaw).toBe(false);
  expect(fake.input.isPaused()).toBe(true);
  expect(fake.output.listenerCount('resize')).toBe(0);
  expect(fake.input.listenerCount('data')).toBe(0);
}
