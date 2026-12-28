// The questions of setup, asked on a fake terminal, for the tests of the questions and of the themes.
import type { SampleColors, ThemeChoice } from '../../lib/cli/setup/index.js';
import { showSite, type SiteOptions } from '../../lib/cli/term/index.js';
import { drive, ENTER, fakeTerminal, open, readPlainLines, TRUE_COLOR } from './_fake-terminal.js';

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

/** An option for a theme. */
export const INK = { key: 'ink', label: 'Ink', values: [{ value: 'sea', label: 'Sea ink' }, { value: 'moss', label: 'Moss ink' }] };

/** A theme whose colors are all black. */
export function makeTheme(name: string, options: ThemeChoice['options'] = []): ThemeChoice {
  return { id: name.toLowerCase(), name, description: `${name} description.`, options, sampleColors: () => fillColors({}) };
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
export const KINDS: SiteOptions['kinds'] = [
  { id: 'journal', label: 'Journal', description: 'Dated entries.', themes: [PLAIN] },
  { id: 'club', label: 'Rowing club', description: 'Pages about a club.', themes: [PLAIN] },
  { id: 'shop', label: 'Shop', description: 'Things for sale.', themes: [PLAIN] },
];

/** Asks the questions on a fake terminal, which holds the first one, past Welcome. */
export async function start({ kinds = KINDS, ...options }: Parameters<typeof fakeTerminal>[0] & Partial<SiteOptions> = {}) {
  const fake = fakeTerminal({ env: TRUE_COLOR, ...options });
  const result = showSite(await open(fake), { kinds });
  const run = drive(fake, result);
  await run.send(ENTER);
  return {
    fake,
    result,
    ...run,
    readScreen: () => readPlainLines(fake).join('\n'),
    /** The screen with its colors. */
    readPainted: () => fake.lastLines().join('\n'),
    /** The label of the question being asked, which is the first line in bold under the title. */
    readAsked: () => readPlainLines(fake).filter((_, index) => fake.lastLines()[index].includes('\x1b[1m'))[1]?.trim(),
  };
}
