// The screen that opens setup where an earlier run stopped.
import { describe, expect, it } from 'vitest';
import { showResume } from '../../lib/cli/term/index.js';
import { DARK, drive, ENTER, expectGivenBack, fakeTerminal, open, readPlainLines, readSentences } from './_fake-terminal.js';

const STEPS = Array.from({ length: 12 }, (_, index) => ({ id: `${index}`, label: `Do step ${index}` }));

async function start(finished = 4) {
  const fake = fakeTerminal({ env: DARK });
  const result = showResume(await open(fake), { siteName: 'Field Notes', steps: STEPS, finished });
  return { fake, result, ...drive(fake, result) };
}

describe('the resume screen', () => {
  it('says how many of the 12 steps finished and which row is next', async () => {
    for (const finished of [0, 4, 11]) {
      const { fake, stop } = await start(finished);
      expect(readPlainLines(fake)).toContain('  Site name        Field Notes');
      expect(readSentences(fake)).toContain(
        `Setup stopped earlier. It finished ${finished} of 12 steps. Press Enter to continue from Do step ${finished}.`,
      );
      await stop();
    }
  });

  it('Enter continues and Ctrl+C stops', async () => {
    const { fake, result, send } = await start();
    expect(readPlainLines(fake).at(-1)).toBe('  Enter continue   Ctrl+C stop');
    let isSettled = false;
    void result.then(() => (isSettled = true));
    await send('x');
    expect(isSettled).toBe(false);
    await send(ENTER);
    expect(await result).toEqual({ kind: 'finished', answer: undefined });
    expectGivenBack(fake);
    // What stays in the scrollback names no key, since none works there.
    expect(readPlainLines(fake).join()).not.toMatch(/Enter|Ctrl/);

    const stopped = await start();
    await stopped.stop();
    expect(readPlainLines(stopped.fake).join()).not.toMatch(/Enter|Ctrl/);
  });
});
