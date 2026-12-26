// cairn-cms: captures setup's terminal screens in a real kitty window, on sample data. A person or a
// reviewer then looks at what a terminal paints, which a text capture can't show. It needs
// `kitty-headless-shot` on the PATH and a built engine (`npm run package`).
//
//   node scripts/lab/term-shots.mjs --list
//   node scripts/lab/term-shots.mjs <folder>
//
// Each capture is `<screen>-<columns>-<ground>-<look>.png`, with the terminal's own text beside it as
// `.ansi`. The ground is the window's background. The look says how the screens learned about it:
// `named` sets CAIRN_THEME, and `novar` sets nothing.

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
const START = 'sleep:2';

/**
 * Each sample of the runner with the steps that drive it through its screens. A `shot:` step names the
 * screen it captures.
 *
 * @type {readonly { sample: string, steps: readonly string[] }[]}
 */
const JOURNEYS = [
  { sample: 'welcome', steps: ['shot:welcome', 'key:enter', 'shot:welcome-done'] },
  {
    sample: 'questions',
    steps: [
      ...['shot:name', 'key:enter', 'shot:name-refused', 'type:Field Notes', 'key:enter', 'shot:kind'],
      ...['key:down', 'key:enter', 'shot:options-organization'],
    ],
  },
  {
    sample: 'theme',
    steps: [
      ...['shot:theme', 'key:down', 'key:enter', 'shot:options-map', 'key:enter', 'shot:options-ink'],
      ...['key:enter', 'shot:ai-crawlers'],
    ],
  },
  {
    sample: 'review',
    steps: [
      ...['shot:review', 'key:enter', 'shot:review-name', 'key:escape', 'sleep:1'],
      ...['key:down', 'key:down', 'key:enter', 'shot:review-theme'],
    ],
  },
  { sample: 'progress', steps: ['shot:progress', 'key:ctrl+c', 'shot:progress-stopped'] },
  { sample: 'progress-waiting', steps: ['shot:progress-waiting'] },
  { sample: 'progress-failed', steps: ['shot:progress-failed'] },
  { sample: 'progress-done', steps: ['shot:progress-done'] },
];

const ALL = JOURNEYS.map(({ sample }) => sample);
const MARKED = ['theme', 'progress'];

/**
 * The windows to capture. `env` holds what the screens read, on top of a terminal that says nothing.
 *
 * @type {readonly { look: string, ground: 'dark' | 'light', columns: number, env?: Record<string, string>, samples: readonly string[] }[]}
 */
const SETTINGS = [
  { look: 'named', ground: 'dark', columns: 80, env: { CAIRN_THEME: 'dark' }, samples: ALL },
  { look: 'named', ground: 'light', columns: 80, env: { CAIRN_THEME: 'light' }, samples: ALL },
  { look: 'novar', ground: 'dark', columns: 80, samples: ALL },
  { look: 'novar', ground: 'light', columns: 80, samples: ALL },
  { look: 'novar', ground: 'dark', columns: 60, samples: ALL },
  { look: 'novar', ground: 'dark', columns: 120, samples: ALL },
  { look: 'no-color', ground: 'dark', columns: 80, env: { NO_COLOR: '1' }, samples: MARKED },
  { look: 'ascii', ground: 'dark', columns: 80, env: { LC_ALL: 'C' }, samples: MARKED },
  { look: 'plain', ground: 'dark', columns: 80, env: { CAIRN_PLAIN: '1' }, samples: MARKED },
];

/** A window below the smallest size, where every screen is the same sentence. */
const TOO_SMALL = {
  sample: 'welcome',
  steps: ['shot:too-small'],
  ground: 'dark',
  columns: 50,
  env: {},
  look: 'novar',
};

/** @typedef {{ sample: string, steps: readonly string[], ground: string, columns: number, env: Record<string, string>, look: string }} Run */

/** Every run of the runner, each in a window of its own. @type {readonly Run[]} */
const RUNS = [
  ...SETTINGS.flatMap(({ look, ground, columns, env = {}, samples }) =>
    JOURNEYS.filter(({ sample }) => samples.includes(sample)).map(({ sample, steps }) => ({
      sample,
      steps,
      ground,
      columns,
      env,
      look,
    })),
  ),
  TOO_SMALL,
];

/** A run's steps, with each capture named for its window. @param {Run} run */
function nameSteps({ steps, columns, ground, look }) {
  return steps.map((step) => (step.startsWith('shot:') ? `${step}-${columns}-${ground}-${look}` : step));
}

/** The names of a run's captures. @param {Run} run */
function listCaptures(run) {
  return nameSteps(run).flatMap((step) => (step.startsWith('shot:') ? [step.slice('shot:'.length)] : []));
}

/** Captures one run into the folder. @param {Run} run @param {string} folder */
async function capture(run, folder) {
  // The tool writes logs beside its captures, so each window gets a folder of its own.
  const scratch = await mkdtemp(join(tmpdir(), 'term-shots-'));
  try {
    // Node runs outside the tool's container. These are the variables the screens read.
    const unset = ['CAIRN_THEME', 'COLORFGBG', 'CAIRN_PLAIN', 'NO_COLOR', 'NODE_DISABLE_COLORS', 'FORCE_COLOR', 'TMUX', 'CI', 'LC_ALL', 'LC_CTYPE'];
    const env = { LANG: 'en_US.UTF-8', ...run.env };
    const command = [
      'distrobox-host-exec env',
      ...unset.map((name) => `-u ${name}`),
      ...Object.entries(env).map(([name, value]) => `${name}=${value}`),
      `'${process.execPath}' '${RUNNER}' ${run.sample}`,
    ].join(' ');
    const window = ['-o', scratch, '-t', run.ground, '-s', `${run.columns}x24`, '-c', command];
    await promisify(execFile)('kitty-headless-shot', [...window, START, ...nameSteps(run)]);
    for (const name of listCaptures(run)) {
      for (const file of [`${name}.png`, `${name}.ansi`]) await copyFile(join(scratch, file), join(folder, file));
    }
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

async function main() {
  const [folder] = process.argv.slice(2);
  const captures = RUNS.flatMap(listCaptures);
  if (folder === '--list') {
    console.log(captures.join('\n'));
    return;
  }
  if (folder === undefined) {
    console.error('Name the folder for the captures, or --list.');
    process.exitCode = 2;
    return;
  }
  await mkdir(folder, { recursive: true });
  const others = (await readdir(folder)).filter((file) => file.endsWith('.png') && !captures.includes(file.slice(0, -4)));
  if (others.length > 0) {
    console.error(`The folder holds images this script doesn't make: ${others.join(', ')}. Remove them or name another folder.`);
    process.exitCode = 2;
    return;
  }

  const waiting = [...RUNS];
  const work = async () => {
    for (let run = waiting.shift(); run; run = waiting.shift()) {
      await capture(run, folder);
      console.log(listCaptures(run).join('\n'));
    }
  };
  await Promise.all(Array.from({ length: WINDOWS }, work));
}

await main();
