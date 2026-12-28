// cairn-cms: setup's first screen. It says the whole plan and what the plan needs before it asks for
// anything, so a person who is missing an account or a domain can stop here with nothing made.
import { isKey } from './keys.js';
import type { Look } from './look.js';
import { drawKeys } from './rows.js';
import type { Result, Terminal } from './terminal.js';
import { MARGIN, type Row } from './text.js';

const STAGES = [
  { name: 'Site', does: 'Name the site and choose its look.' },
  { name: 'Accounts', does: 'Approve access to GitHub and Cloudflare in your browser.' },
  { name: 'Review', does: 'Check every setting.' },
  { name: 'Build', does: 'Create the site and run the first deploy.' },
];

const NEEDS = [
  'A personal GitHub account.',
  'A Cloudflare account with the Workers Paid plan.',
  'A domain that is active on Cloudflare.',
];

/** The cells a stage's name takes, with the gap before what the stage does. */
const NAME_WIDTH = 12;

/** Shows the Welcome screen until the person presses Enter or stops. */
export function showWelcome({ look, show }: Terminal): Promise<Result<undefined>> {
  return show<{ readonly isDone: boolean }, undefined>({
    initial: { isDone: false },
    // What the screen leaves in the scrollback has no keys, since they no longer do anything.
    render: ({ isDone }) => (isDone ? drawPlan(look) : [...drawPlan(look), ...drawKeys(['Enter continue', 'Ctrl+C stop'], look)]),
    update: (state, key) => (isKey(key, 'enter') ? { state: { isDone: true }, answer: undefined } : { state }),
    stop: () => ({ isDone: true }),
  });
}

function drawPlan({ paint }: Look): Row[] {
  return [
    { text: '' },
    { lead: MARGIN, text: paint('heading', 'Set up a new cairn site') },
    { text: '' },
    { lead: MARGIN, text: 'Setup has four stages.' },
    { text: '' },
    ...STAGES.map(({ name, does }, index) => ({
      lead: `${MARGIN}${paint('accent', String(index + 1))}  ${paint('strong', name.padEnd(NAME_WIDTH))}`,
      text: does,
    })),
    { text: '' },
    { lead: MARGIN, text: paint('heading', 'Have these ready') },
    ...NEEDS.map((need) => ({ lead: MARGIN, text: need })),
  ];
}
