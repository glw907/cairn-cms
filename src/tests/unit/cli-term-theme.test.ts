import { stripVTControlCharacters } from 'node:util';
import { describe, expect, it } from 'vitest';
import { readKindChoices, type KindChoice, type SampleColors, type ThemeChoice } from '../../lib/cli/setup/index.js';
import { fillColors, KINDS, start } from './_fake-questions.js';
import { DARK, DOWN, ENTER, readPlainLines, TRUE_COLOR } from './_fake-terminal.js';

/** A theme in one color, or in a color for each value of its `ink` option. */
function paintTheme(name: string, color: string, inks: Record<string, string> = {}): ThemeChoice {
  const values = Object.keys(inks).map((value) => ({ value, label: `${value} ink` }));
  return {
    id: name.toLowerCase(),
    name,
    description: `${name} description.`,
    options: values.length > 0 ? [{ key: 'ink', label: 'Ink', values }] : [],
    sampleColors: (mode, chosen = {}) =>
      fillColors({ 'color-base-100': mode === 'dark' ? '#0a0a0a' : '#fafafa', 'color-primary': inks[chosen.ink] ?? color }),
  };
}

const PAPER: KindChoice = {
  id: 'paper',
  label: 'Paper',
  description: 'A paper.',
  themes: [paintTheme('Amber', '#aa5500'), paintTheme('Teal', '#005f5f', { sea: '#005f5f', moss: '#5f8700' })],
};
const SHOP: KindChoice = { id: 'shop', label: 'Shop', description: 'A shop.', themes: [paintTheme('Slate', '#444444')] };

/** The start of text or a background in a `#rrggbb` color, on a terminal with every color. */
function sequence(layer: 38 | 48, hex: string): string {
  return `${layer};2;${[1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)).join(';')}m`;
}

describe('the theme question', () => {
  it('offers only the themes of the kind chosen', async () => {
    const run = await start({ kinds: [SHOP, PAPER] });
    await run.send('F', ENTER, DOWN, ENTER);
    expect(run.readAsked()).toBe('Theme');
    expect(run.readScreen()).toContain('Amber');
    expect(run.readScreen()).toContain('Teal');
    expect(run.readScreen()).not.toContain('Slate');
    await run.stop();
  });

  it('a kind with one theme skips the list, names the theme, and still asks its options', async () => {
    const run = await start({ kinds: [{ ...PAPER, themes: [PAPER.themes[1]] }] });
    await run.send('F', ENTER, ENTER);
    expect(run.fake.writes.join('')).toContain('Teal is the theme for this kind of site.');
    expect(run.readAsked()).toBe('Ink');
    await run.send(DOWN, ENTER, ENTER);
    expect(await run.result).toMatchObject({ answer: { theme: 'teal', themeOptions: { ink: 'moss' } } });

    const plain = await start({ kinds: [SHOP] });
    await plain.send('F', ENTER, ENTER);
    expect(plain.fake.writes.join('')).toContain('Slate is the theme for this kind of site.');
    expect(plain.readAsked()).toBe('AI crawlers');
    await plain.stop();
  });

  it('asks every option of each shipped theme, default first', async () => {
    const kinds = await readKindChoices();
    for (const { themes, ...kind } of kinds) {
      for (const theme of themes) {
        const run = await start({ kinds: [{ ...kind, themes: [theme] }] });
        await run.send('F', ENTER, ENTER);
        for (const { label, values } of theme.options) {
          expect(run.readAsked()).toBe(label);
          // A long label wraps, so the marked row holds the start of it.
          const [marked] = run.readMarked();
          expect(marked).toBeTruthy();
          expect(values[0].label.startsWith(marked)).toBe(true);
          await run.send(ENTER);
        }
        expect(run.readAsked()).toBe('AI crawlers');
        await run.send(ENTER);
        const defaults = Object.fromEntries(theme.options.map(({ key, values }) => [key, values[0].value]));
        expect(await run.result).toMatchObject({ answer: { theme: theme.id, themeOptions: defaults } });
      }
    }
  });

  it('asks the name, the kind, the theme, its options, and the AI crawlers', async () => {
    const run = await start({ kinds: [PAPER, SHOP] });
    const asked = [run.readAsked()];
    for (const input of [['F', ENTER], [ENTER], [DOWN, ENTER], [DOWN, ENTER]]) {
      await run.send(...input);
      asked.push(run.readAsked());
    }
    expect(asked).toEqual(['Site name', 'Kind of site', 'Theme', 'Ink', 'AI crawlers']);
    await run.send(ENTER);
    expect(await run.result).toEqual({
      kind: 'finished',
      answer: { name: 'F', kind: 'paper', theme: 'teal', themeOptions: { ink: 'moss' }, aiPosture: 'decline' },
    });
  });

  it('names https://cairn.pub/themes', async () => {
    const run = await start({ kinds: [PAPER] });
    await run.send('F', ENTER, ENTER);
    expect(run.readScreen()).toContain('https://cairn.pub/themes');
    await run.stop();
  });

  it('the themes address is one clickable link', async () => {
    for (const columns of [60, 80]) {
      const run = await start({ columns, kinds: [PAPER], env: DARK });
      await run.send('F', ENTER, ENTER);
      const links = [...run.readPainted().matchAll(/\x1b\]8;([^;]*);([^\x1b]+)\x1b\\(.*?)\x1b\]8;;\x1b\\/g)];
      expect(links.map(([, id, address, text]) => [id, address, stripVTControlCharacters(text)])).toEqual([
        [expect.stringMatching(/^id=./), 'https://cairn.pub/themes', 'https://cairn.pub/themes'],
      ]);
      await run.stop();
    }
  });
});

describe('the sample', () => {
  it("the sample uses the marked theme's colors", async () => {
    for (const [ground, base] of [['light', '#fafafa'], ['dark', '#0a0a0a']]) {
      const run = await start({ kinds: [PAPER], env: { ...TRUE_COLOR, CAIRN_THEME: ground } });
      await run.send('Field Notes', ENTER, ENTER);
      expect(run.readPainted()).toContain(sequence(48, base));
      expect(run.readPainted()).toContain(`${sequence(38, '#aa5500')}\x1b[4mA link.`);
      await run.send(DOWN);
      expect(run.readPainted()).toContain(`${sequence(38, '#005f5f')}\x1b[4mA link.`);
      expect(run.readPainted()).not.toContain(sequence(38, '#aa5500'));
      await run.stop();
    }

    // With 256 colors, a color of the fixed cube is itself: teal is 0, 1, 1 of six levels each.
    const run = await start({ kinds: [PAPER], env: { TERM: 'xterm-256color' } });
    await run.send('F', ENTER, ENTER, DOWN);
    expect(run.readPainted()).toContain('\x1b[38;5;23m\x1b[4mA link.');
    await run.stop();
  });

  it("a middle ground still shows the sample in the theme's colors", async () => {
    const run = await start({ kinds: [PAPER], reply: ['\x1b]11;rgb:8080/8080/8080\x1b\\\x1b[?62;52;c'] });
    await run.send('F', ENTER, ENTER);
    expect(run.readPainted()).toContain('\x1b[3mSee every theme at \x1b[23m\x1b[4mhttps://cairn.pub/themes\x1b[24m');
    expect(run.readPainted()).toContain('\x1b[1mTheme\x1b[22m');
    expect(run.readPainted()).toContain(sequence(48, '#fafafa'));
    expect(run.readPainted()).toContain(sequence(38, '#aa5500'));
    await run.stop();
  });

  it('changing a color option changes the sample', async () => {
    const run = await start({ kinds: [PAPER] });
    await run.send('F', ENTER, ENTER, DOWN, ENTER);
    expect(run.readPainted()).toContain(sequence(38, '#005f5f'));
    await run.send(DOWN);
    expect(run.readPainted()).toContain(sequence(38, '#5f8700'));
    expect(run.readPainted()).not.toContain(sequence(38, '#005f5f'));
    await run.stop();
  });

  it('with fewer than 256 colors the sample is left out and the screen says so', async () => {
    const limited = "This terminal can't show the theme's colors.";
    const off = "Setup isn't using color, so there's no sample.";
    for (const [env, reason] of [
      [{ TERM: 'xterm' }, limited],
      [{ ...TRUE_COLOR, NO_COLOR: '1' }, off],
      [{ ...TRUE_COLOR, CAIRN_PLAIN: '1' }, off],
    ] as const) {
      const run = await start({ kinds: [PAPER], env });
      await run.send('F', ENTER, ENTER);
      expect(run.readScreen()).toContain(reason);
      expect(run.readScreen()).not.toContain('A heading');
      expect(run.readPainted()).not.toContain('\x1b[48');
      await run.stop();
    }
  });

  it('the sample sits under the list at 60 columns and beside it at 80 and 120', async () => {
    for (const columns of [60, 80, 120]) {
      const run = await start({ columns, kinds: [PAPER] });
      await run.send('Field Notes', ENTER, ENTER);
      const lines = readPlainLines(run.fake);
      const firstChoice = lines.findIndex((line) => line.includes('> Amber'));
      const lastChoice = lines.findIndex((line) => line.includes('Teal'));
      const sampleTop = lines.map((line) => line.includes('Field Notes')).lastIndexOf(true);
      if (columns === 60) expect(sampleTop).toBeGreaterThan(lastChoice);
      else {
        expect(sampleTop).toBe(firstChoice);
        // The gap is what tells the next theme's name from the description above it.
        expect(lines[lastChoice - 1].slice(0, 38).trim()).toBe('');
      }
      await run.stop();
    }
  });

  it('a blank line parts the sample from its note only when the window has a line to spare', async () => {
    for (const columns of [60, 80]) {
      const run = await start({ columns, kinds: [PAPER] });
      await run.send('F', ENTER, ENTER);
      const seen = new Set<boolean>();
      for (let rows = 40; rows >= 20; rows -= 1) {
        run.fake.resize({ rows });
        const lines = readPlainLines(run.fake);
        const note = lines.findIndex((line) => line.includes('The sample shows colors only.'));
        if (note < 0) break;
        // The sample ends in painted spaces, so only the gap is empty.
        const isParted = lines[note - 1] === '';
        seen.add(isParted);
        if (!isParted) expect(lines.length).toBe(rows);
      }
      expect([...seen]).toEqual([true, false]);
      await run.stop();
    }
  });

  it('says the sample shows colors only, and for Survey that map detail does not appear', async () => {
    const [blog] = (await readKindChoices()).filter(({ themes }) => themes.some(({ name }) => name === 'Survey'));
    const run = await start({ columns: 120, kinds: [blog] });
    await run.send('F', ENTER, ENTER);
    expect(run.readScreen()).toContain('The sample shows colors only. Fonts appear on your site.');
    expect(run.readScreen()).not.toContain("doesn't appear in the sample.");
    await run.send(...Array<string>(blog.themes.findIndex(({ name }) => name === 'Survey')).fill(DOWN));
    expect(run.readScreen()).toContain("Map detail doesn't appear in the sample.");
    expect(run.readScreen()).not.toContain("Ink color doesn't appear in the sample.");
    await run.stop();
  });
});
