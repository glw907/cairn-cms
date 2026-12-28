import { describe, expect, it } from 'vitest';
import { readKindChoices, type KindChoice } from '../../lib/cli/setup/index.js';
import { showReview, showSite, type AccountSettings, type SiteAnswers } from '../../lib/cli/term/index.js';
import { INK, makeTheme } from './_fake-questions.js';
import { DARK, DOWN, drive, ENTER, expectGivenBack, fakeTerminal, measureText, MUTED, open, readPlainLines, sendKeys, TRUE_COLOR, UP, VIOLET } from './_fake-terminal.js';

const ESCAPE = '\x1b';
/** Backspaces enough to empty a field. */
const CLEAR = '\x7f'.repeat(40);

const PAPER_SIZE = { key: 'size', label: 'Paper size', values: [{ value: 'a4', label: 'A4 sheet' }, { value: 'a5', label: 'A5 sheet' }] };
const KINDS: KindChoice[] = [
  { id: 'club', label: 'Club', description: 'A club.', themes: [makeTheme('Slate')] },
  { id: 'paper', label: 'Paper', description: 'A paper.', themes: [makeTheme('Amber'), makeTheme('Teal', [INK, PAPER_SIZE])] },
];
const CLUB: SiteAnswers = { name: 'Field Notes', kind: 'club', theme: 'slate', themeOptions: {}, aiPosture: 'decline' };
const PAPER: SiteAnswers = { ...CLUB, kind: 'paper', theme: 'teal', themeOptions: { ink: 'moss', size: 'a5' }, aiPosture: 'invite' };

/** The names setup would use when the plain ones are taken. */
const SETTINGS: AccountSettings = {
  domain: 'example.com',
  address: 'field-notes-2.example.com',
  email: 'sam@example.com',
  repository: 'example/field-notes-2',
  worker: 'field-notes-2',
  database: 'field-notes-2-auth',
  bucket: 'field-notes-2-media',
  app: 'field-notes-2-cairn',
  folder: '~/field-notes-2',
};
/** The rows they make, without the deploy token's. */
const ACCOUNTS = [
  { label: 'Domain', value: SETTINGS.domain },
  { label: 'Address', value: SETTINGS.address },
  { label: 'Sign-in email', value: SETTINGS.email },
  { label: 'Repository', value: SETTINGS.repository },
  { label: 'Worker', value: SETTINGS.worker },
  { label: 'Database', value: SETTINGS.database },
  { label: 'Bucket', value: SETTINGS.bucket },
  { label: 'GitHub App', value: SETTINGS.app },
  { label: 'Folder', value: SETTINGS.folder },
];
const TOKEN = { label: 'Deploy token', value: 'All Workers and databases in this account' };

interface StartOptions {
  kinds?: KindChoice[];
  answers?: SiteAnswers;
  accounts?: AccountSettings;
  columns?: number;
  env?: Record<string, string>;
}

/** Shows the screen on a fake terminal, which holds the first drawing. */
async function start({ kinds = KINDS, answers = PAPER, accounts = SETTINGS, columns = 80, env = TRUE_COLOR }: StartOptions = {}) {
  const fake = fakeTerminal({ env, columns });
  const result = showReview(await open(fake), { kinds, answers, accounts });
  const readLines = () => readPlainLines(fake);
  return {
    fake,
    result,
    readLines,
    ...drive(fake, result),
    /** The value beside a label, or nothing when no row has the label. */
    readValue: (label: string) =>
      readLines().flatMap((line) => (line.slice(4).startsWith(label.padEnd(15)) ? [line.slice(19)] : []))[0],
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
    expect(run.readLines()).toContain('    > Field Notes ');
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
    expect([...new Set(marked)]).toEqual(['Site name', 'Kind of site', 'Theme', 'Ink', 'Paper size', 'AI crawlers', 'Sign-in email', 'Create the site']);
    await run.stop();
  });

  it('shows the Deploy token row and what the token reaches', async () => {
    const run = await start();
    expect(run.readValue(TOKEN.label)).toBe(TOKEN.value);
    await run.stop();
  });

  it('Enter on Sign-in email edits it, and an address without @ and a dot is refused', async () => {
    const run = await start({ answers: CLUB });
    await run.send(DOWN, DOWN, DOWN, ENTER);
    expect(run.readLines()).toContain('    > sam@example.com ');
    for (const refused of ['', 'sam', 'sam@example', 'sam.lee@example', '@example.com', 'sam lee@example.com']) {
      await run.send(CLEAR, refused, ENTER);
      expect(run.readLines().join('\n'), refused).toContain('Enter an email address.');
    }
    await run.send(CLEAR, 'ada@example.org', ENTER);
    expect(run.readValue('Sign-in email')).toBe('ada@example.org');
    expect(run.readMarked()).toEqual(['Sign-in email']);
    await run.send(DOWN, ENTER);
    expect(await run.result).toEqual({ kind: 'finished', answer: { ...CLUB, email: 'ada@example.org' } });
  });

  it('Create the site asks for the email when there is none', async () => {
    const run = await start({ answers: CLUB, accounts: { ...SETTINGS, email: '' } });
    await run.send(...Array<string>(4).fill(DOWN), ENTER);
    expect(run.readOpen()?.[0]).toBe('Sign-in email');
    expect(run.readLines().join('\n')).toContain('Enter an email address.');
    await run.send('ada@example.org', ENTER, DOWN, ENTER);
    expect(await run.result).toEqual({ kind: 'finished', answer: { ...CLUB, email: 'ada@example.org' } });
  });

  it('no other account row can be changed', async () => {
    const run = await start();
    const labels = [...ACCOUNTS, TOKEN].map(({ label }) => label);
    const marked = new Set<string>();
    while (!marked.has('Create the site')) {
      for (const label of run.readMarked()) marked.add(label);
      await run.send(DOWN);
    }
    expect(labels.filter((label) => marked.has(label))).toEqual(['Sign-in email']);
    await run.stop();
  });
});

describe('the layout of Review', () => {
  it('Create the site is bold and says Nothing is created before this. beside it', async () => {
    const run = await start({ env: DARK });
    const note = `  ${MUTED}Nothing is created before this.\x1b[39m`;
    expect(run.fake.lastLines()).toContain(`    \x1b[1mCreate the site\x1b[22m${note}`);
    await run.send(...Array<string>(7).fill(DOWN));
    expect(run.fake.lastLines()).toContain(`  ${VIOLET}>\x1b[39m \x1b[1m${VIOLET}Create the site\x1b[39m\x1b[22m${note}`);
    await run.stop();
  });

  it('the key line names Esc only while a question is open', async () => {
    const run = await start();
    expect(run.readLines().at(-1)).toBe('  ↑↓ choose   Enter change   Ctrl+C stop');
    // A field, and then a list.
    for (const down of [[], [DOWN]]) {
      await run.send(...down, ENTER);
      expect(run.readLines().at(-1)).toBe('  Enter keep   Esc cancel');
      await run.send(ENTER);
      expect(run.readLines().join('\n')).not.toContain('Esc');
    }
    await run.stop();
  });
});

describe('the size of Review', () => {
  it('ten account rows fit 24 rows at 80 and at 60 columns', async () => {
    for (const columns of [80, 60]) {
      const run = await start({ columns });
      const lines = run.readLines();
      expect(lines.length, `${columns} columns`).toBeLessThanOrEqual(24);
      for (const { label, value } of ACCOUNTS) expect(run.readValue(label), label).toBe(value);
      // The narrower window wraps this one.
      expect(lines.join(' ').replaceAll(/ +/g, ' ')).toContain(`${TOKEN.label} ${TOKEN.value}`);
      expect(lines.join('\n')).toContain('Create the site');
      await run.stop();
    }
  });

  it('an open question folds the far rows into counts above and below', async () => {
    const run = await start();
    const labels = run.readLines().flatMap((line) => /^ {2}[> ] (\S.*?) {2,}\S/.exec(line)?.[1] ?? []).slice(0, -1);
    expect(labels).toHaveLength(6 + ACCOUNTS.length + 1);
    await run.send(...Array<string>(4).fill(DOWN), ENTER);
    expect(run.readOpen()).toEqual(['Paper size', 'A5 sheet']);
    const lines = run.readLines();
    const readCount = (arrow: string) => Number(lines.flatMap((line) => new RegExp(`^ {4}${arrow} (\\d+) more$`).exec(line)?.[1] ?? [])[0]);
    const above = readCount('↑');
    const below = readCount('↓');
    expect(above).toBeGreaterThan(1);
    expect(below).toBeGreaterThan(1);
    // What the counts leave is every row next to the open one, and nothing else.
    const isShown = labels.map((label) => lines.some((line) => /^ {2}[> ] /.test(line) && line.slice(4).startsWith(label)));
    expect(isShown).toEqual(labels.map((_, index) => index >= above && index < labels.length - below));
    expect(isShown.filter(Boolean).length).toBeGreaterThan(1);
    await run.stop();
  });

  it('the theme sample is the last thing a short window drops', async () => {
    const drawings: { hasSample: boolean; hasRows: boolean }[] = [];
    // The sample gets a line longer with each option that it says it can't show.
    for (let count = 0; count <= 10; count += 1) {
      const options = Array.from({ length: count }, (_, index) => ({ ...INK, key: `ink-${index}`, label: `Ink ${index}` }));
      const kinds = [{ ...KINDS[1], themes: [makeTheme('Teal', options), makeTheme('Amber')] }];
      const run = await start({ kinds, columns: 60, answers: { ...PAPER, themeOptions: {} } });
      await run.send(DOWN, DOWN, ENTER);
      expect(run.readOpen()).toEqual(['Theme', 'Teal']);
      const lines = run.readLines();
      expect(lines.length, `${count} options`).toBeLessThanOrEqual(24);
      drawings.push({
        hasSample: lines.some((line) => line.includes('Body text looks like this.')),
        hasRows: lines.some((line) => /^ {4}(Site name|Kind of site|AI crawlers|Domain|Ink \d+|[↑↓] \d+ more)/.test(line)),
      });
      await run.stop();
    }
    // The sample outlasts the other rows, and it goes once it's too tall by itself.
    expect(drawings).toContainEqual({ hasSample: true, hasRows: false });
    expect(drawings).toContainEqual({ hasSample: false, hasRows: false });
    expect(drawings).not.toContainEqual({ hasSample: false, hasRows: true });
  });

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
    await run.send(DOWN, DOWN, DOWN, ENTER, UP, ENTER, ...Array<string>(4).fill(DOWN));
    expect(run.readMarked()).toEqual(['Create the site']);
    expect(run.readLines().join('\n')).toContain('Enter create');
    await run.send(ENTER);
    expect(await run.result).toEqual({ kind: 'finished', answer: { ...PAPER, themeOptions: { ink: 'sea', size: 'a5' }, email: SETTINGS.email } });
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
    const asked = showSite(terminal, { kinds: KINDS });
    await sendKeys(fake, [ENTER, 'Field Notes', ENTER, ENTER, ENTER]);
    const questions = await asked;
    if (questions.kind !== 'finished') throw new Error('the questions stopped');

    const reviewed = showReview(terminal, { kinds: KINDS, answers: questions.answer, accounts: SETTINGS });
    fake.input.write(UP + DOWN.repeat(9) + ENTER);
    expect(await reviewed).toEqual({ kind: 'finished', answer: { ...CLUB, email: SETTINGS.email } });
    expectGivenBack(fake);
  });
});
