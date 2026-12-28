import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showProgress, type ProgressOptions } from '../../lib/cli/term/index.js';
import { applyEvent, createProgress, type ProgressState, type SetupEvent } from '../../lib/cli/term/progress-state.js';
import { CTRL_C, expectGivenBack, fakeTerminal, measureText, open, readPlainLines, TRUE_COLOR } from './_fake-terminal.js';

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
    expect(Object.keys(moves).sort()).toEqual([...schema.properties.kind.enum].sort());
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

describe('the Progress screen: motion', () => {
  it('the clock shows the minutes and seconds since the start', async () => {
    const { fake, result, read } = await start();
    expect(read()).toContain('4 of 4 · Build · 0:00');
    vi.advanceTimersByTime(65_040);
    expect(read()).toContain('4 of 4 · Build · 1:05');
    vi.advanceTimersByTime(660_000);
    expect(read()).toContain('4 of 4 · Build · 12:05');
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
    const parts = ['What happened', 'What setup did', 'Left in place', 'What to do'];
    const values = [FAILURE.happened, FAILURE.did, FAILURE.left, FAILURE.do];
    const lines = read().split('\n');
    const shown = parts.map((part) => lines.findIndex((line) => line.includes(part)));
    expect(shown).toEqual([...shown].sort((a, b) => a - b));
    // Each text starts in the same column.
    const columns = shown.map((at, index) => lines[at].indexOf(values[index]));
    expect(new Set(columns)).toEqual(new Set([19]));
    expect(read()).toContain('    npm error code ETIMEDOUT\n    npm error network');
    expect(read()).not.toContain('Ctrl+C');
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
    expect(read()).toContain('What to do');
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
      expect(read()).toMatch(/\d more steps? (above|below)/);
      report({ kind: 'step_done', step: id });
    }
    work.resolve();
    expect(await result).toEqual({ kind: 'finished', answer: undefined });
    for (const { id } of steps) expect(read()).toContain(`Step ${id} `);
    expect(read()).not.toMatch(/more steps?/);
    expect(read()).toContain('YOUR SITE IS SET UP');
  });

  it('a list one row too tall gives up the blank row above the title before it leaves out a step', async () => {
    const listSteps = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `${index}`, label: `Step ${index}` }));
    for (const [count, isSpaced, isCut] of [[18, true, false], [19, false, false], [20, false, true]] as const) {
      const { fake, result, read } = await start({}, { steps: listSteps(count) });
      expect(fake.lastLines(), `${count} steps`).toHaveLength(24);
      expect(read().startsWith('\n'), `${count} steps`).toBe(isSpaced);
      expect(/more steps?/.test(read()), `${count} steps`).toBe(isCut);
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
