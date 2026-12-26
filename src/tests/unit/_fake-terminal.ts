// A terminal in memory, for tests of setup's screens.
import { PassThrough } from 'node:stream';
import { WriteStream, type ReadStream } from 'node:tty';
import { stripVTControlCharacters } from 'node:util';
import { expect } from 'vitest';
import { readCells, sumWidths } from '../../lib/cli/term/cells.js';
import { openTerminal, type Terminal } from '../../lib/cli/term/index.js';

/** The environment of a terminal with every color and Unicode marks. */
export const TRUE_COLOR = { TERM: 'xterm-kitty', COLORTERM: 'truecolor', LANG: 'en_US.UTF-8' };
export const ENTER = '\r';
export const CTRL_C = '\x03';
export const HIDE_CURSOR = '\x1b[?25l';
const SHOW_CURSOR = '\x1b[?25h';

/** The cells a line takes on screen. */
export function measureText(line: string): number {
  return sumWidths(readCells(line));
}

/** A terminal's two streams, with each write kept and the input's mode readable. */
export function fakeTerminal({ columns = 80, rows = 24, env = {} as Record<string, string | undefined> } = {}) {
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
      return true;
    },
  });
  return {
    writes,
    input,
    output,
    env,
    /** What one drawing shows, without the sequences that place it. */
    lastLines: () => writes.filter((text) => text.includes('\x1b[J')).at(-1)?.split('\x1b[J')[1]?.replace(/\r(\x1b\[\??\d+[ACh])*$/, '').split('\r\n') ?? [],
    /** Where the last drawing shows the cursor, as a line's index and a column, or nothing when it's hidden. */
    readCursor() {
      const drawing = writes.filter((text) => text.includes('\x1b[J')).at(-1) ?? '';
      const [, up = '0', column = '0'] = /\r(?:\x1b\[(\d+)A)?(?:\x1b\[(\d+)C)?\x1b\[\?25h$/.exec(drawing) ?? [];
      if (!drawing.endsWith(SHOW_CURSOR)) return undefined;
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

/** Opens the screens' terminal on the fake streams, or returns nothing when they don't pass for a terminal. */
export function tryOpen({ input, output, env }: FakeTerminal): Terminal | undefined {
  // The fakes carry only the members the module reads, not a whole tty stream.
  return openTerminal({ input: input as unknown as ReadStream, output: output as unknown as WriteStream, env });
}

/** Opens the screens' terminal on the fake streams, for a test that needs one. */
export function open(fake: FakeTerminal): Terminal {
  const terminal = tryOpen(fake);
  if (terminal === undefined) throw new Error('the fake terminal did not open');
  return terminal;
}

/** The cursor shows, the input is out of raw mode, and nothing still listens. */
export function expectGivenBack(fake: FakeTerminal): void {
  const written = fake.writes.join('');
  expect(written.lastIndexOf(SHOW_CURSOR)).toBeGreaterThan(written.lastIndexOf(HIDE_CURSOR));
  expect(written.lastIndexOf('\x1b[?2004l')).toBeGreaterThan(written.lastIndexOf('\x1b[?2004h'));
  expect(fake.input.isRaw).toBe(false);
  expect(fake.input.isPaused()).toBe(true);
  expect(fake.output.listenerCount('resize')).toBe(0);
  expect(fake.input.listenerCount('keypress')).toBe(0);
}
