import { describe, expect, it } from 'vitest';
import { readKindChoices, type KindChoice, type ThemeChoice } from '../../lib/cli/setup/index.js';
import { showQuestions, showReview, showWelcome, type AccountRow, type SiteAnswers } from '../../lib/cli/term/index.js';
import { fillColors } from './_fake-questions.js';
import { DOWN, drive, ENTER, expectGivenBack, fakeTerminal, measureText, open, readPlainLines, sendKeys, TRUE_COLOR, UP } from './_fake-terminal.js';

const ESCAPE = '\x1b';

function makeTheme(name: string, options: ThemeChoice['options'] = []): ThemeChoice {
  return { id: name.toLowerCase(), name, description: `${name} description.`, options, sampleColors: () => fillColors({}) };
}

const INK = { key: 'ink', label: 'Ink', values: [{ value: 'sea', label: 'Sea ink' }, { value: 'moss', label: 'Moss ink' }] };
const PAPER_SIZE = { key: 'size', label: 'Paper size', values: [{ value: 'a4', label: 'A4 sheet' }, { value: 'a5', label: 'A5 sheet' }] };
const KINDS: KindChoice[] = [
  { id: 'club', label: 'Club', description: 'A club.', themes: [makeTheme('Slate')] },
  { id: 'paper', label: 'Paper', description: 'A paper.', themes: [makeTheme('Amber'), makeTheme('Teal', [INK, PAPER_SIZE])] },
];
const CLUB: SiteAnswers = { name: 'Field Notes', kind: 'club', theme: 'slate', themeOptions: {}, aiPosture: 'decline' };
const PAPER: SiteAnswers = { ...CLUB, kind: 'paper', theme: 'teal', themeOptions: { ink: 'moss', size: 'a5' }, aiPosture: 'invite' };

/** The names setup would use when the plain ones are taken. */
const ACCOUNTS: AccountRow[] = [
  { label: 'Domain', value: 'example.com' },
  { label: 'Address', value: 'field-notes-2.example.com' },
  { label: 'Sign-in email', value: 'sam@example.com' },
  { label: 'Repository', value: 'example/field-notes-2' },
  { label: 'Worker', value: 'field-notes-2' },
  { label: 'Database', value: 'field-notes-2-auth' },
  { label: 'Bucket', value: 'field-notes-2-media' },
  { label: 'GitHub App', value: 'field-notes-2-cairn' },
  { label: 'Folder', value: '~/field-notes-2' },
];

/** Shows the screen on a fake terminal, which holds the first drawing. */
async function start({ kinds = KINDS, answers = PAPER, columns = 80 }: { kinds?: KindChoice[]; answers?: SiteAnswers; columns?: number } = {}) {
  const fake = fakeTerminal({ env: TRUE_COLOR, columns });
  const result = showReview(await open(fake), { kinds, answers, accounts: ACCOUNTS });
  const readLines = () => readPlainLines(fake);
  return {
    fake,
    result,
    readLines,
    ...drive(fake, result),
    /** The value beside a label, or nothing when no row has the label. */
    readValue: (label: string) =>
      readLines().flatMap((line) => (line.slice(4).startsWith(label.padEnd(16)) ? [line.slice(20)] : []))[0],
    /** The marked row and what is marked inside it, or nothing while no question is open. */
    readOpen: () => {
      const marks = readLines().flatMap((line) => /^ +> (.+?)(?: {2}.*)?$/.exec(line)?.[1].trim() ?? []);
      return marks.length > 1 ? marks : undefined;
    },
  };
}

describe('the rows of Review', () => {
  it('shows every site answer and every account row it is handed', async () => {
    const run = await start();
    const site = { 'Site name': 'Field Notes', 'Kind of site': 'Paper', Theme: 'Teal', Ink: 'Moss ink', 'Paper size': 'A5 sheet', 'AI crawlers': 'Allow AI training' };
    for (const [label, value] of Object.entries(site)) expect(run.readValue(label), label).toBe(value);
    for (const { label, value } of ACCOUNTS) expect(run.readValue(label), label).toBe(value);
    await run.stop();
  });

  it('Enter on a site row changes it in place', async () => {
    const run = await start({ answers: CLUB });
    await run.send(ENTER);
    // The field opens on the name as it is, among the other rows.
    expect(run.readLines()).toContain('      > Field Notes ');
    expect(run.readValue('Kind of site')).toBe('Club');
    for (const { label, value } of ACCOUNTS) expect(run.readValue(label), label).toBe(value);
    await run.send(' 2', ENTER);
    expect(run.readValue('Site name')).toBe('Field Notes 2');

    await run.send(DOWN, DOWN, ENTER);
    expect(run.readOpen()).toEqual(['AI crawlers', 'Block AI training']);
    expect(run.readValue('Site name')).toBe('Field Notes 2');
    await run.send(DOWN, ENTER);
    expect(run.readValue('AI crawlers')).toBe('Allow AI training');
    expect(run.readMarked()).toEqual(['AI crawlers']);
    await run.stop();
  });

  it('an open question starts at the answer it has', async () => {
    const run = await start();
    await run.send(DOWN, DOWN, DOWN, ENTER);
    expect(run.readOpen()).toEqual(['Ink', 'Moss ink']);
    await run.send(ENTER);
    expect(run.readValue('Ink')).toBe('Moss ink');
    await run.stop();
  });

  it('changing the kind asks the theme and its options again', async () => {
    const run = await start({ answers: CLUB });
    await run.send(DOWN, ENTER, DOWN, ENTER);
    expect(run.readOpen()).toEqual(['Theme', 'Amber']);
    await run.send(DOWN, ENTER);
    expect(run.readOpen()).toEqual(['Ink', 'Sea ink']);
    await run.send(DOWN, ENTER);
    expect(run.readOpen()).toEqual(['Paper size', 'A4 sheet']);
    await run.send(ENTER);
    expect(['Kind of site', 'Theme', 'Ink', 'Paper size'].map(run.readValue)).toEqual(['Paper', 'Teal', 'Moss ink', 'A4 sheet']);

    // The kind it had, taken again, asks nothing.
    await run.send(ENTER, ENTER);
    expect(run.readOpen()).toBeUndefined();
    // A kind with one theme takes it, and the old theme's options go.
    await run.send(ENTER, UP, ENTER);
    expect(['Kind of site', 'Theme', 'Ink'].map(run.readValue)).toEqual(['Club', 'Slate', undefined]);
    await run.stop();
  });

  it('Escape leaves every answer as it was, also partway through a new kind', async () => {
    const run = await start({ answers: CLUB });
    const before = run.readLines();
    await run.send(DOWN, ENTER, DOWN, ENTER);
    expect(run.readOpen()).toContain('Theme');
    run.fake.input.write(ESCAPE);
    // Node holds a lone Escape for a moment, to see whether more of a sequence follows it.
    await expect.poll(run.readOpen).toBeUndefined();
    await run.send(UP);
    expect(run.readLines()).toEqual(before);
    await run.stop();
  });

  it('an account row cannot be changed', async () => {
    const run = await start();
    const marked = run.readMarked();
    for (let press = 0; press < 20; press += 1) {
      await run.send(DOWN);
      marked.push(...run.readMarked());
    }
    expect([...new Set(marked)]).toEqual(['Site name', 'Kind of site', 'Theme', 'Ink', 'Paper size', 'AI crawlers', 'Create the site']);
    await run.stop();
  });
});

describe('the size of Review', () => {
  it('fits 24 rows at 60, 80, and 120 columns with the longest sample names', async () => {
    const kinds = await readKindChoices();
    const sites = kinds.flatMap((kind) => kind.themes.map((theme) => ({ kind, theme })));
    for (const columns of [60, 80, 120]) {
      for (const { kind, theme } of sites) {
        for (const name of ['Field Notes', 'a long name '.repeat(40).trim()]) {
          const themeOptions = Object.fromEntries(theme.options.map(({ key, values }) => [key, values[0].value]));
          const run = await start({ kinds, columns, answers: { ...CLUB, name, kind: kind.id, theme: theme.id, themeOptions } });
          const expectFits = (what: string) => {
            const lines = run.fake.lastLines();
            expect(lines.length, `${what} of ${theme.name} at ${columns} columns`).toBeLessThanOrEqual(24);
            expect(Math.max(...lines.map(measureText))).toBeLessThanOrEqual(columns);
          };
          expectFits('the list');
          for (const { label, value } of ACCOUNTS) expect(run.readValue(label), label).toBe(value);
          while (run.readMarked()[0] !== 'Create the site') {
            const [label] = run.readMarked();
            await run.send(ENTER);
            expect(run.readOpen()?.[0]).toBe(label);
            expectFits(label);
            await run.send(ENTER, DOWN);
          }
          await run.stop();
        }
      }
    }
  });
});

describe('the end of Review', () => {
  it('Create the site resolves with the answers', async () => {
    const run = await start();
    await run.send(DOWN, DOWN, DOWN, ENTER, UP, ENTER, ...Array<string>(3).fill(DOWN));
    expect(run.readMarked()).toEqual(['Create the site']);
    expect(run.readLines().join('\n')).toContain('Enter create');
    await run.send(ENTER);
    expect(await run.result).toEqual({ kind: 'finished', answer: { ...PAPER, themeOptions: { ink: 'sea', size: 'a5' } } });
    // The settings stay in the scrollback, without the keys that no longer work.
    expect(run.readValue('Ink')).toBe('Sea ink');
    expect(run.readLines().join('\n')).not.toContain('Ctrl+C');
    expectGivenBack(run.fake);
  });

  it('Ctrl+C leaves the settings as they were kept, without the keys, also from an open question', async () => {
    for (const typed of [[], [ENTER, ' 2']]) {
      const run = await start();
      await run.send(...typed);
      expect(run.readLines().join('\n')).toContain('Enter');
      await run.stop();
      expect(run.readValue('Site name')).toBe('Field Notes');
      for (const { label, value } of ACCOUNTS) expect(run.readValue(label), label).toBe(value);
      expect(run.readLines().join('\n')).not.toMatch(/Ctrl\+C|Enter|Esc/);
    }
  });

  it('the flow from Welcome to Review shows the cursor and leaves raw mode at its end', async () => {
    const fake = fakeTerminal({ env: TRUE_COLOR });
    const terminal = await open(fake);
    const welcomed = showWelcome(terminal);
    fake.input.write(ENTER);
    expect(await welcomed).toMatchObject({ kind: 'finished' });

    const asked = showQuestions(terminal, { kinds: KINDS });
    await sendKeys(fake, ['Field Notes', ENTER, ENTER, ENTER]);
    const questions = await asked;
    if (questions.kind !== 'finished') throw new Error('the questions stopped');

    const reviewed = showReview(terminal, { kinds: KINDS, answers: questions.answer, accounts: ACCOUNTS });
    fake.input.write(UP + DOWN.repeat(9) + ENTER);
    expect(await reviewed).toEqual({ kind: 'finished', answer: CLUB });
    expectGivenBack(fake);
  });
});
