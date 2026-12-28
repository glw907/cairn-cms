// cairn-cms: setup's first screen. It says the whole plan and what the plan needs before it asks for
// anything, so a person who is missing an account or a domain can stop here with nothing made.
import { isKey } from './keys.js';
import type { Look } from './look.js';
import { drawKeys, drawStage, LABEL_WIDTH, STAGE_NAMES, type StageName } from './rows.js';
import type { Result, Terminal } from './terminal.js';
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

/** Shows the Welcome screen until the person presses Enter or stops. */
export function showWelcome({ look, show }: Terminal): Promise<Result<undefined>> {
  return show<{ readonly isDone: boolean }, undefined>({
    initial: { isDone: false },
    // What the screen leaves in the scrollback has no keys, since they no longer do anything.
    render: ({ isDone }, { columns }) => [...drawPlan(columns, look), ...(isDone ? [] : drawKeys(['Enter continue', 'Ctrl+C stop'], look))],
    update: (state, key) => (isKey(key, 'enter') ? { state: { isDone: true }, answer: undefined } : { state }),
    stop: () => ({ isDone: true }),
  });
}

function drawPlan(columns: number, look: Look): Row[] {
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
