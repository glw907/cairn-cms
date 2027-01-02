import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showProgress, type ProgressOptions } from '../../lib/cli/term/index.js';
import { applyEvent, createProgress, type ProgressState, type SetupEvent } from '../../lib/cli/term/progress-state.js';
import { AMBER, CTRL_C, DARK, expectGivenBack, fakeTerminal, measureText, MUTED, open, readPlainLines, RED, TRUE_COLOR, VIOLET } from './_fake-terminal.js';

const STEPS = [
  { id: 'files', label: 'Write the site files' },
  { id: 'deploy', label: 'Run the first deploy', detail: 'The first deploy takes a few minutes.' },
  { id: 'sign-in', label: 'Sign in to the admin' },
];
const FAILURE = {
  happened: 'The build stopped.',
  did: 'Setup pushed the site.',
  left: 'The repository example/field-notes.',
  do: 'Run the command again.',
  detail: 'npm error \x1b[31mcode ETIMEDOUT\x1b[0m\nnpm error network',
};

const listSteps = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `${index}`, label: `Step ${index}` }));

const readStatuses = ({ steps }: ProgressState) => steps.map(({ status }) => status);

/** Starts the screen with a run the test reports for and settles. */
async function start(size: Parameters<typeof fakeTerminal>[0] = {}, options: Partial<ProgressOptions> = {}) {
  const fake = fakeTerminal({ env: TRUE_COLOR, ...size });
  let work!: { resolve: () => void; reject: (reason: Error) => void };
  const working = new Promise<void>((resolve, reject) => {
    work = { resolve, reject };
  });
  let report!: (event: SetupEvent) => void;
  let signal!: AbortSignal;
  const result = showProgress(await open(fake), {
    siteName: 'Field Notes',
    steps: STEPS,
    stopLine: 'Nothing else will change.',
    run(...given) {
      [report, signal] = given;
      return working;
    },
    ...options,
  });
  return { fake, result, report, signal, work, read: () => readPlainLines(fake).join('\n') };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('progress state: what an event moves', () => {
  it('each event kind of the schema moves a step as its name says', () => {
    const moves: Record<SetupEvent['kind'], [SetupEvent, string[]]> = {
      step_started: [{ kind: 'step_started', step: 'files' }, ['running', 'not started', 'not started']],
      step_done: [{ kind: 'step_done', step: 'files' }, ['done', 'not started', 'not started']],
      step_failed: [{ kind: 'step_failed', step: 'files', failure: FAILURE }, ['failed', 'not started', 'not started']],
      waiting: [{ kind: 'waiting', step: 'files', sentence: 'Approve it.' }, ['waiting', 'not started', 'not started']],
      resumed: [{ kind: 'resumed', step: 'sign-in' }, ['done', 'done', 'not started']],
      summary: [{ kind: 'summary' }, ['done', 'done', 'done']],
    };
    const schema = JSON.parse(readFileSync('schema/cairn-setup-event.schema.json', 'utf8'));
    // `planned` ends a run that only makes a plan, which has no Progress screen.
    expect([...Object.keys(moves), 'planned'].sort()).toEqual([...schema.properties.kind.enum].sort());
    for (const [event, statuses] of Object.values(moves)) {
      expect(readStatuses(applyEvent(createProgress(STEPS), event)), event.kind).toEqual(statuses);
    }
  });

  it('an update changes none of its arguments', () => {
    const state = applyEvent(createProgress(STEPS), { kind: 'step_started', step: 'files' });
    const event: SetupEvent = { kind: 'step_failed', step: 'files', failure: FAILURE };
    const before = structuredClone({ state, event });
    expect(applyEvent(state, event)).not.toEqual(state);
    expect({ state, event }).toEqual(before);
  });

  it('an event for a step the list lacks changes nothing', () => {
    const state = createProgress(STEPS);
    expect(applyEvent(state, { kind: 'step_done', step: 'missing' })).toEqual(state);
    expect(applyEvent(state, { kind: 'resumed' })).toEqual(state);
  });
});

describe('the Progress screen: a run under way', () => {
  it('the title row carries the time since the start', async () => {
    const { fake, result } = await start();
    vi.advanceTimersByTime(1_080);
    const [title] = readPlainLines(fake).filter((line) => line !== '');
    expect(title).toMatch(/^ {2}SETTING UP YOUR SITE {2,}4 of 4 · Build · 0:01$/);
    expect(measureText(title)).toBe(78);
    fake.input.write(CTRL_C);
    await result;
  });

  it('the build stage fills by the share of steps done, and a failure turns it to the failing color', async () => {
    const { fake, result, report, work } = await start({ env: DARK }, { steps: listSteps(4) });
    // The last of the four segments, as the cells drawn heavy and the color they take.
    const readBuild = () => {
      const [segment] = fake.lastLines().find((line) => line.includes('━'))?.split(' ').slice(-1) ?? [];
      const [, color, heavy] = /^(\x1b\[38[;\d]*m)(━+)/.exec(segment ?? '') ?? [];
      return { color, share: heavy.length / (segment?.match(/[━─]/g) ?? []).length };
    };
    report({ kind: 'step_done', step: '0' });
    expect(readBuild().color).toBe(VIOLET);
    expect(readBuild().share).toBeCloseTo(1 / 4, 1);
    report({ kind: 'step_done', step: '1' });
    expect(readBuild().share).toBeCloseTo(2 / 4, 1);
    report({ kind: 'step_failed', step: '2', failure: FAILURE });
    work.resolve();
    await result;
    expect(readBuild().color).toBe(RED);
    expect(readBuild().share).toBeCloseTo(2 / 4, 1);
  });

  it('steps out of room fold into counts above and below the running step', async () => {
    for (const running of [0, 5, 20, 39]) {
      const { fake, result, report } = await start({}, { steps: listSteps(40) });
      const readList = () => {
        const lines = readPlainLines(fake);
        const shown = lines.flatMap((line) => /Step (\d+)$/.exec(line)?.[1] ?? []).map(Number);
        const readCount = (sign: string) => Number(lines.find((line) => line.startsWith(`  ${sign} `))?.match(/(\d+) more$/)?.[1] ?? 0);
        return { shown, above: readCount('↑'), below: readCount('↓') };
      };
      report({ kind: 'resumed', step: `${running}` });
      report({ kind: 'step_started', step: `${running}` });
      const { shown, above, below } = readList();
      expect(shown, `step ${running}`).toContain(running);
      // The counts stand for every step that isn't in view.
      expect([above, below], `step ${running}`).toEqual([shown[0], 39 - shown[shown.length - 1]]);
      expect(fake.lastLines(), `step ${running}`).toHaveLength(24);
      // The steps in view are the ones nearest to the running step.
      if (running === 20) expect(Math.abs(running - shown[0] - (shown[shown.length - 1] - running))).toBeLessThanOrEqual(1);
      // A callout takes rows too, and the steps give way to it.
      report({ kind: 'waiting', step: `${running}`, sentence: 'Approve the page. '.repeat(30) });
      expect(readList().shown, `step ${running}`).toContain(running);
      expect(readList().shown.length, `step ${running}`).toBeLessThan(shown.length);
      expect(fake.lastLines().length, `step ${running}`).toBeLessThanOrEqual(24);
      fake.input.write(CTRL_C);
      await result;
    }
  });

  it('a step that waits for the owner shows a callout with the waiting mark in the margin on every line', async () => {
    const { fake, result, report } = await start({ env: DARK, columns: 60 });
    const address = 'https://github.com/settings/apps/new?state=k3f9';
    const sentence = `Approve the page GitHub opened in your browser. If the page closed, open this link: ${address}.`;
    report({ kind: 'waiting', step: 'deploy', sentence });
    const lines = readPlainLines(fake);
    const step = lines.findIndex((line) => line.includes('Run the first deploy'));
    expect(lines.slice(step, step + 8)).toEqual([
      '  ◐ Run the first deploy',
      '',
      '▌ Approve the page GitHub opened in your browser. If the',
      '▌ page closed, open this link:',
      '▌ ',
      `▌ ${address}`,
      '',
      '  ○ Sign in to the admin',
    ]);
    const callout = fake.lastLines().slice(step + 2, step + 6);
    for (const line of callout) expect(line.startsWith(`${AMBER}▌`)).toBe(true);
    expect(callout[3]).toContain(`;${address}\x1b\\`);
    fake.input.write(CTRL_C);
    await result;
  });

  it('a waiting row shows its link', async () => {
    const link = 'http://127.0.0.1:49152/app';
    for (const sentence of ['Waiting for you in the browser.', `If no page opened, go to ${link}.`]) {
      const { fake, result, report } = await start({ env: DARK });
      report({ kind: 'waiting', step: 'deploy', sentence, link });
      // The link has a line of its own, once, and a click opens it.
      const shown = readPlainLines(fake).flatMap((line, index) => (line.includes(link) ? [index] : []));
      expect(shown, sentence).toHaveLength(1);
      expect(readPlainLines(fake)[shown[0]]).toBe(`▌ ${link}`);
      expect(fake.lastLines()[shown[0]]).toContain(`;${link}\x1b\\`);
      fake.input.write(CTRL_C);
      await result;
    }
  });
});

describe('the Progress screen: motion', () => {
  /** Starts a run that waits on an approval with this many milliseconds left. */
  async function startWait(left: number, options: Parameters<typeof start>[0] = {}) {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance', 'Date'] });
    const started = await start(options);
    started.report({ kind: 'waiting', step: 'deploy', sentence: 'Approve it.', link: 'https://example.com/', until: new Date(Date.now() + left) });
    return started;
  }

  /** Moves the wall clock and draws one frame. Drawing every frame of a five-minute wait takes seconds. */
  function skipTime(ms: number) {
    vi.setSystemTime(Date.now() + ms - 120);
    vi.advanceTimersByTime(120);
  }

  it('shows the time left in the last five minutes of an approval', async () => {
    const { fake, result, read } = await startWait(301_000);
    expect(read()).not.toContain(' left');
    vi.advanceTimersByTime(1_080);
    expect(read()).toContain('▌ 4:59 left\n');
    skipTime(60_000);
    expect(read()).toContain('▌ 3:59 left\n');
    // An approval that ran out doesn't count below zero.
    skipTime(300_000);
    expect(read()).toContain('▌ 0:00 left\n');
    fake.input.write(CTRL_C);
    await result;
    expect(read()).not.toContain(' left');
  });

  it('shows no countdown before that', async () => {
    const { fake, result, read } = await startWait(600_000);
    skipTime(299_880);
    expect(read()).toContain('https://example.com/');
    expect(read()).not.toContain(' left');
    fake.input.write(CTRL_C);
    await result;
  });

  it('plain mode shows no countdown, since it would stand still', async () => {
    const { fake, result, read } = await startWait(60_000, { env: { ...TRUE_COLOR, CAIRN_PLAIN: '1' } });
    expect(read()).toContain('https://example.com/');
    expect(read()).not.toContain(' left');
    fake.input.write(CTRL_C);
    await result;
  });

  it('the clock shows the minutes and seconds since the start', async () => {
    const { fake, result, read } = await start();
    expect(read()).toContain('4 of 4 · Build · 0:00');
    vi.advanceTimersByTime(65_040);
    expect(read()).toContain('4 of 4 · Build · 1:05');
    // Eleven more minutes pass in one frame, since drawing each frame of them can outlast the test's time limit.
    const later = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 660_000);
    vi.advanceTimersByTime(120);
    expect(read()).toContain('4 of 4 · Build · 12:05');
    later.mockRestore();
    fake.input.write(CTRL_C);
    await result;
  });

  it('the spinner moves one frame each 120 ms', async () => {
    const { fake, result, report } = await start();
    report({ kind: 'step_started', step: 'deploy' });
    const readMark = () => readPlainLines(fake).find((line) => line.includes('Run the first deploy'))?.trim()[0];
    const marks = [readMark()];
    for (let frame = 0; frame < 8; frame += 1) {
      vi.advanceTimersByTime(119);
      expect(readMark()).toBe(marks.at(-1));
      vi.advanceTimersByTime(1);
      marks.push(readMark());
    }
    expect(new Set(marks).size).toBe(8);
    expect(marks[8]).toBe(marks[0]);
    fake.input.write(CTRL_C);
    await result;
  });

  it('plain mode draws no spinner frame and no moving clock', async () => {
    const { fake, result, report, read } = await start({ env: { ...TRUE_COLOR, CAIRN_PLAIN: '1' } });
    report({ kind: 'step_started', step: 'deploy' });
    const drawn = read();
    const writes = fake.writes.length;
    vi.advanceTimersByTime(60_000);
    expect(fake.writes).toHaveLength(writes);
    expect(drawn).toContain('Run the first deploy');
    expect(drawn).not.toMatch(/\d:\d\d|[\u2800-\u28ff]/);
    fake.input.write(CTRL_C);
    await result;
    expect(read()).toMatch(/SETUP STOPPED .*1:00\n/);
  });
});

describe('the Progress screen: a run that ends', () => {
  it('a failed step shows what happened, what setup did, what is left in place, and what to do', async () => {
    const { result, report, work, read } = await start();
    report({ kind: 'step_done', step: 'files' });
    report({ kind: 'step_failed', step: 'deploy', failure: FAILURE });
    work.resolve();
    expect(await result).toEqual({ kind: 'finished', answer: FAILURE });
    const parts = ['What happened', 'What setup did', 'Left in place', 'What to Do'];
    const values = [FAILURE.happened, FAILURE.did, FAILURE.left];
    const lines = read().split('\n');
    const shown = parts.map((part) => lines.findIndex((line) => line.includes(part)));
    expect(shown).toEqual([...shown].sort((a, b) => a - b));
    // Each text beside a label starts in the same column.
    const columns = values.map((value, index) => lines[shown[index]].indexOf(value));
    expect(new Set(columns)).toEqual(new Set([19]));
    expect(lines.slice(shown[3] + 1)).toEqual([
      '',
      `  ${FAILURE.do}`,
      '',
      '  npm can print error lines after this. They add nothing new, so you can',
      '  ignore them.',
    ]);
    expect(read()).toContain('    npm error code ETIMEDOUT\n    npm error network');
    expect(read()).not.toContain('Ctrl+C');
  });

  it('a failure shows What happened and Left in place beside a failing margin, then What to Do with the command as code', async () => {
    const { fake, result, report, work } = await start({ env: DARK });
    report({ kind: 'step_done', step: 'files' });
    const happened = 'The build stopped while it installed the packages. '.repeat(3).trim();
    report({ kind: 'step_failed', step: 'deploy', failure: { ...FAILURE, happened, do: 'Run `setup again` now.' } });
    work.resolve();
    await result;
    const lines = readPlainLines(fake);
    const [from, left, heading] = ['What happened', 'Left in place', 'What to Do'].map((words) => lines.findIndex((line) => line.includes(words)));
    expect(left).toBeGreaterThan(from + 1);
    // A finished step keeps its color, which only a stopped run mutes.
    const finished = fake.lastLines().find((line) => line.includes('Write the site files'));
    expect(finished).toMatch(/^ {2}\x1b\[38;2;[\d;]+m●/);
    expect(finished).not.toContain(MUTED);
    // Every line from the first row to the last has the mark, wrapped ones too, and no other line has it.
    const marked = fake.lastLines().flatMap((line, index) => (line.startsWith(`${RED}▌`) ? [index] : []));
    expect(marked).toEqual(Array.from({ length: left - from + 1 }, (_, index) => from + index));
    expect(heading).toBe(left + 2);
    expect(fake.lastLines()[heading]).toContain(`\x1b[1m${VIOLET}What to Do`);
    expect(fake.lastLines()[heading + 2]).toMatch(/Run \x1b\[1m\x1b\[48;2;59;54;80msetup again\x1b/);
    expect(lines[heading + 2]).toBe('  Run setup again now.');
  });

  it('a failure lists each thing left in place beside its bullet, with its name in bold and its command as code', async () => {
    const { fake, result, report, work } = await start({ env: DARK, columns: 60 });
    const left = '**Database** harbor. To remove it, go to D1 in the Cloudflare account.\nTo sign out, run `npx cf auth delete cairn-setup`.';
    report({ kind: 'step_failed', step: 'deploy', failure: { ...FAILURE, left } });
    work.resolve();
    await result;
    const lines = readPlainLines(fake);
    const from = lines.findIndex((line) => line.includes('Left in place'));
    expect(lines.slice(from, from + 5)).toEqual([
      '▌ Left in place  • Database harbor. To remove it, go to D1',
      '▌                  in the Cloudflare account.',
      '▌                • To sign out, run',
      '▌                  npx cf auth delete cairn-setup.',
      '',
    ]);
    expect(fake.lastLines()[from]).toContain('\x1b[1mDatabase\x1b[22m harbor.');
    expect(fake.lastLines()[from + 3]).toContain('\x1b[48;2;59;54;80mnpx cf auth delete cairn-setup');
  });

  it('each ending shows the site name as its first row', async () => {
    const failed = await start();
    failed.report({ kind: 'step_failed', step: 'deploy', failure: FAILURE });
    failed.work.resolve();
    const finished = await start();
    finished.report({ kind: 'summary' });
    finished.work.resolve();
    const stopped = await start();
    expect(stopped.read()).not.toContain('Site name');
    stopped.fake.input.write(CTRL_C);
    for (const { fake, result } of [failed, finished, stopped]) {
      await result;
      const lines = readPlainLines(fake);
      const stageLine = lines.findIndex((line) => line.includes('━'));
      expect(lines.slice(stageLine + 1, stageLine + 4)).toEqual(['', '  Site name        Field Notes', '']);
    }
  });

  it('a command between backticks is drawn in bold, without the backticks', async () => {
    const stopLine = 'To go on, run `setup again`.';
    const failed = await start({}, { stopLine });
    failed.report({ kind: 'step_failed', step: 'deploy', failure: { ...FAILURE, do: 'Run `setup again` now.' } });
    failed.work.resolve();
    await failed.result;
    expect(failed.fake.lastLines().join('\n')).toContain('Run \x1b[1msetup again\x1b[22m now.');

    const stopped = await start({}, { stopLine });
    stopped.fake.input.write(CTRL_C);
    await stopped.result;
    expect(stopped.fake.lastLines().join('\n')).toContain('To go on, run \x1b[1msetup again\x1b[22m.');
  });

  it('a failure with nothing left and no detail leaves those lines out', async () => {
    const { result, report, work, read } = await start();
    const { left: _left, detail: _detail, ...failure } = FAILURE;
    report({ kind: 'step_failed', step: 'deploy', failure });
    work.resolve();
    await result;
    expect(read()).toContain('What to Do');
    expect(read()).not.toContain('Left in place');
    expect(read()).toMatch(/Run the first deploy\n.*Sign in to the admin\n\n/);
  });

  it('a running list never passes the rows of the window, and the last screen prints every line', async () => {
    const steps = Array.from({ length: 30 }, (_, index) => ({
      id: `${index}`,
      label: `Step ${index} ${'with a long name '.repeat(8)}`,
      detail: 'A long sentence about the step. '.repeat(60),
    }));
    const { fake, result, report, work, read } = await start({ columns: 60 }, { steps, siteName: '山と川 '.repeat(40) });
    for (const { id } of steps) {
      report({ kind: 'step_started', step: id });
      expect(fake.lastLines().length).toBeLessThanOrEqual(24);
      expect(Math.max(...fake.lastLines().map(measureText))).toBeLessThanOrEqual(60);
      expect(read()).toContain(`Step ${id} `);
      expect(read()).toContain('Ctrl+C stop');
      expect(read()).toMatch(/[↑↓] \d+ more/);
      report({ kind: 'step_done', step: id });
    }
    work.resolve();
    expect(await result).toEqual({ kind: 'finished', answer: undefined });
    for (const { id } of steps) expect(read()).toContain(`Step ${id} `);
    expect(read()).not.toMatch(/\d more/);
    expect(read()).toContain('YOUR SITE IS SET UP');
  });

  it('a list one row too tall gives up the blank row above the title before it leaves out a step', async () => {
    for (const [count, isSpaced, isCut] of [[18, true, false], [19, false, false], [20, false, true]] as const) {
      const { fake, result, read } = await start({}, { steps: listSteps(count) });
      expect(fake.lastLines(), `${count} steps`).toHaveLength(24);
      expect(read().startsWith('\n'), `${count} steps`).toBe(isSpaced);
      expect(/\d more/.test(read()), `${count} steps`).toBe(isCut);
      fake.input.write(CTRL_C);
      await result;
    }
  });

  it.each([
    ['resolve', 24],
    ['reject', 24],
    // Too small a window for the list.
    ['reject', 20],
  ] as const)('an ending taller than the window is drawn once (%s, %i rows)', async (settle, rows) => {
    const { fake, result, report, work, read } = await start({ rows });
    const detail = Array.from({ length: 40 }, (_, index) => `output ${index}`).join('\n');
    report({ kind: 'step_failed', step: 'deploy', failure: { ...FAILURE, detail } });
    work[settle](new Error('broken run'));
    await result.catch(() => undefined);
    expect(fake.writes.filter((text) => text.includes("SETUP DIDN'T FINISH"))).toHaveLength(1);
    expect(read()).toContain('output 39');
  });

  it('a run that rejects gives the terminal back and rejects with its error', async () => {
    const { fake, result, work, read } = await start();
    work.reject(new Error('broken run'));
    await expect(result).rejects.toThrow('broken run');
    expect(read()).toContain("SETUP DIDN'T FINISH");
    expect(read()).not.toContain('Ctrl+C');
    expectGivenBack(fake);
  });
});

describe('the Progress screen: a stop', () => {
  it('a stopped run draws its finished steps muted and marks the step that was cut short', async () => {
    const { fake, result, report } = await start({ env: DARK });
    report({ kind: 'step_done', step: 'files' });
    report({ kind: 'step_started', step: 'deploy' });
    fake.input.write(CTRL_C);
    await result;
    const lines = fake.lastLines();
    const files = lines.findIndex((line) => line.includes('Write the site files'));
    expect(lines.slice(files, files + 4)).toEqual([
      `  ${MUTED}●\x1b[39m Write the site files`,
      `  ${MUTED}○\x1b[39m \x1b[1mRun the first deploy\x1b[22m`,
      `    ${MUTED}This step may not have finished.\x1b[39m`,
      `  ${MUTED}○\x1b[39m ${MUTED}Sign in to the admin\x1b[39m`,
    ]);
  });

  it('a stopped run lists every line it is handed under the stop line', async () => {
    const left: string[] = [];
    const { fake, result, report, read } = await start({ env: DARK }, { listLeft: () => left });
    // What is left grows while the run works, so it's read at the stop.
    left.push(...Array.from({ length: 30 }, (_, index) => `Thing ${index} is left. Run \`remove ${index}\`.`));
    report({ kind: 'step_started', step: 'deploy' });
    expect(read()).not.toContain('Thing');
    fake.input.write(CTRL_C);
    await result;
    const lines = readPlainLines(fake);
    const from = lines.indexOf('  Nothing else will change.');
    expect(lines.slice(from + 1)).toEqual([
      '',
      '  What Setup Left in Place',
      '',
      ...left.map((line) => `  • ${line.replaceAll('`', '')}`),
    ]);
  });

  it('a stopped run with nothing left shows no heading for it', async () => {
    const { fake, result, read } = await start({}, { listLeft: () => [] });
    fake.input.write(CTRL_C);
    await result;
    expect(read()).toMatch(/Nothing else will change\.$/);
  });

  it('Ctrl+C during a run shows Setup stopped and resolves with code 130', async () => {
    const { fake, result, report, signal, work, read } = await start();
    report({ kind: 'step_started', step: 'deploy' });
    expect(signal.aborted).toBe(false);
    fake.input.write(CTRL_C);
    expect(await result).toEqual({ kind: 'stopped', code: 130 });
    expect(signal.aborted).toBe(true);
    expect(read()).toContain('SETUP STOPPED');
    expect(read()).toContain('Nothing else will change.');
    // The step it cut short says so, and the ones that never began don't.
    expect(read().split('This step may not have finished.')).toHaveLength(2);
    const writes = fake.writes.length;
    work.reject(new Error('stopped too'));
    report({ kind: 'step_done', step: 'deploy' });
    vi.advanceTimersByTime(1000);
    expect(fake.writes).toHaveLength(writes);
  });

  it.each([
    [{ kind: 'step_failed', step: 'deploy', failure: FAILURE }, "SETUP DIDN'T FINISH"],
    [{ kind: 'summary' }, 'YOUR SITE IS SET UP'],
  ] satisfies [SetupEvent, string][])('Ctrl+C after the last event keeps the ending it had (%#)', async (event, title) => {
    const { fake, result, report, read } = await start();
    report(event);
    fake.input.write(CTRL_C);
    expect(await result).toEqual({ kind: 'stopped', code: 130 });
    expect(read()).toContain(title);
    expect(read()).not.toContain('Nothing else will change.');
  });

  it('a failure and a stop each show the cursor and leave raw mode', async () => {
    const failed = await start();
    failed.report({ kind: 'step_failed', step: 'deploy', failure: FAILURE });
    failed.work.resolve();
    await failed.result;
    expectGivenBack(failed.fake);

    const stopped = await start();
    stopped.fake.input.write(CTRL_C);
    await stopped.result;
    expectGivenBack(stopped.fake);
    expect(vi.getTimerCount()).toBe(0);
  });
});
