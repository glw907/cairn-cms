// cairn-cms: how setup's screens look on this terminal. A terminal that names its background nowhere
// and doesn't answer when asked leaves the ground unknown. There the screens write all text in the
// terminal's own color, and only the marks carry color, in tones that read on both. Weight, slant, and
// underline show wherever color does, and also on a ground that takes no color.
import type { TerminalStreams } from './terminal.js';

/**
 * The terminal's background. On `mid` neither the dark colors nor the light ones read, so the screens draw in
 * the terminal's own color, with weight and underline. It's `unknown` when neither the terminal nor the
 * environment names it.
 */
export type Ground = 'light' | 'dark' | 'mid' | 'unknown';

/**
 * What a color means. `muted` is for a label, or for a mark that needs no attention. The others are for
 * marks alone, though a {@link Style} can take one for its text. Body text takes no role: it's written as
 * it is, in the terminal's own color.
 */
type Role = 'muted' | 'ok' | 'failing' | 'unknown' | 'accent';

/**
 * What a piece of text is. `strong` is a name inside a list, `help` is a line a person can skip, `code` is a
 * command or a code to copy, and `key` is a key that works on the screen.
 */
type Style = 'heading' | 'strong' | 'help' | 'link' | 'code' | 'key';

/** The signs the screens draw. Each is one cell wide, except the ellipsis in ASCII and the names of the arrow keys. */
interface Marks {
  readonly pass: string;
  readonly failing: string;
  /** A step that waits on the person. */
  readonly held: string;
  readonly notStarted: string;
  /** Stands before what to do about a failure. */
  readonly fix: string;
  /** The frames a running step turns through. */
  readonly spinner: readonly string[];
  /** Stands before each item of a list whose order doesn't matter. */
  readonly bullet: string;
  /** Stands between two facts on one line. */
  readonly sep: string;
  readonly ellipsis: string;
  /** Stands before the count of choices left out above. Missing in ASCII, where words say which side. */
  readonly above?: string;
  /** Stands before the count of choices left out below. */
  readonly below?: string;
  /** Names the Up and Down keys. */
  readonly upDown: string;
  /** One cell of the stage line where the work is done. */
  readonly heavy: string;
  /** One cell of the stage line where work is left. */
  readonly thin: string;
  /** Stands in the first column beside each line of a callout. */
  readonly margin: string;
}

/** How to draw on one terminal. */
export interface Look {
  readonly ground: Ground;
  /** The color depth in bits, as Node counts it: 1, 4, 8, or 24. At 1 the screens write no color and no style. */
  readonly depth: number;
  readonly marks: Marks;
  /** False when the person asked for plain output. A screen then holds its spinner and its clock still. */
  readonly hasMotion: boolean;
  /** Colors a mark or a label for its role, or styles a text for what it is. */
  paint(as: Role | Style, text: string): string;
  /** Draws an address as a link a person can click, or as text where the screens take no color. */
  link(address: string): string;
}

const UNICODE_MARKS: Marks = {
  pass: '●',
  failing: '■',
  held: '◐',
  notStarted: '○',
  fix: '→',
  spinner: ['⣾', '⣽', '⣻', '⢿', '⡿', '⣟', '⣯', '⣷'],
  bullet: '•',
  sep: '·',
  ellipsis: '…',
  above: '↑',
  below: '↓',
  upDown: '↑↓',
  heavy: '━',
  thin: '─',
  margin: '▌',
};

const ASCII_MARKS: Marks = {
  pass: '+',
  failing: '!',
  held: '=',
  notStarted: 'o',
  fix: '>',
  spinner: ['*'],
  bullet: '-',
  sep: '-',
  ellipsis: '...',
  upDown: 'Up/Down',
  heavy: '=',
  thin: '-',
  margin: '|',
};

/** The color depth, in bits, of a terminal with 256 colors. */
export const DEPTH_256 = 8;

/** A color for a terminal with 24-bit color, and its number among the 256 colors for one without. */
type Color = readonly [red: number, green: number, blue: number, among256: number];

/**
 * Each role's color on each ground, and its code among the 16 colors a terminal's own palette sets.
 * A role with no entry takes the terminal's own color.
 */
const COLORS: Record<Role, Record<'light' | 'dark', Color> & Partial<Record<Ground, Color>> & { readonly among16?: number }> = {
  muted: { light: [0x61, 0x5d, 0x57, 241], dark: [0xa8, 0xa4, 0x9e, 248] },
  ok: { light: [0x19, 0x70, 0x37, 22], dark: [0x7c, 0xcd, 0x8e, 114], unknown: [0x2a, 0x90, 0x4b, 65], among16: 32 },
  failing: { light: [0xb7, 0x18, 0x24, 124], dark: [0xff, 0x8e, 0x86, 210], unknown: [0xda, 0x53, 0x4f, 196], among16: 31 },
  unknown: { light: [0x91, 0x52, 0x00, 94], dark: [0xf7, 0xac, 0x4d, 215], unknown: [0xb1, 0x70, 0x00, 100], among16: 33 },
  accent: { light: [0x6a, 0x3c, 0xc9, 62], dark: [0xb9, 0xa5, 0xfb, 147], unknown: [0x8c, 0x6c, 0xd6, 99], among16: 35 },
};

/** The background behind a code span. It's faint, so a code span is bold too. */
const TINT: Partial<Record<Ground, Color>> = { light: [0xdc, 0xd6, 0xf0, 189], dark: [0x3b, 0x36, 0x50, 238] };

const BOLD = [1, 22] as const;
const ITALIC = [3, 23] as const;
const UNDERLINE = [4, 24] as const;

/** Each style as the codes that start and end it, with the role whose color it takes. */
const STYLES: Record<Style, { readonly codes: readonly [start: number, end: number]; readonly role?: Role }> = {
  heading: { codes: BOLD, role: 'accent' },
  strong: { codes: BOLD },
  help: { codes: ITALIC, role: 'muted' },
  link: { codes: UNDERLINE, role: 'accent' },
  code: { codes: BOLD },
  key: { codes: BOLD },
};

/** The levels of red, green, and blue in the 6 by 6 by 6 cube that most of the 256 colors come from. */
const CUBE_LEVELS = [0, 95, 135, 175, 215, 255];
/** The first of the 256 colors that is the same on every terminal. A person's own palette sets the 16 below it. */
const FIRST_FIXED = 16;

/** The red, green, and blue of each fixed color: the cube, and then 24 grays. */
const FIXED_COLORS: readonly (readonly number[])[] = [
  ...CUBE_LEVELS.flatMap((red) => CUBE_LEVELS.flatMap((green) => CUBE_LEVELS.map((blue) => [red, green, blue]))),
  ...Array.from({ length: 24 }, (_, index) => Array<number>(3).fill(8 + 10 * index)),
];

/**
 * Reads the look from the environment the screens run in. It asks the terminal nothing: `answered` is the
 * ground a caller learned by asking, and only `CAIRN_THEME` comes ahead of it.
 */
export function readLook({ output, env }: TerminalStreams, answered?: Ground): Look {
  const isPlain = env.CAIRN_PLAIN === '1';
  const ground = readNamedGround(env) ?? answered ?? readListedGround(env);
  // Node lets FORCE_COLOR win over NO_COLOR, so NO_COLOR is read here first.
  const depth = isPlain || env.NO_COLOR ? 1 : output.getColorDepth(env);
  const paint: Look['paint'] = (as, text) => {
    if (depth === 1) return text;
    if (!isStyle(as)) return wrapIn(findColorCode(as, ground, depth), 39, text);
    const { codes, role } = STYLES[as];
    // On an unknown ground the colors are for marks, and don't hold enough contrast for text.
    const color = role && ground !== 'unknown' ? findColorCode(role, ground, depth) : undefined;
    const tint = as === 'code' && depth >= DEPTH_256 ? TINT[ground] : undefined;
    return wrapIn(codes[0], codes[1], wrapIn(tint && formatColor('background', tint, depth), 49, wrapIn(color, 39, text)));
  };
  return {
    ground,
    depth,
    marks: isPlain || !isUtf8Locale(env) ? ASCII_MARKS : UNICODE_MARKS,
    hasMotion: !isPlain,
    paint,
    link(address) {
      const text = paint('link', address);
      if (depth === 1 || ground === 'mid') return text;
      // The id keeps the pieces of a wrapped link one link. A colon or a semicolon would end it early.
      return `\x1b]8;id=${address.replaceAll(/\W+/g, '-')};${address}\x1b\\${text}\x1b]8;;\x1b\\`;
    },
  };
}

function isStyle(as: Role | Style): as is Style {
  return Object.hasOwn(STYLES, as);
}

/** Puts a text between the codes that start and end a style. Without a start, the text stays as it is. */
function wrapIn(start: string | number | undefined, end: number, text: string): string {
  return start === undefined ? text : `\x1b[${start}m${text}\x1b[${end}m`;
}

/** The ground the person named with `CAIRN_THEME`, or nothing when it names none. */
export function readNamedGround({ CAIRN_THEME }: TerminalStreams['env']): Ground | undefined {
  return CAIRN_THEME === 'light' || CAIRN_THEME === 'dark' ? CAIRN_THEME : undefined;
}

function readListedGround({ COLORFGBG }: TerminalStreams['env']): Ground {
  // The value is the text color and then the background, each a number in the 16-color palette, where
  // 7 and 15 are the whites.
  const background = COLORFGBG?.split(';').at(-1) ?? '';
  if (!/^\d+$/.test(background)) return 'unknown';
  return background === '7' || background === '15' ? 'light' : 'dark';
}

function isUtf8Locale(env: TerminalStreams['env']): boolean {
  // The first of these that is set decides, by POSIX.
  const locale = env.LC_ALL || env.LC_CTYPE || env.LANG;
  // Windows sets none of them, and its terminals draw Unicode.
  return locale ? /utf-?8/i.test(locale) : env.OS === 'Windows_NT';
}

/** Each color of a ground's set as `rgb(red green blue)`, the way a terminal of this depth draws it. */
export function listColors(ground: 'light' | 'dark', depth: number): { color: string; isText: boolean }[] {
  return Object.entries(COLORS).map(([role, { [ground]: [red, green, blue, among256] }]) => {
    const channels = depth > DEPTH_256 ? [red, green, blue] : FIXED_COLORS[among256 - FIRST_FIXED];
    // Labels are muted text. Every other role colors text only where a style takes it.
    const isText = role === 'muted' || Object.values(STYLES).some((style) => style.role === role);
    return { color: `rgb(${channels.join(' ')})`, isText };
  });
}

function findColorCode(role: Role, ground: Ground, depth: number): string | undefined {
  if (ground === 'mid') return undefined;
  if (depth < DEPTH_256) return COLORS[role].among16?.toString();
  const color = COLORS[role][ground];
  return color && formatColor('text', color, depth);
}

/** The sequence that starts a `#rrggbb` color, or the nearest one there is on a terminal with 256 colors. */
export function startColor(layer: 'text' | 'background', hex: string, { depth }: Look): string {
  const [red, green, blue] = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  const distances = FIXED_COLORS.map((fixed) => Math.hypot(fixed[0] - red, fixed[1] - green, fixed[2] - blue));
  const nearest = FIRST_FIXED + distances.indexOf(Math.min(...distances));
  return `\x1b[${formatColor(layer, [red, green, blue, nearest], depth)}m`;
}

function formatColor(layer: 'text' | 'background', [red, green, blue, among256]: Color, depth: number): string {
  const select = layer === 'text' ? 38 : 48;
  return depth > DEPTH_256 ? `${select};2;${red};${green};${blue}` : `${select};5;${among256}`;
}
