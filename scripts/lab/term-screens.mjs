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

const PROGRESS = {
  siteName: 'Field Notes',
  steps: [
    { id: 'files', label: 'Write the site files' },
    { id: 'services', label: 'Set up the database, storage bucket, and email' },
    { id: 'commit', label: 'Commit the site' },
    { id: 'app', label: 'Create the GitHub App' },
    { id: 'push', label: 'Push the site to GitHub' },
    { id: 'deploy', label: 'Run the first deploy', detail: 'The first deploy takes a few minutes.' },
    { id: 'address', label: 'Connect your address' },
    { id: 'sign-in', label: 'Sign in to the admin' },
  ],
  stopLine: 'Run `npx cairn new` in this folder to continue.',
};

/** A list of steps long enough to fold in the shortest window. */
const TWELVE = {
  ...PROGRESS,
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
};

/** Reports the steps before the named one, one each 150 ms, and then starts it. Without a name it reports every step. */
async function reportTo(steps, last, report, signal) {
  for (const { id } of steps) {
    report({ kind: 'step_started', step: id });
    if (id === last) return;
    await setTimeout(150, undefined, { signal });
    report({ kind: 'step_done', step: id });
  }
}

/** Makes a run that stays on one step until Ctrl+C. With a sentence, the step waits for the person. */
const runTo = ({ steps }, step, sentence) => async (report, signal) => {
  await reportTo(steps, step, report, signal);
  if (sentence) report({ kind: 'waiting', step, sentence });
  await setTimeout(3_600_000, undefined, { signal });
};

/** A list of steps short enough that an 80-column window of 24 rows shows a whole failure. */
const FAILING = { ...PROGRESS, steps: PROGRESS.steps.filter(({ id }) => id !== 'commit' && id !== 'app') };

/** A run whose first deploy fails. */
async function runToFailure(report, signal) {
  await reportTo(FAILING.steps, 'deploy', report, signal);
  await setTimeout(300, undefined, { signal });
  report({
    kind: 'step_failed',
    step: 'deploy',
    failure: {
      happened: "Cloudflare couldn't build the site. The build stopped while it installed the packages.",
      did: 'Setup created the services and pushed the site to GitHub.',
      left: 'The repository example/field-notes, the database, and the storage bucket.',
      do: 'Run `npx cairn new` again. Setup resumes at the first deploy.',
      detail: 'npm error code ETIMEDOUT',
    },
  });
}

/** The names setup would use for the sample site. They end in 2, as they do when the plain name is taken. */
const ACCOUNTS = [
  { label: 'Domain', value: 'example.com' },
  { label: 'Address', value: 'field-notes-2.example.com' },
  { label: 'Sign-in email', value: 'sam@example.com' },
  { label: 'Repository', value: 'example/field-notes-2' },
  { label: 'Worker', value: 'field-notes-2' },
  { label: 'Database', value: 'field-notes-2-auth' },
  { label: 'Bucket', value: 'field-notes-2-media' },
  { label: 'GitHub App', value: 'field-notes-2-cairn' },
  { label: 'Folder', value: '~/field-notes-2' },
];

/** The tenth account row, which only some sites need. */
const DEPLOY_TOKEN = { label: 'Deploy token', value: 'All Workers and databases in this account' };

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
 */
async function showSiteAfter(terminal, { showSite }, inputs) {
  const { readKindChoices } = await import('../../dist/cli/setup/index.js');
  const asked = showSite(terminal, { kinds: await readKindChoices() });
  for (const typed of inputs) {
    process.stdin.emit('data', typed);
    await setImmediate();
  }
  return asked;
}

/**
 * Shows Review with these account rows.
 *
 * @param {Terminal} terminal
 * @param {Screens} screens
 * @param {readonly { label: string, value: string }[]} accounts
 */
async function showReviewWith(terminal, { showReview }, accounts) {
  const { readKindChoices } = await import('../../dist/cli/setup/index.js');
  const answers = {
    name: PROGRESS.siteName,
    kind: 'blog',
    theme: 'survey',
    themeOptions: { 'map-detail': 'survey-sheet', ink: 'water-blue' },
    aiPosture: 'decline',
  };
  return showReview(terminal, { kinds: await readKindChoices(), answers, accounts });
}

/**
 * Each sample by name, as a function that runs it on an open terminal with the built screens.
 *
 * @type {Record<string, (terminal: Terminal, screens: Screens) => Promise<{ kind: string, code?: number }>>}
 */
const SAMPLES = {
  draw: (terminal) => terminal.show(drawSample),
  progress: (terminal, { showProgress }) => showProgress(terminal, { ...PROGRESS, run: runTo(PROGRESS, 'deploy') }),
  'progress-done': (terminal, { showProgress }) => {
    const run = (report, signal) => reportTo(PROGRESS.steps, undefined, report, signal);
    return showProgress(terminal, { ...PROGRESS, run });
  },
  'progress-failed': (terminal, { showProgress }) => showProgress(terminal, { ...FAILING, run: runToFailure }),
  'progress-twelve': (terminal, { showProgress }) => showProgress(terminal, { ...TWELVE, run: runTo(TWELVE, 'build') }),
  'progress-twelve-waiting': (terminal, { showProgress }) => {
    // Long enough that the list folds at 80 columns too.
    const sentence =
      'Waiting for you in the browser. Approve the deploy on the page that Cloudflare opened there, and then come back to this window. If no page opened, or you closed it, open this link: http://127.0.0.1:49152/github';
    return showProgress(terminal, { ...TWELVE, run: runTo(TWELVE, 'deploy', sentence) });
  },
  'progress-waiting': (terminal, { showProgress }) => {
    const sentence =
      'Approve the page GitHub opened in your browser. If the page closed, open this link: https://github.com/settings/apps/new?state=k3f9';
    return showProgress(terminal, { ...PROGRESS, run: runTo(PROGRESS, 'app', sentence) });
  },
  questions: (terminal, screens) => showSiteAfter(terminal, screens, ['\r']),
  review: (terminal, screens) => showReviewWith(terminal, screens, ACCOUNTS),
  'review-ten': (terminal, screens) => showReviewWith(terminal, screens, [...ACCOUNTS, DEPLOY_TOKEN]),
  // The site's name, and the first kind, which has a list of themes.
  theme: (terminal, screens) => showSiteAfter(terminal, screens, ['\r', PROGRESS.siteName, '\r', '\r']),
  welcome: (terminal, screens) => showSiteAfter(terminal, screens, []),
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
  if (bare) await setTimeout(3_600_000);
  else if (result.kind !== 'stopped' && name !== 'draw') await terminal.show(holdSample);
  if (result.kind === 'stopped') process.exitCode = result.code;
}

await main();
