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
import { drawTextField, EMPTY_FIELD, updateTextField, type TextField } from './text-field.js';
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
interface Question<State, Answer> {
  readonly label: string;
  /** Lines that explain the question. */
  readonly help?: readonly string[];
  readonly initial: State;
  /** Draws the field or the list for the window's width. */
  drawInput(state: State, columns: number): readonly Row[];
  readonly keys: readonly string[];
  update(state: State, key: Key): Next<State, Answer>;
  /** Says an answer in a few words, for the line that stays in the scrollback. */
  describe(answer: Answer): string;
}

/** The questions in the order they're asked. The theme's options come after the theme, by their own labels. */
const ORDER = ['Site name', 'Kind of site', 'Theme', 'AI crawlers'] as const;
const [NAME, KIND, THEME, AI_CRAWLERS] = ORDER;

const AI_CHOICES: readonly Choice<AiPosture>[] = [
  { value: 'decline', label: 'Block AI training' },
  { value: 'invite', label: 'Allow AI training' },
];
const AI_HELP =
  "Choose whether AI companies can use your content to train their models. This setting doesn't affect search engines.";

/** Asks about the site, one question at a time, until each has an answer or the person stops. */
export async function showQuestions(terminal: Terminal, { kinds }: QuestionsOptions): Promise<Result<SiteAnswers>> {
  const { look } = terminal;
  const name = await ask(terminal, createNameQuestion(look), { above: drawStage(1, 'Site', look), later: ORDER.slice(1) });
  if (name.kind === 'stopped') return name;

  const kindChoices = kinds.map((kind) => ({ value: kind, label: kind.label, description: kind.description }));
  const kind = await ask(terminal, createChoiceQuestion(look, { label: KIND, choices: kindChoices }), { later: ORDER.slice(2) });
  if (kind.kind === 'stopped') return kind;

  const theme = await askTheme(terminal, name.answer, kind.answer.themes);
  if (theme.kind === 'stopped') return theme;
  const aiPosture = await ask(
    terminal,
    createChoiceQuestion(look, { label: AI_CRAWLERS, help: [AI_HELP], choices: AI_CHOICES }),
    { above: theme.answer.above, later: [] },
  );
  if (aiPosture.kind === 'stopped') return aiPosture;
  const { id, chosen } = theme.answer;
  return {
    kind: 'finished',
    answer: { name: name.answer, kind: kind.answer.id, theme: id, themeOptions: chosen, aiPosture: aiPosture.answer },
  };
}

/** A theme, the value chosen for each of its options, and any rows still to draw above the next question. */
interface ThemeAnswer {
  readonly id: string;
  readonly chosen: Readonly<Record<string, string>>;
  readonly above: readonly Row[];
}

/** Asks for a theme and then for each of its options. A kind with one theme has no list to choose from. */
async function askTheme(terminal: Terminal, siteName: string, themes: readonly ThemeChoice[]): Promise<Result<ThemeAnswer>> {
  const { look } = terminal;
  let theme = themes[0];
  let above: Row[] = [];
  if (themes.length === 1) {
    above = [drawSetting(THEME, `${theme.name} is the theme for this kind of site.`, look)];
  } else {
    const picked = await ask(terminal, createThemeQuestion(look, siteName, themes), { later: ORDER.slice(3) });
    if (picked.kind === 'stopped') return picked;
    theme = picked.answer;
  }

  let chosen: ThemeAnswer['chosen'] = {};
  for (const [index, option] of theme.options.entries()) {
    const later = [...theme.options.slice(index + 1).map(({ label }) => label), ...ORDER.slice(3)];
    const value = await ask(terminal, createOptionQuestion(look, option, { siteName, theme, chosen }), { above, later });
    if (value.kind === 'stopped') return value;
    chosen = { ...chosen, [option.key]: value.answer };
    above = [];
  }
  return { kind: 'finished', answer: { id: theme.id, chosen, above } };
}

function createThemeQuestion(look: Look, siteName: string, themes: readonly ThemeChoice[]): Question<number, ThemeChoice> {
  const choices = themes.map((theme) => ({ value: theme, label: theme.name, description: theme.description }));
  return createChoiceQuestion(look, {
    label: THEME,
    help: ['It controls how your site looks to readers.', 'See every theme at https://cairn.pub/themes'],
    choices,
    drawList: (marked, columns) =>
      drawSampledChoices({ choices, marked, sample: { siteName, theme: themes[marked], chosen: {} } }, columns, look),
  });
}

function createOptionQuestion(look: Look, { key, label, values }: ThemeOption, sample: Sample): Question<number, string> {
  return createChoiceQuestion(look, {
    label,
    choices: values,
    drawList(marked, columns) {
      const chosen = { ...sample.chosen, [key]: values[marked].value };
      return drawSampledChoices({ choices: values, marked, sample: { ...sample, chosen } }, columns, look);
    },
  });
}

function createNameQuestion(look: Look): Question<{ readonly field: TextField; readonly isRefused: boolean }, string> {
  return {
    label: NAME,
    help: ['It shows at the top of every page.'],
    initial: { field: EMPTY_FIELD, isRefused: false },
    drawInput({ field, isRefused }, columns) {
      const lead = drawPointer(look);
      const input = { lead, ...drawTextField(field, columns - measureText(lead)) };
      const refusal = { lead: `${MARGIN}${look.paint('failing', look.marks.failing)} `, text: 'Enter a site name.' };
      return isRefused ? [input, refusal] : [input];
    },
    keys: ['Enter continue'],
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
    drawList = (marked) => drawChoices(choices, marked, look),
    ...words
  }: Pick<Question<number, Value>, 'label' | 'help'> & {
    readonly choices: readonly Choice<Value>[];
    /** Draws the list with something beside it. Without this, the list stands alone. */
    drawList?(marked: number, columns: number): Row[];
  },
): Question<number, Value> {
  return {
    ...words,
    initial: 0,
    drawInput: (marked, columns) => [{ text: '' }, ...drawList(marked, columns)],
    keys: [`${look.marks.upDown} choose`, 'Enter continue'],
    update: (marked, key) =>
      isEnter(key) ? { state: marked, answer: choices[marked].value } : { state: moveMark(marked, choices.length, key) },
    describe: (answer) => choices.find(({ value }) => value === answer)?.label ?? '',
  };
}

function isEnter(key: Key): boolean {
  return key.kind === 'key' && key.name === 'enter';
}

/** Asks one question, and names the later ones below it. The rows above stay above the answer. */
function ask<State, Answer>(
  terminal: Terminal,
  question: Question<State, Answer>,
  { above = [], later }: { readonly above?: readonly Row[]; readonly later: readonly string[] },
): Promise<Result<Answer>> {
  const { look } = terminal;
  const { label, help = [], keys } = question;
  const gap = above.at(-1)?.text === '' ? [] : [{ text: '' }];
  const waiting = later.map((name) => drawSetting(name, look.paint('muted', look.marks.sep), look));
  return terminal.show<{ readonly input: State; readonly answered?: string }, Answer>({
    initial: { input: question.initial },
    render({ input, answered }, { columns }) {
      if (answered !== undefined) return [...above, drawSetting(label, answered, look)];
      return [
        ...above,
        ...gap,
        { lead: MARGIN, text: look.paint('title', label) },
        ...help.map((line) => ({ lead: MARGIN, text: look.paint('muted', line) })),
        ...question.drawInput(input, columns),
        ...(waiting.length > 0 ? [{ text: '' }, ...waiting] : []),
        ...drawKeys([...keys, 'Ctrl+C stop'], look),
      ];
    },
    update({ input }, key) {
      const next = question.update(input, key);
      if (!('answer' in next)) return { state: { input: next.state } };
      return { state: { input: next.state, answered: question.describe(next.answer) }, answer: next.answer };
    },
  });
}
