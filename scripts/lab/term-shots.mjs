// cairn-cms: captures setup's terminal screens in a real kitty window, on sample data. A person or a
// reviewer then looks at what a terminal paints, which a text capture can't show. It needs
// `kitty-headless-shot` on the PATH and a built engine (`npm run package`).
//
//   node scripts/lab/term-shots.mjs --list
//   node scripts/lab/term-shots.mjs <folder>
//
// Each capture is `<state>-<look>.png`, with the terminal's own text beside it as `.ansi`. The state is what
// the screen shows. The look is the window, and how the screens learn about its colors.

import { execFile } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const RUNNER = fileURLToPath(new URL('./term-screens.mjs', import.meta.url));

/** How many windows are open at once. Each draws with the processor, not a graphics card. */
const WINDOWS = 4;
/** Gives Node time to start and draw the first screen. */
const START = 'sleep:3';

/** Goes from the name question to the next one. */
const NAMED = ['type:Field Notes', 'key:enter'];

/**
 * Each state as the sample of the runner that shows it, with the keys that lead to it.
 *
 * @type {Readonly<Record<string, readonly [sample: string, ...keys: string[]]>>}
 */
const STATES = {
  welcome: ['welcome'],
  records: ['welcome-records'],
  signin: ['sign-in-waiting'],
  expired: ['sign-in-expired'],
  switchoff: ['sign-in-switch-off', 'sleep:1'],
  account: ['account'],
  domain: ['domain'],
  address: ['domain', 'key:enter'],
  inuse: ['domain', 'key:enter', 'key:home', 'type:www.', 'key:enter', 'sleep:1'],
  name: ['questions', 'key:enter'],
  question: ['questions', ...NAMED],
  theme: ['theme'],
  onetheme: ['questions', ...NAMED, 'key:down', 'key:enter', 'key:enter'],
  options: ['theme', 'key:down', 'key:enter'],
  review: ['review'],
  editname: ['review', 'key:enter'],
  editemail: ['review', ...Array(6).fill('key:down'), 'key:enter'],
  building: ['progress-waiting'],
  countdown: ['progress-countdown'],
  twelve: ['progress-building'],
  waiting12: ['progress-waiting-long'],
  failed: ['progress-failed'],
  stopped: ['progress-building', 'key:ctrl+c'],
  done: ['progress-done'],
  finished: ['finished'],
  attention: ['finished-attention'],
  resumed: ['resume'],
  small: ['welcome'],
};

/** The width that shows the sentence about a window below the smallest size. */
const SMALL_COLUMNS = 50;
/** The endings, which print once and can be longer than a window of 24 rows. */
const ENDINGS = ['failed', 'stopped', 'finished', 'attention'];
/** The height that shows a whole ending, even at 60 columns. It is also the most the tool's screen has room for. */
const ENDING_ROWS = 54;

const ALL = Object.keys(STATES);
/** The states that show every color and mark at least once. */
const MARKED = ['welcome', 'question', 'theme', 'review', 'failed', 'finished'];
/** The states whose point is motion or a cursor, which plain output has none of. */
const MOVING = ['building', 'countdown', 'name'];

/**
 * @typedef {object} Look
 * @property {'dark' | 'light'} [ground] The window's background, dark unless it says otherwise.
 * @property {number} [columns] The window's width, 80 unless it says otherwise.
 * @property {string} [flags] What the runner is told about the ground.
 * @property {string} [env] What the screens read, on top of an environment that says nothing.
 * @property {readonly string[]} states
 */

/** The windows to capture. @type {Readonly<Record<string, Look>>} */
const LOOKS = {
  dark: { flags: '--query', states: ALL },
  light: { ground: 'light', flags: '--query', states: ALL },
  narrow: { columns: 60, flags: '--query', states: ALL.filter((state) => state !== 'small') },
  'no-color': { env: 'NO_COLOR=1', states: [...MARKED, 'name', 'building'] },
  plain: { env: 'CAIRN_PLAIN=1', states: ALL.filter((state) => !MOVING.includes(state)) },
  'narrow-plain': { columns: 60, env: 'CAIRN_PLAIN=1', states: [...MARKED, 'options', 'waiting12'] },
  unknown: { states: MARKED },
  mid: { flags: '--ground mid', states: MARKED },
};

/** Every capture, each in a window of its own. */
const CAPTURES = Object.entries(LOOKS).flatMap(([name, look]) =>
  look.states.map((state) => ({ name: `${state}-${name}`, state, look })),
);

/** The variables the screens read. A capture starts without any of them. */
const UNSET = ['CAIRN_THEME', 'COLORFGBG', 'CAIRN_PLAIN', 'NO_COLOR', 'NODE_DISABLE_COLORS', 'FORCE_COLOR', 'TMUX', 'CI', 'LC_ALL', 'LC_CTYPE'];

/** Makes one capture in the folder. @param {typeof CAPTURES[number]} capture @param {string} folder */
async function takeCapture({ name, state, look }, folder) {
  const { ground = 'dark', columns = 80, flags = '', env = '' } = look;
  const [sample, ...keys] = STATES[state];
  // The tool writes logs beside its captures, so each window gets a folder of its own.
  const scratch = await mkdtemp(join(tmpdir(), 'term-shots-'));
  try {
    // Node runs outside the tool's container.
    const command = [
      'distrobox-host-exec env',
      ...UNSET.map((variable) => `-u ${variable}`),
      `LANG=en_US.UTF-8 ${env} '${process.execPath}' '${RUNNER}' ${sample} --bare ${flags}`,
    ].join(' ');
    const size = `${state === 'small' ? SMALL_COLUMNS : columns}x${ENDINGS.includes(state) ? ENDING_ROWS : 24}`;
    const window = ['-o', scratch, '-t', ground, '-s', size, '-c', command];
    await promisify(execFile)('kitty-headless-shot', [...window, START, ...keys, `shot:${name}`]);
    for (const file of [`${name}.png`, `${name}.ansi`]) await copyFile(join(scratch, file), join(folder, file));
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

async function main() {
  const [folder] = process.argv.slice(2);
  const names = CAPTURES.map(({ name }) => name);
  if (folder === '--list') {
    console.log(names.join('\n'));
    return;
  }
  if (folder === undefined) {
    console.error('Name the folder for the captures, or --list.');
    process.exitCode = 2;
    return;
  }
  await mkdir(folder, { recursive: true });
  const others = (await readdir(folder)).filter((file) => file.endsWith('.png') && !names.includes(file.slice(0, -4)));
  if (others.length > 0) {
    console.error(`The folder holds images this script doesn't make: ${others.join(', ')}. Remove them or name another folder.`);
    process.exitCode = 2;
    return;
  }

  const waiting = [...CAPTURES];
  const work = async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      await takeCapture(next, folder);
      console.log(next.name);
    }
  };
  await Promise.all(Array.from({ length: WINDOWS }, work));
}

await main();
