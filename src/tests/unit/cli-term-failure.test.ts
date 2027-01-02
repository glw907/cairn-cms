// The screen for a failure outside the Progress screen.
import { expect, it } from 'vitest';
import { showFailure } from '../../lib/cli/term/index.js';
import { DARK, expectGivenBack, fakeTerminal, open, readSentences } from './_fake-terminal.js';

const FAILURE = { happened: 'The sign-in ended.', did: 'Setup stopped.', left: 'Database harbor.', do: 'Run the command again.' };

it('shows each part of a failure in order, takes no key, and gives the terminal back', async () => {
  for (const size of [{}, { columns: 40, rows: 6 }]) {
    const fake = fakeTerminal({ env: DARK, ...size });
    const result = await showFailure(await open(fake), { ...FAILURE, detail: '\x1b[31mhttp 500\x1b[2J' });
    expect(result).toEqual({ kind: 'finished', answer: undefined });
    const text = readSentences(fake);
    const places = ['http 500', FAILURE.happened, FAILURE.did, 'Database harbor.', FAILURE.do].map((part) => text.indexOf(part));
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    // Another program's output can't clear the screen.
    expect(fake.writes.join('')).not.toContain('\x1b[2J');
    expectGivenBack(fake);
  }
});

it('leaves out what a failure has nothing to say of', async () => {
  const fake = fakeTerminal({ env: DARK });
  await showFailure(await open(fake), { happened: 'It ended.', did: 'Nothing was created.', do: 'Run it again.' });
  expect(readSentences(fake)).not.toContain('Left in place');
});

it("says after what to do that npm's own error lines add nothing (Revert proof)", async () => {
  const fake = fakeTerminal({ env: DARK });
  await showFailure(await open(fake), FAILURE);
  const text = readSentences(fake);
  const note = text.indexOf('npm can print error lines after this.');
  expect(note).toBeGreaterThan(text.indexOf(FAILURE.do));
});
