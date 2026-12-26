// cairn-cms: setup's Review screen. It lists every setting before anything is created. A person changes
// an answer about the site right in the list, with the question that asked for it. The account rows are
// what the caller hands in, and they only show.
import type { KindChoice, ThemeChoice } from '../setup/choices.js';
import { moveMark, UNMARKED_LEAD } from './choice-list.js';
import { pickFitting, type Size } from './draw.js';
import { isKey, type Key } from './keys.js';
import type { Look } from './look.js';
import {
  createAiQuestion,
  createKindQuestion,
  createNameQuestion,
  createOptionQuestion,
  createThemeQuestion,
  type Question,
  type SiteAnswers,
} from './questions.js';
import { drawKeys, drawPointer, drawSetting, drawStage, LABEL_WIDTH, POINTER_WIDTH } from './rows.js';
import type { Next, Result, Terminal } from './terminal.js';
import { clipText, MARGIN, type Row } from './text.js';

/** A name or an address setup will use, which the person can't change here. */
export interface AccountRow {
  readonly label: string;
  readonly value: string;
}

/** What the Review screen lists. */
export interface ReviewOptions {
  /** The kinds of site to choose from, with the default first. */
  readonly kinds: readonly KindChoice[];
  /** What the person said. A kind or a theme that isn't among the choices shows as the default. */
  readonly answers: SiteAnswers;
  /** Up to nine rows, so that the screen fits the smallest window. */
  readonly accounts: readonly AccountRow[];
}

/** The answers about the site, with the kind and the theme in place of their ids. */
interface SiteSettings extends Omit<SiteAnswers, 'kind' | 'theme'> {
  readonly kind: KindChoice;
  readonly theme: ThemeChoice;
}

/** The settings during a change. A new kind or theme leaves the theme or its options out until they're asked again. */
type Draft = Omit<SiteSettings, 'theme'> & { readonly theme?: ThemeChoice };

/** A question open in the list. A key gives the question's next state, or the draft with its answer. */
interface OpenQuestion {
  readonly label: string;
  readonly keys: readonly string[];
  /** Draws the question for the room it has. `isTight` leaves out the blank line above its list. */
  draw(columns: number, isTight?: boolean): Row[];
  press(key: Key): OpenQuestion | { readonly draft: Draft };
}

/** One answer about the site. A row with no question can't change, and one with no value waits to be asked. */
interface SiteRow {
  readonly label: string;
  readonly value?: string;
  readonly question?: OpenQuestion;
}

type ChangeableRow = SiteRow & { readonly question: OpenQuestion };

interface ReviewState {
  readonly settings: SiteSettings;
  /** A place among the rows that can change, or the one after them for the last row of the screen. */
  readonly marked: number;
  readonly editing?: { readonly draft: Draft; readonly question: OpenQuestion };
  readonly isDone?: boolean;
}

const TITLE = 'Review the settings';
const CREATE = 'Create the site';
const BLANK: Row = { text: '' };
/** The cells a label takes beside the pointer, which puts the values in the same column on every screen. */
const ROW_LABEL_WIDTH = LABEL_WIDTH - POINTER_WIDTH;

/** Shows the settings until the person creates the site, with the answers as they are then, or stops. */
export function showReview(terminal: Terminal, { kinds, answers, accounts }: ReviewOptions): Promise<Result<SiteAnswers>> {
  const { look } = terminal;
  const kind = findChoice(kinds, answers.kind);
  return terminal.show<ReviewState, SiteAnswers>({
    initial: { settings: { ...answers, kind, theme: findChoice(kind.themes, answers.theme) }, marked: 0 },
    render(state, size) {
      const rows = listSiteRows(state.editing?.draft ?? state.settings, kinds, look);
      return state.editing ? drawEditing(state.editing, rows, accounts, size, look) : drawList(state, rows, accounts, size, look);
    },
    update: (state, key) => updateReview(state, key, (draft) => listSiteRows(draft, kinds, look)),
  });
}

function findChoice<T extends { readonly id: string }>(choices: readonly T[], id: string): T {
  return choices.find((choice) => choice.id === id) ?? choices[0];
}

/** Lists the answers about the site in the order the questions ask for them. */
function listSiteRows(draft: Draft, kinds: readonly KindChoice[], look: Look): SiteRow[] {
  const { name, kind, theme, themeOptions, aiPosture } = draft;
  const themeQuestion = createThemeQuestion(look, { siteName: name, themes: kind.themes, chosen: theme });
  return [
    createRow(look, createNameQuestion(look, name), name, (answer) => ({ ...draft, name: answer })),
    createRow(look, createKindQuestion(look, kinds, kind), kind, (answer) => changeKind(draft, answer)),
    kind.themes.length === 1
      ? { label: themeQuestion.label, value: kind.themes[0].name }
      : createRow(look, themeQuestion, theme, (answer) => changeTheme(draft, answer)),
    ...(theme === undefined
      ? []
      : theme.options.map((option) =>
          createRow(
            look,
            createOptionQuestion(look, option, { siteName: name, theme, chosen: themeOptions }),
            themeOptions[option.key],
            (answer) => ({ ...draft, themeOptions: { ...themeOptions, [option.key]: answer } }),
          ),
        )),
    createRow(look, createAiQuestion(look, aiPosture), aiPosture, (answer) => ({ ...draft, aiPosture: answer })),
  ];
}

/** The rows the pointer goes through. */
function listChangeable(rows: readonly SiteRow[]): ChangeableRow[] {
  return rows.filter((row): row is ChangeableRow => row.question !== undefined);
}

/** Makes a row that can change. `save` puts a new answer in the draft. */
function createRow<State, Answer>(
  look: Look,
  question: Question<State, Answer>,
  answer: Answer | undefined,
  save: (answer: Answer) => Draft,
): ChangeableRow {
  return {
    label: question.label,
    value: answer === undefined ? undefined : question.describe(answer),
    question: openQuestion(look, question, question.initial, save),
  };
}

function openQuestion<State, Answer>(
  look: Look,
  question: Question<State, Answer>,
  state: State,
  save: (answer: Answer) => Draft,
): OpenQuestion {
  return {
    label: question.label,
    keys: question.keys,
    draw: (columns, isTight = false) => [
      { lead: drawPointer(look), text: look.paint('title', question.label) },
      ...(question.help ?? []).map((line) => ({ lead: UNMARKED_LEAD, text: look.paint('muted', line) })),
      ...(question.hasGap && !isTight ? [BLANK] : []),
      ...question.drawInput(state, columns - UNMARKED_LEAD.length).map((row) => ({ ...row, lead: UNMARKED_LEAD + (row.lead ?? '') })),
    ],
    press(key) {
      const next = question.update(state, key);
      return 'answer' in next ? { draft: save(next.answer) } : openQuestion(look, question, next.state, save);
    },
  };
}

/** Takes a kind of site. Another kind has themes of its own, so the theme and its options are asked again. */
function changeKind(draft: Draft, kind: KindChoice): Draft {
  if (kind === draft.kind) return draft;
  return { ...draft, kind, theme: kind.themes.length === 1 ? kind.themes[0] : undefined, themeOptions: {} };
}

/** Takes a theme. Another theme has options of its own, so they are asked again. */
function changeTheme(draft: Draft, theme: ThemeChoice): Draft {
  return theme === draft.theme ? draft : { ...draft, theme, themeOptions: {} };
}

function updateReview(state: ReviewState, key: Key, listRows: (draft: Draft) => SiteRow[]): Next<ReviewState, SiteAnswers> {
  const { settings, marked, editing } = state;
  if (editing) {
    if (isKey(key, 'escape')) return { state: { settings, marked } };
    const next = editing.question.press(key);
    if ('draft' in next) return { state: takeDraft(state, next.draft, listRows) };
    return { state: { ...state, editing: { ...editing, question: next } } };
  }
  const changeable = listChangeable(listRows(settings));
  if (!isKey(key, 'enter')) return { state: { settings, marked: moveMark(marked, changeable.length + 1, key) } };
  if (marked < changeable.length) return { state: openRow(state, settings, changeable[marked]) };
  const answer = { ...settings, kind: settings.kind.id, theme: settings.theme.id };
  return { state: { settings, marked, isDone: true }, answer };
}

/** Opens the next question the draft waits on, or keeps the draft when it has every answer. */
function takeDraft(state: ReviewState, draft: Draft, listRows: (draft: Draft) => SiteRow[]): ReviewState {
  const { theme } = draft;
  const waiting = listChangeable(listRows(draft)).find(({ value }) => value === undefined);
  if (waiting) return openRow(state, draft, waiting);
  return { settings: theme ? { ...draft, theme } : state.settings, marked: state.marked };
}

function openRow(state: ReviewState, draft: Draft, { question }: ChangeableRow): ReviewState {
  return { ...state, editing: { draft, question } };
}

/** Draws the settings. In a window too short for all of them the blank lines go first, and then the ends of long values. */
function drawList(
  { marked, isDone = false }: ReviewState,
  siteRows: readonly SiteRow[],
  accounts: readonly AccountRow[],
  size: Size,
  look: Look,
): readonly Row[] {
  const changeable = listChangeable(siteRows);
  const markedRow = isDone ? undefined : changeable[marked];
  const draw = (gap: readonly Row[], { title = [], valueColumns }: { title?: readonly Row[]; valueColumns?: number } = {}) => [
    ...drawHead(look),
    ...title,
    ...siteRows.map((row) => drawRow(row, look, { isMarked: row === markedRow, valueColumns })),
    ...gap,
    ...drawAccounts(accounts, look, valueColumns),
    ...(isDone
      ? []
      : [
          ...gap,
          markedRow === undefined ? { lead: drawPointer(look), text: look.paint('title', CREATE) } : { lead: UNMARKED_LEAD, text: CREATE },
          ...drawKeys([`${look.marks.upDown} choose`, markedRow ? 'Enter change' : 'Enter create', 'Ctrl+C stop'], look),
        ]),
  ];
  // The last drawing stays in the scrollback, where nothing limits its height.
  if (isDone) return draw([BLANK], { title: [BLANK] });
  return pickFitting([draw([BLANK], { title: [BLANK] }), draw([BLANK]), draw([]), draw([], { valueColumns: countValueColumns(size) })], size);
}

/** Draws the question in the place of its row. The other rows show where there is room, those about the site first. */
function drawEditing(
  { question }: NonNullable<ReviewState['editing']>,
  siteRows: readonly SiteRow[],
  accounts: readonly AccountRow[],
  size: Size,
  look: Look,
): readonly Row[] {
  const place = siteRows.findIndex((row) => row.label === question.label);
  const others = siteRows.map((row) => drawRow(row, look, { valueColumns: countValueColumns(size) }));
  const draw = (head: readonly Row[], above: readonly Row[], below: readonly Row[], isTight = false) => [
    ...head,
    ...above,
    ...question.draw(size.columns, isTight),
    ...below,
    ...drawKeys([...question.keys, 'Enter keep', 'Esc cancel'], look),
  ];
  const head = drawHead(look);
  const above = others.slice(0, place);
  const below = others.slice(place + 1);
  const all = [...below, BLANK, ...drawAccounts(accounts, look, countValueColumns(size))];
  const stage = drawStage(3, 'Review', look);
  return pickFitting(
    [
      draw([...head, BLANK], above, all),
      draw(head, above, all),
      draw([...head, BLANK], above, below),
      draw(head, above, below),
      draw([...head, BLANK], [], []),
      draw(head, [], []),
      draw(stage, [], []),
      draw(stage, [], [], true),
    ],
    size,
  );
}

function drawHead(look: Look): Row[] {
  return [...drawStage(3, 'Review', look), { lead: MARGIN, text: look.paint('title', TITLE) }];
}

/** The room for a value on its label's line. */
function countValueColumns({ columns }: Size): number {
  return columns - UNMARKED_LEAD.length - ROW_LABEL_WIDTH;
}

/** Draws the account rows, which start left of the pointer's column because it never reaches them. */
function drawAccounts(accounts: readonly AccountRow[], look: Look, valueColumns?: number): Row[] {
  return accounts.map(({ label, value }) => drawSetting(label, fitValue(value, look, valueColumns), look));
}

/** Cuts a value to one line when it has a width to keep to. */
function fitValue(value: string, { marks }: Look, columns?: number): string {
  return columns ? clipText(value, { columns, lines: 1, ellipsis: marks.ellipsis }) : value;
}

/** Draws an answer with its label. With a width for the value, a longer one is cut to one line. */
function drawRow(
  { label, value = '' }: SiteRow,
  look: Look,
  { isMarked = false, valueColumns }: { readonly isMarked?: boolean; readonly valueColumns?: number } = {},
): Row {
  const name = look.paint(isMarked ? 'title' : 'muted', `${label.padEnd(ROW_LABEL_WIDTH - 1)} `);
  return {
    lead: (isMarked ? drawPointer(look) : UNMARKED_LEAD) + name,
    text: fitValue(value, look, valueColumns),
  };
}
