import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Terminal, TerminalOptions, View } from '../../lib/cli/term/index.js';
import type { Key } from '../../lib/cli/term/keys.js';
import { ASK_BACKGROUND, CTRL_C, expectGivenBack, fakeTerminal, open, TRUE_COLOR, tryOpen, type FakeTerminal } from './_fake-terminal.js';

/** What a terminal sends for the device attributes, which ends the wait. */
const ATTRIBUTES = '\x1b[?62;52;c';
const nameBackground = (color: string) => `\x1b]11;rgb:${color}\x1b\\`;
const DARK_REPLY = nameBackground('2e2e/3434/4040');
const LIGHT_REPLY = nameBackground('e4e4/e7e7/ecec');

const openAnswered = (background: string, env = {}) =>
  open(fakeTerminal({ env: { ...TRUE_COLOR, ...env }, reply: [background + ATTRIBUTES] }));

/** Opens a terminal that is asked and stays silent, so a test sends what it likes during the wait. */
function openSilent(options: TerminalOptions = {}) {
  const fake = fakeTerminal({ env: TRUE_COLOR, reply: [] });
  return { fake, opening: tryOpen(fake, options) as Promise<Terminal> };
}

/** Opens a view and keeps the keys it's handed. */
function collectKeys(terminal: Terminal) {
  const keys: Key[] = [];
  const view: View<null, never> = {
    initial: null,
    render: () => [{ text: 'row' }],
    update(state, key) {
      keys.push(key);
      return { state };
    },
  };
  return { keys, result: terminal.show(view) };
}

const wait = (milliseconds: number) => new Promise((resolve) => { setTimeout(resolve, milliseconds); });
const text = (typed: string): Key[] => [...typed].map((letter) => ({ kind: 'text', text: letter }));
const isAsked = (fake: FakeTerminal) => fake.writes.join('').includes(ASK_BACKGROUND);

describe('the answer', () => {
  it('the answer names a dark, a light, or a middle ground by measured contrast', async () => {
    const cases = {
      dark: ['0000/0000/0000', '2e2e/3434/4040', '0000/2b2b/3636', '1e/1e/2e'],
      light: ['ffff/ffff/ffff', 'fdfd/f6f6/e3e3', 'f/f/f'],
      mid: ['8080/8080/8080', '6a6a/7070/7878'],
    };
    for (const [ground, colors] of Object.entries(cases)) {
      for (const color of colors) {
        for (const env of [{}, { COLORTERM: undefined, TERM: 'xterm-256color' }]) {
          const { look } = await openAnswered(nameBackground(color), env);
          expect(look.ground, color).toBe(ground);
        }
      }
    }
    // Some terminals end the color with BEL, or send its opacity too.
    expect((await openAnswered('\x1b]11;rgb:2e2e/3434/4040\x07')).look.ground).toBe('dark');
    expect((await openAnswered('\x1b]11;rgba:e4e4/e7e7/ecec/ffff\x07')).look.ground).toBe('light');
    // Neither set reads on a middle ground, so nothing there takes a color.
    const { look } = await openAnswered(nameBackground('8080/8080/8080'));
    expect(look.paint('ok', look.marks.pass)).toBe('●');
  });

  it('CAIRN_THEME names the ground ahead of the answer, and the answer ahead of COLORFGBG', async () => {
    expect((await openAnswered(LIGHT_REPLY, { CAIRN_THEME: 'dark' })).look.ground).toBe('dark');
    expect((await openAnswered(LIGHT_REPLY, { COLORFGBG: '15;0' })).look.ground).toBe('light');
    expect((await openAnswered(DARK_REPLY, { CAIRN_THEME: 'sepia', COLORFGBG: '0;15' })).look.ground).toBe('dark');
    // A terminal that names no color leaves COLORFGBG to say.
    expect((await openAnswered('', { COLORFGBG: '0;15' })).look.ground).toBe('light');
  });

  it('a reply that arrives in two reads is still read', async () => {
    const whole = DARK_REPLY + ATTRIBUTES;
    for (let split = 1; split < whole.length; split += 1) {
      const fake = fakeTerminal({ env: TRUE_COLOR, reply: [whole.slice(0, split), whole.slice(split)] });
      const terminal = await open(fake);
      expect(terminal.look.ground, `split at ${split}`).toBe('dark');
      const { keys, result } = collectKeys(terminal);
      fake.input.write(`x${CTRL_C}`);
      await result;
      expect(keys, `split at ${split}`).toEqual(text('x'));
    }
  });
});

describe('when the terminal is asked', () => {
  it('CAIRN_THEME skips the query, and so do one ink, plain mode, and 16 colors', async () => {
    const skipped = [
      { CAIRN_THEME: 'light' },
      { CAIRN_THEME: 'dark' },
      { NO_COLOR: '1' },
      { CAIRN_PLAIN: '1' },
      { COLORTERM: undefined, TERM: 'xterm' },
    ];
    for (const env of skipped) {
      const fake = fakeTerminal({ env: { ...TRUE_COLOR, ...env }, reply: [DARK_REPLY + ATTRIBUTES] });
      await open(fake);
      expect(fake.writes, JSON.stringify(env)).toEqual([]);
      expect(fake.input.isRaw).toBe(false);
    }
    const asked = fakeTerminal({ env: { ...TRUE_COLOR, CAIRN_THEME: 'sepia' }, reply: [DARK_REPLY + ATTRIBUTES] });
    await open(asked);
    expect(isAsked(asked)).toBe(true);
  });

  it('the query can be turned off, and then nothing is written before the first screen', async () => {
    for (const options of [{ query: false }, { ground: 'mid' }] as const) {
      const { fake, opening } = openSilent(options);
      const { look } = await opening;
      expect(fake.writes).toEqual([]);
      expect(fake.input.isRaw).toBe(false);
      expect(look.ground).toBe('ground' in options ? options.ground : 'unknown');
    }
  });
});

describe('the wait', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('no answer ends the wait after 1 second and leaves the ground unknown', async () => {
    const { fake, opening } = openSilent();
    const opened = vi.fn();
    void opening.then(opened);
    expect(isAsked(fake)).toBe(true);
    await vi.advanceTimersByTimeAsync(999);
    expect(opened).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(opened).toHaveBeenCalledOnce();
    expect((await opening).look.ground).toBe('unknown');
    expect(fake.input.isRaw).toBe(false);
  });

  it('Ctrl+C during the wait gives code 130 with the terminal restored', async () => {
    const { fake, opening } = openSilent();
    expect(fake.input.isRaw).toBe(true);
    fake.input.write(CTRL_C);
    const terminal = await opening;
    const written = fake.writes.length;
    const { keys, result } = collectKeys(terminal);
    expect(await result).toEqual({ kind: 'stopped', code: 130 });
    expect(keys).toEqual([]);
    expect(fake.writes).toHaveLength(written);
    expect(fake.input.isRaw).toBe(false);
    expect(fake.input.isPaused()).toBe(true);
    expect(fake.input.listenerCount('data')).toBe(0);
  });
});

describe('keys and replies on one input', () => {
  it('keys typed during the wait arrive in order after it, and an Escape before the reply stays a key', async () => {
    const { fake, opening } = openSilent();
    fake.input.write('Fié');
    fake.input.write('\x1b[B');
    fake.input.write(`ld\x1b${DARK_REPLY}${ATTRIBUTES}`);
    const terminal = await opening;
    expect(terminal.look.ground).toBe('dark');
    const { keys, result } = collectKeys(terminal);
    // An Escape is a key once nothing has followed it for a moment.
    await vi.waitFor(() => expect(keys).toContainEqual({ kind: 'key', name: 'escape' }));
    fake.input.write(`!${CTRL_C}`);
    await result;
    expect(keys).toEqual([
      ...text('Fié'),
      { kind: 'key', name: 'down' },
      ...text('ld'),
      { kind: 'key', name: 'escape' },
      ...text('!'),
    ]);
    expectGivenBack(fake);
  });

  it('a reply that arrives after the wait never reaches a question', async () => {
    const { fake, opening } = openSilent();
    fake.input.write(ATTRIBUTES);
    const terminal = await opening;
    const { keys, result } = collectKeys(terminal);
    fake.input.write(`a${DARK_REPLY}b`);
    fake.input.write(LIGHT_REPLY.slice(0, 9));
    fake.input.write(`${LIGHT_REPLY.slice(9)}${ATTRIBUTES}c`);
    // An Escape with `]1` right behind it looks like the start of a reply, and the keys still arrive.
    fake.input.write('\x1b]1');
    await wait(150);
    fake.input.write(`d${CTRL_C}`);
    await result;
    expect(keys).toEqual([...text('abc'), { kind: 'key', name: 'escape' }, ...text('1d')]);
    expect(terminal.look.ground).toBe('unknown');
  });
});
