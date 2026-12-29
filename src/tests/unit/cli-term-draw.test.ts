import { stripVTControlCharacters } from 'node:util';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { View } from '../../lib/cli/term/index.js';
import type { Key } from '../../lib/cli/term/keys.js';
import { paintCommands } from '../../lib/cli/term/rows.js';
import { wrapRow, type Row } from '../../lib/cli/term/text.js';
import {
  AMBER,
  collectKeys,
  CTRL_C,
  DARK,
  DOWN,
  ENTER,
  expectGivenBack,
  fakeTerminal,
  HIDE_CURSOR,
  measureText,
  open,
  tryOpen,
  TRUE_COLOR,
  UP,
  type FakeTerminal,
} from './_fake-terminal.js';

const ESCAPE: Key = { kind: 'key', name: 'escape' };

/** Starts a view. Its result is a member, since a promise of a promise would wait for the view to end. */
async function show<State, Answer>(fake: FakeTerminal, view: View<State, Answer>) {
  const terminal = await open(fake);
  return { result: terminal.show(view) };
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
  const { keys, result } = collectKeys(await open(fake));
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

/** The sequences a screen writes around a link's text, and a tinted span's. */
const ADDRESS = 'https://dash.cloudflare.com/profile/api-tokens';
const END_LINK = '\x1b]8;;\x1b\\';
const startLink = (id: string, end = '\x1b\\') => `\x1b]8;id=${id};${ADDRESS}${end}`;
const tint = (text: string) => `\x1b[1m\x1b[48;2;59;54;80m${text}\x1b[49m\x1b[22m`;

describe('text: links, styles, and marks across lines', () => {
  it('a link measures its shown text and never its address', () => {
    expect(measureText(`${startLink('a')}Open the sign-in page now${END_LINK}`)).toBe(25);
    expect(measureText(`${startLink('a', '\x07')}Open the sign-in page now\x1b]8;;\x07`)).toBe(25);
  });

  it('each wrapped line closes the styles it opened, and the next line opens them again', () => {
    const bold = 'plain \x1b[1mone two\x1b[22m three';
    expect(wrapRow({ lead: '  ', text: bold }, 11)).toEqual(['  plain \x1b[1mone\x1b[22m', '  \x1b[1mtwo\x1b[22m three']);

    // A second color replaces the first, dim joins bold, and a line break in the text counts as a wrap.
    const mixed = '\x1b[31m\x1b[1mone\x1b[38;2;1;2;3m\x1b[2m\ntwo\x1b[0m\nthree';
    expect(wrapRow({ text: mixed }, 80)).toEqual([
      '\x1b[31m\x1b[1mone\x1b[38;2;1;2;3m\x1b[2m\x1b[39m\x1b[22m',
      '\x1b[38;2;1;2;3m\x1b[1m\x1b[2mtwo\x1b[0m',
      'three',
    ]);
  });

  it('the pieces of one wrapped link share an id', () => {
    const start = startLink('sign-in');
    expect(wrapRow({ text: `Go: ${start}open the page${END_LINK} now` }, 9)).toEqual([
      `Go: ${start}open${END_LINK}`,
      `${start}the page${END_LINK}`,
      'now',
    ]);
  });

  it('a tinted span that fits a line is never split', () => {
    const command = tint('npx cf auth delete cairn-setup');
    const text = `To remove the token, run ${command}, then start again.`;
    const lines = wrapRow({ text }, 44);
    expect(lines.map((line) => stripVTControlCharacters(line))).toEqual([
      'To remove the token, run',
      'npx cf auth delete cairn-setup, then start',
      'again.',
    ]);
    expect(lines[1]).toContain('\x1b[48;2;59;54;80mnpx cf auth delete cairn-setup\x1b[49m');
    // One that is wider than a line breaks at its spaces.
    expect(wrapRow({ text: command }, 20).map((line) => stripVTControlCharacters(line))).toEqual(['npx cf auth delete', 'cairn-setup']);
  });

  it('a command of a sentence is never split when it fits a line, with or without a tint', async () => {
    const sentence = 'To remove the token, run `npx cf auth delete cairn-setup`, then start again.';
    for (const env of [DARK, { CAIRN_PLAIN: '1' }]) {
      const { look } = await open(fakeTerminal({ env }));
      const wrap = (columns: number) => wrapRow({ text: paintCommands(sentence, look) }, columns).map((line) => stripVTControlCharacters(line));
      expect(wrap(44)).toEqual(['To remove the token, run', 'npx cf auth delete cairn-setup, then start', 'again.']);
      // In a narrower window it breaks at its spaces, and a copy never holds another kind of space.
      expect(wrap(20)).toEqual(['To remove the token,', 'run', 'npx cf auth delete', 'cairn-setup, then', 'start again.']);
    }
  });

  it('a row left to the terminal to wrap is one line at any width', () => {
    const text = `${startLink('a')}${ADDRESS}${END_LINK}`;
    expect(wrapRow({ lead: '  ', text, isUnbroken: true }, 22)).toEqual([`  ${text}`]);
  });

  it('an address wider than the room breaks at the cell limit and stays one link', () => {
    const lines = wrapRow({ lead: '  ', text: `${startLink('a')}${ADDRESS}${END_LINK}` }, 22);
    expect(lines).toEqual(
      ['https://dash.cloudfl', 'are.com/profile/api-', 'tokens'].map((piece) => `  ${startLink('a')}${piece}${END_LINK}`),
    );
  });

  it('a margin mark repeats on every wrapped line', () => {
    const mark = '\x1b[33m▌\x1b[39m';
    expect(wrapRow({ lead: '  ', mark, text: 'one two three\n\nfour' }, 9)).toEqual(
      ['one two', 'three', '', 'four'].map((line) => `${mark} ${line}`),
    );
    // A sign in the lead stands on the first line alone.
    expect(wrapRow({ lead: '  ■ ', mark, text: 'one two' }, 8)).toEqual([`${mark} ■ one`, `${mark}   two`]);
  });
});

describe('drawing: a screen in place', () => {
  it.each([60, 80, 120])('no line passes the width at 60, 80, and 120 columns (%i)', async (columns) => {
    const fake = fakeTerminal({ columns });
    const words = 'Setup writes the site files, 山と川と海, and 🏔\ufe0f then the rest. '.repeat(6).trim();
    const path = 'a-path-with-no-space/'.repeat(12);
    const { result } = await show(fake, fixedView({ lead: '  ● ', text: words }, { lead: '    ', text: path }));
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
      update: (count) => (count === 2 ? { state: 1, answer: 'done' } : { state: count - 1 }),
    };
    const { result } = await show(fake, view);
    fake.input.write('x');
    // The cursor rests on the third of three rows, so the first is two up.
    expect(fake.writes.at(-1)).toBe('\x1b[2A\r\x1b[Jrow 0\r\nrow 1\r');
    fake.input.write('x');
    expect(fake.writes).toContain('\x1b[1A\r\x1b[Jrow 0\r');
    await result;
  });

  it('a redraw after the window narrows moves up by the rewrapped row count', async () => {
    const fake = fakeTerminal({ columns: 120 });
    // At 60 columns the terminal has put the first line on two rows and the second on three: 119 cells
    // of two-cell letters leave one cell over on each row.
    const { result } = await show(fake, fixedView({ text: 'a'.repeat(100) }, { text: `b${'界'.repeat(59)}c` }, { text: 'last' }));
    fake.resize({ columns: 60 });
    expect(fake.writes.at(-1)).toMatch(/^\x1b\[5A\r\x1b\[J/);
    fake.input.write(ENTER);
    await result;
  });

  it('a resize writes no clear-screen sequence', async () => {
    const fake = fakeTerminal();
    const { result } = await show(fake, fixedView({ text: 'a'.repeat(78) }, { text: 'last' }));
    for (const size of [{ columns: 60 }, { columns: 50 }, { columns: 120 }, { rows: 40 }]) fake.resize(size);
    fake.input.write(ENTER);
    await result;
    // Clear the screen, clear the scrollback, move to the top, switch screens, or reset the terminal.
    expect(fake.writes.join('')).not.toMatch(/\x1b\[[1-3]J|\x1b\[[\d;]*H|\x1b\[\?1049|\x1bc/);
  });
});

describe('ending: the terminal is given back', () => {
  it('finishing, stopping, and a thrown error each show the cursor and leave raw mode', async () => {
    const finished = fakeTerminal();
    const { result: finishing } = await show(finished, fixedView({ text: 'row' }));
    expect(finished.input.isRaw).toBe(true);
    expect(finished.writes.join('')).toContain(HIDE_CURSOR);
    finished.input.write(ENTER);
    expect(await finishing).toEqual({ kind: 'finished', answer: 'done' });
    expectGivenBack(finished);

    const stopped = fakeTerminal();
    const { result: stopping } = await show(stopped, fixedView({ text: 'row' }));
    stopped.input.write(CTRL_C);
    await stopping;
    expectGivenBack(stopped);

    const broken = { ...fixedView({ text: 'row' }), update: () => { throw new Error('broken update'); } };
    const threw = fakeTerminal();
    const { result: throwing } = await show(threw, broken);
    threw.input.write('x');
    await expect(throwing).rejects.toThrow('broken update');
    expectGivenBack(threw);

    const neverDrew = fakeTerminal();
    const { result: undrawn } = await show(neverDrew, { ...broken, render: () => { throw new Error('broken render'); } });
    await expect(undrawn).rejects.toThrow('broken render');
    expectGivenBack(neverDrew);
  });

  it('Ctrl+C resolves as stopped with code 130 and never calls process.exit', async () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => { throw new Error('process.exit was called'); });
    const fake = fakeTerminal();
    const { result } = await show(fake, fixedView({ text: 'row' }));
    fake.input.write(CTRL_C);
    expect(await result).toEqual({ kind: 'stopped', code: 130 });
    expect(exit).not.toHaveBeenCalled();
  });

  it('keys after the answer in the same read do nothing, and a second view runs on the same streams', async () => {
    const fake = fakeTerminal();
    const update = vi.fn(fixedView().update);
    const { result: first } = await show(fake, { ...fixedView({ text: 'row' }), update });
    fake.input.write(`${ENTER}xyz`);
    await first;
    expect(update).toHaveBeenCalledTimes(1);

    const { result: second } = await show(fake, fixedView({ text: 'row' }));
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
    const { result } = await show(fake, view);
    fake.input.write('\x1b');
    expect(await result).toEqual({ kind: 'finished', answer: { kind: 'key', name: 'escape' } });
  });

  it('typed text arrives as text, and a key with no use here arrives as nothing', async () => {
    expect(await readKeysOf('u', ' ', '界', 'é')).toEqual(['u', ' ', '界', 'é'].map((text) => ({ kind: 'text', text })));
    // Ctrl+A, F1, and Shift+Tab.
    expect(await readKeysOf('\x01', '\x1bOP', '\x1b[Z')).toEqual([]);
  });

  it('a lone Escape arrives 100 ms after it is typed', async () => {
    const fake = fakeTerminal();
    const order: string[] = [];
    const view: View<null, Key> = {
      initial: null,
      render: () => [],
      update(state, key) {
        order.push('key');
        return { state, answer: key };
      },
    };
    const { result } = await show(fake, view);
    // Node runs timers in the order they're due, so a slow machine can't change this order.
    const after = new Promise<void>((resolve) => {
      setTimeout(() => order.push('90 ms'), 90);
      fake.input.write('\x1b');
      setTimeout(() => {
        order.push('120 ms');
        resolve();
      }, 120);
    });
    expect(await result).toEqual({ kind: 'finished', answer: ESCAPE });
    await after;
    expect(order).toEqual(['90 ms', 'key', '120 ms']);
  });

  it('Escape with another key in the same read arrives as Escape alone', async () => {
    expect(await readKeysOf(`\x1b${ENTER}`, '\x1ba', '\x1b\x7f')).toEqual([ESCAPE, ESCAPE, ESCAPE]);
    // Ctrl+C still stops, and an Escape inside a paste is no key press.
    expect(await readKeysOf(`\x1b${CTRL_C}`, 'x')).toEqual([]);
    expect(await readKeysOf('\x1b[200~a\x1bb\x1b[201~')).toEqual([{ kind: 'text', text: expect.stringMatching(/^a/) }]);
  });

  it('Escape then an arrow arrives as Escape alone', async () => {
    expect(await readKeysOf(`\x1b${UP}`, `\x1b${DOWN}`)).toEqual([ESCAPE, ESCAPE]);
    expect(await readKeysOf(UP)).toEqual([{ kind: 'key', name: 'up' }]);
  });
});

describe('floors: a terminal the screens cannot use', () => {
  it.each([
    { columns: 59, rows: 24 },
    { columns: 60, rows: 23 },
  ])('below 60 columns or 24 rows the screen is one sentence that names both ($columns by $rows)', async (size) => {
    const fake = fakeTerminal();
    const update = vi.fn(fixedView().update);
    const { result } = await show(fake, { ...fixedView({ text: 'row' }), update });
    fake.resize(size);
    const shown = fake.lastLines().map((line) => stripVTControlCharacters(line).replace('▌', '').trim()).join(' ');
    expect(shown).toMatch(/window larger.*60 columns.*24 rows/);
    expect(shown).not.toContain('row ');
    fake.input.write(ENTER);
    expect(update).not.toHaveBeenCalled();

    fake.resize({ columns: 60, rows: 24 });
    expect(fake.lastLines()).toEqual(['row']);
    fake.input.write(ENTER);
    expect(await result).toMatchObject({ kind: 'finished' });
  });

  it('a window under 60 by 24 shows the callout with its mark on both lines', async () => {
    for (const [env, mark] of [
      [{ ...TRUE_COLOR, CAIRN_THEME: 'dark' }, `${AMBER}▌\x1b[39m`],
      [{ ...TRUE_COLOR, CAIRN_PLAIN: '1' }, '|'],
    ] as const) {
      const fake = fakeTerminal({ env, columns: 50 });
      const { result } = await show(fake, fixedView({ text: 'row' }));
      const lines = fake.lastLines().filter((line) => line !== '');
      expect(lines).toHaveLength(2);
      for (const line of lines) expect(line.startsWith(`${mark} `), line).toBe(true);
      fake.input.write(CTRL_C);
      await result;
    }
  });

  it('a stream that is no terminal, or TERM=dumb, gives the no-terminal result and writes nothing', async () => {
    const pipedIn = fakeTerminal();
    pipedIn.input.isTTY = false;
    const pipedOut = fakeTerminal();
    pipedOut.output.isTTY = false;
    const dumb = fakeTerminal();
    dumb.env.TERM = 'dumb';
    for (const fake of [pipedIn, pipedOut, dumb]) {
      expect(await tryOpen(fake)).toBeUndefined();
      expect(fake.writes).toEqual([]);
      expect(fake.input.isRaw).toBe(false);
    }
  });
});
