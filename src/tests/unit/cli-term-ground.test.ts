import { describe, expect, it } from 'vitest';
import { dualGamutRatio } from '../../lib/audit/contrast.js';
import { pickGround } from '../../lib/cli/term/ground.js';
import type { Look } from '../../lib/cli/term/look.js';
import { fakeTerminal, open, TRUE_COLOR } from './_fake-terminal.js';

type Env = Record<string, string | undefined>;
type Style = 'heading' | 'strong' | 'help' | 'link' | 'code' | 'key';
type Role = Exclude<Parameters<Look['paint']>[0], Style>;

const LIGHT_GROUND = '#E4E7EC';
const DARK_GROUND = '#2e3440';
const ROLES: Role[] = ['muted', 'ok', 'failing', 'unknown', 'accent'];
const STYLES: Style[] = ['heading', 'strong', 'help', 'link', 'code', 'key'];
const MARK_ROLES = ROLES.filter((role) => role !== 'muted');

const COLORS_256 = { TERM: 'xterm-256color', LANG: 'en_US.UTF-8' };
const COLORS_16 = { TERM: 'xterm', LANG: 'en_US.UTF-8' };
const COLOR_TIERS = [TRUE_COLOR, COLORS_256, COLORS_16];

const readLook = async (env: Env): Promise<Look> => (await open(fakeTerminal({ env }))).look;

const readGround = async (env: Env) => (await readLook({ ...TRUE_COLOR, ...env })).ground;

/** Everything a look can paint. */
const paintAll = ({ paint, link }: Look) => [...ROLES, ...STYLES].map((as) => paint(as, 'text')).join('') + link('https://example.com');

/** One of xterm's colors from 16 up, a six-step cube and then a ramp of grays. */
function readXtermColor(index: number): string {
  const steps = [0, 95, 135, 175, 215, 255];
  const cube = index - 16;
  const gray = 8 + (index - 232) * 10;
  const channels = index >= 232 ? [gray, gray, gray] : [Math.floor(cube / 36), Math.floor(cube / 6) % 6, cube % 6].map((step) => steps[step]);
  return `rgb(${channels.join(' ')})`;
}

/** The color a painted text shows in, or nothing for the terminal's own. */
function readPaintedColor(painted: string): string | undefined {
  const [, bits24, index] = /\x1b\[38;(?:2;([\d;]+)|5;(\d+))m/.exec(painted) ?? [];
  if (bits24) return `rgb(${bits24.replaceAll(';', ' ')})`;
  return index && readXtermColor(Number(index));
}

describe('the ground: what the environment says of the background', () => {
  it('CAIRN_THEME names the ground ahead of COLORFGBG', async () => {
    expect(await readGround({ CAIRN_THEME: 'light', COLORFGBG: '15;0' })).toBe('light');
    expect(await readGround({ CAIRN_THEME: 'dark', COLORFGBG: '0;15' })).toBe('dark');
    expect(await readGround({ CAIRN_THEME: 'sepia', COLORFGBG: '0;15' })).toBe('light');
  });

  it('COLORFGBG ending in 7 or 15 is a light ground', async () => {
    for (const value of ['0;7', '0;15', '0;default;15']) expect(await readGround({ COLORFGBG: value })).toBe('light');
    for (const value of ['15;0', '7;8', '15;17']) expect(await readGround({ COLORFGBG: value })).toBe('dark');
    for (const value of ['', '15;', '15;default']) expect(await readGround({ COLORFGBG: value })).toBe('unknown');
  });

  it('no variable leaves the ground unknown, and only the marks carry color', async () => {
    for (const env of COLOR_TIERS) {
      const { ground, paint } = await readLook(env);
      expect(ground).toBe('unknown');
      expect(paint('muted', 'label')).toBe('label');
      expect(paint('heading', 'title')).toBe('\x1b[1mtitle\x1b[22m');
      for (const role of MARK_ROLES) expect(paint(role, '●')).toMatch(/^\x1b\[3[\d;]+m●\x1b\[39m$/);
    }
  });

  it('an unknown ground writes no dim sequence', async () => {
    for (const env of COLOR_TIERS) {
      // A 24-bit color has a 2 of its own, so the colors come out first.
      const weights = paintAll(await readLook(env)).replaceAll(/38;(?:2;\d+;\d+;\d+|5;\d+)/g, '39');
      expect(weights).not.toMatch(/\x1b\[(?:\d*;)*2[;m]/);
    }
  });
});

describe('the tier: how much the terminal can show', () => {
  it('one ink writes no color or weight sequence', async () => {
    for (const env of [{ ...TRUE_COLOR, NO_COLOR: '1' }, { ...TRUE_COLOR, CAIRN_PLAIN: '1' }, { ...TRUE_COLOR, FORCE_COLOR: '0' }]) {
      for (const CAIRN_THEME of ['light', 'dark', undefined]) {
        expect(paintAll(await readLook({ ...env, CAIRN_THEME }))).not.toContain('\x1b');
      }
    }
  });

  it('NO_COLOR set and not empty is one ink', async () => {
    expect((await readLook({ ...TRUE_COLOR, NO_COLOR: '0' })).depth).toBe(1);
    expect((await readLook({ ...TRUE_COLOR, NO_COLOR: '1', FORCE_COLOR: '3' })).depth).toBe(1);
    expect((await readLook({ ...TRUE_COLOR, NO_COLOR: '' })).depth).toBe(24);
  });

  it('CAIRN_PLAIN counts only as exactly 1', async () => {
    const plain = await readLook({ ...TRUE_COLOR, CAIRN_PLAIN: '1' });
    expect(plain).toMatchObject({ depth: 1, hasMotion: false, marks: { pass: '+' } });
    for (const CAIRN_PLAIN of ['true', '0', '', ' 1', undefined]) {
      expect(await readLook({ ...TRUE_COLOR, CAIRN_PLAIN })).toMatchObject({ depth: 24, hasMotion: true, marks: { pass: '●' } });
    }
  });

  it('a locale that is not UTF-8 draws ASCII marks', async () => {
    const readMarks = async (env: Env) => Object.values((await readLook({ ...TRUE_COLOR, LANG: undefined, ...env })).marks).flat().join('');
    for (const env of [{}, { LANG: 'C' }, { LANG: 'en_US.ISO-8859-1' }, { LC_ALL: 'C', LANG: 'en_US.UTF-8' }, { LC_CTYPE: 'C', LANG: 'en_US.UTF-8' }]) {
      expect(await readMarks(env)).toMatch(/^[\x21-\x7e]+$/);
    }
    for (const env of [{ LANG: 'en_US.utf8' }, { LC_ALL: '', LANG: 'C.UTF-8' }, { LC_CTYPE: 'C.UTF-8', LANG: 'C' }, { OS: 'Windows_NT' }]) {
      expect(await readMarks(env)).toContain('●');
    }
    // The locale decides the marks alone.
    expect((await readLook({ ...TRUE_COLOR, LANG: 'C' })).depth).toBe(24);
  });

  it('each state has its own mark, so none depends on color', async () => {
    for (const LANG of ['C', 'C.UTF-8']) {
      const { pass, failing, held, notStarted, spinner } = (await readLook({ ...TRUE_COLOR, LANG })).marks;
      const states = [pass, failing, held, notStarted, ...spinner];
      expect(new Set(states).size).toBe(states.length);
    }
  });
});

describe('color: what reads on the ground', () => {
  it('every color holds 3 to 1 on the ground it is drawn on', async () => {
    const cases = [
      { CAIRN_THEME: 'light', roles: ROLES, grounds: [LIGHT_GROUND] },
      { CAIRN_THEME: 'dark', roles: ROLES, grounds: [DARK_GROUND] },
      { CAIRN_THEME: undefined, roles: MARK_ROLES, grounds: [LIGHT_GROUND, DARK_GROUND] },
    ];
    for (const { CAIRN_THEME, roles, grounds } of cases) {
      for (const env of [TRUE_COLOR, COLORS_256]) {
        const { paint } = await readLook({ ...env, CAIRN_THEME });
        for (const role of roles) {
          const color = readPaintedColor(paint(role, '●'));
          expect(color, `${role} has a color`).toBeDefined();
          for (const ground of grounds) {
            expect(dualGamutRatio(color ?? '', ground).srgb, `${role} ${color} on ${ground}`).toBeGreaterThanOrEqual(3);
          }
        }
      }
    }
  });

  it('every text color holds 4.5 to 1 and every mark 3 to 1 on the grounds its set is chosen for', async () => {
    const named = { dark: ['#000000', DARK_GROUND, '#002b36', '#1e1e2e'], light: ['#ffffff', '#fdf6e3', '#fbf1c7'] };
    const grays = Array.from({ length: 256 }, (_, level) => `rgb(${level} ${level} ${level})`);
    for (const env of [TRUE_COLOR, COLORS_256]) {
      for (const CAIRN_THEME of ['dark', 'light'] as const) {
        const { depth, paint, link } = await readLook({ ...env, CAIRN_THEME });
        for (const ground of named[CAIRN_THEME]) expect(pickGround(ground, depth), ground).toBe(CAIRN_THEME);
        const texts = [paint('muted', 'text'), paint('heading', 'text'), paint('help', 'text'), link('https://example.com')];
        const marks = MARK_ROLES.map((role) => paint(role, '●'));
        const chosenFor = grays.filter((gray) => pickGround(gray, depth) === CAIRN_THEME);
        for (const ground of [...named[CAIRN_THEME], ...chosenFor]) {
          for (const [painted, least] of [...texts.map((text) => [text, 4.5] as const), ...marks.map((mark) => [mark, 3] as const)]) {
            const color = readPaintedColor(painted) ?? 'none';
            expect(dualGamutRatio(color, ground).srgb, `${color} on ${ground}`).toBeGreaterThanOrEqual(least);
          }
        }
      }
    }
  });

  it('the violet is b9a5fb on dark and 6a3cc9 on light, and 256 colors use 147 and 62', async () => {
    const cases = [
      [TRUE_COLOR, 'dark', '38;2;185;165;251'],
      [TRUE_COLOR, 'light', '38;2;106;60;201'],
      [COLORS_256, 'dark', '38;5;147'],
      [COLORS_256, 'light', '38;5;62'],
    ] as const;
    for (const [env, CAIRN_THEME, violet] of cases) {
      const { paint } = await readLook({ ...env, CAIRN_THEME });
      expect(paint('accent', '>')).toBe(`\x1b[${violet}m>\x1b[39m`);
      expect(paint('heading', 'Theme')).toBe(`\x1b[1m\x1b[${violet}mTheme\x1b[39m\x1b[22m`);
    }
  });

  it('a code span carries the tint and bold, and 16 colors carry bold alone', async () => {
    const cases = [
      [TRUE_COLOR, 'dark', '48;2;59;54;80'],
      [TRUE_COLOR, 'light', '48;2;220;214;240'],
      [COLORS_256, 'dark', '48;5;238'],
      [COLORS_256, 'light', '48;5;189'],
    ] as const;
    for (const [env, CAIRN_THEME, tint] of cases) {
      const { paint } = await readLook({ ...env, CAIRN_THEME });
      expect(paint('code', 'cairn new')).toBe(`\x1b[1m\x1b[${tint}mcairn new\x1b[49m\x1b[22m`);
    }
    for (const CAIRN_THEME of ['dark', 'light']) {
      expect((await readLook({ ...COLORS_16, CAIRN_THEME })).paint('code', 'cairn new')).toBe('\x1b[1mcairn new\x1b[22m');
    }
  });

  it('a link is violet and underlined, and help is muted italic', async () => {
    const address = 'https://cairn.pub/themes';
    const { paint, link } = await readLook({ ...TRUE_COLOR, CAIRN_THEME: 'dark' });
    expect(paint('help', 'Skip this.')).toBe('\x1b[3m\x1b[38;2;168;164;158mSkip this.\x1b[39m\x1b[23m');
    const shown = `\x1b[4m\x1b[38;2;185;165;251m${address}\x1b[39m\x1b[24m`;
    const [, params, target, text] = /^\x1b\]8;([^;]*);([^\x1b]*)\x1b\\(.*)\x1b\]8;;\x1b\\$/.exec(link(address)) ?? [];
    expect(params).toMatch(/^id=[^:;]+$/);
    expect([target, text]).toEqual([address, shown]);
    // A terminal that names no ground still opens the link, in its own color. One ink prints the address.
    expect((await readLook(TRUE_COLOR)).link(address)).toContain(`;${address}\x1b\\\x1b[4m${address}\x1b[24m`);
    expect((await readLook({ ...TRUE_COLOR, NO_COLOR: '1' })).link(address)).toBe(address);
  });

  it('a middle ground writes bold and underline and no color', async () => {
    for (const env of COLOR_TIERS) {
      const { look } = await open(fakeTerminal({ env }), { ground: 'mid' });
      expect(look.marks.pass).toBe('●');
      expect(look.paint('heading', 'Theme')).toBe('\x1b[1mTheme\x1b[22m');
      expect(look.link('https://example.com')).toBe('\x1b[4mhttps://example.com\x1b[24m');
      const codes = [...paintAll(look).matchAll(/\x1b\[([\d;]*)m/g)].map(([, code]) => code);
      expect(new Set(codes)).toEqual(new Set(['1', '22', '3', '23', '4', '24']));
    }
  });

  it('body text carries no color code on any ground', async () => {
    for (const env of COLOR_TIERS) {
      for (const CAIRN_THEME of ['light', 'dark', undefined]) {
        const fake = fakeTerminal({ env: { ...env, CAIRN_THEME } });
        const terminal = await open(fake);
        const { paint, marks } = terminal.look;
        const result = terminal.show({
          initial: null,
          render: () => [
            { text: paint('heading', 'Title') },
            { lead: `  ${paint('ok', marks.pass)} `, text: 'body' },
            { text: `${paint('muted', 'Label')}  body` },
          ],
          update: (state) => ({ state, answer: 'done' }),
        });
        const written = fake.writes.join('');
        const bodies = [...written.matchAll(/body/g)];
        expect(bodies).toHaveLength(2);
        for (const { index } of bodies) {
          // The last color set before the text is the terminal's own, and the last weight is normal.
          const codes = [...written.slice(0, index).matchAll(/\x1b\[([\d;]*)m/g)].map(([, code]) => code ?? '');
          expect(codes.filter((code) => code.startsWith('3')).at(-1) ?? '39').toBe('39');
          expect(codes.filter((code) => code === '1' || code === '22').at(-1)).toBe('22');
        }
        fake.input.write('\r');
        await result;
      }
    }
  });
});
