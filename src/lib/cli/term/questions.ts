// cairn-cms: setup's questions about the site. Each is a view of its own, drawn in the place of the one
// before it, under the answers so far. The last one leaves every answer in the scrollback. There is no way
// back to an earlier question: the Review screen is where an answer changes.
import type { AiPosture } from '../../content/types.js';
import type { KindChoice, ThemeChoice, ThemeOption } from '../setup/choices.js';
import { measureText } from './cells.js';
import { drawChoices, moveMark, spaceChoices, type Choice } from './choice-list.js';
import { pickFitting } from './draw.js';
import { isKey, type Key } from './keys.js';
import type { Look } from './look.js';
import { drawKeys, drawPointer, drawSetting, drawStage, paintHelp } from './rows.js';
import type { Next, Result, Terminal } from './terminal.js';
import { drawTextField, updateTextField, type TextField } from './text-field.js';
import { BLANK, MARGIN, type Row } from './text.js';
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
  /** Whether a blank line sets the field or the list apart from the words above it. */
  readonly hasGap: boolean;
  /** Draws the field or the list for the room it has. */
  drawInput(state: State, columns: number): readonly Row[];
  /** The keys that work besides Enter. */
  readonly keys: readonly string[];
  update(state: State, key: Key): Next<State, Answer>;
  /** Says an answer in a few words, for its line among the answers. */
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
  const answered: Row[] = [];
  const name = await ask(terminal, createNameQuestion(look), { answered, later: [KIND, THEME, AI_CRAWLERS] });
  if (name.kind === 'stopped') return name;

  const kind = await ask(terminal, createKindQuestion(look, kinds), { answered, later: [THEME, AI_CRAWLERS] });
  if (kind.kind === 'stopped') return kind;

  const theme = await askTheme(terminal, name.answer, kind.answer.themes, answered);
  if (theme.kind === 'stopped') return theme;
  const aiPosture = await ask(terminal, createAiQuestion(look), { answered, later: [] });
  if (aiPosture.kind === 'stopped') return aiPosture;
  return {
    kind: 'finished',
    answer: { name: name.answer, kind: kind.answer.id, ...theme.answer, aiPosture: aiPosture.answer },
  };
}

type ThemeAnswer = Pick<SiteAnswers, 'theme' | 'themeOptions'>;

/** Asks for a theme and then for each of its options. A kind with one theme has no list to choose from. */
async function askTheme(
  terminal: Terminal,
  siteName: string,
  themes: readonly ThemeChoice[],
  answered: Row[],
): Promise<Result<ThemeAnswer>> {
  const { look } = terminal;
  let [theme] = themes;
  if (themes.length === 1) {
    answered.push(drawSetting(THEME, `${theme.name} is the theme for this kind of site.`, look));
  } else {
    const picked = await ask(terminal, createThemeQuestion(look, { siteName, themes }), { answered, later: [AI_CRAWLERS] });
    if (picked.kind === 'stopped') return picked;
    theme = picked.answer;
  }

  let themeOptions: ThemeAnswer['themeOptions'] = {};
  for (const [index, option] of theme.options.entries()) {
    const later = [...theme.options.slice(index + 1).map(({ label }) => label), AI_CRAWLERS];
    const value = await ask(terminal, createOptionQuestion(look, option, { siteName, theme, chosen: themeOptions }), { answered, later });
    if (value.kind === 'stopped') return value;
    themeOptions = { ...themeOptions, [option.key]: value.answer };
  }
  return { kind: 'finished', answer: { theme: theme.id, themeOptions } };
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
    hasGap: false,
    drawInput({ field, isRefused }, columns) {
      const lead = drawPointer(look);
      const input = { lead, ...drawTextField(field, columns - measureText(lead)) };
      const refusal = { lead: `${MARGIN}${look.paint('failing', look.marks.failing)} `, text: 'Enter a site name.' };
      return isRefused ? [input, refusal] : [input];
    },
    keys: [],
    update({ field }, key) {
      if (!isKey(key, 'enter')) return { state: { field: updateTextField(field, key), isRefused: false } };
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
    hasGap: true,
    drawInput(marked, columns) {
      const sample = sampleFor?.(choices[marked].value);
      return sample
        ? drawSampledChoices({ choices, marked, sample }, columns, look)
        : spaceChoices(drawChoices(choices, marked, look), columns);
    },
    keys: [`${look.marks.upDown} choose`],
    update: (marked, key) =>
      isKey(key, 'enter') ? { state: marked, answer: choices[marked].value } : { state: moveMark(marked, choices.length, key) },
    describe: (answer) => choices.find(({ value }) => value === answer)?.label ?? '',
  };
}

/**
 * Asks one question, between the answers so far and the names of the later questions, and adds its answer to
 * `answered`. Where the window is too short for all of it, the blank line above the title goes first, and then the
 * oldest answers. The latest one stays longest, since the first of a theme's options needs the theme's name above it.
 */
async function ask<State, Answer>(
  terminal: Terminal,
  question: Question<State, Answer>,
  { answered, later }: { readonly answered: Row[]; readonly later: readonly string[] },
): Promise<Result<Answer>> {
  const { look } = terminal;
  const { label, help = [], keys } = question;
  const drawAnswer = (answer: Answer) => drawSetting(label, question.describe(answer), look);
  const below = later.length > 0 ? [BLANK, ...later.map((name) => drawSetting(name, look.paint('muted', look.marks.sep), look))] : [];
  const result = await terminal.show<{ readonly input: State; readonly answer?: Row; readonly isStopped?: boolean }, Answer>({
    initial: { input: question.initial },
    render({ input, answer, isStopped = false }, size) {
      const drawTop = (done: number, hasGap = true) => {
        const share = done / (answered.length + 1 + later.length);
        return drawStage({ title: 'Describe the site', stage: { place: 1, name: 'Site', share }, columns: size.columns, hasGap }, look);
      };
      // The next question takes this one's place. After the last one, the answers stay.
      if (answer) return later.length > 0 ? [] : [...drawTop(answered.length + 1), ...answered, answer];
      const drawAsked = (hasGap = question.hasGap) => [
        { lead: MARGIN, text: look.paint('heading', label) },
        ...help.map((line) => ({ lead: MARGIN, text: paintHelp(line, look) })),
        ...(hasGap ? [BLANK] : []),
        ...question.drawInput(input, size.columns),
      ];
      const foot = isStopped ? [] : drawKeys([...keys, 'Enter continue', 'Ctrl+C stop'], look);
      const draw = (above: readonly Row[], after: readonly Row[], { hasTopGap = false, asked = drawAsked() } = {}) => [
        ...drawTop(answered.length, hasTopGap),
        ...(above.length > 0 ? [...above, BLANK] : []),
        ...asked,
        ...after,
        ...foot,
      ];
      const full = draw(answered, below, { hasTopGap: true });
      // The last drawing can be longer than the window, so a stop leaves every answer in the scrollback, without the keys.
      if (isStopped) return full;
      const latest = answered.slice(-1);
      const shorter = answered.slice(1).map((_, index) => draw(answered.slice(index + 1), below));
      return pickFitting([full, draw(answered, below), ...shorter, draw(latest, []), draw(latest, [], { asked: drawAsked(false) }), draw([], [])], size);
    },
    update({ input }, key) {
      const next = question.update(input, key);
      if (!('answer' in next)) return { state: { input: next.state } };
      return { state: { input: next.state, answer: drawAnswer(next.answer) }, answer: next.answer };
    },
    stop: (state) => ({ ...state, isStopped: true }),
  });
  if (result.kind === 'finished') answered.push(drawAnswer(result.answer));
  return result;
}
