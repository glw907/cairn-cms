// cairn-cms: the page setup opens with. It says the whole plan and what the plan needs before it asks for
// anything, so a person who is missing an account or a domain can stop here with nothing made.
import type { Look } from './look.js';
import { drawStage, LABEL_WIDTH, STAGE_NAMES, type StageName } from './rows.js';
import { BLANK, MARGIN, type Row } from './text.js';

/** What the person or setup does in each stage. */
const STAGE_WORK: Readonly<Record<StageName, string>> = {
  Site: 'Name the site and choose its look.',
  Accounts: 'Approve access to GitHub and Cloudflare in your browser.',
  Review: 'Check every setting.',
  Build: 'Create the site and run the first deploy.',
};

const NEEDS = [
  'A personal GitHub account.',
  'A Cloudflare account with the Workers Paid plan.',
  'A domain that is active on Cloudflare.',
];

/** Draws the Welcome page, without its keys. */
export function drawWelcome(columns: number, look: Look): Row[] {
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
  ];
}
