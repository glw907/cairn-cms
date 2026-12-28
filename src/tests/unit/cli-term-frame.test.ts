// What setup's screens share: the title, the stage line, the keys, a heading, and the column of the values.
import { describe, expect, it } from 'vitest';
import { showProgress, showReview, showWelcome, type ProgressOptions } from '../../lib/cli/term/index.js';
import { KINDS, start as startQuestions } from './_fake-questions.js';
import { CTRL_C, DOWN, ENTER, fakeTerminal, measureText, open, readPlainLines, TRUE_COLOR, type FakeTerminal } from './_fake-terminal.js';

const DARK = { ...TRUE_COLOR, CAIRN_THEME: 'dark' };
const VIOLET = '\x1b[38;2;185;165;251m';
const RED = '\x1b[38;2;255;142;134m';
const MUTED = '\x1b[38;2;168;164;158m';
const ANSWERS = { name: 'Field Notes', kind: 'journal', theme: 'plain', themeOptions: {}, aiPosture: 'decline' } as const;
const STEPS = ['files', 'services', 'deploy', 'sign-in'].map((id) => ({ id, label: `Step ${id}` }));
const FAILURE = { happened: 'The build stopped.', did: 'Setup pushed the site.', left: 'The repository.', do: 'Run it again.' };

type Options = Parameters<typeof fakeTerminal>[0];

async function startWelcome(options: Options = {}) {
  const fake = fakeTerminal({ env: DARK, ...options });
  return { fake, result: showWelcome(await open(fake)) };
}

async function startReview(options: Options = {}) {
  const fake = fakeTerminal({ env: DARK, ...options });
  const accounts = [{ label: 'Domain', value: 'example.com' }];
  return { fake, result: showReview(await open(fake), { kinds: KINDS, answers: ANSWERS, accounts }) };
}

/** Runs the Progress screen until the run has ended and left its last drawing. */
async function finishProgress(run: ProgressOptions['run'], options: Options = {}): Promise<FakeTerminal> {
  const fake = fakeTerminal({ env: DARK, ...options });
  await showProgress(await open(fake), { siteName: 'Field Notes', steps: STEPS, stopLine: 'Nothing else changes.', run });
  return fake;
}

const failAt = (at: number): ProgressOptions['run'] => async (report) => {
  for (const { id } of STEPS.slice(0, at)) report({ kind: 'step_done', step: id });
  report({ kind: 'step_failed', step: STEPS[at].id, failure: FAILURE });
};

const finishAll: ProgressOptions['run'] = async (report) => report({ kind: 'summary' });

async function stop({ fake, result }: { fake: FakeTerminal; result: Promise<unknown> }) {
  fake.input.write(CTRL_C);
  await result;
}

/** The index of the title, which is the first line that isn't blank. */
const findTitle = (fake: FakeTerminal) => readPlainLines(fake).findIndex((line) => line !== '');

/** The segments of the stage line, each as its filled and its empty cells. */
function readSegments(fake: FakeTerminal) {
  const segments = readPlainLines(fake)[findTitle(fake) + 1].trim().split(' ');
  return segments.map((segment) => {
    expect(segment).toMatch(/^━*─*$/);
    const filled = segment.lastIndexOf('━') + 1;
    return [filled, segment.length - filled];
  });
}

const readPaintedStageLine = (fake: FakeTerminal) => fake.lastLines()[findTitle(fake) + 1];

describe('the top of a screen', () => {
  it('a title is in capitals with its place at the right end of the same row', async () => {
    for (const columns of [60, 80, 120]) {
      const questions = await startQuestions({ columns });
      const review = await startReview({ columns });
      const ended = await finishProgress(finishAll, { columns });
      const cases = [
        [questions.fake, 'DESCRIBE THE SITE', '1 of 4 · Site'],
        [review.fake, 'REVIEW THE SETTINGS', '3 of 4 · Review'],
        [ended, 'YOUR SITE IS SET UP', '4 of 4 · Build · 0:00'],
      ] as const;
      for (const [fake, title, place] of cases) {
        const row = readPlainLines(fake)[findTitle(fake)];
        expect(row.startsWith(`  ${title}  `), row).toBe(true);
        expect(row.endsWith(`  ${place}`), row).toBe(true);
        // The right margin is as wide as the left one.
        expect(measureText(row)).toBe(columns - 2);
      }
      await stop(questions);
      await stop(review);
    }
    const welcome = await startWelcome();
    expect(readPlainLines(welcome.fake)[findTitle(welcome.fake)]).toBe('  SET UP A NEW SITE');
    await stop(welcome);
  });

  it('the stage line has four segments, and the current one fills by the share done', async () => {
    const welcome = await startWelcome();
    expect(readSegments(welcome.fake)).toEqual([[0, 19], [0, 18], [0, 18], [0, 18]]);
    await stop(welcome);

    // The kind's only theme counts as done with the kind, so three of the four questions are asked.
    const questions = await startQuestions();
    const filled = [readSegments(questions.fake)];
    for (const typed of [['F', ENTER], [ENTER], [ENTER]]) {
      await questions.send(...typed);
      filled.push(readSegments(questions.fake));
    }
    const rest = [[0, 18], [0, 18], [0, 18]];
    // A stage that has begun shows it, though nothing in it is done.
    expect(filled).toEqual([[1, 18], [5, 14], [14, 5], [19, 0]].map((current) => [current, ...rest]));

    const review = await startReview();
    expect(readSegments(review.fake)).toEqual([[19, 0], [18, 0], [18, 0], [0, 18]]);
    const [done, , , left] = readPaintedStageLine(review.fake).trim().split(' ');
    expect(done).toContain(`${VIOLET}━`);
    expect(left).toContain(`${MUTED}─`);
    await stop(review);

    expect(readSegments(await finishProgress(failAt(2)))[3]).toEqual([9, 9]);
    expect(readSegments(await finishProgress(finishAll))[3]).toEqual([18, 0]);
  });

  it('a failed stage draws its segment in the failing color', async () => {
    for (const at of [0, 2]) {
      const line = readPaintedStageLine(await finishProgress(failAt(at)));
      expect(line.split(RED)).toHaveLength(2);
      expect(line.split(RED)[1]).toMatch(/^━+\x1b/);
      // The three stages before it stay as they finished.
      expect(line.split(RED)[0].split(VIOLET)).toHaveLength(4);
      expect(line.split(RED)[1]).not.toContain(VIOLET);
    }
    expect(readPaintedStageLine(await finishProgress(finishAll))).not.toContain(RED);
  });
});

describe('the parts of a screen', () => {
  it('a key is bold, its action muted, and three spaces part two keys', async () => {
    const review = await startReview();
    const drawKey = (key: string, action: string) => `\x1b[1m${key}\x1b[22m${MUTED} ${action}\x1b[39m`;
    expect(review.fake.lastLines().at(-1)).toBe(
      `  ${drawKey('↑↓', 'choose')}   ${drawKey('Enter', 'change')}   ${drawKey('Ctrl+C', 'stop')}`,
    );
    await stop(review);
  });

  it('every table value starts at the same column', async () => {
    const welcome = await startWelcome();
    const questions = await startQuestions();
    await questions.send('Field Notes', ENTER, DOWN);
    const review = await startReview();
    const failed = await finishProgress(failAt(1));
    const values: [FakeTerminal, string[]][] = [
      [welcome.fake, ['Name the site', 'Approve access', 'Check every', 'Create the site']],
      [questions.fake, ['Field Notes', 'Dated entries.', 'Pages about']],
      [review.fake, ['Field Notes', 'Journal', 'Plain', 'Block AI', 'example.com']],
      [failed, ['Field Notes', FAILURE.happened, FAILURE.did, FAILURE.left, FAILURE.do]],
    ];
    for (const [fake, texts] of values) {
      for (const text of texts) {
        const line = readPlainLines(fake).find((drawn) => drawn.includes(text)) ?? '';
        expect(measureText(line.slice(0, line.indexOf(text))), text).toBe(19);
      }
    }
    for (const run of [welcome, questions, review]) await stop(run);
  });

  it('a heading is bold with a blank row under it', async () => {
    const welcome = await startWelcome();
    const at = readPlainLines(welcome.fake).indexOf('  Have these ready');
    expect(welcome.fake.lastLines()[at]).toBe(`  \x1b[1m${VIOLET}Have these ready\x1b[39m\x1b[22m`);
    expect(readPlainLines(welcome.fake)[at + 1]).toBe('');
    expect(readPlainLines(welcome.fake)[at + 2]).not.toBe('');
    await stop(welcome);
  });

  it('ASCII marks draw the stage line and the separators in ASCII', async () => {
    const fake = await finishProgress(failAt(2), { env: { ...DARK, CAIRN_PLAIN: '1' } });
    const lines = readPlainLines(fake);
    const title = findTitle(fake);
    expect(lines[title]).toMatch(/^ {2}SETUP DIDN'T FINISH +4 of 4 - Build - 0:00$/);
    const full = '='.repeat(18);
    expect(lines[title + 1]).toBe(`  =${full} ${full} ${full} ${'='.repeat(9)}${'-'.repeat(9)}`);
    expect(lines.find((line) => line.includes('What happened'))).toMatch(/^\| What happened/);
    expect(lines.join('')).toMatch(/^[\x20-\x7e]*$/);
  });
});
