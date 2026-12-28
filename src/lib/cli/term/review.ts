// cairn-cms: setup's Review screen. It lists every setting before anything is created. A person changes
// an answer about the site right in the list, with the question that asked for it. The account rows are
// what the caller hands in, and they only show.
import type { KindChoice } from '../setup/choices.js';
import { moveMark, UNMARKED_LEAD } from './choice-list.js';
import { pickFitting, type InputRoom, type Size } from './draw.js';
import { isKey, type Key } from './keys.js';
import type { Look } from './look.js';
import { completeDraft, listSiteSteps, toAnswers, type SiteAnswers, type SiteDraft, type SiteSettings } from './questions.js';
import { drawKeys, drawPointer, drawStage, LABEL_WIDTH, paintHelp, POINTER_WIDTH } from './rows.js';
import type { OpenQuestion, Step } from './sequence.js';
import type { Next, Result, Terminal } from './terminal.js';
import { BLANK, clipText, countLines, type Row } from './text.js';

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

type SiteStep = Step<SiteDraft>;
type SiteQuestion = OpenQuestion<SiteDraft>;
type ChangeableStep = SiteStep & { readonly question: SiteQuestion };

interface ReviewState {
  readonly settings: SiteSettings;
  /** A place among the rows that can change, or the one after them for the last row of the screen. */
  readonly marked: number;
  readonly editing?: { readonly draft: SiteDraft; readonly question: SiteQuestion };
  /** Whether the keys no longer work, because the person created the site or stopped. */
  readonly isDone?: boolean;
}

const CREATE = 'Create the site';
/** The cells a label takes beside the pointer, which puts the values in the same column on every screen. */
const ROW_LABEL_WIDTH = LABEL_WIDTH - POINTER_WIDTH;

/** Shows the settings until the person creates the site, with the answers as they are then, or stops. */
export function showReview(terminal: Terminal, { kinds, answers, accounts }: ReviewOptions): Promise<Result<SiteAnswers>> {
  const { look } = terminal;
  const kind = findChoice(kinds, answers.kind);
  return terminal.show<ReviewState, SiteAnswers>({
    initial: { settings: { ...answers, kind, theme: findChoice(kind.themes, answers.theme) }, marked: 0 },
    render(state, size) {
      const rows = listSiteSteps(state.editing?.draft ?? state.settings, kinds, look);
      return state.editing ? drawEditing(state.editing, rows, accounts, size, look) : drawList(state, rows, accounts, size, look);
    },
    update: (state, key) => updateReview(state, key, (draft) => listSiteSteps(draft, kinds, look)),
    // An open question closes without its answer, so what stays is every setting as it was kept.
    stop: ({ settings, marked }) => ({ settings, marked, isDone: true }),
  });
}

function findChoice<T extends { readonly id: string }>(choices: readonly T[], id: string): T {
  return choices.find((choice) => choice.id === id) ?? choices[0];
}

/** The rows the pointer goes through. */
function listChangeable(rows: readonly SiteStep[]): ChangeableStep[] {
  return rows.filter((row): row is ChangeableStep => row.question !== undefined);
}

function updateReview(state: ReviewState, key: Key, listRows: (draft: SiteDraft) => SiteStep[]): Next<ReviewState, SiteAnswers> {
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
  return { state: { settings, marked, isDone: true }, answer: toAnswers(settings) };
}

/** Opens the next question the draft waits on, or keeps the draft when it has every answer. */
function takeDraft(state: ReviewState, draft: SiteDraft, listRows: (draft: SiteDraft) => SiteStep[]): ReviewState {
  const waiting = listChangeable(listRows(draft)).find(({ value }) => value === undefined);
  if (waiting) return openRow(state, draft, waiting);
  return { settings: completeDraft(draft), marked: state.marked };
}

function openRow(state: ReviewState, draft: SiteDraft, { question }: ChangeableStep): ReviewState {
  return { ...state, editing: { draft, question } };
}

/** Draws the settings. In a window too short for all of them the blank lines go first, and then the ends of long values. */
function drawList(
  { marked, isDone = false }: ReviewState,
  siteRows: readonly SiteStep[],
  accounts: readonly AccountRow[],
  size: Size,
  look: Look,
): readonly Row[] {
  const changeable = listChangeable(siteRows);
  const markedRow = isDone ? undefined : changeable[marked];
  const draw = (gap: readonly Row[], valueColumns?: number) => [
    ...drawTop(size, look),
    ...siteRows.map((row) => drawRow(row, look, { isMarked: row === markedRow, valueColumns })),
    ...gap,
    ...accounts.map((row) => drawRow(row, look, { valueColumns })),
    ...(isDone
      ? []
      : [
          ...gap,
          markedRow === undefined ? { lead: drawPointer(look), text: look.paint('heading', CREATE) } : { lead: UNMARKED_LEAD, text: CREATE },
          ...drawKeys([`${look.marks.upDown} choose`, markedRow ? 'Enter change' : 'Enter create', 'Ctrl+C stop'], look),
        ]),
  ];
  // The last drawing stays in the scrollback, where nothing limits its height.
  if (isDone) return draw([BLANK]);
  return pickFitting([draw([BLANK]), draw([]), draw([], countValueColumns(size))], size);
}

/** Draws the question in the place of its row. The other rows show where there is room, those about the site first. */
function drawEditing(
  { question }: NonNullable<ReviewState['editing']>,
  siteRows: readonly SiteStep[],
  accounts: readonly AccountRow[],
  size: Size,
  look: Look,
): readonly Row[] {
  const place = siteRows.findIndex((row) => row.label === question.label);
  const others = siteRows.map((row) => drawRow(row, look, { valueColumns: countValueColumns(size) }));
  const draw = (above: readonly Row[], below: readonly Row[], isLastTry = false) => {
    const before = [...drawTop(size, look), ...above];
    const after = [...below, ...drawKeys([...question.keys, 'Enter keep', 'Esc cancel'], look)];
    const rows = size.rows - countLines([...before, ...after], size.columns);
    return [...before, ...drawQuestion(question, { columns: size.columns, rows, isLastTry }, look), ...after];
  };
  const above = others.slice(0, place);
  const below = others.slice(place + 1);
  const all = [...below, BLANK, ...accounts.map((row) => drawRow(row, look, { valueColumns: countValueColumns(size) }))];
  return pickFitting([draw(above, all), draw(above, below), draw([], []), draw([], [], true)], size);
}

/** Draws an open question under the pointer. The last try leaves out the blank line above its list. */
function drawQuestion({ label, help = [], hasGap, drawInput }: SiteQuestion, room: InputRoom, look: Look): Row[] {
  const words = [
    { lead: drawPointer(look), text: look.paint('heading', label) },
    ...help.map((line) => ({ lead: UNMARKED_LEAD, text: paintHelp(line, look) })),
    ...(hasGap && !room.isLastTry ? [BLANK] : []),
  ];
  const columns = room.columns - UNMARKED_LEAD.length;
  const input = drawInput({ ...room, columns, rows: room.rows - countLines(words, room.columns) });
  return [...words, ...input.map((row) => ({ ...row, lead: UNMARKED_LEAD + (row.lead ?? '') }))];
}

/** Draws the title and the stage line. The stage's segment is full, since every question has its answer. */
function drawTop({ columns }: Size, look: Look): Row[] {
  return drawStage({ title: 'Review the settings', stage: { name: 'Review', share: 1 }, columns }, look);
}

/** The room for a value on its label's line. */
function countValueColumns({ columns }: Size): number {
  return columns - UNMARKED_LEAD.length - ROW_LABEL_WIDTH;
}

/** Draws an answer with its label. With a width for the value, a longer one is cut to one line. */
function drawRow(
  { label, value = '' }: { readonly label: string; readonly value?: string },
  look: Look,
  { isMarked = false, valueColumns }: { readonly isMarked?: boolean; readonly valueColumns?: number } = {},
): Row {
  const name = look.paint(isMarked ? 'heading' : 'muted', `${label.padEnd(ROW_LABEL_WIDTH - 1)} `);
  return {
    lead: (isMarked ? drawPointer(look) : UNMARKED_LEAD) + name,
    text: valueColumns ? clipText(value, { columns: valueColumns, lines: 1, ellipsis: look.marks.ellipsis }) : value,
  };
}
