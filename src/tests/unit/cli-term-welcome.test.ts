import { describe, expect, it, vi } from 'vitest';
import { showSite, type OldRecords } from '../../lib/cli/term/index.js';
import { LABEL_WIDTH } from '../../lib/cli/term/rows.js';
import { KINDS } from './_fake-questions.js';
import { CTRL_C, ENTER, ESCAPE, fakeTerminal, measureText, open, readPlainLines, TRUE_COLOR } from './_fake-terminal.js';

/** Runs setup's first stage on a fake terminal, which holds Welcome. */
async function start({ oldRecords, ...options }: Parameters<typeof fakeTerminal>[0] & { oldRecords?: OldRecords } = {}) {
  const fake = fakeTerminal({ env: TRUE_COLOR, ...options });
  return { fake, result: showSite(await open(fake), { kinds: KINDS, oldRecords }) };
}

describe('the Welcome screen', () => {
  it('lists the four stages and the three things to have ready', async () => {
    const { fake, result } = await start();
    const lines = readPlainLines(fake);
    const stages = lines.flatMap((line) => /^ {2}(\d)\. (\w+) +\S/.exec(line)?.slice(1).join(' ') ?? []);
    expect(stages).toEqual(['1 Site', '2 Accounts', '3 Review', '4 Build']);

    const heading = lines.indexOf('  Have these ready:');
    const needs = lines.slice(heading + 2, lines.indexOf('', heading + 2));
    expect(needs).toEqual([
      expect.stringContaining('GitHub account'),
      expect.stringContaining('Workers Paid plan'),
      expect.stringContaining('domain'),
    ]);
    fake.input.write(CTRL_C);
    await result;
  });

  it('each list opens with a line that ends in a colon, with a blank row under it', async () => {
    const { fake, result } = await start();
    const lines = readPlainLines(fake);
    for (const [opening, first] of [
      ['  Setup has four stages:', /^ {2}1\. Site/],
      ['  Have these ready:', /^ {2}• /],
    ] as const) {
      const at = lines.indexOf(opening);
      expect(at, opening).toBeGreaterThan(-1);
      expect(lines.slice(at + 1, at + 3)).toEqual(['', expect.stringMatching(first)]);
    }
    fake.input.write(CTRL_C);
    await result;
  });

  it('the stages are numbered and the things to have ready are bulleted', async () => {
    const { fake, result } = await start({ env: { ...TRUE_COLOR, CAIRN_THEME: 'dark' } });
    const lines = readPlainLines(fake);
    expect(lines.filter((line) => /^ {2}\d\. /.test(line)).map((line) => line.trim().split(' ')[0])).toEqual(['1.', '2.', '3.', '4.']);
    expect(lines.filter((line) => line.startsWith('  • '))).toHaveLength(3);
    // The numbers and the bullets are violet, and the stage names are bold.
    const painted = fake.lastLines().join('\n');
    expect(painted).toContain('\x1b[38;2;185;165;251m1.\x1b[39m \x1b[1mSite');
    expect(painted).toContain('\x1b[38;2;185;165;251m•\x1b[39m ');
    fake.input.write(CTRL_C);
    await result;
  });

  it('the stage text starts at the label column', async () => {
    const { fake, result } = await start();
    const lines = readPlainLines(fake);
    for (const text of ['Name the site', 'Sign in to Cloudflare', 'Check every', 'Approve three']) {
      const line = lines.find((drawn) => drawn.includes(text)) ?? '';
      expect(measureText(line.slice(0, line.indexOf(text))), text).toBe(2 + LABEL_WIDTH);
    }
    fake.input.write(CTRL_C);
    await result;
  });

  it('Enter moves on and Ctrl+C stops with code 130', async () => {
    const passed = await start();
    passed.fake.input.write('x \x1b[B\t');
    expect(readPlainLines(passed.fake).at(-1)).toContain('Enter continue');
    passed.fake.input.write(ENTER);
    expect(readPlainLines(passed.fake)).toContain('  Site name');
    expect(readPlainLines(passed.fake).join('\n')).not.toContain('Have these ready');
    passed.fake.input.write(CTRL_C);
    await passed.result;

    const stopped = await start();
    stopped.fake.input.write(CTRL_C);
    expect(await stopped.result).toEqual({ kind: 'stopped', code: 130 });
    // What stays in the scrollback is the plan, without the keys that no longer work.
    expect(readPlainLines(stopped.fake).join('\n')).toContain('Have these ready');
    expect(readPlainLines(stopped.fake).join('\n')).not.toContain('Ctrl+C');
  });

  it.each([60, 80, 120])('fits 24 rows at 60, 80, and 120 columns (%i)', async (columns) => {
    const { fake, result } = await start({ columns });
    const lines = fake.lastLines();
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.length).toBeLessThanOrEqual(24);
    expect(Math.max(...lines.map(measureText))).toBeLessThanOrEqual(columns);
    fake.input.write(CTRL_C);
    await result;
  });

  it('shows the old-records notice only when it is handed one', async () => {
    const readNotice = async (found?: Omit<OldRecords, 'remove'>) => {
      const { fake, result } = await start({ oldRecords: found && { ...found, remove: async () => {} }, columns: 60 });
      const lines = readPlainLines(fake);
      expect(lines.length).toBeLessThanOrEqual(24);
      expect(lines.at(-1)).toContain('Enter continue');
      fake.input.write(CTRL_C);
      await result;
      return lines.flatMap((line) => (line.startsWith('▌') ? [line.slice(1).trim()] : [])).join(' ');
    };
    expect(await readNotice()).toBe('');
    const folder = '~/.local/state/cairn';
    expect(await readNotice({ count: 3, folder })).toBe(
      `Setup found 3 records from an earlier version of cairn in ${folder}. They hold secrets. Setup deletes them when you continue.`,
    );
    expect(await readNotice({ count: 1, folder })).toContain('Setup found 1 record from');
    const longFolder = '/Users/samantha.lee/Library/Application Support/cairn/sites';
    expect(await readNotice({ count: 3, folder: longFolder })).toContain('Setup deletes them when you continue.');
  });

  it('Enter deletes the old records once, before the first question', async () => {
    const remove = vi.fn(async () => {});
    const { fake, result } = await start({ oldRecords: { count: 3, folder: '~/.config/cairn/sites', remove } });
    expect(remove).not.toHaveBeenCalled();
    fake.input.write(ENTER);
    expect(readPlainLines(fake).join('\n')).toContain('Deleting records from an earlier version of cairn.');
    await vi.waitFor(() => expect(readPlainLines(fake)).toContain('  Site name'));

    fake.input.write(ESCAPE);
    expect(readPlainLines(fake).join('\n')).toContain('Have these ready');
    expect(readPlainLines(fake).join('\n')).not.toContain('Setup found');
    fake.input.write(ENTER);
    expect(readPlainLines(fake)).toContain('  Site name');
    fake.input.write(CTRL_C);
    expect(await result).toEqual({ kind: 'stopped', code: 130 });
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('Ctrl+C on Welcome deletes no old record, and a failed deletion rejects', async () => {
    const remove = vi.fn(async () => {
      throw new Error('no permission');
    });
    const oldRecords = { count: 3, folder: '~/.config/cairn/sites', remove };
    const stopped = await start({ oldRecords });
    stopped.fake.input.write(CTRL_C);
    await stopped.result;
    expect(remove).not.toHaveBeenCalled();

    const failed = await start({ oldRecords });
    failed.fake.input.write(ENTER);
    await expect(failed.result).rejects.toThrow('no permission');
  });

  it('ASCII marks and one ink draw the same rows', async () => {
    const color = await start();
    const expected = readPlainLines(color.fake);
    expect(expected.join('')).toContain('─');
    color.fake.input.write(CTRL_C);
    await color.result;

    const cases = [
      { env: { ...TRUE_COLOR, NO_COLOR: '1' }, isAscii: false, isOneInk: true },
      { env: { ...TRUE_COLOR, LANG: 'C' }, isAscii: true, isOneInk: false },
      { env: { ...TRUE_COLOR, CAIRN_PLAIN: '1' }, isAscii: true, isOneInk: true },
    ];
    for (const { env, isAscii, isOneInk } of cases) {
      const { fake, result } = await start({ env });
      expect(readPlainLines(fake)).toEqual(isAscii ? expected.map((line) => line.replaceAll('─', '-').replaceAll('•', '-')) : expected);
      expect(fake.lastLines().join('').includes('\x1b')).toBe(!isOneInk);
      expect(/^[\x20-\x7e]*$/.test(readPlainLines(fake).join(''))).toBe(isAscii);
      fake.input.write(CTRL_C);
      await result;
    }
  });
});
