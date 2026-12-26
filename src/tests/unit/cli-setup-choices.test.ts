import { readdirSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { readKindChoices, type KindChoice, type ThemeChoice } from '../../lib/cli/setup/index.js';

const MODES = ['light', 'dark'] as const;

/** Every set of choices a theme's options allow, starting with the defaults. */
function combinations({ options }: ThemeChoice): Record<string, string>[] {
  return options.reduce<Record<string, string>[]>(
    (sets, { key, values }) => sets.flatMap((set) => values.map(({ value }) => ({ ...set, [key]: value }))),
    [{}],
  );
}

describe('the choices setup offers', () => {
  let kinds: KindChoice[];
  let themes: Map<string, ThemeChoice>;

  beforeAll(async () => {
    kinds = await readKindChoices();
    themes = new Map(kinds.flatMap((kind) => kind.themes).map((theme) => [theme.id, theme]));
  });

  it('offers the kinds that have a starter set, each with its label and description', () => {
    expect(kinds.map(({ id }) => id).sort()).toEqual(readdirSync('sets').sort());
    expect(kinds.map(({ id, label, description }) => ({ id, label, description }))).toEqual([
      { id: 'blog', label: 'Blog', description: 'Dated posts, newest first. For a journal, a newsletter, or news.' },
      {
        id: 'organization',
        label: 'Organization',
        description: 'Several pages about a group, with a news section. For a club, a team, a nonprofit, or a small business.',
      },
    ]);
  });

  it("lists each kind's themes with name, description, and options, default first", () => {
    const listed = kinds.map(({ id, themes: offered }) => [
      id,
      offered.map(({ name, description, options }) => ({
        name,
        description,
        options: options.map(({ key, label, values }) => [key, label, values.map(({ value }) => value)]),
      })),
    ]);
    expect(listed).toEqual([
      [
        'blog',
        [
          { name: 'Waymark', description: "An intentionally neutral look that's easy to edit.", options: [] },
          {
            name: 'Survey',
            description: 'A reading look drawn from topographic quad sheets.',
            options: [
              ['map-detail', 'Map detail', ['survey-sheet', 'trace']],
              ['ink', 'Ink color', ['water-blue', 'revision-purple']],
            ],
          },
        ],
      ],
      [
        'organization',
        [
          {
            name: 'Pennant',
            description: "A two-color club and team look that's easy to recolor.",
            options: [['colors', 'Colors', ['fireweed', 'navy', 'scarlet', 'purple', 'orange']]],
          },
        ],
      ],
    ]);
    expect(themes.get('survey')?.options[1].values[0]).toEqual({ value: 'water-blue', label: 'Water blue' });
  });

  it('resolves nine colors for every theme, mode, and color option', () => {
    expect([...themes.keys()].sort()).toEqual(readdirSync('src/lib/themes').sort());
    const samples = [...themes.values()].flatMap((theme) =>
      MODES.flatMap((mode) => combinations(theme).map((chosen) => Object.values(theme.sampleColors(mode, chosen)))),
    );
    expect(samples).toHaveLength(20);
    for (const sample of samples) {
      expect(sample).toHaveLength(9);
      for (const color of sample) expect(color).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('Waymark light, Survey dark, and Pennant navy resolve to their known colors', () => {
    const colors = (id: string, ...args: Parameters<ThemeChoice['sampleColors']>): string =>
      Object.values(themes.get(id)!.sampleColors(...args)).join(' ');
    expect(colors('waymark', 'light')).toBe('#fafafa #222222 #1f598a #f7fdff #6a6257 #3d6f8c #2a2620 #f6f5f3 #5d5750');
    expect(colors('survey', 'dark')).toBe('#11171e #e6e8ea #7fb5e4 #0b2236 #c79a6a #9fb9cc #262e38 #e6e8ea #a2a9b1');
    expect(colors('pennant', 'light', { colors: 'navy' })).toBe(
      '#f8f8fa #12151b #122441 #f8f8fa #eab532 #eab532 #102c5a #f6f9fc #4d5156',
    );
  });

  it('an option that changes no color returns the same colors', () => {
    const survey = themes.get('survey')!;
    for (const mode of MODES) {
      expect(survey.sampleColors(mode, { 'map-detail': 'trace' })).toEqual(survey.sampleColors(mode));
      expect(survey.sampleColors(mode, { ink: 'revision-purple' })).not.toEqual(survey.sampleColors(mode));
    }
  });
});
