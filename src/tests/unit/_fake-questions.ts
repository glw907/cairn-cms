// The questions of setup, asked on a fake terminal, for the tests of the questions and of the themes.
import { setImmediate } from 'node:timers/promises';
import { expect } from 'vitest';
import type { SampleColors, ThemeChoice } from '../../lib/cli/setup/index.js';
import { showQuestions, type QuestionsOptions } from '../../lib/cli/term/index.js';
import { CTRL_C, expectGivenBack, fakeTerminal, open, readPlainLines, TRUE_COLOR } from './_fake-terminal.js';

export const DOWN = '\x1b[B';

/** A theme's colors, black where none is given. */
export function fillColors(colors: Partial<SampleColors>): SampleColors {
  return {
    'color-base-100': '#000000',
    'color-base-content': '#000000',
    'color-primary': '#000000',
    'color-primary-content': '#000000',
    'color-secondary': '#000000',
    'color-accent': '#000000',
    'color-neutral': '#000000',
    'color-neutral-content': '#000000',
    'color-muted': '#000000',
    ...colors,
  };
}

/** A theme with no options, whose colors are all black. */
const PLAIN: ThemeChoice = {
  id: 'plain',
  name: 'Plain',
  description: 'No decoration.',
  options: [],
  sampleColors: () => fillColors({}),
};

/** Three kinds with one theme each, so nobody is asked for a theme. */
export const KINDS: QuestionsOptions['kinds'] = [
  { id: 'journal', label: 'Journal', description: 'Dated entries.', themes: [PLAIN] },
  { id: 'club', label: 'Rowing club', description: 'Pages about a club.', themes: [PLAIN] },
  { id: 'shop', label: 'Shop', description: 'Things for sale.', themes: [PLAIN] },
];

/** Asks the questions on a fake terminal, which holds the first one. */
export function start({ kinds = KINDS, ...options }: Parameters<typeof fakeTerminal>[0] & Partial<QuestionsOptions> = {}) {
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
    /** The screen with its colors. */
    readPainted: () => fake.lastLines().join('\n'),
    /** The label of the question being asked, which is the first line in bold. */
    readAsked: () => readPlainLines(fake)[fake.lastLines().findIndex((line) => line.includes('\x1b[1m'))]?.trim(),
    /** The label on the marked row. */
    readMarked: () => readPlainLines(fake).flatMap((line) => /^ {2}> (.+?)(?: {2}.*)?$/.exec(line)?.[1] ?? []),
    async stop() {
      fake.input.write(CTRL_C);
      expect(await result).toEqual({ kind: 'stopped', code: 130 });
      expectGivenBack(fake);
    },
  };
}
