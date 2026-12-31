// cairn-cms: what a person setting up a site can choose, read from the installed package: the kinds
// of site, the themes for each kind, and each theme's options. A theme also gives the colors that a
// terminal needs to paint a sample of it.
import { readdir, readFile } from 'node:fs/promises';
import { converter, toGamut } from 'culori';
import { resolveColor, type ResolvedColor } from '../../audit/contrast.js';
import { CairnError } from '../../diagnostics/error.js';
import { resolveSourceRoot } from '../../guidance/install.js';
import { readSetPaths } from './starter-set.js';

/** The tokens a sample of a theme is painted with. */
const SAMPLE_TOKENS = [
  'color-base-100',
  'color-base-content',
  'color-primary',
  'color-primary-content',
  'color-secondary',
  'color-accent',
  'color-neutral',
  'color-neutral-content',
  'color-muted',
] as const;

/** A theme's sample colors by token name, each as `#rrggbb`. */
export type SampleColors = Readonly<Record<(typeof SAMPLE_TOKENS)[number], string>>;

/** One choice a theme offers. */
export interface ThemeOption {
  /** The key a site record's `themeOptions` stores the choice under. */
  readonly key: string;
  readonly label: string;
  /** The values to choose from, with the default first. */
  readonly values: readonly { readonly value: string; readonly label: string }[];
}

/** A theme a kind of site can use. */
export interface ThemeChoice {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly options: readonly ThemeOption[];
  /**
   * Resolves the theme's sample colors in one color mode.
   * @param mode - the color mode to read
   * @param chosen - the chosen value for each option key; a key left out takes its default
   */
  sampleColors(mode: 'light' | 'dark', chosen?: Readonly<Record<string, string>>): SampleColors;
}

/** A kind of site that setup can make. */
export interface KindChoice {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  /** The themes made for this kind, with the default theme first when it's one of them. */
  readonly themes: readonly ThemeChoice[];
}

/** The parts of a theme's `cairn-theme.json` that setup reads. */
interface ThemeManifest {
  id: string;
  name: string;
  description: string;
  kinds: string[];
  options: (ThemeOption & { default: string })[];
}

/** A group of design tokens. A color is a CSS expression, or an object in the design tokens format. */
type TokenGroup = Record<string, { $value: string | { colorSpace: string; components: (number | string)[] } }>;

/**
 * A theme's `tokens.json`: its colors by mode, and what each option's value changes in each mode. Each
 * packaged theme's `resolver.json` maps straight onto this layout, so nothing here reads that file.
 */
interface ThemeTokens {
  color: Record<string, TokenGroup>;
  options?: Record<string, Record<string, Record<string, TokenGroup>>>;
}

/** A theme, and the kinds of site it's made for. */
interface ThemeEntry {
  kinds: string[];
  theme: ThemeChoice;
}

const toRgb = converter('rgb');
const clampToSrgb = toGamut('rgb', 'oklch');

/** Reads one of the installed package's JSON files. */
export async function readPackageJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(resolveSourceRoot(path), 'utf8')) as T;
}

/** Returns the items with the one that matches moved to the front. */
function leadWith<T>(items: readonly T[], isFirst: (item: T) => boolean): T[] {
  return [...items.filter(isFirst), ...items.filter((item) => !isFirst(item))];
}

/** The CSS text of a token's color. */
function tokenCss({ $value: value }: TokenGroup[string]): string {
  return typeof value === 'string' ? value : `${value.colorSpace}(${value.components.join(' ')})`;
}

/** The nearest color a screen shows, as `#rrggbb`. */
function toHex(color: ResolvedColor): string {
  const { r, g, b } = toRgb(clampToSrgb(color));
  return `#${[r, g, b].map((channel) => Math.round(channel * 255).toString(16).padStart(2, '0')).join('')}`;
}

/** Reads one theme. */
async function readTheme(id: string): Promise<ThemeEntry> {
  const [manifest, tokens] = await Promise.all([
    readPackageJson<ThemeManifest>(`src/lib/themes/${id}/cairn-theme.json`),
    readPackageJson<ThemeTokens>(`src/lib/themes/${id}/tokens/tokens.json`),
  ]);
  const theme: ThemeChoice = {
    id: manifest.id,
    name: manifest.name,
    description: manifest.description,
    options: manifest.options.map(({ key, label, values, default: first }) => ({
      key,
      label,
      values: leadWith(values, ({ value }) => value === first),
    })),
    sampleColors(mode, chosen = {}) {
      const changes = manifest.options.map(({ key, default: first }) => tokens.options?.[key]?.[chosen[key] ?? first]?.[mode]);
      const merged: TokenGroup = Object.assign({}, tokens.color[mode], ...changes);
      const lookup = (property: string): string | undefined => {
        const token = merged[property.slice(2)];
        return token && tokenCss(token);
      };
      const colors = SAMPLE_TOKENS.map((name) => {
        const resolved = resolveColor(`var(--${name})`, lookup);
        if (resolved.ok) return [name, toHex(resolved.color)];
        throw new CairnError('setup.step-failed', {
          message: `This cairn release has a fault. The ${manifest.name} theme's ${mode} color token ${name} can't be read (${resolved.reason})`,
        });
      });
      return Object.fromEntries(colors) as SampleColors;
    },
  };
  return { kinds: manifest.kinds, theme };
}

/** Reads the themes in the package, with the one a site record takes by default first. */
async function readThemes(): Promise<ThemeEntry[]> {
  const [record, entries] = await Promise.all([
    readPackageJson<{ properties: { theme: { default: string } } }>('schema/cairn-site-1.schema.json'),
    readdir(resolveSourceRoot('src/lib/themes'), { withFileTypes: true }),
  ]);
  const ids = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  return Promise.all(leadWith(ids, (id) => id === record.properties.theme.default).map(readTheme));
}

/** Lists the kinds of site that have a starter set in the installed package, each with its themes. */
export async function readKindChoices(): Promise<KindChoice[]> {
  const [{ kinds }, themes] = await Promise.all([
    readPackageJson<{ kinds: Omit<KindChoice, 'themes'>[] }>('definitions/kinds.json'),
    readThemes(),
  ]);
  const sets = await Promise.all(kinds.map(({ id }) => readSetPaths(id)));
  return kinds
    .filter((_, index) => sets[index].length > 0)
    .map(({ id, label, description }) => ({
      id,
      label,
      description,
      themes: themes.filter((entry) => entry.kinds.includes(id)).map((entry) => entry.theme),
    }));
}
