// The way through setup's first stage and back, on the runner that a stage's steps share.
import { describe, expect, it } from 'vitest';
import type { ThemeChoice } from '../../lib/cli/setup/index.js';
import { runSequence, type SiteOptions } from '../../lib/cli/term/index.js';
import { createStep, type Question } from '../../lib/cli/term/sequence.js';
import { fillColors, KINDS, start } from './_fake-questions.js';
import { DOWN, drive, ENTER, ESCAPE, fakeTerminal, open, readPlainLines, TRUE_COLOR, UP } from './_fake-terminal.js';

type Run = Awaited<ReturnType<typeof start>>;

const INK = { key: 'ink', label: 'Ink', values: [{ value: 'sea', label: 'Sea ink' }, { value: 'moss', label: 'Moss ink' }] };

const makeTheme = (name: string): ThemeChoice => ({
  id: name.toLowerCase(),
  name,
  description: `${name} description.`,
  options: [INK],
  sampleColors: () => fillColors({}),
});

/** Two kinds with the same two themes, each with an option, and a kind with one plain theme. */
const THEMED: SiteOptions['kinds'] = [
  { id: 'paper', label: 'Paper', description: 'A paper.', themes: [makeTheme('Amber'), makeTheme('Teal')] },
  { id: 'zine', label: 'Zine', description: 'A zine.', themes: [makeTheme('Amber'), makeTheme('Teal')] },
  KINDS[0],
];

/** Answers up to the AI question: Field Notes, Paper, Teal, and Moss ink. */
async function startAnswered(): Promise<Run> {
  const run = await start({ kinds: THEMED });
  await run.send('Field Notes', ENTER, ENTER, DOWN, ENTER, DOWN, ENTER);
  expect(run.readAsked()).toBe('AI crawlers');
  return run;
}

const readKeyLine = ({ fake }: Pick<Run, 'fake'>) => readPlainLines(fake).at(-1);

describe('the way back', () => {
  it('Escape on a question goes to the one before and keeps every answer', async () => {
    const run = await startAnswered();
    for (const label of ['Ink', 'Theme', 'Kind of site', 'Site name']) {
      await run.send(ESCAPE);
      expect(run.readAsked()).toBe(label);
    }
    // Enter alone takes each answer as it was given.
    await run.send(ENTER, ENTER, ENTER, ENTER, ENTER);
    expect(await run.result).toEqual({
      kind: 'finished',
      answer: { name: 'Field Notes', kind: 'paper', theme: 'teal', themeOptions: { ink: 'moss' }, aiPosture: 'decline' },
    });
  });

  it('Escape on the first question goes back to Welcome, and on Welcome does nothing', async () => {
    const run = await start();
    await run.send('Field Notes', ENTER, ESCAPE);
    expect(run.readAsked()).toBe('Site name');
    await run.send(ESCAPE);
    const welcome = run.readScreen();
    expect(welcome).toContain('SET UP A NEW SITE');
    await run.send(ESCAPE);
    expect(run.readScreen()).toBe(welcome);
    await run.send(ENTER);
    expect(run.readScreen()).toContain('  > Field Notes');
    await run.stop();
  });

  it('an answer given before shows as the marked choice when its question comes back', async () => {
    const run = await startAnswered();
    for (const label of ['Moss ink', 'Teal', 'Paper', 'Field Notes']) {
      await run.send(ESCAPE);
      expect(run.readMarked()).toEqual([label]);
    }
    await run.stop();
  });

  it('text typed and not entered is dropped on the way back', async () => {
    const run = await start();
    await run.send('Field Notes', ENTER, ESCAPE, ' and more');
    expect(run.readMarked()).toEqual(['Field Notes and more']);
    await run.send(ESCAPE, ENTER);
    expect(run.readMarked()).toEqual(['Field Notes']);
    await run.stop();
  });

  it('a step that was skipped is skipped on the way back', async () => {
    const run = await start();
    await run.send('Field Notes', ENTER, ENTER);
    expect(run.readAsked()).toBe('AI crawlers');
    await run.send(ESCAPE);
    expect(run.readAsked()).toBe('Kind of site');
    await run.stop();
  });
});

describe('a changed answer', () => {
  it('a different kind drops the theme and its options, and the same kind keeps them', async () => {
    const same = await startAnswered();
    await same.send(ESCAPE, ESCAPE, ESCAPE, ENTER);
    expect(same.readMarked()).toEqual(['Teal']);
    await same.send(ENTER);
    expect(same.readMarked()).toEqual(['Moss ink']);
    await same.stop();

    const changed = await startAnswered();
    await changed.send(ESCAPE, ESCAPE, ESCAPE, DOWN, ENTER);
    expect(changed.readMarked()).toEqual(['Amber']);
    // The same theme as before, whose option still starts over.
    await changed.send(DOWN, ENTER);
    expect(changed.readMarked()).toEqual(['Sea ink']);
    await changed.stop();
  });

  it('a different theme drops its options', async () => {
    const run = await startAnswered();
    await run.send(ESCAPE, ESCAPE, UP, ENTER);
    expect(run.readMarked()).toEqual(['Sea ink']);
    await run.send(ENTER, ENTER);
    expect(await run.result).toMatchObject({ answer: { theme: 'amber', themeOptions: { ink: 'sea' } } });
  });
});

describe('what a sequence draws', () => {
  it('the key line names Esc only where Esc does something', async () => {
    const run = await start();
    expect(readKeyLine(run)).toBe('  Enter continue   Esc back   Ctrl+C stop');
    await run.send('F', ENTER);
    expect(readKeyLine(run)).toBe('  ↑↓ choose   Enter continue   Esc back   Ctrl+C stop');
    await run.send(ESCAPE, ESCAPE);
    expect(readKeyLine(run)).toBe('  Enter continue   Ctrl+C stop');
    await run.stop();

    // With no page before it, the first question has nothing to go back to.
    const question: Question<null, string> = {
      label: 'Account',
      initial: null,
      hasGap: false,
      drawInput: () => [],
      keys: [],
      update: (state) => ({ state, answer: 'mine' }),
      describe: (answer) => answer,
    };
    const fake = fakeTerminal({ env: TRUE_COLOR });
    const result = runSequence<{ first?: string; second?: string }, string>(await open(fake), {
      title: 'Connect your accounts',
      stage: 'Accounts',
      initial: {},
      listSteps: (draft) => [
        createStep(question, draft.first, (first) => ({ ...draft, first })),
        createStep({ ...question, label: 'Domain' }, draft.second, (second) => ({ ...draft, second })),
      ],
      finish: ({ first, second }) => `${first} ${second}`,
    });
    const alone = drive(fake, result);
    expect(readKeyLine({ fake })).toBe('  Enter continue   Ctrl+C stop');
    await alone.send(ESCAPE);
    expect(readPlainLines(fake)).toContain('  Account');
    await alone.send(ENTER);
    expect(readKeyLine({ fake })).toBe('  Enter continue   Esc back   Ctrl+C stop');
    await alone.stop();
  });

  it('a passed Welcome is erased, and a finished sequence leaves its title, stage line, and answers without keys', async () => {
    const run = await start();
    // The first question takes Welcome's rows, so the scrollback never holds it.
    const welcomeRows = run.fake.writes.filter((text) => text.includes('SET UP A NEW SITE')).at(-1)?.split('\r\n').length ?? 0;
    expect(run.fake.writes.at(-1)).toContain(`\x1b[${welcomeRows - 1}A\r\x1b[J`);
    expect(run.readScreen()).not.toContain('SET UP A NEW SITE');

    await run.send('Field Notes', ENTER, ENTER, ENTER);
    await run.result;
    const left = readPlainLines(run.fake).filter((line) => line !== '');
    expect(left[0]).toMatch(/^ {2}DESCRIBE THE SITE .*1 of 4 · Site$/);
    expect(left[1]).toMatch(/^ {2}━+ ─/);
    expect(left.slice(2).map((line) => line.trim().split(/ {2,}/)[0])).toEqual(['Site name', 'Kind of site', 'Theme', 'AI crawlers']);
    expect(left.join('\n')).not.toMatch(/Enter|Esc|Ctrl\+C/);
  });
});
