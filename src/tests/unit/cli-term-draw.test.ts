import { PassThrough } from 'node:stream';
import type { ReadStream, WriteStream } from 'node:tty';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openTerminal, type Terminal, type View } from '../../lib/cli/term/index.js';
import { readCells, sumWidths } from '../../lib/cli/term/cells.js';
import type { Key } from '../../lib/cli/term/keys.js';
import { wrapRow, type Row } from '../../lib/cli/term/text.js';

const ENTER = '\r';
const CTRL_C = '\x03';
const HIDE_CURSOR = '\x1b[?25l';
const SHOW_CURSOR = '\x1b[?25h';

function measureText(line: string): number {
  return sumWidths(readCells(line));
}

/** A terminal's two streams, with each write kept and the input's mode readable. */
function fakeTerminal({ columns = 80, rows = 24 } = {}) {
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
    env: {} as Record<string, string | undefined>,
    /** What one drawing shows, without the sequences that place it. */
    lastLines: () => writes.filter((text) => text.includes('\x1b[J')).at(-1)?.split('\x1b[J')[1]?.replace(/\r$/, '').split('\r\n') ?? [],
    resize(size: { columns?: number; rows?: number }) {
      Object.assign(output, size);
      output.emit('resize');
    },
  };
}

type FakeTerminal = ReturnType<typeof fakeTerminal>;

function open({ input, output, env }: FakeTerminal): Terminal | undefined {
  // The fakes carry only the members the module reads, not a whole tty stream.
  return openTerminal({ input: input as unknown as ReadStream, output: output as unknown as WriteStream, env });
}

function show<State, Answer>(fake: FakeTerminal, view: View<State, Answer>) {
  const terminal = open(fake);
  if (terminal === undefined) throw new Error('the fake terminal did not open');
  return terminal.show(view);
}

/** Draws the same rows until Enter. */
function fixedView(...rows: Row[]): View<null, string> {
  return {
    initial: null,
    render: () => rows,
    update: (state, key) => (key.kind === 'key' && key.name === 'enter' ? { state, answer: 'done' } : { state }),
  };
}

/** Sends the input in one read, and collects the keys a view gets for it. */
async function readKeysOf(...chunks: string[]): Promise<Key[]> {
  const fake = fakeTerminal();
  const keys: Key[] = [];
  const view: View<null, never> = {
    initial: null,
    render: () => [{ text: '' }],
    update(state, key) {
      keys.push(key);
      return { state };
    },
  };
  const result = show(fake, view);
  for (const chunk of chunks) fake.input.write(chunk);
  fake.input.write(CTRL_C);
  await result;
  return keys;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('text: what a line takes in cells', () => {
  it('a CJK letter and an emoji with a variation selector each measure two cells', () => {
    expect(measureText('界')).toBe(2);
    expect(measureText('🏔\ufe0f')).toBe(2);
    expect(measureText('🎉')).toBe(2);
    expect(measureText('👩‍👩‍👧')).toBe(2);
    expect(measureText('é')).toBe(1);
    expect(measureText('e\u0301')).toBe(1);
    expect(measureText('ｶ')).toBe(1);
    expect(measureText('●·✓')).toBe(3);
    expect(measureText('\x1b[1mbold\x1b[0m')).toBe(4);
  });

  it('a long line wraps onto its own column and is never cut', () => {
    expect(wrapRow({ lead: '  ● ', text: 'one two three four' }, 13)).toEqual(['  ● one two', '    three', '    four']);
    expect(wrapRow({ lead: '  ', text: 'supercalifragilistic word' }, 12)).toEqual(['  supercalif', '  ragilistic', '  word']);
    expect(wrapRow({ lead: '- ', text: '山と川と海' }, 7)).toEqual(['- 山と', '  川と', '  海']);
    expect(wrapRow({ lead: '- ', text: 'one\ntwo' }, 80)).toEqual(['- one', '  two']);
  });

  it('a control character in the text never reaches the terminal', () => {
    expect(wrapRow({ lead: '\t- ', text: 'a\tb\x1b[2Jc\x07' }, 80)).toEqual([' - a b[2Jc']);
  });
});

describe('drawing: a screen in place', () => {
  it.each([60, 80, 120])('no line passes the width at 60, 80, and 120 columns (%i)', async (columns) => {
    const fake = fakeTerminal({ columns });
    const words = 'Setup writes the site files, 山と川と海, and 🏔\ufe0f then the rest. '.repeat(6).trim();
    const path = 'a-path-with-no-space/'.repeat(12);
    const result = show(fake, fixedView({ lead: '  ● ', text: words }, { lead: '    ', text: path }));
    const lines = fake.lastLines();
    expect(Math.max(...lines.map(measureText))).toBeLessThanOrEqual(columns);
    const shown = lines.map((line) => line.replace('●', ' ').trim()).join('');
    expect(shown.replaceAll(' ', '')).toBe((words + path).replaceAll(' ', ''));
    fake.input.write(ENTER);
    await result;
  });

  it('a second draw erases what the first left', async () => {
    const fake = fakeTerminal();
    const view: View<number, string> = {
      initial: 3,
      render: (count) => Array.from({ length: count }, (_, index) => ({ text: `row ${index}` })),
      update: (count) => (count === 1 ? { state: count, answer: 'done' } : { state: count - 2 }),
    };
    const result = show(fake, view);
    fake.input.write('x');
    // The cursor rests on the third of three rows, so the first is two up.
    expect(fake.writes.at(-1)).toBe('\x1b[2A\r\x1b[Jrow 0\r');
    fake.input.write('x');
    expect(fake.writes).toContain('\r\x1b[Jrow 0\r');
    await result;
  });

  it('a redraw after the window narrows moves up by the rewrapped row count', async () => {
    const fake = fakeTerminal({ columns: 120 });
    // At 60 columns the terminal has put the first line on two rows and the second on three: 119 cells
    // of two-cell letters leave one cell over on each row.
    const result = show(fake, fixedView({ text: 'a'.repeat(100) }, { text: `b${'界'.repeat(59)}c` }, { text: 'last' }));
    fake.resize({ columns: 60 });
    expect(fake.writes.at(-1)).toMatch(/^\x1b\[5A\r\x1b\[J/);
    fake.input.write(ENTER);
    await result;
  });

  it('a resize writes no clear-screen sequence', async () => {
    const fake = fakeTerminal();
    const result = show(fake, fixedView({ text: 'a'.repeat(78) }, { text: 'last' }));
    for (const size of [{ columns: 60 }, { columns: 50 }, { columns: 120 }, { rows: 40 }]) fake.resize(size);
    fake.input.write(ENTER);
    await result;
    // Clear the screen, clear the scrollback, move to the top, switch screens, or reset the terminal.
    expect(fake.writes.join('')).not.toMatch(/\x1b\[[1-3]J|\x1b\[[\d;]*H|\x1b\[\?1049|\x1bc/);
  });
});

describe('ending: the terminal is given back', () => {
  /** The cursor shows, the input is out of raw mode, and nothing still listens. */
  function expectGivenBack(fake: FakeTerminal) {
    const written = fake.writes.join('');
    expect(written.lastIndexOf(SHOW_CURSOR)).toBeGreaterThan(written.lastIndexOf(HIDE_CURSOR));
    expect(written.lastIndexOf('\x1b[?2004l')).toBeGreaterThan(written.lastIndexOf('\x1b[?2004h'));
    expect(fake.input.isRaw).toBe(false);
    expect(fake.input.isPaused()).toBe(true);
    expect(fake.output.listenerCount('resize')).toBe(0);
    expect(fake.input.listenerCount('keypress')).toBe(0);
  }

  it('finishing, stopping, and a thrown error each show the cursor and leave raw mode', async () => {
    const finished = fakeTerminal();
    const finishing = show(finished, fixedView({ text: 'row' }));
    expect(finished.input.isRaw).toBe(true);
    expect(finished.writes.join('')).toContain(HIDE_CURSOR);
    finished.input.write(ENTER);
    expect(await finishing).toEqual({ kind: 'finished', answer: 'done' });
    expectGivenBack(finished);

    const stopped = fakeTerminal();
    const stopping = show(stopped, fixedView({ text: 'row' }));
    stopped.input.write(CTRL_C);
    await stopping;
    expectGivenBack(stopped);

    const broken = { ...fixedView({ text: 'row' }), update: () => { throw new Error('broken update'); } };
    const threw = fakeTerminal();
    const throwing = show(threw, broken);
    threw.input.write('x');
    await expect(throwing).rejects.toThrow('broken update');
    expectGivenBack(threw);

    const neverDrew = fakeTerminal();
    await expect(show(neverDrew, { ...broken, render: () => { throw new Error('broken render'); } })).rejects.toThrow('broken render');
    expectGivenBack(neverDrew);
  });

  it('Ctrl+C resolves as stopped with code 130 and never calls process.exit', async () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => { throw new Error('process.exit was called'); });
    const fake = fakeTerminal();
    const result = show(fake, fixedView({ text: 'row' }));
    fake.input.write(CTRL_C);
    expect(await result).toEqual({ kind: 'stopped', code: 130 });
    expect(exit).not.toHaveBeenCalled();
  });

  it('keys after the answer in the same read do nothing, and a second view runs on the same streams', async () => {
    const fake = fakeTerminal();
    const update = vi.fn(fixedView().update);
    const first = show(fake, { ...fixedView({ text: 'row' }), update });
    fake.input.write(`${ENTER}xyz`);
    await first;
    expect(update).toHaveBeenCalledTimes(1);

    const second = show(fake, fixedView({ text: 'row' }));
    fake.input.write(ENTER);
    expect(await second).toEqual({ kind: 'finished', answer: 'done' });
    expectGivenBack(fake);
  });
});

describe('keys: what a view is handed', () => {
  it('a paste arrives as one text event', async () => {
    expect(await readKeysOf('\x1b[200~Field Notes\rsecond\x1b[31m line 🏔\ufe0f\x1b[201~')).toEqual([
      { kind: 'text', text: 'Field Notes\rsecond line 🏔\ufe0f' },
    ]);
    expect(await readKeysOf('\x1b[200~one ', 'two\x1b[201~', 'x')).toEqual([
      { kind: 'text', text: 'one two' },
      { kind: 'text', text: 'x' },
    ]);
  });

  it('the arrows, Home, End, Backspace, Delete, Tab, Enter, and Escape arrive by name', async () => {
    // Escape is last: Node waits to see whether more of a sequence follows it.
    const sent = ['\x1b[A', '\x1b[B', '\x1b[D', '\x1b[C', '\x1b[H', '\x1b[F', '\x7f', '\x1b[3~', '\t', ENTER];
    const named = ['up', 'down', 'left', 'right', 'home', 'end', 'backspace', 'delete', 'tab', 'enter'];
    expect(await readKeysOf(...sent)).toEqual(named.map((name) => ({ kind: 'key', name })));

    const fake = fakeTerminal();
    const view: View<null, Key> = { initial: null, render: () => [], update: (state, key) => ({ state, answer: key }) };
    const result = show(fake, view);
    fake.input.write('\x1b');
    expect(await result).toEqual({ kind: 'finished', answer: { kind: 'key', name: 'escape' } });
  });

  it('typed text arrives as text, and a key with no use here arrives as nothing', async () => {
    expect(await readKeysOf('u', ' ', '界', 'é')).toEqual(['u', ' ', '界', 'é'].map((text) => ({ kind: 'text', text })));
    // Ctrl+A, F1, Alt+B, and Shift+Tab.
    expect(await readKeysOf('\x01', '\x1bOP', '\x1bb', '\x1b[Z')).toEqual([]);
  });
});

describe('floors: a terminal the screens cannot use', () => {
  it.each([
    { columns: 59, rows: 24 },
    { columns: 60, rows: 23 },
  ])('below 60 columns or 24 rows the screen is one sentence that names both ($columns by $rows)', async (size) => {
    const fake = fakeTerminal();
    const update = vi.fn(fixedView().update);
    const result = show(fake, { ...fixedView({ text: 'row' }), update });
    fake.resize(size);
    const shown = fake.lastLines().map((line) => line.trim()).join(' ');
    expect(shown).toMatch(/window larger.*60 columns.*24 rows/);
    expect(shown).not.toContain('row ');
    fake.input.write(ENTER);
    expect(update).not.toHaveBeenCalled();

    fake.resize({ columns: 60, rows: 24 });
    expect(fake.lastLines()).toEqual(['row']);
    fake.input.write(ENTER);
    expect(await result).toMatchObject({ kind: 'finished' });
  });

  it('a stream that is no terminal, or TERM=dumb, gives the no-terminal result and writes nothing', () => {
    const pipedIn = fakeTerminal();
    pipedIn.input.isTTY = false;
    const pipedOut = fakeTerminal();
    pipedOut.output.isTTY = false;
    const dumb = fakeTerminal();
    dumb.env.TERM = 'dumb';
    for (const fake of [pipedIn, pipedOut, dumb]) {
      expect(open(fake)).toBeUndefined();
      expect(fake.writes).toEqual([]);
      expect(fake.input.isRaw).toBe(false);
    }
  });
});
