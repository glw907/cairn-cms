// cairn-cms: setup's questions about the site. Each is a view of its own, and its last drawing is one
// line with the answer, so the answers gather in the scrollback above the question being asked. There
// is no way back to an earlier question: the Review screen is where an answer changes.
import type { AiPosture } from '../../content/types.js';
import type { KindChoice } from '../setup/choices.js';
import { drawChoices, moveMark, type Choice } from './choice-list.js';
import type { Look } from './look.js';
import { drawKeys, drawPointer, drawSetting, drawStage } from './rows.js';
import type { Result, Terminal } from './terminal.js';
import { createTextField, drawTextField, updateTextField, type TextField } from './text-field.js';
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

/** What a question says around its field or its list. */
interface Question {
  readonly label: string;
  readonly help?: string;
  /** The labels of the questions still to come. */
  readonly later: readonly string[];
}

const NAME = 'Site name';
const KIND = 'Kind of site';
const AI_CRAWLERS = 'AI crawlers';

const AI_CHOICES: readonly Choice<AiPosture>[] = [
  { value: 'decline', label: 'Block AI training' },
  { value: 'invite', label: 'Allow AI training' },
];

/** Asks about the site, one question at a time, until each has an answer or the person stops. */
export async function showQuestions(
  terminal: Terminal,
  { kinds }: QuestionsOptions,
): Promise<Result<SiteAnswers>> {
  const name = await askName(terminal, {
    label: NAME,
    help: 'It shows at the top of every page.',
    later: [KIND, AI_CRAWLERS],
  });
  if (name.kind === 'stopped') return name;

  const kindChoices = kinds.map(({ id, label, description }) => ({ value: id, label, description }));
  const kind = await askChoice(terminal, { label: KIND, later: [AI_CRAWLERS] }, kindChoices);
  if (kind.kind === 'stopped') return kind;

  const aiPosture = await askChoice(
    terminal,
    {
      label: AI_CRAWLERS,
      help: "Choose whether AI companies can use your content to train their models. This setting doesn't affect search engines.",
      later: [],
    },
    AI_CHOICES,
  );
  if (aiPosture.kind === 'stopped') return aiPosture;

  return { kind: 'finished', answer: { name: name.answer, kind: kind.answer, aiPosture: aiPosture.answer } };
}

/** Asks for the site's name. It's the first question, so it also draws the stage's line, which stays above the answers. */
function askName(terminal: Terminal, question: Question): Promise<Result<string>> {
  const { look } = terminal;
  const lead = drawPointer(look);
  return terminal.show<{ readonly field: TextField; readonly isRefused: boolean; readonly answer?: string }, string>({
    initial: { field: createTextField(), isRefused: false },
    render({ field, isRefused, answer }, { columns }) {
      const stage = drawStage(1, 'Site', look);
      if (answer !== undefined) return [...stage, drawSetting(question.label, answer, look)];
      const input: Row = { lead, ...drawTextField(field, columns - `${MARGIN}> `.length) };
      const refusal = { lead: `${MARGIN}${look.paint('failing', look.marks.failing)} `, text: 'Enter a site name.' };
      return [...stage, ...drawQuestion(question, isRefused ? [input, refusal] : [input], ['Enter continue'], look)];
    },
    update({ field }, key) {
      if (key.kind !== 'key' || key.name !== 'enter') return { state: { field: updateTextField(field, key), isRefused: false } };
      const answer = field.value.trim();
      if (answer === '') return { state: { field, isRefused: true } };
      return { state: { field, isRefused: false, answer }, answer };
    },
  });
}

/** Asks a person to take one of a list of choices. */
function askChoice<Value>(
  terminal: Terminal,
  question: Question,
  choices: readonly Choice<Value>[],
): Promise<Result<Value>> {
  const { look } = terminal;
  return terminal.show<{ readonly marked: number; readonly isAnswered: boolean }, Value>({
    initial: { marked: 0, isAnswered: false },
    render({ marked, isAnswered }) {
      if (isAnswered) return [drawSetting(question.label, choices[marked].label, look)];
      const keys = [`${look.marks.upDown} choose`, 'Enter continue'];
      return [{ text: '' }, ...drawQuestion(question, [{ text: '' }, ...drawChoices(choices, marked, look)], keys, look)];
    },
    update({ marked }, key) {
      if (key.kind === 'key' && key.name === 'enter') {
        return { state: { marked, isAnswered: true }, answer: choices[marked].value };
      }
      return { state: { marked: moveMark(marked, choices.length, key), isAnswered: false } };
    },
  });
}

/** Draws a question: what it asks, the field or list that answers it, the questions still to come, and the keys. */
function drawQuestion({ label, help, later }: Question, input: readonly Row[], keys: readonly string[], look: Look): Row[] {
  return [
    { lead: MARGIN, text: look.paint('title', label) },
    ...(help ? [{ lead: MARGIN, text: look.paint('muted', help) }] : []),
    ...input,
    ...(later.length > 0 ? [{ text: '' }] : []),
    ...later.map((name) => drawSetting(name, look.paint('muted', look.marks.sep), look)),
    ...drawKeys([...keys, 'Ctrl+C stop'], look),
  ];
}
