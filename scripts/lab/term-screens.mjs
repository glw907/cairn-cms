// cairn-cms: runs one of setup's terminal screens on sample data, so a person or a capture tool can see
// it in a real terminal before `cairn new` ships. It creates nothing and calls no service. The engine
// must be built (`npm run package`).
//
//   node scripts/lab/term-screens.mjs --list
//   node scripts/lab/term-screens.mjs <name> [--query] [--ground dark|light|mid] [--bare]
//
// `--query` asks the terminal for its background color, as setup does. `--ground` draws as if it had
// answered with that ground. Without either, only the environment names the ground. `--bare` shows only what
// setup draws, and holds a sample's last drawing until the window closes.

import { setImmediate, setTimeout } from 'node:timers/promises';
import { parseArgs } from 'node:util';

/** @typedef {import('../../dist/cli/term/index.js').Terminal} Terminal */
/** @typedef {typeof import('../../dist/cli/term/index.js')} Screens */

/** A sample that ends at Enter, with one line wide enough to wrap when an 80-column window narrows. */
const drawSample = {
  initial: undefined,
  render: () => [
    { text: '' },
    { lead: '  ', text: 'This sample redraws in place when the window changes size.' },
    { lead: '  ', text: 'Make the window narrower, and this line of 78 cells wraps under its first word' },
    { lead: '  ', text: 'Enter continue   Ctrl+C stop' },
  ],
  update: (state, key) => (key.kind === 'key' && key.name === 'enter' ? { state, answer: undefined } : { state }),
};

/** What setup left behind, as the stopped and finished screens list it. */
const LEFT = {
  stopped: [
    "The app's key is in .cairn/app-key.json. Setup needs it to continue. To abandon this site, delete the file and the app.",
    'This computer is still signed in to Cloudflare. To sign out, run `npx cf auth delete cairn-setup`.',
  ],
  finished: [
    '**Deploy token** cairn-field-notes. It is stored in GitHub as the secret CLOUDFLARE_API_TOKEN. It can change every Worker and database in this Cloudflare account. To revoke it, delete it under API tokens in the Cloudflare account.',
    '**GitHub App** field-notes-cairn, installed on example/field-notes. The site saves your edits through it. To remove it, go to github.com/settings/apps/field-notes-cairn.',
    "Setup deleted the app's key file and signed out of Cloudflare. The site keeps its own copy of the key.",
  ],
};

const PROGRESS = {
  siteName: 'Field Notes',
  steps: [
    { id: 'services', label: 'Create the database, storage bucket, and email' },
    { id: 'app', label: 'Create the repository and the GitHub App' },
    { id: 'install', label: 'Install the app on the repository' },
    { id: 'files', label: 'Write the site files' },
    { id: 'build', label: 'Build the site', detail: 'Installing packages' },
    { id: 'tables', label: 'Set up the database tables' },
    { id: 'deploy', label: 'Deploy the site' },
    { id: 'address', label: 'Connect your address' },
    { id: 'token', label: 'Store the deploy token in GitHub' },
    { id: 'push', label: 'Push the site to GitHub' },
    { id: 'sign-in', label: 'Create your sign-in' },
    { id: 'finish', label: 'Finish' },
  ],
  stopLine: 'Run `npx cairn new` in this folder to continue.',
  listLeft: () => LEFT.stopped,
};

/** What the finished screen shows. */
const LIVE = {
  siteName: PROGRESS.siteName,
  address: 'https://www.example.com',
  signInLink: 'https://www.example.com/admin/auth/confirm?token=k3f9Qm2vX7pLr8sWdN4tYb6hJc1gZaEu5oKiRf0wTxM',
  left: LEFT.finished,
  attention: [],
  elapsed: 456_000,
};

/** The lines that need attention after a run that finished with trouble. */
const ATTENTION = [
  "GitHub's first deploy failed. The site is live from this computer's deploy. See https://github.com/example/field-notes/actions/runs/81.",
  "Setup couldn't sign out of Cloudflare. Run `npx cf auth delete cairn-setup`.",
];

/** Reports the steps before the named one, one each 150 ms, and then starts it. Without a name it reports every step. */
async function reportTo(steps, last, report, signal) {
  for (const { id } of steps) {
    report({ kind: 'step_started', step: id });
    if (id === last) return;
    await setTimeout(150, undefined, { signal });
    report({ kind: 'step_done', step: id });
  }
}

/** Makes a sample of Progress from a list of steps and a run that gets those steps. */
const progressOf = (list, run) => (terminal, { showProgress }) =>
  showProgress(terminal, { ...list, run: (report, signal) => run(list.steps, report, signal) });

/** Makes a run that stays on one step until Ctrl+C. With a wait, the step waits for the person, for `minutes` at most. */
const stayOn = (step, wait) => async (steps, report, signal) => {
  await reportTo(steps, step, report, signal);
  if (wait) report({ kind: 'waiting', step, ...wait, until: new Date(Date.now() + wait.minutes * 60_000) });
  await setTimeout(3_600_000, undefined, { signal });
};

/** What the step that creates the app waits for. */
const APPROVAL = {
  sentence: 'Waiting for you in the browser. If no page opened, go to http://127.0.0.1:49152/app.',
  link: 'http://127.0.0.1:49152/app',
};

/** A list of steps short enough that an 80-column window of 24 rows shows a whole failure. */
const FAILING = { ...PROGRESS, steps: PROGRESS.steps.filter(({ id }) => ['services', 'app', 'files', 'deploy', 'push', 'finish'].includes(id)) };

/** A run whose first deploy fails. */
async function runToFailure(steps, report, signal) {
  await reportTo(steps, 'deploy', report, signal);
  await setTimeout(300, undefined, { signal });
  report({
    kind: 'step_failed',
    step: 'deploy',
    failure: {
      happened: "Cloudflare couldn't build the site. The build stopped while it installed the packages.",
      did: 'Setup created the services and wrote the site files.',
      left: 'The repository example/field-notes, the database, and the storage bucket.',
      do: 'Run `npx cairn new` again. Setup resumes at the deploy.',
      detail: 'npm error code ETIMEDOUT',
    },
  });
}

/** The names setup would use for the sample site. They end in 2, as they do when the plain name is taken. */
const ACCOUNTS = {
  domain: 'example.com',
  address: 'field-notes-2.example.com',
  email: 'sam@example.com',
  repository: 'example/field-notes-2',
  worker: 'field-notes-2',
  database: 'field-notes-2-auth',
  bucket: 'field-notes-2-media',
  app: 'field-notes-2-cairn',
  folder: '~/field-notes-2',
};

/**
 * What stands in for Cloudflare on the account screens. The first code expires after 15 seconds, the second sign-in
 * grants too little, and the third passes. An address that starts with `www.` is in use.
 */
const CLOUDFLARE = {
  accounts: [
    { id: '1', name: 'Example Studio' },
    { id: '2', name: 'Sam Lee' },
  ],
  domains: ['example.com', 'example.net', 'field-notes.example', 'harbor-club.example', 'north-trail.example'],
  makeSignIn() {
    let codes = 0;
    return {
      async start(signal) {
        codes += 1;
        const life = codes === 1 ? 15_000 : 600_000;
        await setTimeout(500, undefined, { signal });
        return {
          link: 'https://dash.cloudflare.com/oauth2/device',
          code: 'WDJB-MJHT',
          deadline: new Date(Date.now() + life),
          outcome: codes === 1 ? setTimeout(life, 'expired', { signal }) : setTimeout(5000, 'signed-in', { signal }),
        };
      },
      check: (signal) => setTimeout(1000, codes > 2 ? { id: 'sample' } : undefined, { signal }),
    };
  },
};

/** Keeps the window open after a sample that ends on its own, until Enter. */
const holdSample = {
  ...drawSample,
  render: () => [{ text: '' }, { lead: '  ', text: 'The sample is over. Press Enter to close it.' }],
};

/**
 * Runs Welcome and the site questions, and passes the first ones as if the person had typed each input.
 *
 * @param {Terminal} terminal
 * @param {Screens} screens
 * @param {readonly string[]} inputs
 * @param {{ count: number, folder: string, remove: () => Promise<void> }} [oldRecords]
 */
async function showSiteAfter(terminal, { showSite }, inputs, oldRecords) {
  const { readKindChoices } = await import('../../dist/cli/setup/index.js');
  const asked = showSite(terminal, { kinds: await readKindChoices(), oldRecords });
  for (const typed of inputs) {
    process.stdin.emit('data', typed);
    await setImmediate();
  }
  return asked;
}

/**
 * Shows Review of the sample site.
 *
 * @param {Terminal} terminal
 * @param {Screens} screens
 */
async function showSampleReview(terminal, { showReview }) {
  const { readKindChoices } = await import('../../dist/cli/setup/index.js');
  const answers = {
    name: PROGRESS.siteName,
    kind: 'blog',
    theme: 'survey',
    themeOptions: { 'map-detail': 'survey-sheet', ink: 'water-blue' },
    aiPosture: 'decline',
  };
  return showReview(terminal, { kinds: await readKindChoices(), answers, accounts: ACCOUNTS });
}

/**
 * Asks for the account, when there are several, and for the domain and the address.
 *
 * @param {Terminal} terminal
 * @param {Screens} screens
 * @param {{ id: string, name: string }[]} accounts
 */
function showSampleChoose(terminal, { showChoose }, accounts) {
  return showChoose(terminal, {
    accounts,
    listDomains: async () => CLOUDFLARE.domains,
    checkAddress: ({ address }, signal) => setTimeout(500, address.startsWith('www.') ? 'in-use' : 'free', { signal }),
  });
}

/**
 * Each sample by name, as a function that runs it on an open terminal with the built screens.
 *
 * @type {Record<string, (terminal: Terminal, screens: Screens) => Promise<{ kind: string, code?: number }>>}
 */
const SAMPLES = {
  account: (terminal, screens) => showSampleChoose(terminal, screens, CLOUDFLARE.accounts),
  domain: (terminal, screens) => showSampleChoose(terminal, screens, CLOUDFLARE.accounts.slice(0, 1)),
  draw: (terminal) => terminal.show(drawSample),
  finished: (terminal, { showFinished }) => showFinished(terminal, LIVE),
  'finished-attention': (terminal, { showFinished }) => showFinished(terminal, { ...LIVE, attention: ATTENTION }),
  progress: progressOf(PROGRESS, stayOn('deploy')),
  'progress-done': progressOf(PROGRESS, (steps, report, signal) => reportTo(steps, undefined, report, signal)),
  'progress-failed': progressOf(FAILING, runToFailure),
  'progress-building': progressOf(PROGRESS, stayOn('build')),
  'progress-waiting': progressOf(PROGRESS, stayOn('app', { ...APPROVAL, minutes: 60 })),
  'progress-countdown': progressOf(PROGRESS, stayOn('app', { ...APPROVAL, minutes: 5 })),
  // The sentence is long enough that an 80-column window of 24 rows leaves out steps above and below.
  'progress-waiting-long': progressOf(
    PROGRESS,
    stayOn('deploy', {
      minutes: 5,
      sentence:
        'Waiting for you in the browser. Approve the deploy on the page that Cloudflare opened there, and then come back to this window. Setup goes on by itself once the page says that the deploy is approved. The page may ask you to sign in to Cloudflare first. If no page opened, or you closed it, open this link: http://127.0.0.1:49152/github',
    }),
  ),
  questions: (terminal, screens) => showSiteAfter(terminal, screens, ['\r']),
  resume: (terminal, { showResume }) => showResume(terminal, { ...PROGRESS, finished: 4 }),
  review: showSampleReview,
  'sign-in': (terminal, { showSignIn }) => showSignIn(terminal, CLOUDFLARE.makeSignIn()),
  // The site's name, and the first kind, which has a list of themes.
  theme: (terminal, screens) => showSiteAfter(terminal, screens, ['\r', PROGRESS.siteName, '\r', '\r']),
  welcome: (terminal, screens) => showSiteAfter(terminal, screens, []),
  'welcome-records': (terminal, screens) => showSiteAfter(terminal, screens, [], { count: 2, folder: '~/.config/cairn/sites', remove: async () => {} }),
};

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { list: { type: 'boolean' }, query: { type: 'boolean', default: false }, ground: { type: 'string' }, bare: { type: 'boolean' } },
  });
  const { query, ground, bare } = values;
  const [name] = positionals;
  if (values.list) {
    console.log(Object.keys(SAMPLES).join('\n'));
    return;
  }
  if (name === undefined || !Object.hasOwn(SAMPLES, name)) {
    console.error(`Name one sample: ${Object.keys(SAMPLES).join(', ')}.`);
    process.exitCode = 2;
    return;
  }
  if (ground !== undefined && ground !== 'dark' && ground !== 'light' && ground !== 'mid') {
    console.error('Name one ground: dark, light, or mid.');
    process.exitCode = 2;
    return;
  }
  const screens = await import('../../dist/cli/term/index.js');
  const terminal = await screens.openTerminal(
    { input: process.stdin, output: process.stdout, env: process.env },
    { query, ground },
  );
  if (terminal === undefined) {
    console.error('This script needs a terminal that can move its cursor.');
    process.exitCode = 1;
    return;
  }
  if (!bare) console.log('Sample data. Nothing is created.');
  const result = await SAMPLES[name](terminal, screens);
  // The finished page about fills a window of 24 rows, and a line below it would push its title out of view.
  if (bare || name.startsWith('finished')) await setTimeout(3_600_000);
  else if (result.kind === 'stopped') process.exitCode = result.code;
  else if (name !== 'draw') await terminal.show(holdSample);
}

await main();
