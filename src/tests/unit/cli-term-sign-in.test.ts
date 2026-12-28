import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showSignIn, type SignInCode } from '../../lib/cli/term/index.js';
import { drive, ENTER, expectGivenBack, fakeTerminal, open, readPlainLines, readSentences, sendKeys, TRUE_COLOR } from './_fake-terminal.js';

const LINK = 'https://dash.example.com/device';
const TEN_MINUTES = 600_000;

type Outcome = Awaited<SignInCode['outcome']>;

/** Shows the screen with a stand-in that hands out CODE-1, CODE-2, and so on, and that the test settles. */
async function start({ env = TRUE_COLOR, columns = 80 }: { env?: Record<string, string>; columns?: number } = {}) {
  const fake = fakeTerminal({ env, columns });
  const signals: AbortSignal[] = [];
  const outcomes: { resolve: (outcome: Outcome) => void; reject: (reason: Error) => void }[] = [];
  const checks: ((session: string | undefined) => void)[] = [];
  const result = showSignIn<string>(await open(fake), {
    async start(signal) {
      signals.push(signal);
      const outcome = new Promise<Outcome>((resolve, reject) => outcomes.push({ resolve, reject }));
      return { link: LINK, code: `CODE-${signals.length}`, deadline: new Date(Date.now() + TEN_MINUTES), outcome };
    },
    check: () => new Promise((resolve) => checks.push(resolve)),
  });
  /** Waits for the promises a step settled, and for the drawing they lead to. */
  const settle = () => sendKeys(fake, ['']);
  await settle();
  return {
    fake,
    result,
    signals,
    outcomes,
    ...drive(fake, result),
    read: () => readPlainLines(fake).join('\n'),
    /** Ends the latest sign-in, and answers the check after an approval. */
    async finish(outcome: Outcome, session?: string) {
      outcomes.at(-1)?.resolve(outcome);
      await settle();
      if (outcome === 'signed-in') checks.at(-1)?.(session);
      await settle();
    },
    settle,
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance', 'Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the sign-in screen', () => {
  it('shows the link, the code, and the time left', async () => {
    const run = await start();
    expect(run.read()).toContain(LINK);
    // The link opens on a click.
    expect(run.fake.lastLines().join('\n')).toMatch(new RegExp(`\x1b\\]8;[^;]*;${LINK}\x1b`));
    expect(run.read()).toMatch(/Code +CODE-1/);
    expect(run.read()).toContain('expires in 10:00.');
    vi.advanceTimersByTime(18_000);
    expect(run.read()).toContain('expires in 9:42.');
    // A clock that runs past the deadline before the expiry arrives stays at zero.
    vi.advanceTimersByTime(TEN_MINUTES);
    expect(run.read()).toContain('expires in 0:00.');
    await run.stop();
  });

  it('writes nothing while the time left reads the same', async () => {
    const run = await start();
    vi.advanceTimersByTime(120);
    const before = run.fake.writes.length;
    vi.advanceTimersByTime(800);
    expect(run.fake.writes.length).toBe(before);
    vi.advanceTimersByTime(1000);
    expect(run.fake.writes.length).toBe(before + 1);
    await run.stop();
  });

  it('an expired code offers a new one on Enter', async () => {
    const run = await start();
    await run.finish('expired');
    expect(run.read()).toContain('The code expired.');
    expect(run.read()).not.toContain('CODE-1');
    await run.send(ENTER);
    expect(run.read()).toContain('CODE-2');
    expect(run.read()).toContain('expires in 10:00.');
    await run.finish('signed-in', 'session');
    expect(await run.result).toEqual({ kind: 'finished', answer: 'session' });
  });

  it('Enter while a code still works replaces it, and the old one no longer counts', async () => {
    const run = await start();
    await run.send(ENTER);
    expect(run.signals.map(({ aborted }) => aborted)).toEqual([true, false]);
    run.outcomes[0].resolve('expired');
    await run.settle();
    expect(run.read()).toContain('CODE-2');
    await run.stop();
  });

  it('a sign-in without the API tokens switch says so and signs in again on Enter', async () => {
    const run = await start();
    await run.finish('signed-in', undefined);
    expect(readSentences(run.fake)).toContain('without permission to create API tokens');
    await run.send(ENTER);
    expect(run.read()).toContain('CODE-2');
    await run.finish('signed-in', 'session');
    expect(await run.result).toEqual({ kind: 'finished', answer: 'session' });
    expectGivenBack(run.fake);
  });

  it('says what it checks after an approval, and offers no new code meanwhile', async () => {
    const run = await start();
    run.outcomes[0].resolve('signed-in');
    await run.settle();
    expect(run.read()).toContain('Checking what Cloudflare granted.');
    expect(run.read()).not.toContain('Enter');
    await run.send(ENTER);
    expect(run.signals).toHaveLength(1);
    await run.stop();
  });

  it('Ctrl+C stops and restores the terminal', async () => {
    const run = await start();
    await run.stop();
    expect(run.signals[0].aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    // The code no longer works, so it doesn't stay in the scrollback.
    expect(run.read()).toContain('SIGN IN TO CLOUDFLARE');
    expect(run.read()).not.toMatch(/CODE-1|Enter|Ctrl/);
  });

  it('a sign-in that fails rejects and restores the terminal', async () => {
    const run = await start();
    run.outcomes[0].reject(new Error('no network'));
    await expect(run.result).rejects.toThrow('no network');
    expectGivenBack(run.fake);
  });

  it('plain output shows the code and moves nothing', async () => {
    const run = await start({ env: { ...TRUE_COLOR, CAIRN_PLAIN: '1' }, columns: 60 });
    expect(vi.getTimerCount()).toBe(0);
    expect(run.read()).toContain('CODE-1');
    expect(run.fake.lastLines().length).toBeLessThanOrEqual(24);
    await run.stop();
  });
});
