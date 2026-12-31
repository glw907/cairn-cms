// cairn-cms: setup's first stage: the Welcome page, and then the questions about the site. The steps are listed
// from a draft of the answers, and Review lists the same ones, so a changed answer follows one rule on both.
import type { AiPosture } from '../../content/types.js';
import type { KindChoice, ThemeChoice, ThemeOption } from '../setup/choices.js';
import { measureText } from './cells.js';
import { drawChoices, moveMark, type Choice } from './choice-list.js';
import { isKey, type Key } from './keys.js';
import type { Look } from './look.js';
import { drawCallout, drawPointer } from './rows.js';
import { createStep, runSequence, type Question, type Step } from './sequence.js';
import type { Result, Terminal } from './terminal.js';
import { drawTextField, updateTextField, type TextField } from './text-field.js';
import { BLANK, MARGIN } from './text.js';
import { drawSampledChoices, type Sample } from './theme-sample.js';
import { drawWelcome, type OldRecords } from './welcome.js';

/** What the questions about the site offer. */
export interface SiteOptions {
  /** The kinds of site to choose from, with the default first. */
  readonly kinds: readonly KindChoice[];
  /** What an earlier version of cairn left. The Welcome page then says so, and Enter there deletes it. */
  readonly oldRecords?: OldRecords;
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

/** The answers about the site, with the kind and the theme in place of their ids. */
export interface SiteSettings extends Omit<SiteAnswers, 'kind' | 'theme'> {
  readonly kind: KindChoice;
  readonly theme: ThemeChoice;
}

/** The answers so far. A new kind or theme leaves the theme or its options out until they're asked again. */
export type SiteDraft = Partial<SiteSettings> & Pick<SiteSettings, 'themeOptions'>;

/** The draft while Welcome can still offer to delete the old records. */
type OpeningDraft = SiteDraft & Pick<SiteOptions, 'oldRecords'>;

const NAME = 'Site name';
const KIND = 'Kind of site';
const THEME = 'Theme';
const AI_CRAWLERS = 'AI crawlers';

/** The answers about AI training, with the default first. */
export const AI_CHOICES: readonly Choice<AiPosture>[] = [
  { value: 'decline', label: 'Block AI training' },
  { value: 'invite', label: 'Allow AI training' },
];
/** What the question about AI training asks. */
export const AI_HELP =
  "Choose whether AI companies can use your content to train their models. This setting doesn't affect search engines.";

/**
 * Shows the Welcome page, and then asks about the site, one question at a time, until each has an answer or the
 * person stops.
 */
export function showSite(terminal: Terminal, { kinds, oldRecords }: SiteOptions): Promise<Result<SiteAnswers>> {
  const { look } = terminal;
  return runSequence<OpeningDraft, SiteAnswers>(terminal, {
    title: 'Describe the site',
    stage: 'Site',
    drawOpening: (columns, draft) => drawWelcome(columns, look, draft.oldRecords),
    initial: { themeOptions: {}, oldRecords },
    // The deletion happens before the first question, so a stop at any question can't undo what Enter confirmed.
    findWork: ({ oldRecords: found, ...draft }) =>
      found && {
        words: 'Deleting records from an earlier version of cairn.',
        async run() {
          await found.remove();
          return draft;
        },
      },
    listSteps: (draft) => listSiteSteps(draft, kinds, look),
    finish: (draft) => toAnswers(completeDraft(draft)),
  });
}

/** Lists the answers about the site in the order the questions ask for them. What else a draft holds stays in it. */
export function listSiteSteps<Draft extends SiteDraft>(draft: Draft, kinds: readonly KindChoice[], look: Look): Step<Draft>[] {
  const { name, kind, theme, aiPosture } = draft;
  return [
    createStep(createNameQuestion(look, name), name, (answer) => ({ ...draft, name: answer })),
    createStep(createKindQuestion(look, kinds, kind), kind, (answer) => changeKind(draft, answer)),
    createThemeStep(look, draft),
    ...(theme ? theme.options.map((option) => createOptionStep(look, option, theme, draft)) : []),
    createStep(createAiQuestion(look, aiPosture), aiPosture, (answer) => ({ ...draft, aiPosture: answer })),
  ];
}

/** Makes the step for the theme. It has no question before there's a kind, or for a kind with one theme. */
function createThemeStep<Draft extends SiteDraft>(look: Look, draft: Draft): Step<Draft> {
  const { name = '', kind, theme } = draft;
  if (kind === undefined) return { label: THEME };
  const [only] = kind.themes;
  if (kind.themes.length === 1) return { label: THEME, value: only.name, note: `${only.name} is the theme for this kind of site.` };
  const question = createThemeQuestion(look, { siteName: name, themes: kind.themes, chosen: theme });
  return createStep(question, theme, (answer) => changeTheme(draft, answer));
}

function createOptionStep<Draft extends SiteDraft>(
  look: Look,
  option: ThemeOption,
  theme: ThemeChoice,
  draft: Draft,
): Step<Draft> {
  const { name = '', themeOptions } = draft;
  const question = createOptionQuestion(look, option, { siteName: name, theme, chosen: themeOptions });
  return createStep(question, themeOptions[option.key], (answer) => ({
    ...draft,
    themeOptions: { ...themeOptions, [option.key]: answer },
  }));
}

/** Takes a kind of site. Another kind has themes of its own, so the theme and its options are asked again. */
function changeKind<Draft extends SiteDraft>(draft: Draft, kind: KindChoice): Draft {
  if (kind === draft.kind) return draft;
  return { ...draft, kind, theme: kind.themes.length === 1 ? kind.themes[0] : undefined, themeOptions: {} };
}

/** Takes a theme. Another theme has options of its own, so they are asked again. */
function changeTheme<Draft extends SiteDraft>(draft: Draft, theme: ThemeChoice): Draft {
  return theme === draft.theme ? draft : { ...draft, theme, themeOptions: {} };
}

/** Takes a draft in which every step has a value, which the type of a draft can't say. */
export function completeDraft<Draft extends SiteDraft>(draft: Draft): Draft & SiteSettings {
  return draft as Draft & SiteSettings;
}

/** Puts the ids of the kind and the theme in the answers. */
export function toAnswers<Settings extends SiteSettings>(settings: Settings): Omit<Settings, 'kind' | 'theme'> & SiteAnswers {
  return { ...settings, kind: settings.kind.id, theme: settings.theme.id };
}

// Each question below starts at the answer it's given, or at its default without one.

/** Asks for the kind of site. */
function createKindQuestion(look: Look, kinds: readonly KindChoice[], chosen?: KindChoice): Question<number, KindChoice> {
  const choices = kinds.map((kind) => ({ value: kind, label: kind.label, description: kind.description }));
  return createChoiceQuestion(look, { label: KIND, help: ['This sets your starter pages and theme choices.'], choices, chosen });
}

/** Asks whether AI companies can train on the site. */
function createAiQuestion(look: Look, chosen?: AiPosture): Question<number, AiPosture> {
  return createChoiceQuestion(look, { label: AI_CRAWLERS, help: [AI_HELP], choices: AI_CHOICES, chosen });
}

/** Asks for the theme, beside a sample of the marked one. */
function createThemeQuestion(
  look: Look,
  { siteName, themes, chosen }: { readonly siteName: string; readonly themes: readonly ThemeChoice[]; readonly chosen?: ThemeChoice },
): Question<number, ThemeChoice> {
  return createChoiceQuestion(look, {
    label: THEME,
    help: ['See every theme at https://cairn.pub/themes'],
    choices: themes.map((theme) => ({ value: theme, label: theme.name, description: theme.description })),
    chosen,
    sampleFor: (theme) => ({ siteName, theme, chosen: {} }),
  });
}

/** Asks for one of the theme's options. The sample shows the options already chosen, and may hold this one's answer. */
function createOptionQuestion(look: Look, { key, label, values }: ThemeOption, sample: Sample): Question<number, string> {
  return createChoiceQuestion(look, {
    label,
    choices: values,
    chosen: sample.chosen[key],
    sampleFor: (value) => ({ ...sample, chosen: { ...sample.chosen, [key]: value } }),
  });
}

/** Asks for the site's name. */
function createNameQuestion(look: Look, name = ''): Question<TextState, string> {
  return createTextQuestion(look, {
    label: NAME,
    value: name,
    refuse: refuseSiteName,
  });
}

/** Says why the text can't be a site's name, or gives nothing when it can. */
export function refuseSiteName(answer: string): string | undefined {
  return answer === '' ? 'Enter a site name.' : undefined;
}

/** A text field, and why the last answer in it was refused. */
export interface TextState {
  readonly field: TextField;
  readonly refusal?: string;
}

/** Makes a question with a text field, which asks again while `refuse` gives a reason. The answer has no spaces around it. */
export function createTextQuestion(
  look: Look,
  {
    value,
    refusal: initialRefusal,
    refuse,
    ...words
  }: Pick<Question<TextState, string>, 'label' | 'help'> & {
    /** What the field holds at first. */
    readonly value: string;
    /** Why that value was refused already. */
    readonly refusal?: string;
    refuse(answer: string): string | undefined;
  },
): Question<TextState, string> {
  return {
    ...words,
    initial: { field: { value, cursor: value.length }, refusal: initialRefusal },
    hasGap: false,
    drawInput({ field, refusal }, { columns }) {
      const lead = drawPointer(look);
      const input = { lead, ...drawTextField(field, columns - measureText(lead)) };
      if (refusal === undefined) return [input];
      const row = { lead: `${MARGIN}${look.paint('failing', look.marks.failing)} `, text: refusal };
      return [input, BLANK, ...drawCallout('failing', [row], look)];
    },
    keys: [],
    update({ field }, key) {
      if (!isKey(key, 'enter')) return { state: { field: updateTextField(field, key) } };
      const answer = field.value.trim();
      const refusal = refuse(answer);
      return refusal === undefined ? { state: { field }, answer } : { state: { field, refusal } };
    },
    describe: (answer) => answer,
  };
}

/** Makes a question whose answer is one of a list of choices. */
export function createChoiceQuestion<Value>(
  look: Look,
  {
    choices,
    chosen,
    sampleFor,
    ...words
  }: Pick<Question<number, Value>, 'label' | 'title' | 'help'> & {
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
    drawInput(marked, room) {
      const sample = sampleFor?.(choices[marked].value);
      return sample
        ? drawSampledChoices({ choices, marked, sample }, room, look)
        : drawChoices(choices, marked, room, look);
    },
    keys: [`${look.marks.upDown} choose`],
    update: (marked, key) =>
      isKey(key, 'enter') ? { state: marked, answer: choices[marked].value } : { state: moveMark(marked, choices.length, key) },
    describe: (answer) => choices.find(({ value }) => value === answer)?.label ?? '',
  };
}
