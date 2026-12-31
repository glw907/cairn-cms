// cairn-cms: setup's Review screen. It lists every setting before anything is created. A person changes
// an answer about the site right in the list, with the question that asked for it. Of the names and addresses setup
// will use, only the sign-in email can change here.
import type { KindChoice } from '../setup/choices.js';
import { moveMark } from './choice-list.js';
import { fitInput, pickFitting, type Frame, type Size } from './draw.js';
import { isKey, type Key } from './keys.js';
import { readLook, type Look } from './look.js';
import { completeDraft, createTextQuestion, listSiteSteps, toAnswers, type SiteAnswers, type SiteDraft, type SiteSettings } from './questions.js';
import { drawCount, drawKeys, drawPointer, drawStage, LABEL_WIDTH, paintHelp, POINTER_WIDTH, UNMARKED_LEAD } from './rows.js';
import { createStep, type OpenQuestion, type Step } from './sequence.js';
import type { Next, Result, Terminal } from './terminal.js';
import { BLANK, clipText, type Row } from './text.js';

/** The names and addresses setup will use. */
export interface AccountSettings {
  readonly domain: string;
  readonly address: string;
  /** Who can sign in first. Empty when setup knows no address, and Review then asks for one. */
  readonly email: string;
  readonly repository: string;
  readonly worker: string;
  readonly database: string;
  readonly bucket: string;
  readonly app: string;
  readonly folder: string;
}

/** The settings that setup makes from the site's name. */
type DerivedNames = Pick<AccountSettings, 'repository' | 'worker' | 'database' | 'bucket' | 'app'>;

/** What the Review screen lists. */
export interface ReviewOptions {
  /** The kinds of site to choose from, with the default first. */
  readonly kinds: readonly KindChoice[];
  /** What the person said. A kind or a theme that isn't among the choices shows as the default. */
  readonly answers: SiteAnswers;
  readonly accounts: AccountSettings;
  /** Makes the names again when the site's name changes on this screen. Without it, or for a name that gives none, they stay as `accounts` has them. */
  readonly deriveNames?: (siteName: string) => DerivedNames | undefined;
}

/** The settings a person can change on Review, as they are when it ends. */
export interface ReviewAnswers extends SiteAnswers {
  readonly email: string;
}

type ReviewDraft = SiteDraft & Pick<ReviewAnswers, 'email'>;
type ReviewStep = Step<ReviewDraft>;
type ReviewQuestion = OpenQuestion<ReviewDraft>;
type ChangeableStep = ReviewStep & { readonly question: ReviewQuestion };

/** The rows of the list, in its two groups. */
interface Rows {
  readonly site: readonly ReviewStep[];
  readonly accounts: readonly ReviewStep[];
}

interface ReviewState {
  readonly settings: ReviewDraft & SiteSettings;
  /** A place among the rows that can change, or the one after them for the last row of the screen. */
  readonly marked: number;
  readonly editing?: { readonly draft: ReviewDraft; readonly question: ReviewQuestion };
  /** Whether the keys no longer work, because the person created the site or stopped. */
  readonly isDone?: boolean;
}

/** What the deploy token can change. Cloudflare can't limit one to a single Worker or database. */
const TOKEN_REACH = 'All Workers and databases in this account';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CREATE = 'Create the site';
const CREATE_NOTE = 'Nothing is created before this.';
/** The cells a label takes beside the pointer, which puts the values in the same column on every screen. */
const ROW_LABEL_WIDTH = LABEL_WIDTH - POINTER_WIDTH;

/** Shows the settings until the person creates the site, with the answers as they are then, or stops. */
export function showReview(terminal: Terminal, { kinds, answers, accounts, deriveNames }: ReviewOptions): Promise<Result<ReviewAnswers>> {
  const { look } = terminal;
  const listRows = (draft: ReviewDraft): Rows => ({
    site: listSiteSteps(draft, kinds, look),
    accounts: listAccountSteps(draft, { ...accounts, ...deriveNames?.(draft.name ?? answers.name) }, look),
  });
  return terminal.show<ReviewState, ReviewAnswers>({
    initial: { settings: openDraft(kinds, answers, accounts.email), marked: 0 },
    render(state, size) {
      const rows = listRows(state.editing?.draft ?? state.settings);
      return state.editing ? drawEditing(state.editing, rows, size, look) : drawList(state, rows, size, look);
    },
    update: (state, key) => updateReview(state, key, listRows),
    // An open question closes without its answer, so what stays is every setting as it was kept.
    stop: ({ settings, marked }) => ({ settings, marked, isDone: true }),
  });
}

/** Makes the settings Review starts from, with the kind and the theme in place of their ids. */
function openDraft(kinds: readonly KindChoice[], answers: SiteAnswers, email: string): SiteSettings & { readonly email: string } {
  const kind = findChoice(kinds, answers.kind);
  return { ...answers, email, kind, theme: findChoice(kind.themes, answers.theme) };
}

/** Says why the text can't be the sign-in email, or gives nothing when it can. */
export function refuseEmail(answer: string): string | undefined {
  return EMAIL.test(answer) ? undefined : 'Enter an email address.';
}

/** One line of the settings, as Review names it. */
export interface ReviewRow {
  readonly label: string;
  readonly value: string;
}

/** What {@link listReviewRows} lists. */
interface ReviewRowsInput extends Pick<ReviewOptions, 'kinds' | 'answers'> {
  /** The domain is missing until Cloudflare has named it, and its row is then left out. */
  readonly accounts: Omit<AccountSettings, 'domain'> & Partial<Pick<AccountSettings, 'domain'>>;
}

/** Lists the screen's settings in its order and words, for a reader with no terminal. */
export function listReviewRows({ kinds, answers, accounts }: ReviewRowsInput): ReviewRow[] {
  const draft = openDraft(kinds, answers, accounts.email);
  // The steps carry the words, and a look only matters once a question is drawn.
  const look = readLook({ output: { getColorDepth: () => 1 }, env: { CAIRN_PLAIN: '1' } });
  return [...listSiteSteps(draft, kinds, look), ...listAccountSteps(draft, accounts, look)].flatMap(({ label, value }) =>
    value === undefined ? [] : [{ label, value }],
  );
}

/** Lists the names and addresses. The email's question is the one that opens. */
function listAccountSteps(draft: ReviewDraft, accounts: ReviewRowsInput['accounts'], look: Look): ReviewStep[] {
  const { domain, address, repository, worker, database, bucket, app, folder } = accounts;
  const email = createTextQuestion(look, {
    label: 'Sign-in email',
    value: draft.email,
    refuse: refuseEmail,
  });
  return [
    { label: 'Domain', value: domain },
    { label: 'Address', value: address },
    createStep(email, draft.email, (answer) => ({ ...draft, email: answer })),
    { label: 'Repository', value: repository },
    { label: 'Worker', value: worker },
    { label: 'Database', value: database },
    { label: 'Bucket', value: bucket },
    { label: 'GitHub App', value: app },
    { label: 'Folder', value: folder },
    { label: 'Deploy token', value: TOKEN_REACH },
  ];
}

function findChoice<T extends { readonly id: string }>(choices: readonly T[], id: string): T {
  return choices.find((choice) => choice.id === id) ?? choices[0];
}

/** The rows the pointer goes through. */
function listChangeable({ site, accounts }: Rows): ChangeableStep[] {
  return [...site, ...accounts].filter((row): row is ChangeableStep => row.question !== undefined);
}

function updateReview(state: ReviewState, key: Key, listRows: (draft: ReviewDraft) => Rows): Next<ReviewState, ReviewAnswers> {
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
  // A setting that its own question refuses, such as an empty email, opens with the reason.
  for (const [place, row] of changeable.entries()) {
    const checked = row.question.press(key);
    if (!('draft' in checked)) return { state: { settings, marked: place, editing: { draft: settings, question: checked } } };
  }
  return { state: { settings, marked, isDone: true }, answer: toAnswers(settings) };
}

/** Opens the next question the draft waits on, or keeps the draft when it has every answer. */
function takeDraft(state: ReviewState, draft: ReviewDraft, listRows: (draft: ReviewDraft) => Rows): ReviewState {
  const waiting = listChangeable(listRows(draft)).find(({ value }) => value === undefined);
  if (waiting) return openRow(state, draft, waiting);
  return { settings: completeDraft(draft), marked: state.marked };
}

function openRow(state: ReviewState, draft: ReviewDraft, { question }: ChangeableStep): ReviewState {
  return { ...state, editing: { draft, question } };
}

/** Draws the settings. In a window too short for all of them the blank lines go first, and then the ends of long values. */
function drawList(
  { marked, isDone = false }: ReviewState,
  rows: Rows,
  size: Size,
  look: Look,
): readonly Row[] {
  const changeable = listChangeable(rows);
  const markedRow = isDone ? undefined : changeable[marked];
  const drawAll = (steps: readonly ReviewStep[], valueColumns?: number) =>
    steps.map((row) => drawRow(row, look, { isMarked: row === markedRow, valueColumns }));
  const draw = (gap: readonly Row[], valueColumns?: number) => [
    ...drawTop(size, look),
    ...drawAll(rows.site, valueColumns),
    ...gap,
    ...drawAll(rows.accounts, valueColumns),
    ...(isDone
      ? []
      : [
          ...gap,
          drawCreate(markedRow === undefined, look),
          ...drawKeys([`${look.marks.upDown} choose`, markedRow ? 'Enter change' : 'Enter create', 'Ctrl+C stop'], look),
        ]),
  ];
  // The last drawing stays in the scrollback, where nothing limits its height.
  if (isDone) return draw([BLANK]);
  return pickFitting([draw([BLANK]), draw([]), draw([], countValueColumns(size))], size);
}

/** Draws the row that creates the site, which says that nothing exists until then. */
function drawCreate(isMarked: boolean, look: Look): Row {
  return {
    lead: isMarked ? drawPointer(look) : UNMARKED_LEAD,
    text: `${look.paint(isMarked ? 'heading' : 'strong', CREATE)}  ${look.paint('muted', CREATE_NOTE)}`,
  };
}

/** The rows on each side of an open question. */
interface Neighbors {
  readonly above: readonly Row[];
  readonly below: readonly Row[];
}

/**
 * Draws the question in the place of its row, among the other rows. A window too short for all of them loses the
 * blank line between the groups, and then the rows farthest from the question, which it counts. A theme's sample is
 * the last thing to go.
 */
function drawEditing(
  { question }: NonNullable<ReviewState['editing']>,
  rows: Rows,
  size: Size,
  look: Look,
): readonly Row[] {
  const all = [...rows.site, ...rows.accounts];
  const place = all.findIndex((row) => row.label === question.label);
  // The email's row is never the first of its group, so the blank line always has a row to stand above.
  const drawOthers = (others: readonly ReviewStep[], hasGap = false) =>
    others.flatMap((row) => {
      const drawn = drawRow(row, look, { valueColumns: countValueColumns(size) });
      return hasGap && row === rows.accounts[0] ? [BLANK, drawn] : [drawn];
    });
  const drawAround = (hasGap?: boolean): Neighbors => ({
    above: drawOthers(all.slice(0, place), hasGap),
    below: drawOthers(all.slice(place + 1), hasGap),
  });
  const whole = drawAround();
  const folds = [whole, ...foldRows(whole, look)];

  const foot = drawKeys(['Enter keep', 'Esc cancel'], look);
  const frame = (neighbors: Neighbors, isTight = false): Frame => ({
    before: [...drawTop(size, look), ...neighbors.above, ...drawWords(question, look, isTight)],
    after: [...neighbors.below, ...foot],
  });
  const frames = [
    frame(drawAround(true)),
    ...folds.map((neighbors) => frame(neighbors)),
    frame(folds[folds.length - 1], true),
    frame({ above: [], below: [] }, true),
  ];
  // The field or the list starts below the question's name, right of the pointer.
  const indent = ' '.repeat(POINTER_WIDTH);
  return fitInput(frames, size, (room) =>
    question
      .drawInput({ ...room, columns: room.columns - POINTER_WIDTH })
      .map((row) => ({ ...row, lead: indent + (row.lead ?? '') })),
  );
}

/** Lists what is left of the rows as the farthest ones go, one at a time, until only the counts of them are left. */
function foldRows({ above, below }: Neighbors, look: Look): Neighbors[] {
  const folds: Neighbors[] = [];
  let from = 0;
  let to = below.length;
  while (from < above.length || to > 0) {
    if (above.length - from > to) from += 1;
    else to -= 1;
    folds.push({
      above: [...countRows(above.slice(0, from), 'above', look), ...above.slice(from)],
      below: [...below.slice(0, to), ...countRows(below.slice(to), 'below', look)],
    });
  }
  return folds;
}

/** Draws a count in place of the rows. A single row stays, since its count would take as much room. */
function countRows(rows: readonly Row[], side: 'above' | 'below', look: Look): readonly Row[] {
  return rows.length > 1 ? [drawCount(rows.length, side, look)] : rows;
}

/** Draws an open question's name under the pointer, with its help. `isTight` leaves out the blank line above a list. */
function drawWords({ label, help = [], hasGap }: ReviewQuestion, look: Look, isTight: boolean): Row[] {
  return [
    { lead: drawPointer(look), text: look.paint('heading', label) },
    ...help.map((line) => ({ lead: UNMARKED_LEAD, text: paintHelp(line, look) })),
    ...(hasGap && !isTight ? [BLANK] : []),
  ];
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
