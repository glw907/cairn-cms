// cairn-cms: runs one of setup's terminal screens on sample data, so a person or a capture tool can see
// it in a real terminal before `cairn new` ships. It creates nothing and calls no service. The engine
// must be built (`npm run package`).
//
//   node scripts/lab/term-screens.mjs --list
//   node scripts/lab/term-screens.mjs <name>

/** @typedef {import('../../dist/cli/term/index.js').Terminal} Terminal */

/** A sample that ends at Enter, with one line wide enough to wrap when an 80-column window narrows. */
const drawSample = {
  initial: undefined,
  render: () => [
    { text: '' },
    { lead: '  ', text: 'This sample redraws in place when the window changes size.' },
    { lead: '  ', text: 'Make the window narrower, and this line of 78 cells wraps under its first word' },
    { lead: '  ', text: 'Enter continue · Ctrl+C stop' },
  ],
  update: (state, key) => (key.kind === 'key' && key.name === 'enter' ? { state, answer: undefined } : { state }),
};

/** Each sample by name, as a function that runs it on an open terminal. */
const SAMPLES = {
  /** @param {Terminal} terminal */
  draw: (terminal) => terminal.show(drawSample),
};

async function main() {
  const [name] = process.argv.slice(2);
  if (name === '--list') {
    console.log(Object.keys(SAMPLES).join('\n'));
    return;
  }
  if (name === undefined || !Object.hasOwn(SAMPLES, name)) {
    console.error(`Name one sample: ${Object.keys(SAMPLES).join(', ')}.`);
    process.exitCode = 2;
    return;
  }
  const { openTerminal } = await import('../../dist/cli/term/index.js');
  const terminal = openTerminal({ input: process.stdin, output: process.stdout, env: process.env });
  if (terminal === undefined) {
    console.error('This script needs a terminal that can move its cursor.');
    process.exitCode = 1;
    return;
  }
  console.log('Sample data. Nothing is created.');
  const result = await SAMPLES[name](terminal);
  if (result.kind === 'stopped') process.exitCode = result.code;
}

await main();
