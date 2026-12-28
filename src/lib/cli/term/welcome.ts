// cairn-cms: the page setup opens with. It says the whole plan and what the plan needs before it asks for
// anything, so a person who is missing an account or a domain can stop here with nothing made.
import type { Look } from './look.js';
import { drawCallout, drawStage, LABEL_WIDTH, STAGE_NAMES, type StageName } from './rows.js';
import { BLANK, MARGIN, type Row } from './text.js';

/** What the person or setup does in each stage. */
const STAGE_WORK: Readonly<Record<StageName, string>> = {
  Site: 'Name the site and choose its look.',
  Accounts: 'Sign in to Cloudflare and choose a domain.',
  Review: 'Check every setting.',
  Build: 'Approve three GitHub pages. Setup creates the site and runs the first deploy.',
};

const NEEDS = [
  'A personal GitHub account.',
  'A Cloudflare account with the Workers Paid plan.',
  'A domain that is active on Cloudflare.',
];

/** What an earlier version of cairn left on the computer. */
export interface OldRecords {
  readonly count: number;
  readonly folder: string;
  /** Deletes the records. It's called once, when Enter leaves the page, and a rejection rejects the stage. */
  remove(): Promise<void>;
}

/** Draws the Welcome page, without its keys. A notice about old records comes last, since Enter below it deletes them. */
export function drawWelcome(columns: number, look: Look, oldRecords?: OldRecords): Row[] {
  const { marks, paint } = look;
  return [
    ...drawStage({ title: 'Set up a new site', columns }, look),
    { lead: MARGIN, text: 'Setup has four stages:' },
    BLANK,
    ...STAGE_NAMES.map((name, index) => {
      const number = `${index + 1}.`;
      return {
        lead: `${MARGIN}${paint('accent', number)} ${paint('strong', name.padEnd(LABEL_WIDTH - number.length - 1))}`,
        text: STAGE_WORK[name],
      };
    }),
    BLANK,
    { lead: MARGIN, text: 'Have these ready:' },
    BLANK,
    ...NEEDS.map((need) => ({ lead: `${MARGIN}${paint('accent', marks.bullet)} `, text: need })),
    ...(oldRecords ? [BLANK, ...drawCallout('unknown', [{ lead: MARGIN, text: writeNotice(oldRecords) }], look)] : []),
  ];
}

function writeNotice({ count, folder }: OldRecords): string {
  const found = count === 1 ? '1 record' : `${count} records`;
  const fate = count === 1 ? 'It holds secrets. Setup deletes it' : 'They hold secrets. Setup deletes them';
  return `Setup found ${found} from an earlier version of cairn in ${folder}. ${fate} when you continue.`;
}
