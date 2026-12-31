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
import { CairnError } from '../../dist/diagnostics/error.js';
import { describeFailure } from '../../dist/cli/setup/failures.js';
import { leftInPlace, listFinished } from '../../dist/cli/setup/left.js';
import { deriveNames } from '../../dist/cli/setup/names.js';
import { createScrubber } from '../../dist/cli/setup/scrub.js';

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

/** What the run file of the sample site holds once GitHub is set up. Every value is made up. */
const RUN = {
  answers: {
    siteName: 'Field Notes',
    kind: 'blog',
    theme: 'survey',
    themeOptions: {},
    aiPosture: /** @type {const} */ ('decline'),
    address: 'www.example.com',
    email: 'sam@example.com',
  },
  cloudflare: { databaseId: '00000000-0000-0000-0000-000000000000' },
  github: { appSlug: deriveNames('Field Notes').app, installationId: 1, ownerLogin: 'example', repositoryName: 'field-notes' },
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
  listLeft: () => leftInPlace(RUN, { keyFileExists: true, signedIn: true }),
};

const SIGN_IN_LINK = 'https://www.example.com/admin/auth/confirm?token=sample-token-sample-token-sample-token-0000';

/** What the finished screen shows. @param {readonly import('../../dist/cli/setup/run-file.js').AttentionId[]} [attention] */
const makeLive = (attention) => ({
  siteName: PROGRESS.siteName,
  address: 'https://www.example.com',
  signInLink: SIGN_IN_LINK,
  ...listFinished(
    { ...RUN, deployToken: { id: 'sample', stored: true }, attention },
    { signInLink: SIGN_IN_LINK, workflowLink: 'https://github.com/example/field-notes/actions/runs/81', hasSignIn: true },
  ),
  elapsed: 456_000,
});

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

/** The address of setup's own page, with a made-up key. */
const LOCAL_PAGE = 'http://127.0.0.1:49152/?key=sample-key-sample-key-sample-key-0000000000';
/** What the step that creates the app waits for. */
const APPROVAL = {
  sentence: `Waiting for you in the browser. If no page opened, go to ${LOCAL_PAGE}.`,
  link: LOCAL_PAGE,
};

/** A list of steps short enough that a 60-column window of 54 rows shows a whole failure. */
const FAILING = { ...PROGRESS, steps: PROGRESS.steps.filter(({ id }) => ['services', 'app', 'deploy', 'finish'].includes(id)) };

/** A run whose first deploy fails. */
async function runToFailure(steps, report, signal) {
  await reportTo(steps, 'deploy', report, signal);
  await setTimeout(300, undefined, { signal });
  report({
    kind: 'step_failed',
    step: 'deploy',
    failure: describeFailure(new CairnError('setup.step-failed', { message: 'npm error code ETIMEDOUT' }), {
      run: RUN,
      keyFileExists: true,
      signedIn: true,
      scrubber: createScrubber(),
    }),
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
  app: deriveNames('Field Notes 2').app,
  folder: '~/field-notes-2',
};

/** What stands in for Cloudflare on the account screens. An address that starts with `www.` is in use. */
const CLOUDFLARE = {
  accounts: [
    { id: '1', name: 'Example Studio' },
    { id: '2', name: 'Sam Lee' },
  ],
  domains: ['example.com', 'example.net', 'field-notes.example', 'harbor-club.example', 'north-trail.example'],
};

/**
 * Makes a stand-in for the sign-in that ends each code in turn, and repeats the last ending. A code expires, or the
 * sign-in passes, or it grants too little because a switch on Cloudflare's page was off.
 *
 * @param {readonly { ends: 'expired' | 'signed-in' | 'switch-off', after: number }[]} codes - each `after` is in milliseconds
 */
function makeSignIn(codes) {
  let started = 0;
  const getCode = () => codes[Math.min(started, codes.length) - 1];
  return {
    async start(signal) {
      started += 1;
      const { ends, after } = getCode();
      await setTimeout(500, undefined, { signal });
      return {
        link: 'https://dash.cloudflare.com/oauth2/device',
        code: 'WDJB-MJHT',
        deadline: new Date(Date.now() + (ends === 'expired' ? after : 600_000)),
        outcome: setTimeout(after, ends === 'expired' ? 'expired' : 'signed-in', { signal }),
      };
    },
    check: (signal) => setTimeout(1000, getCode().ends === 'switch-off' ? undefined : { id: 'sample' }, { signal }),
  };
}

/** Makes a sample of the sign-in from the codes its stand-in gives. @param {Parameters<typeof makeSignIn>[0]} codes */
const signInOf = (...codes) => (terminal, { showSignIn }) => showSignIn(terminal, makeSignIn(codes));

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
  finished: (terminal, { showFinished }) => showFinished(terminal, makeLive()),
  'finished-attention': (terminal, { showFinished }) => showFinished(terminal, makeLive(['workflow-failed', 'sign-out-failed'])),
  progress: progressOf(PROGRESS, stayOn('deploy')),
  'progress-done': progressOf(PROGRESS, (steps, report, signal) => reportTo(steps, undefined, report, signal)),
  'progress-failed': progressOf(FAILING, runToFailure),
  'progress-building': progressOf(PROGRESS, stayOn('build')),
  'progress-waiting': progressOf(PROGRESS, stayOn('app', { ...APPROVAL, minutes: 60 })),
  'progress-countdown': progressOf(PROGRESS, stayOn('app', { ...APPROVAL, minutes: 5 })),
  // The sentence is long enough that an 80-column window of 24 rows leaves out steps above and below.
  'progress-waiting-long': progressOf(
    PROGRESS,
    stayOn('install', {
      minutes: 5,
      link: LOCAL_PAGE,
      sentence:
        `Waiting for you to install the app on field-notes only. On GitHub's page, choose Only select repositories, and then field-notes. Come back to this window when the app is installed, and setup goes on by itself. GitHub may ask you to sign in first, or to enter a code. If no page opened, or you closed it, go to ${LOCAL_PAGE}.`,
    }),
  ),
  questions: (terminal, screens) => showSiteAfter(terminal, screens, ['\r']),
  resume: (terminal, { showResume }) => showResume(terminal, { ...PROGRESS, finished: 4 }),
  review: showSampleReview,
  'sign-in': signInOf({ ends: 'expired', after: 15_000 }, { ends: 'switch-off', after: 5000 }, { ends: 'signed-in', after: 5000 }),
  'sign-in-waiting': signInOf({ ends: 'signed-in', after: 600_000 }),
  'sign-in-expired': signInOf({ ends: 'expired', after: 0 }),
  'sign-in-switch-off': signInOf({ ends: 'switch-off', after: 0 }),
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
