// cairn-cms: setup's first screen. It says the whole plan and what the plan needs before it asks for
// anything, so a person who is missing an account or a domain can stop here with nothing made.
import type { Look } from './look.js';
import type { Result, Terminal } from './terminal.js';
import type { Row } from './text.js';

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

const MARGIN = '  ';

/** Shows the Welcome screen until the person presses Enter or stops. */
export function showWelcome(terminal: Terminal): Promise<Result<undefined>> {
  return terminal.show<{ readonly isDone: boolean }, undefined>({
    initial: { isDone: false },
    render: ({ isDone }) => [...drawPlan(terminal.look), ...(isDone ? [] : drawKeys(terminal.look))],
    update: (state, key) =>
      key.kind === 'key' && key.name === 'enter' ? { state: { isDone: true }, answer: undefined } : { state },
  });
}

function drawPlan({ paint }: Look): Row[] {
  return [
    { text: '' },
    { lead: MARGIN, text: paint('title', 'Set up a new cairn site') },
    { text: '' },
    { lead: MARGIN, text: 'Setup has four stages.' },
    { text: '' },
    ...STAGES.map(({ name, does }, index) => ({
      lead: `${MARGIN}${paint('accent', String(index + 1))}  ${paint('title', name.padEnd(NAME_WIDTH))}`,
      text: does,
    })),
    { text: '' },
    { lead: MARGIN, text: paint('title', 'Have these ready') },
    ...NEEDS.map((need) => ({ lead: MARGIN, text: need })),
  ];
}

/** The keys that work here. The drawing left in the scrollback has none, since they no longer do anything. */
function drawKeys({ marks, paint }: Look): Row[] {
  return [{ text: '' }, { lead: MARGIN, text: paint('muted', `Enter continue ${marks.sep} Ctrl+C stop`) }];
}
