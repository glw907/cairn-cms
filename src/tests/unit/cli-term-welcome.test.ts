import { describe, expect, it } from 'vitest';
import { showWelcome } from '../../lib/cli/term/index.js';
import { CTRL_C, ENTER, fakeTerminal, measureText, open, readPlainLines, TRUE_COLOR } from './_fake-terminal.js';

/** Runs the screen on a fake terminal, which holds the first drawing. */
async function start(options: Parameters<typeof fakeTerminal>[0] = {}) {
  const fake = fakeTerminal({ env: TRUE_COLOR, ...options });
  return { fake, result: showWelcome(await open(fake)) };
}

describe('the Welcome screen', () => {
  it('lists the four stages and the three things to have ready', async () => {
    const { fake, result } = await start();
    const lines = readPlainLines(fake);
    const stages = lines.flatMap((line) => /^ {2}(\d) {2}(\w+) +\S/.exec(line)?.slice(1).join(' ') ?? []);
    expect(stages).toEqual(['1 Site', '2 Accounts', '3 Review', '4 Build']);

    const heading = lines.indexOf('  Have these ready');
    const needs = lines.slice(heading + 2, lines.indexOf('', heading + 2));
    expect(needs).toEqual([
      expect.stringContaining('GitHub account'),
      expect.stringContaining('Workers Paid plan'),
      expect.stringContaining('domain'),
    ]);
    fake.input.write(CTRL_C);
    await result;
  });

  it('Enter moves on and Ctrl+C stops with code 130', async () => {
    const finished = await start();
    finished.fake.input.write('x \x1b[B\t');
    expect(readPlainLines(finished.fake).at(-1)).toContain('Enter continue');
    finished.fake.input.write(ENTER);
    expect(await finished.result).toEqual({ kind: 'finished', answer: undefined });
    // What stays in the scrollback is the plan, without the keys that no longer work.
    expect(readPlainLines(finished.fake).join('\n')).toContain('Have these ready');
    expect(readPlainLines(finished.fake).join('\n')).not.toContain('Ctrl+C');

    const stopped = await start();
    stopped.fake.input.write(CTRL_C);
    expect(await stopped.result).toEqual({ kind: 'stopped', code: 130 });
    expect(readPlainLines(stopped.fake).join('\n')).toContain('Have these ready');
    expect(readPlainLines(stopped.fake).join('\n')).not.toContain('Ctrl+C');
  });

  it.each([60, 80, 120])('fits 24 rows at 60, 80, and 120 columns (%i)', async (columns) => {
    const { fake, result } = await start({ columns });
    const lines = fake.lastLines();
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.length).toBeLessThanOrEqual(24);
    expect(Math.max(...lines.map(measureText))).toBeLessThanOrEqual(columns);
    fake.input.write(ENTER);
    await result;
  });

  it('ASCII marks and one ink draw the same rows', async () => {
    const color = await start();
    const expected = readPlainLines(color.fake);
    expect(expected.join('')).toContain('─');
    color.fake.input.write(ENTER);
    await color.result;

    const cases = [
      { env: { ...TRUE_COLOR, NO_COLOR: '1' }, isAscii: false, isOneInk: true },
      { env: { ...TRUE_COLOR, LANG: 'C' }, isAscii: true, isOneInk: false },
      { env: { ...TRUE_COLOR, CAIRN_PLAIN: '1' }, isAscii: true, isOneInk: true },
    ];
    for (const { env, isAscii, isOneInk } of cases) {
      const { fake, result } = await start({ env });
      expect(readPlainLines(fake)).toEqual(isAscii ? expected.map((line) => line.replaceAll('─', '-')) : expected);
      expect(fake.lastLines().join('').includes('\x1b')).toBe(!isOneInk);
      expect(/^[\x20-\x7e]*$/.test(readPlainLines(fake).join(''))).toBe(isAscii);
      fake.input.write(ENTER);
      await result;
    }
  });
});
