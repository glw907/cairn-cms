import { setImmediate } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { readKindChoices } from '../../lib/cli/setup/index.js';
import { showQuestions, type QuestionsOptions } from '../../lib/cli/term/index.js';
import { CTRL_C, ENTER, expectGivenBack, fakeTerminal, measureText, open, readPlainLines, TRUE_COLOR } from './_fake-terminal.js';

const UP = '\x1b[A';
const DOWN = '\x1b[B';
const LEFT = '\x1b[D';
const BACKSPACE = '\x7f';
/** The cells left of a field's value: the margin, the pointer, and a space. */
const FIELD_START = 4;

const KINDS: QuestionsOptions['kinds'] = [
  { id: 'journal', label: 'Journal', description: 'Dated entries.', themes: [] },
  { id: 'club', label: 'Rowing club', description: 'Pages about a club.', themes: [] },
  { id: 'shop', label: 'Shop', description: 'Things for sale.', themes: [] },
];

/** Asks the questions on a fake terminal, which holds the first one. */
function start({ kinds = KINDS, ...options }: Parameters<typeof fakeTerminal>[0] & Partial<QuestionsOptions> = {}) {
  const fake = fakeTerminal({ env: TRUE_COLOR, ...options });
  const result = showQuestions(open(fake), { kinds });
  return {
    fake,
    result,
    /** Sends each input in a read of its own, and waits for the question it leads to. */
    async send(...inputs: string[]) {
      for (const input of inputs) {
        fake.input.write(input);
        await setImmediate();
      }
    },
    readScreen: () => readPlainLines(fake).join('\n'),
    /** The label on the marked row. */
    readMarked: () => readPlainLines(fake).flatMap((line) => /^ {2}> (.+?)(?: {2}.*)?$/.exec(line)?.[1] ?? []),
    async stop() {
      fake.input.write(CTRL_C);
      expect(await result).toEqual({ kind: 'stopped', code: 130 });
      expectGivenBack(fake);
    },
  };
}

/** The field's value as the screen shows it, up to the cell the cursor needs. */
function readField({ fake }: ReturnType<typeof start>): string {
  const line = readPlainLines(fake).find((text) => text.startsWith('  > '));
  return line?.slice(FIELD_START).replace(/ $/, '') ?? '';
}

describe('the text field', () => {
  it('the cursor column equals the painted width for ASCII, CJK, an accented letter, and an emoji with a variation selector', async () => {
    const cases = [
      { typed: 'Field', width: 5 },
      { typed: '山と川', width: 6 },
      { typed: 'e\u0301te\u0301', width: 3 },
      { typed: '🏔\ufe0f', width: 2 },
    ];
    for (const { typed, width } of cases) {
      const run = start();
      await run.send(...typed);
      expect(readField(run)).toBe(typed);
      const cursor = run.fake.readCursor();
      expect(cursor?.column).toBe(FIELD_START + width);
      const line = readPlainLines(run.fake)[cursor?.line ?? -1];
      expect(line).toBe(`  > ${typed} `);
      expect(measureText(line)).toBe(FIELD_START + width + 1);
      await run.stop();
    }
  });

  it('Backspace removes an emoji that arrived as two key events', async () => {
    const run = start();
    await run.send('a', '🏔', '\ufe0f', 'b', LEFT, BACKSPACE);
    expect(readField(run)).toBe('ab');
    expect(run.fake.readCursor()?.column).toBe(FIELD_START + 1);
    await run.stop();
  });

  it('a paste lands whole with its line breaks dropped', async () => {
    const run = start();
    await run.send('A!', LEFT, '\x1b[200~ Field\r\nNotes\tby\n山\x1b[201~');
    expect(readField(run)).toBe('A FieldNotesby山!');
    await run.stop();
  });

  it('an empty name shows Enter a site name. and stays', async () => {
    const run = start();
    expect(run.readScreen()).not.toContain('Enter a site name.');
    for (const typed of ['', '  ']) {
      await run.send(typed, ENTER);
      expect(run.readScreen()).toContain('Enter a site name.');
      expect(run.fake.readCursor()).toBeDefined();
    }
    await run.send('F');
    expect(run.readScreen()).not.toContain('Enter a site name.');
    await run.stop();
  });

  it('a name wider than the window keeps the cursor on one line, also after the window narrows', async () => {
    const run = start({ columns: 80 });
    await run.send(`${'山'.repeat(60)}end`);
    expect(readField(run)).toMatch(/^山+end$/);
    const cursor = run.fake.readCursor();
    expect(cursor?.column).toBeLessThan(80);
    run.fake.resize({ columns: 60 });
    // The field's full line now takes two rows, with the cursor on the second, and every line above takes one.
    expect(run.fake.writes.at(-1)).toContain(`\x1b[${(cursor?.line ?? 0) + 1}A\r\x1b[J`);
    await run.stop();
  });
});

describe('the choice list', () => {
  it('Up on the first row and Down on the last stay put', async () => {
    const run = start();
    await run.send('F', ENTER, UP);
    expect(run.readMarked()).toEqual(['Journal']);
    await run.send(DOWN, DOWN, DOWN, DOWN);
    expect(run.readMarked()).toEqual(['Shop']);
    await run.send(UP);
    expect(run.readMarked()).toEqual(['Rowing club']);
    await run.stop();
  });

  it('the default is marked first, and Enter takes the marked row', async () => {
    const byDefault = start();
    await byDefault.send('Field Notes', ENTER);
    expect(byDefault.readMarked()).toEqual(['Journal']);
    await byDefault.send(ENTER);
    expect(byDefault.readMarked()).toEqual(['Block AI training']);
    await byDefault.send(ENTER);
    expect(await byDefault.result).toEqual({
      kind: 'finished',
      answer: { name: 'Field Notes', kind: 'journal', aiPosture: 'decline' },
    });

    const moved = start();
    await moved.send(' Field Notes ', ENTER, DOWN, ENTER, DOWN, ENTER);
    expect(await moved.result).toEqual({
      kind: 'finished',
      answer: { name: 'Field Notes', kind: 'club', aiPosture: 'invite' },
    });
  });
});

describe('the questions', () => {
  it('asks the name, then the kind, and the AI crawlers last', async () => {
    const run = start();
    // The question being asked is the first line in bold.
    const readAsked = () => run.fake.lastLines().find((line) => line.includes('\x1b[1m')) ?? '';
    expect(readAsked()).toContain('Site name');
    await run.send('Field Notes', ENTER);
    expect(readAsked()).toContain('Kind of site');
    await run.send(ENTER);
    expect(readAsked()).toContain('AI crawlers');
    await run.send(ENTER);
    expect((await run.result).kind).toBe('finished');
    expectGivenBack(run.fake);
    // What an answered question leaves in the scrollback has no keys, since they no longer work.
    expect(run.readScreen()).toMatch(/^ {2}AI crawlers +Block AI training$/);
  });

  it('offers each kind it is handed with its label and description', async () => {
    const run = start();
    await run.send('F', ENTER);
    const lines = readPlainLines(run.fake);
    for (const { label, description } of KINDS) {
      expect(lines.filter((line) => line.includes(label) && line.includes(description))).toHaveLength(1);
    }
    await run.stop();
  });

  it('takes the kinds the real reader returns', async () => {
    const kinds = await readKindChoices();
    const run = start({ kinds });
    await run.send('F', ENTER);
    expect(run.readMarked()).toEqual([kinds[0].label]);
    await run.send(...kinds.slice(1).map(() => DOWN), ENTER, ENTER);
    expect(await run.result).toMatchObject({ answer: { kind: kinds.at(-1)?.id } });
  });

  it('each question fits 24 rows at 60, 80, and 120 columns', async () => {
    const kinds = await readKindChoices();
    for (const columns of [60, 80, 120]) {
      const run = start({ columns, kinds });
      const expectFits = (label: string) => {
        const lines = run.fake.lastLines();
        expect(readPlainLines(run.fake)).toContain(`  ${label}`);
        expect(lines.length).toBeLessThanOrEqual(24);
        expect(Math.max(...lines.map(measureText))).toBeLessThanOrEqual(columns);
      };
      await run.send(ENTER);
      expectFits('Site name');
      await run.send(`\x1b[200~${'a long name '.repeat(40)}\x1b[201~`);
      expectFits('Site name');
      await run.send(ENTER);
      expectFits('Kind of site');
      await run.send(ENTER);
      expectFits('AI crawlers');
      await run.stop();
    }
  });

  it('ASCII marks name the arrow keys in words', async () => {
    const run = start({ env: { ...TRUE_COLOR, LANG: 'C' } });
    await run.send('F', ENTER);
    expect(run.readScreen()).toContain('Up/Down choose - Enter continue - Ctrl+C stop');
    expect(run.readScreen()).toMatch(/^[\x20-\x7e\n]*$/);
    await run.stop();
  });
});
