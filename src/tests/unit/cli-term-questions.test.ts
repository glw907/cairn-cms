import { describe, expect, it } from 'vitest';
import { readKindChoices } from '../../lib/cli/setup/index.js';
import { INK, KINDS, makeTheme, start } from './_fake-questions.js';
import { DARK, DOWN, ENTER, expectGivenBack, measureText, MUTED, readPlainLines, RED, TRUE_COLOR, UP, VIOLET } from './_fake-terminal.js';

const LEFT = '\x1b[D';
const BACKSPACE = '\x7f';
/** The cells left of a field's value: the margin, the pointer, and a space. */
const FIELD_START = 4;

/** The field's value as the screen shows it, up to the cell the cursor needs. */
function readField({ fake }: Awaited<ReturnType<typeof start>>): string {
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
      const run = await start();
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
    const run = await start();
    await run.send('a', '🏔', '\ufe0f', 'b', LEFT, BACKSPACE);
    expect(readField(run)).toBe('ab');
    expect(run.fake.readCursor()?.column).toBe(FIELD_START + 1);
    await run.stop();
  });

  it('a paste lands whole with its line breaks dropped', async () => {
    const run = await start();
    await run.send('A!', LEFT, '\x1b[200~ Field\r\nNotes\tby\n山\x1b[201~');
    expect(readField(run)).toBe('A FieldNotesby山!');
    await run.stop();
  });

  it('an empty name shows Enter a site name. and stays', async () => {
    const run = await start();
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
    const run = await start({ columns: 80 });
    await run.send(`${'山'.repeat(60)}end`);
    expect(readField(run)).toMatch(/^山+end$/);
    const cursor = run.fake.readCursor();
    expect(cursor?.column).toBeLessThan(80);
    run.fake.resize({ columns: 60 });
    // The title, the stage line, and the field's full line now take two rows each, with the cursor on the field's second.
    expect(run.fake.writes.at(-1)).toContain(`\x1b[${(cursor?.line ?? 0) + 3}A\r\x1b[J`);
    await run.stop();
  });
});

describe('the choice list', () => {
  it('Up on the first row and Down on the last stay put', async () => {
    const run = await start();
    await run.send('F', ENTER, UP);
    expect(run.readMarked()).toEqual(['Journal']);
    await run.send(DOWN, DOWN, DOWN, DOWN);
    expect(run.readMarked()).toEqual(['Shop']);
    await run.send(UP);
    expect(run.readMarked()).toEqual(['Rowing club']);
    await run.stop();
  });

  it('the default is marked first, and Enter takes the marked row', async () => {
    const byDefault = await start();
    await byDefault.send('Field Notes', ENTER);
    expect(byDefault.readMarked()).toEqual(['Journal']);
    await byDefault.send(ENTER);
    expect(byDefault.readMarked()).toEqual(['Block AI training']);
    await byDefault.send(ENTER);
    expect(await byDefault.result).toEqual({
      kind: 'finished',
      answer: { name: 'Field Notes', kind: 'journal', theme: 'plain', themeOptions: {}, aiPosture: 'decline' },
    });

    const moved = await start();
    await moved.send(' Field Notes ', ENTER, DOWN, ENTER, DOWN, ENTER);
    expect(await moved.result).toEqual({
      kind: 'finished',
      answer: { name: 'Field Notes', kind: 'club', theme: 'plain', themeOptions: {}, aiPosture: 'invite' },
    });
  });
});

describe('the questions', () => {
  it('asks the name, then the kind, and the AI crawlers last', async () => {
    const run = await start();
    expect(run.readAsked()).toBe('Site name');
    await run.send('Field Notes', ENTER);
    expect(run.readAsked()).toBe('Kind of site');
    await run.send(ENTER);
    expect(run.readAsked()).toBe('AI crawlers');
    await run.send(ENTER);
    expect((await run.result).kind).toBe('finished');
    expectGivenBack(run.fake);
    // What the questions leave in the scrollback is every answer, and no keys, since they no longer work.
    const left = readPlainLines(run.fake).filter((line) => line !== '');
    expect(left.map((line) => line.trim().split(/ {2,}/))).toEqual([
      ['DESCRIBE THE SITE', '1 of 4 · Site'],
      [expect.stringMatching(/^[━ ]+─/)],
      ['Site name', 'Field Notes'],
      ['Kind of site', 'Journal'],
      ['Theme', 'Plain is the theme for this kind of site.'],
      ['AI crawlers', 'Block AI training'],
    ]);
  });

  it('offers each kind it is handed with its label and description', async () => {
    const run = await start();
    await run.send('F', ENTER);
    const lines = readPlainLines(run.fake);
    for (const { label, description } of KINDS) {
      expect(lines.filter((line) => line.includes(label) && line.includes(description))).toHaveLength(1);
    }
    await run.stop();
  });

  it('takes the kinds the real reader returns', async () => {
    const kinds = await readKindChoices();
    const run = await start({ kinds });
    await run.send('F', ENTER);
    expect(run.readMarked()).toEqual([kinds[0].label]);
    await run.send(...kinds.slice(1).map(() => DOWN), ENTER);
    // Enter takes each later question's default.
    while (!run.readScreen().includes('  AI crawlers\n')) await run.send(ENTER);
    await run.send(ENTER);
    expect(await run.result).toMatchObject({ answer: { kind: kinds.at(-1)?.id } });
  });

  it('each question fits 24 rows at 60, 80, and 120 columns', async () => {
    const kinds = await readKindChoices();
    // Each theme setup can offer, by the presses of Down that mark it and its kind.
    const themes = kinds.flatMap((kind, kindIndex) => kind.themes.map((theme, index) => ({ kind, kindIndex, theme, index })));
    for (const columns of [60, 80, 120]) {
      for (const { kind, kindIndex, theme, index } of themes) {
        const run = await start({ columns, kinds });
        const expectFits = (label: string) => {
          const lines = run.fake.lastLines();
          const at = readPlainLines(run.fake).indexOf(`  ${label}`);
          expect(at).toBeGreaterThan(-1);
          expect(readPlainLines(run.fake)[at + 1], `the row under ${label} at ${columns} columns`).toBe('');
          expect(readPlainLines(run.fake)).toContainEqual(expect.stringMatching(/^ {2}DESCRIBE THE SITE .*1 of 4 · Site$/));
          expect(lines.length, `${label} of ${theme.name} at ${columns} columns`).toBeLessThanOrEqual(24);
          expect(Math.max(...lines.map(measureText))).toBeLessThanOrEqual(columns);
        };
        await run.send(ENTER);
        expectFits('Site name');
        await run.send(`\x1b[200~${'a long name '.repeat(40)}\x1b[201~`);
        expectFits('Site name');
        await run.send(ENTER);
        expectFits('Kind of site');
        await run.send(...Array<string>(kindIndex).fill(DOWN), ENTER);
        if (kind.themes.length > 1) {
          await run.send(...Array<string>(index).fill(DOWN));
          expectFits('Theme');
          await run.send(ENTER);
        }
        for (const [place, { label }] of theme.options.entries()) {
          expectFits(label);
          // Nobody picked a kind's only theme, so its name has to be in sight here.
          if (kind.themes.length === 1 && place === 0) expect(run.readScreen()).toContain(`${theme.name} is the theme`);
          await run.send(ENTER);
        }
        expectFits('AI crawlers');
        await run.stop();
      }
    }
  });

  it('the answers so far stay above the question, in one drawing', async () => {
    const run = await start();
    await run.send('Field Notes', ENTER, DOWN, ENTER);
    const lines = readPlainLines(run.fake);
    const places = ['1 of 4 · Site', 'Field Notes', 'Rowing club', '  AI crawlers'].map((text) => lines.findIndex((line) => line.includes(text)));
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    await run.stop();
  });

  it('Ctrl+C leaves every answer so far, in a window with no room for them too', async () => {
    const run = await start({ columns: 60, kinds: await readKindChoices() });
    await run.send('Field Notes', ENTER, DOWN, ENTER);
    expect(run.readScreen()).not.toContain('Kind of site');
    await run.stop();
    for (const label of ['Site name', 'Kind of site', 'Theme']) expect(run.readScreen()).toContain(`\n  ${label} `);
    // Nor does it offer keys that no longer work.
    expect(run.readScreen()).not.toMatch(/Ctrl\+C|Enter continue/);
  });

  it('the question name is a heading and its help is muted italic', async () => {
    const run = await start({ env: DARK });
    await run.send('Field Notes', ENTER);
    const lines = run.fake.lastLines();
    const heading = lines.indexOf(`  \x1b[1m${VIOLET}Kind of site\x1b[39m\x1b[22m`);
    expect(heading).toBeGreaterThan(0);
    expect(lines.slice(heading + 1, heading + 4)).toEqual(['', `  \x1b[3m${MUTED}This sets your starter pages and theme choices.\x1b[39m\x1b[23m`, '']);
    await run.stop();
  });

  it('one Next line names the questions still to come', async () => {
    const readNext = (run: Awaited<ReturnType<typeof start>>) => readPlainLines(run.fake).filter((line) => line.includes('Next:'));
    const run = await start({ env: DARK, rows: 30, kinds: [{ ...KINDS[0], themes: [makeTheme('Bare'), makeTheme('Inked', [INK])] }] });
    expect(readNext(run)).toEqual(['  Next: kind of site, theme, AI crawlers']);
    expect(run.readPainted()).toContain(`\x1b[3m${MUTED}Next: `);
    await run.send('F', ENTER);
    expect(readNext(run)).toEqual(['  Next: theme, AI crawlers']);
    await run.send(ENTER);
    expect(readNext(run)).toEqual(['  Next: AI crawlers']);
    // The second theme brings a question of its own.
    await run.send(DOWN, ENTER);
    expect(run.readAsked()).toBe('Ink');
    expect(readNext(run)).toEqual(['  Next: AI crawlers']);
    await run.send(ENTER);
    expect(readNext(run)).toEqual([]);
    await run.stop();
  });

  it('a refused answer shows in a callout with the failing mark in the margin', async () => {
    const run = await start({ env: DARK });
    await run.send(ENTER);
    const lines = run.fake.lastLines();
    const refused = lines.findIndex((line) => line.includes('Enter a site name.'));
    expect(lines[refused]).toBe(`${RED}▌\x1b[39m ${RED}■\x1b[39m Enter a site name.`);
    expect([lines[refused - 1], lines[refused + 1]]).toEqual(['', '']);
    await run.stop();
  });

  it('a window too short drops the blank row above the title, then the Next line, then the oldest answers', async () => {
    const options = Array.from({ length: 6 }, (_, index) => ({ ...INK, key: `ink${index}`, label: `Ink ${index}` }));
    const answers = ['Site name', 'Kind of site', 'Theme', 'Ink 0', 'Ink 1', 'Ink 2', 'Ink 3'];
    const run = await start({ columns: 60, rows: 50, kinds: [{ ...KINDS[0], themes: [makeTheme('Inked', options)] }] });
    await run.send('F', ENTER, ENTER, ENTER, ENTER, ENTER, ENTER);
    expect(run.readAsked()).toBe('Ink 4');

    const seen: string[] = [];
    for (let rows = 50; rows >= 24; rows -= 1) {
      run.fake.resize({ rows });
      const lines = readPlainLines(run.fake);
      expect(lines.length).toBeLessThanOrEqual(rows);
      const kept = answers.filter((label) => lines.some((line) => line.startsWith(`  ${label}  `)));
      // The answers left are always the latest ones.
      expect(kept).toEqual(answers.slice(answers.length - kept.length));
      const state = `${lines[0] === '' ? 'blank ' : ''}${lines.some((line) => line.includes('Next:')) ? 'next ' : ''}${kept.length}`;
      if (seen.at(-1) !== state) seen.push(state);
    }
    expect(seen.slice(0, 4)).toEqual(['blank next 7', 'next 7', '7', '6']);
    await run.stop();
  });

  it('a list longer than its room scrolls, keeps five choices and the marked one in view, and counts the rest above and below', async () => {
    const labels = Array.from({ length: 20 }, (_, index) => `Kind ${String(index + 1).padStart(2, '0')}`);
    for (const [description, env, countOf] of [
      ['Short.', TRUE_COLOR, { above: /^ {4}↑ (\d+) more$/, below: /^ {4}↓ (\d+) more$/ }],
      // At 60 columns this wraps, so each choice takes two lines and a blank one.
      ['A description too long for one line of the window.', { ...TRUE_COLOR, LANG: 'C' }, { above: /^ {4}\.\.\. (\d+) more above$/, below: /^ {4}\.\.\. (\d+) more below$/ }],
    ] as const) {
      const run = await start({ columns: 60, env, kinds: labels.map((label) => ({ ...KINDS[0], id: label, label, description })) });
      await run.send('F', ENTER);
      for (const [index, marked] of labels.entries()) {
        const lines = readPlainLines(run.fake);
        const readCount = (side: 'above' | 'below') => Number(lines.flatMap((line) => countOf[side].exec(line)?.[1] ?? [])[0] ?? 0);
        const shown = lines.flatMap((line) => /^ {2}[> ] (Kind \d\d)/.exec(line)?.[1] ?? []);
        expect(run.readMarked()).toEqual([marked]);
        expect(shown.length).toBeGreaterThanOrEqual(5);
        expect(shown).toEqual(labels.slice(readCount('above'), labels.length - readCount('below')));
        expect(shown).toContain(marked);
        expect(lines.length).toBeLessThanOrEqual(24);
        if (index < labels.length - 1) await run.send(DOWN);
      }
      await run.stop();
    }
  });

  it('a blank line parts the choices only when one of them wraps', async () => {
    for (const [kinds, isParted] of [[await readKindChoices(), true], [KINDS, false]] as const) {
      const run = await start({ columns: 60, kinds });
      await run.send('F', ENTER);
      const lines = readPlainLines(run.fake);
      const second = lines.findIndex((line) => line.startsWith(`    ${kinds[1].label}`));
      expect(second).toBeGreaterThan(0);
      expect(lines[second - 1] === '').toBe(isParted);
      await run.stop();
    }
  });

  it('ASCII marks name the arrow keys in words', async () => {
    const run = await start({ env: { ...TRUE_COLOR, LANG: 'C' } });
    await run.send('F', ENTER);
    expect(run.readScreen()).toContain('Up/Down choose   Enter continue   Esc back   Ctrl+C stop');
    expect(run.readScreen()).toMatch(/^[\x20-\x7e\n]*$/);
    await run.stop();
  });
});
