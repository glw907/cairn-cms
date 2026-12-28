// cairn-cms: runs the screens of one stage of setup as one view, so that Escape has a step to go back to. The
// caller lists the steps from a draft of the answers. The draft stays whole on the way back, and a step says for
// itself what a new answer does to the ones that depended on it. Review asks the same steps in its list.
import { fitInput, pickFitting, type Frame, type InputRoom, type Size } from './draw.js';
import { isKey, type Key } from './keys.js';
import type { Look } from './look.js';
import { animateUntil, drawWork } from './motion.js';
import { drawHeading, drawKeys, drawSetting, drawStage, LABEL_WIDTH, paintHelp, type StageName } from './rows.js';
import type { Next, Result, Terminal } from './terminal.js';
import { BLANK, clipText, MARGIN, type Row } from './text.js';

/** A question, and the field or the list that answers it. */
export interface Question<State, Answer> {
  readonly label: string;
  /** The screen's title while the question is open, in place of the sequence's. */
  readonly title?: string;
  /** Lines that explain the question. */
  readonly help?: readonly string[];
  readonly initial: State;
  /** Whether Review sets the field or the list apart from the words above it with a blank line. A sequence always does. */
  readonly hasGap: boolean;
  /** Draws the field or the list for the room it has. */
  drawInput(state: State, room: InputRoom): readonly Row[];
  /** The keys that work besides Enter. */
  readonly keys: readonly string[];
  update(state: State, key: Key): Next<State, Answer>;
  /** Says an answer in a few words, for its line among the answers. */
  describe(answer: Answer): string;
}

/** A question on screen, with what the person has typed or marked in it. */
export interface OpenQuestion<Draft> extends Pick<Question<unknown, unknown>, 'label' | 'title' | 'help' | 'hasGap' | 'keys'> {
  drawInput(room: InputRoom): readonly Row[];
  /** Gives the question's next state, or the draft with its answer. */
  press(key: Key): OpenQuestion<Draft> | { readonly draft: Draft };
}

/** One answer of a draft, and the question that asks for it. */
export interface Step<Draft> {
  readonly label: string;
  /** The answer in a few words. A step without one waits to be asked. */
  readonly value?: string;
  /** What a sequence says in place of the value, such as why nobody was asked. */
  readonly note?: string;
  /** Left out where there's nothing to choose, or nothing to choose from yet. A sequence skips such a step both ways. */
  readonly question?: OpenQuestion<Draft>;
}

/** Makes a step that can be asked. `save` puts a new answer in the draft, and drops what no longer goes with it. */
export function createStep<State, Answer, Draft>(
  question: Question<State, Answer>,
  answer: Answer | undefined,
  save: (answer: Answer) => Draft,
): Step<Draft> {
  const open = (state: State): OpenQuestion<Draft> => ({
    label: question.label,
    title: question.title,
    help: question.help,
    hasGap: question.hasGap,
    keys: question.keys,
    drawInput: (room) => question.drawInput(state, room),
    press(key) {
      const next = question.update(state, key);
      return 'answer' in next ? { draft: save(next.answer) } : open(next.state);
    },
  });
  return {
    label: question.label,
    value: answer === undefined ? undefined : question.describe(answer),
    question: open(question.initial),
  };
}

/** Something a draft needs before the next question, such as a lookup. */
export interface DraftWork<Draft> {
  /** What setup is doing, for the line beside the spinner. */
  readonly words: string;
  /**
   * Gives the draft with what the work found. A draft without the last answer asks for it again. A rejection rejects
   * the sequence.
   */
  run(signal: AbortSignal): Promise<Draft>;
}

/** The steps of a stage, and what they make. */
export interface SequenceOptions<Draft, Answer> {
  readonly title: string;
  readonly stage: StageName;
  /** Draws a page to read before the first question. Without it, the first question opens the sequence. */
  readonly drawOpening?: (columns: number, draft: Draft) => readonly Row[];
  /** Whether the stage had a screen before this one. The stage line then counts the open question as done, too. */
  readonly isLater?: boolean;
  readonly initial: Draft;
  /** Lists the steps of a draft, with one or more to ask. An answer may change only the steps below its own. */
  listSteps(draft: Draft): readonly Step<Draft>[];
  /** Finds the work a draft waits for. It must find none in a draft that has what the work gives. */
  findWork?(draft: Draft): DraftWork<Draft> | undefined;
  /** Makes the sequence's answer from a draft in which every step that could be asked has one. */
  finish(draft: Draft): Answer;
}

/** The step being asked, and its place among the steps. */
interface Asked<Draft> {
  readonly place: number;
  readonly question: OpenQuestion<Draft>;
}

interface SequenceState<Draft> {
  readonly draft: Draft;
  /** Missing on the opening page, and once the last step has its answer. */
  readonly asked?: Asked<Draft>;
  /** The work under way since the last answer. Only Ctrl+C works meanwhile. */
  readonly waiting?: { readonly words: string; readonly elapsed: number };
  /** How the sequence ended, for its last drawing. */
  readonly end?: 'finished' | 'stopped';
}

/**
 * Asks the steps of a stage, one at a time, until the last one has an answer or the person stops. Escape goes
 * back to the step before, or to the opening page, with every answer kept. It never leaves the sequence.
 */
export function runSequence<Draft, Answer>(
  { look, show }: Terminal,
  { title, stage, drawOpening, isLater = false, initial, listSteps, findWork, finish }: SequenceOptions<Draft, Answer>,
): Promise<Result<Answer>> {
  type Moved = Next<SequenceState<Draft>, Answer>;

  /** Goes on from the question just answered: to the work the draft waits for, to the next question, or to the end. */
  function advance(draft: Draft, asked?: Asked<Draft>): Moved {
    const work = findWork?.(draft);
    if (work) {
      const wait = (elapsed: number): Moved => ({ state: { draft, asked, waiting: { words: work.words, elapsed } } });
      return {
        ...wait(0),
        async work(move, signal) {
          const onFrame = (elapsed: number) => move(() => wait(elapsed));
          const found = await animateUntil(work.run(signal), { look, signal, onFrame });
          move(() => advance(found, asked));
        },
      };
    }
    const steps = listSteps(draft);
    const from = asked?.place ?? -1;
    const next = listAskable(steps).find(({ place }) => place > from || (place === from && steps[place].value === undefined));
    if (next) return { state: { draft, asked: next } };
    return { state: { draft, end: 'finished' }, answer: finish(draft) };
  }

  function findBefore(draft: Draft, { place }: Asked<Draft>): SequenceState<Draft> | undefined {
    const asked = listAskable(listSteps(draft)).filter((step) => step.place < place).at(-1);
    return asked || drawOpening ? { draft, asked } : undefined;
  }

  const first: Moved = drawOpening ? { state: { draft: initial } } : advance(initial);
  return show<SequenceState<Draft>, Answer>({
    initial: first.state,
    start: 'work' in first ? first.work : undefined,
    render({ draft, asked, waiting, end }, size) {
      const drawTop = (share: number) =>
        drawStage({ title: asked?.question.title ?? title, stage: { name: stage, share }, columns: size.columns }, look);
      const steps = listSteps(draft);
      const answered = steps.filter(({ value }) => value !== undefined).map((step) => drawStep(step, look));
      if (end === 'finished') return [...drawTop(1), ...answered];
      const share = ((asked?.place ?? 0) + (isLater ? 1 : 0)) / steps.length;
      if (waiting) {
        const above = [...drawTop(share), ...answered];
        if (end) return above;
        return pickFitting([[...above, ...(answered.length > 0 ? [BLANK] : []), ...drawWork(waiting.words, waiting.elapsed, look)]], size);
      }
      if (!asked) {
        const opening = drawOpening?.(size.columns, draft) ?? [];
        if (end) return opening;
        const keys = drawKeys(['Enter continue', 'Ctrl+C stop'], look);
        // A long page gives up its blank rows before its first lines.
        return pickFitting([[...opening, ...keys], [...opening.filter((row) => row !== BLANK), ...keys]], size);
      }
      const back = findBefore(draft, asked) ? ['Esc back'] : [];
      const foot = drawKeys([...asked.question.keys, 'Enter continue', ...back, 'Ctrl+C stop'], look);
      const top = drawTop(share);
      return drawAsked({ top, steps, asked, foot, isStopped: end === 'stopped' }, size, look);
    },
    update(state, key) {
      const { draft, asked, waiting } = state;
      if (waiting) return { state };
      if (isKey(key, 'escape')) return { state: (asked && findBefore(draft, asked)) ?? state };
      if (!asked) return isKey(key, 'enter') ? advance(draft) : { state };
      const pressed = asked.question.press(key);
      if (!('draft' in pressed)) return { state: { draft, asked: { ...asked, question: pressed } } };
      return advance(pressed.draft, asked);
    },
    stop: (state) => ({ ...state, end: 'stopped' }),
  });
}

/** The steps a person is asked, each with its place among all of them. */
function listAskable<Draft>(steps: readonly Step<Draft>[]): Asked<Draft>[] {
  return steps.flatMap(({ question }, place) => (question ? [{ place, question }] : []));
}

/** Draws a step's answer beside its label. With the window's width, a longer answer is cut to one line. */
function drawStep<Draft>({ label, value = '', note = value }: Step<Draft>, look: Look, columns?: number): Row {
  if (columns === undefined) return drawSetting(label, note, look);
  const room = columns - MARGIN.length - LABEL_WIDTH;
  return drawSetting(label, clipText(note, { columns: room, lines: 1, ellipsis: look.marks.ellipsis }), look);
}

/** Names the questions still to come on one line, or draws nothing when there are none. */
function drawNext<Draft>(later: readonly Step<Draft>[], look: Look): Row[] {
  // A step with a value and no question was settled by an answer above it.
  const names = later.filter(({ question, value }) => question || value === undefined).map(({ label }) => lowerFirst(label));
  return names.length > 0 ? [BLANK, { lead: MARGIN, text: look.paint('help', `Next: ${names.join(', ')}`) }] : [];
}

/** Writes a label as it stands inside a sentence. A first word with another capital, such as "AI", stays as it is. */
function lowerFirst(label: string): string {
  return label.replace(/^\p{Lu}(?!\S*\p{Lu})/u, (letter) => letter.toLowerCase());
}

/**
 * Draws the question between the answers above it and the line that names the ones to come. A window too short for
 * all of it loses the blank line above the title first, then the "Next:" line, and then the answers, oldest first.
 * The last answer is cut to one line before it goes, since a question can build on it.
 */
function drawAsked<Draft>(
  {
    top,
    steps,
    asked: { place, question },
    foot,
    isStopped,
  }: {
    readonly top: readonly Row[];
    readonly steps: readonly Step<Draft>[];
    readonly asked: Asked<Draft>;
    readonly foot: readonly Row[];
    readonly isStopped: boolean;
  },
  size: Size,
  look: Look,
): readonly Row[] {
  const help = (question.help ?? []).map((line) => ({ lead: MARGIN, text: paintHelp(line, look) }));
  const words = [...drawHeading(question.label, look), ...(help.length > 0 ? [...help, BLANK] : [])];
  const answered = steps.slice(0, place).map((step) => drawStep(step, look));
  const later = steps.slice(place + 1);
  const drawAbove = (answers: readonly Row[]) => [...top, ...(answers.length > 0 ? [...answers, BLANK] : []), ...words];
  if (isStopped) {
    // The last drawing can be longer than the window, so a stop leaves every answer in the scrollback, without the
    // keys. A step below can have an answer from before the person went back.
    const kept = later.filter(({ value }) => value !== undefined).map((step) => drawStep(step, look));
    return [...drawAbove(answered), ...question.drawInput(size), ...(kept.length > 0 ? [BLANK, ...kept] : [])];
  }
  const frames: Frame[] = [
    { before: drawAbove(answered), after: [...drawNext(later, look), ...foot] },
    ...answered.map((_, dropped) => ({ before: drawAbove(answered.slice(dropped)), after: foot })),
    ...steps.slice(0, place).slice(-1).map((step) => ({ before: drawAbove([drawStep(step, look, size.columns)]), after: foot })),
    { before: drawAbove([]), after: foot },
    { before: drawAbove([]).slice(0, -1), after: foot },
  ];
  return fitInput(frames, size, question.drawInput);
}
