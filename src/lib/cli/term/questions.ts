// cairn-cms: setup's questions about the site. Each is a view of its own, and its last drawing is one
// line with the answer, so the answers gather in the scrollback above the question being asked. There
// is no way back to an earlier question: the Review screen is where an answer changes.
import type { AiPosture } from '../../content/types.js';
import type { KindChoice, ThemeChoice, ThemeOption } from '../setup/choices.js';
import { measureText } from './cells.js';
import { drawChoices, moveMark, type Choice } from './choice-list.js';
import type { Key } from './keys.js';
import type { Look } from './look.js';
import { drawKeys, drawPointer, drawSetting, drawStage } from './rows.js';
import type { Next, Result, Terminal } from './terminal.js';
import { drawTextField, updateTextField, type TextField } from './text-field.js';
import { MARGIN, type Row } from './text.js';
import { drawSampledChoices, type Sample } from './theme-sample.js';

/** What the questions offer. */
export interface QuestionsOptions {
  /** The kinds of site to choose from, with the default first. */
  readonly kinds: readonly KindChoice[];
}

/** What a person said about the site. */
export interface SiteAnswers {
  readonly name: string;
  /** The id of the kind of site. */
  readonly kind: string;
  /** The id of the theme. */
  readonly theme: string;
  /** The chosen value for each of the theme's option keys. */
  readonly themeOptions: Readonly<Record<string, string>>;
  readonly aiPosture: AiPosture;
}

/** A question, and the field or the list that answers it. */
export interface Question<State, Answer> {
  readonly label: string;
  /** Lines that explain the question. */
  readonly help?: readonly string[];
  readonly initial: State;
  /** Draws the field or the list for the window's width. */
  drawInput(state: State, columns: number): readonly Row[];
  /** The keys that work besides Enter. */
  readonly keys: readonly string[];
  update(state: State, key: Key): Next<State, Answer>;
  /** Says an answer in a few words, for the line that stays in the scrollback. */
  describe(answer: Answer): string;
}

const NAME = 'Site name';
const KIND = 'Kind of site';
const THEME = 'Theme';
const AI_CRAWLERS = 'AI crawlers';

const AI_CHOICES: readonly Choice<AiPosture>[] = [
  { value: 'decline', label: 'Block AI training' },
  { value: 'invite', label: 'Allow AI training' },
];
const AI_HELP =
  "Choose whether AI companies can use your content to train their models. This setting doesn't affect search engines.";

/** Asks about the site, one question at a time, until each has an answer or the person stops. */
export async function showQuestions(terminal: Terminal, { kinds }: QuestionsOptions): Promise<Result<SiteAnswers>> {
  const { look } = terminal;
  const name = await ask(terminal, createNameQuestion(look), { above: drawStage(1, 'Site', look), later: [KIND, THEME, AI_CRAWLERS] });
  if (name.kind === 'stopped') return name;

  const kind = await ask(terminal, createKindQuestion(look, kinds), { later: [THEME, AI_CRAWLERS] });
  if (kind.kind === 'stopped') return kind;

  const theme = await askTheme(terminal, name.answer, kind.answer.themes);
  if (theme.kind === 'stopped') return theme;
  const aiPosture = await ask(terminal, createAiQuestion(look), { later: [] });
  if (aiPosture.kind === 'stopped') return aiPosture;
  return {
    kind: 'finished',
    answer: { name: name.answer, kind: kind.answer.id, ...theme.answer, aiPosture: aiPosture.answer },
  };
}

type ThemeAnswer = Pick<SiteAnswers, 'theme' | 'themeOptions'>;

/** Asks for a theme and then for each of its options. A kind with one theme has no list to choose from. */
async function askTheme(terminal: Terminal, siteName: string, themes: readonly ThemeChoice[]): Promise<Result<ThemeAnswer>> {
  const { look } = terminal;
  const picked =
    themes.length === 1
      ? await showLine(terminal, drawSetting(THEME, `${themes[0].name} is the theme for this kind of site.`, look), themes[0])
      : await ask(terminal, createThemeQuestion(look, { siteName, themes }), { later: [AI_CRAWLERS] });
  if (picked.kind === 'stopped') return picked;
  const theme = picked.answer;

  let themeOptions: ThemeAnswer['themeOptions'] = {};
  for (const [index, option] of theme.options.entries()) {
    const later = [...theme.options.slice(index + 1).map(({ label }) => label), AI_CRAWLERS];
    const value = await ask(terminal, createOptionQuestion(look, option, { siteName, theme, chosen: themeOptions }), { later });
    if (value.kind === 'stopped') return value;
    themeOptions = { ...themeOptions, [option.key]: value.answer };
  }
  return { kind: 'finished', answer: { theme: theme.id, themeOptions } };
}

/** Leaves a line in the scrollback with nothing to ask, and gives back the answer it stands for. */
function showLine<Answer>(terminal: Terminal, line: Row, answer: Answer): Promise<Result<Answer>> {
  return terminal.show<undefined, Answer>({
    initial: undefined,
    render: () => [line],
    update: (state) => ({ state }),
    start: async (move) => move((state) => ({ state, answer })),
  });
}

// Each question below starts at the answer it's given, or at its default without one.

/** Asks for the kind of site. */
export function createKindQuestion(look: Look, kinds: readonly KindChoice[], chosen?: KindChoice): Question<number, KindChoice> {
  const choices = kinds.map((kind) => ({ value: kind, label: kind.label, description: kind.description }));
  return createChoiceQuestion(look, { label: KIND, choices, chosen });
}

/** Asks whether AI companies can train on the site. */
export function createAiQuestion(look: Look, chosen?: AiPosture): Question<number, AiPosture> {
  return createChoiceQuestion(look, { label: AI_CRAWLERS, help: [AI_HELP], choices: AI_CHOICES, chosen });
}

/** Asks for the theme, beside a sample of the marked one. */
export function createThemeQuestion(
  look: Look,
  { siteName, themes, chosen }: { readonly siteName: string; readonly themes: readonly ThemeChoice[]; readonly chosen?: ThemeChoice },
): Question<number, ThemeChoice> {
  return createChoiceQuestion(look, {
    label: THEME,
    help: ['It controls how your site looks to readers.', 'See every theme at https://cairn.pub/themes'],
    choices: themes.map((theme) => ({ value: theme, label: theme.name, description: theme.description })),
    chosen,
    sampleFor: (theme) => ({ siteName, theme, chosen: {} }),
  });
}

/** Asks for one of the theme's options. The sample shows the options already chosen, and may hold this one's answer. */
export function createOptionQuestion(look: Look, { key, label, values }: ThemeOption, sample: Sample): Question<number, string> {
  return createChoiceQuestion(look, {
    label,
    choices: values,
    chosen: sample.chosen[key],
    sampleFor: (value) => ({ ...sample, chosen: { ...sample.chosen, [key]: value } }),
  });
}

/** Asks for the site's name. */
export function createNameQuestion(look: Look, name = ''): Question<{ readonly field: TextField; readonly isRefused: boolean }, string> {
  return {
    label: NAME,
    help: ['It shows at the top of every page.'],
    initial: { field: { value: name, cursor: name.length }, isRefused: false },
    drawInput({ field, isRefused }, columns) {
      const lead = drawPointer(look);
      const input = { lead, ...drawTextField(field, columns - measureText(lead)) };
      const refusal = { lead: `${MARGIN}${look.paint('failing', look.marks.failing)} `, text: 'Enter a site name.' };
      return isRefused ? [input, refusal] : [input];
    },
    keys: [],
    update({ field }, key) {
      if (!isEnter(key)) return { state: { field: updateTextField(field, key), isRefused: false } };
      const answer = field.value.trim();
      return answer === '' ? { state: { field, isRefused: true } } : { state: { field, isRefused: false }, answer };
    },
    describe: (answer) => answer,
  };
}

/** Makes a question whose answer is one of a list of choices. */
function createChoiceQuestion<Value>(
  look: Look,
  {
    choices,
    chosen,
    sampleFor,
    ...words
  }: Pick<Question<number, Value>, 'label' | 'help'> & {
    readonly choices: readonly Choice<Value>[];
    /** The choice marked first, in place of the default. */
    readonly chosen?: Value;
    /** Gives what a sample shows for a choice. Without this, the list stands alone. */
    readonly sampleFor?: (value: Value) => Sample;
  },
): Question<number, Value> {
  return {
    ...words,
    initial: Math.max(0, choices.findIndex(({ value }) => value === chosen)),
    drawInput(marked, columns) {
      const sample = sampleFor?.(choices[marked].value);
      const list = sample
        ? drawSampledChoices({ choices, marked, sample }, columns, look)
        : drawChoices(choices, marked, look);
      return [{ text: '' }, ...list];
    },
    keys: [`${look.marks.upDown} choose`],
    update: (marked, key) =>
      isEnter(key) ? { state: marked, answer: choices[marked].value } : { state: moveMark(marked, choices.length, key) },
    describe: (answer) => choices.find(({ value }) => value === answer)?.label ?? '',
  };
}

function isEnter(key: Key): boolean {
  return key.kind === 'key' && key.name === 'enter';
}

/** Draws a question with its help, and the field or the list that answers it. The lead goes before the label and the help. */
export function drawQuestion<State>(
  { label, help = [], drawInput }: Pick<Question<State, unknown>, 'label' | 'help' | 'drawInput'>,
  state: State,
  { columns, look, lead = MARGIN }: { readonly columns: number; readonly look: Look; readonly lead?: string },
): Row[] {
  return [
    { lead, text: look.paint('title', label) },
    ...help.map((line) => ({ lead, text: look.paint('muted', line) })),
    ...drawInput(state, columns),
  ];
}

/** Asks one question, and names the later ones below it. The rows above stay above the answer, and end in the gap a question needs. */
function ask<State, Answer>(
  terminal: Terminal,
  question: Question<State, Answer>,
  { above = [], later }: { readonly above?: readonly Row[]; readonly later: readonly string[] },
): Promise<Result<Answer>> {
  const { look } = terminal;
  const { label, keys } = question;
  const waiting = later.map((name) => drawSetting(name, look.paint('muted', look.marks.sep), look));
  return terminal.show<{ readonly input: State; readonly answered?: string }, Answer>({
    initial: { input: question.initial },
    render({ input, answered }, { columns }) {
      if (answered !== undefined) return [...above, drawSetting(label, answered, look)];
      return [
        ...(above.length > 0 ? above : [{ text: '' }]),
        ...drawQuestion(question, input, { columns, look }),
        ...(waiting.length > 0 ? [{ text: '' }, ...waiting] : []),
        ...drawKeys([...keys, 'Enter continue', 'Ctrl+C stop'], look),
      ];
    },
    update({ input }, key) {
      const next = question.update(input, key);
      if (!('answer' in next)) return { state: { input: next.state } };
      return { state: { input: next.state, answered: question.describe(next.answer) }, answer: next.answer };
    },
  });
}
