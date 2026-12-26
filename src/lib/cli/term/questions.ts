// cairn-cms: setup's questions about the site. Each is a view of its own, and its last drawing is one
// line with the answer, so the answers gather in the scrollback above the question being asked. There
// is no way back to an earlier question: the Review screen is where an answer changes.
import type { AiPosture } from '../../content/types.js';
import type { KindChoice } from '../setup/choices.js';
import { measureText } from './cells.js';
import { drawChoices, moveMark, type Choice } from './choice-list.js';
import type { Size } from './draw.js';
import type { Key } from './keys.js';
import type { Look } from './look.js';
import { drawKeys, drawPointer, drawSetting, drawStage } from './rows.js';
import type { Next, Result, Terminal } from './terminal.js';
import { drawTextField, EMPTY_FIELD, updateTextField, type TextField } from './text-field.js';
import { MARGIN, type Row } from './text.js';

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
  readonly aiPosture: AiPosture;
}

/** A question, and the field or the list that answers it. */
interface Question<State, Answer> {
  readonly label: string;
  readonly help?: string;
  readonly initial: State;
  /** Draws the field or the list. */
  drawInput(state: State, size: Size): readonly Row[];
  readonly keys: readonly string[];
  update(state: State, key: Key): Next<State, Answer>;
  /** Says an answer in a few words, for the line that stays in the scrollback. */
  describe(answer: Answer): string;
}

const NAME = 'Site name';
const KIND = 'Kind of site';
const AI_CRAWLERS = 'AI crawlers';
/** The questions in the order they're asked. */
const ORDER = [NAME, KIND, AI_CRAWLERS];

const AI_CHOICES: readonly Choice<AiPosture>[] = [
  { value: 'decline', label: 'Block AI training' },
  { value: 'invite', label: 'Allow AI training' },
];
const AI_HELP =
  "Choose whether AI companies can use your content to train their models. This setting doesn't affect search engines.";

/** Asks about the site, one question at a time, until each has an answer or the person stops. */
export async function showQuestions(terminal: Terminal, { kinds }: QuestionsOptions): Promise<Result<SiteAnswers>> {
  const { look } = terminal;
  const name = await ask(terminal, createNameQuestion(look));
  if (name.kind === 'stopped') return name;
  const kindChoices = kinds.map(({ id, label, description }) => ({ value: id, label, description }));
  const kind = await ask(terminal, createChoiceQuestion(look, { label: KIND, choices: kindChoices }));
  if (kind.kind === 'stopped') return kind;
  const aiPosture = await ask(terminal, createChoiceQuestion(look, { label: AI_CRAWLERS, help: AI_HELP, choices: AI_CHOICES }));
  if (aiPosture.kind === 'stopped') return aiPosture;
  return { kind: 'finished', answer: { name: name.answer, kind: kind.answer, aiPosture: aiPosture.answer } };
}

function createNameQuestion(look: Look): Question<{ readonly field: TextField; readonly isRefused: boolean }, string> {
  return {
    label: NAME,
    help: 'It shows at the top of every page.',
    initial: { field: EMPTY_FIELD, isRefused: false },
    drawInput({ field, isRefused }, { columns }) {
      const lead = drawPointer(look);
      const input = { lead, ...drawTextField(field, columns - measureText(lead)) };
      const mark = look.paint('failing', look.marks.failing);
      return isRefused ? [input, { lead: `${MARGIN}${mark} `, text: 'Enter a site name.' }] : [input];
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
  { choices, ...words }: { readonly label: string; readonly help?: string; readonly choices: readonly Choice<Value>[] },
): Question<number, Value> {
  return {
    ...words,
    initial: 0,
    drawInput: (marked) => [{ text: '' }, ...drawChoices(choices, marked, look)],
    keys: [`${look.marks.upDown} choose`, 'Enter continue'],
    update: (marked, key) =>
      isEnter(key) ? { state: marked, answer: choices[marked].value } : { state: moveMark(marked, choices.length, key) },
    describe: (answer) => choices.find(({ value }) => value === answer)?.label ?? '',
  };
}

function isEnter(key: Key): boolean {
  return key.kind === 'key' && key.name === 'enter';
}

/** Asks one question. The first also draws the stage's line, which stays above all the answers. */
function ask<State, Answer>(terminal: Terminal, question: Question<State, Answer>): Promise<Result<Answer>> {
  const { look } = terminal;
  const { label, help, keys } = question;
  const place = ORDER.indexOf(label);
  const stage = place === 0 ? drawStage(1, 'Site', look) : [];
  const later = ORDER.slice(place + 1).map((name) => drawSetting(name, look.paint('muted', look.marks.sep), look));
  return terminal.show<{ readonly input: State; readonly answered?: string }, Answer>({
    initial: { input: question.initial },
    render({ input, answered }, size) {
      if (answered !== undefined) return [...stage, drawSetting(label, answered, look)];
      return [
        ...(stage.length > 0 ? stage : [{ text: '' }]),
        { lead: MARGIN, text: look.paint('title', label) },
        ...(help ? [{ lead: MARGIN, text: look.paint('muted', help) }] : []),
        ...question.drawInput(input, size),
        ...(later.length > 0 ? [{ text: '' }, ...later] : []),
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
