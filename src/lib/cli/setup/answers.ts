// cairn-cms: setup's answers, read from the flags of a run that never asks. Each answer passes the check its screen
// makes. Everything missing or wrong comes back at once, since an agent can then correct all of it in one more run.
import { CairnError } from '../../diagnostics/error.js';
import { AI_CHOICES, AI_HELP, fitsOnALine, refuseEmail, refuseSiteName } from '../term/index.js';
import { describeAddressRule, readHostName } from './address.js';
import type { KindChoice, ThemeChoice } from './choices.js';
import { deriveNames } from './names.js';
import type { RunFile } from './run-file.js';

/** The answers as the run file and a plan hold them. */
export type SetupAnswers = NonNullable<RunFile['answers']>;

/** What each answer flag was given, once for each time it was used. */
export interface AnswerFlags {
  readonly name?: readonly string[];
  readonly kind?: readonly string[];
  readonly theme?: readonly string[];
  readonly 'theme-option'?: readonly string[];
  readonly address?: readonly string[];
  readonly email?: readonly string[];
  readonly ai?: readonly string[];
  readonly account?: readonly string[];
}

/** A value a flag takes, with what it means. */
interface FlagChoice {
  readonly value: string;
  readonly words: string;
}

/** Why a flag's answer can't be used. */
export interface AnswerProblem {
  readonly flag: keyof AnswerFlags;
  readonly reason: string;
  /** What the flag takes, for a flag with a fixed list. */
  readonly choices?: readonly FlagChoice[];
}

/** The answers when every flag is right, or else every problem. */
export type AnswersResult = { readonly answers: SetupAnswers } | { readonly problems: readonly AnswerProblem[] };

const NOT_ONE_LINE = 'The value has a line break or another control character in it.';

/** Reads the answers from the flags, against the kinds and themes the package offers. It reaches nothing. */
export function readAnswers(flags: AnswerFlags, kinds: readonly KindChoice[]): AnswersResult {
  const problems: AnswerProblem[] = [];
  const refuse = (flag: keyof AnswerFlags, reason: string, choices?: readonly FlagChoice[]): undefined => {
    problems.push({ flag, reason, choices });
  };
  /** Takes a flag's one value without the spaces around it, as the screens do. */
  const readOne = (flag: keyof AnswerFlags, missing?: string, choices?: readonly FlagChoice[]): string | undefined => {
    const [given, ...others] = flags[flag] ?? [];
    if (given === undefined) return missing === undefined ? undefined : refuse(flag, `Missing. ${missing}`, choices);
    if (others.length > 0) return refuse(flag, 'Give this flag once.');
    if (!fitsOnALine(given)) return refuse(flag, NOT_ONE_LINE);
    return given.trim();
  };
  /** Takes a flag's value when it's one of a fixed list. */
  const readChoice = <T>(flag: keyof AnswerFlags, missing: string, items: readonly T[], describe: (item: T) => FlagChoice): T | undefined => {
    const choices = items.map(describe);
    const given = readOne(flag, missing, choices);
    if (given === undefined) return undefined;
    const place = choices.findIndex(({ value }) => value === given);
    return place === -1 ? refuse(flag, `${JSON.stringify(given)} isn't one of the choices.`, choices) : items[place];
  };
  /** Takes a flag's value when `findRefusal` has nothing against it. */
  const readText = (flag: keyof AnswerFlags, missing: string, findRefusal: (given: string) => string | undefined): string | undefined => {
    const given = readOne(flag, missing);
    if (given === undefined) return undefined;
    const reason = findRefusal(given);
    return reason === undefined ? given : refuse(flag, reason);
  };

  const siteName = readText('name', "The site's name.", (given) => refuseSiteName(given) ?? refuseUnnamable(given));
  const kind = readChoice('kind', 'The kind of site.', kinds, ({ id, label, description }) => ({ value: id, words: `${label}. ${description}` }));
  const themes = kind?.themes ?? [...new Map(kinds.flatMap((each) => each.themes).map((theme) => [theme.id, theme])).values()];
  const theme = readChoice('theme', "The site's theme.", themes, (each) => describeTheme(each, kind ? [] : kinds));
  const themeOptions = readThemeOptions(flags['theme-option'] ?? [], theme, (reason, choices) => refuse('theme-option', reason, choices));
  const address = readText('address', "The site's address, on a domain in your Cloudflare account, such as www.example.org.", (given) =>
    readHostName(given) === undefined ? `${describeAddressRule()}.` : undefined,
  );
  const email = readText('email', 'The email address of the person who signs in first.', refuseEmail);
  const ai = readChoice('ai', AI_HELP, AI_CHOICES, ({ value, label }) => ({ value, words: `${label}.` }));
  if (readOne('account') === '') refuse('account', 'Enter the id of a Cloudflare account.');

  if (problems.length > 0 || !siteName || !kind || !theme || !address || !email || !ai) return { problems };
  return {
    answers: {
      siteName,
      kind: kind.id,
      theme: theme.id,
      themeOptions,
      aiPosture: ai.value,
      address: readHostName(address) ?? address,
      email,
    },
  };
}

/** Says why no name can be made from the site's name, in the words the screens' own check throws. */
function refuseUnnamable(siteName: string): string | undefined {
  try {
    deriveNames(siteName);
    return undefined;
  } catch (err) {
    if (err instanceof CairnError) return `${err.detail}.`;
    throw err;
  }
}

/** Describes a theme and the options it takes. With kinds, it also names those the theme is for. */
function describeTheme({ id, name, description, options }: ThemeChoice, kinds: readonly KindChoice[]): FlagChoice {
  const usedBy = kinds.filter(({ themes }) => themes.some((theme) => theme.id === id)).map((kind) => kind.id);
  const words = [
    `${name}. ${description}`,
    ...(usedBy.length > 0 ? [`For --kind ${usedBy.join(' or ')}.`] : []),
    ...options.map(({ key, values }) => `Takes --theme-option ${key}=<value>: ${values.map(({ value }) => value).join(', ')}.`),
  ];
  return { value: id, words: words.join(' ') };
}

/** Reads each `<key>=<value>`. An option left out takes the theme's first value. */
function readThemeOptions(
  given: readonly string[],
  theme: ThemeChoice | undefined,
  refuse: (reason: string, choices?: readonly FlagChoice[]) => void,
): Record<string, string> {
  const chosen = new Map<string, string>();
  for (const pair of given) {
    const at = pair.indexOf('=');
    const [key, value] = [pair.slice(0, at), pair.slice(at + 1)];
    if (!fitsOnALine(pair)) refuse(NOT_ONE_LINE);
    else if (at < 1) refuse(`${JSON.stringify(pair)} isn't in the form <key>=<value>.`);
    else if (chosen.has(key)) refuse(`${JSON.stringify(key)} is given more than once.`);
    else {
      chosen.set(key, value);
      // What a theme takes can only be checked once the theme is known.
      if (theme) checkThemeOption(theme, key, value, refuse);
    }
  }
  return Object.fromEntries((theme?.options ?? []).map(({ key, values }) => [key, chosen.get(key) ?? values[0].value]));
}

function checkThemeOption(theme: ThemeChoice, key: string, value: string, refuse: Parameters<typeof readThemeOptions>[2]): void {
  const option = theme.options.find((each) => each.key === key);
  if (option === undefined) {
    const reason = `The ${theme.name} theme has no option ${JSON.stringify(key)}.`;
    refuse(reason, theme.options.map((each) => ({ value: each.key, words: `${each.label}.` })));
  } else if (!option.values.some((each) => each.value === value)) {
    const reason = `${JSON.stringify(value)} isn't one of the choices for ${key}.`;
    refuse(reason, option.values.map((each) => ({ value: `${key}=${each.value}`, words: `${each.label}.` })));
  }
}

/** Writes the problems as one message, with each flag's choices below it. */
export function describeProblems(problems: readonly AnswerProblem[]): string {
  const lines = problems.flatMap(({ flag, reason, choices = [] }) => [
    `  --${flag}: ${reason}`,
    ...choices.map(({ value, words }) => `      ${value}: ${words}`),
  ]);
  return ["Some answers are missing or can't be used.", ...lines].join('\n');
}
