// cairn-cms: the answers `cairn new` takes as flags, run in process through the frame. A wrong or missing one is a
// usage error on stderr, and never a question.
import { afterEach, expect, it, vi } from 'vitest';
import { help } from '../../lib/cli/commands/new.js';
import { runCli } from '../../lib/cli/frame.js';
import { runLiveSetup } from '../../lib/cli/setup/index.js';
import type { SetupPlan } from '../../lib/cli/setup/plan.js';
import { answerFlags } from './_new-flags.js';

vi.mock('../../lib/cli/setup/index.js', async (importOriginal) => {
  const setup = await importOriginal<typeof import('../../lib/cli/setup/index.js')>();
  return { ...setup, runLiveSetup: vi.fn() };
});

afterEach(() => {
  expect(runLiveSetup).not.toHaveBeenCalled();
});

/** Runs a usage error and returns what it says above the help. */
async function readRefusal(args: string[]): Promise<string> {
  const outcome = await runCli(['new', ...args]);
  expect(outcome).toEqual({ exitCode: 2, stderr: expect.stringMatching(/^cairn new: /) });
  expect(outcome.stderr?.endsWith(`\n\n${help}`)).toBe(true);
  return outcome.stderr!.slice(0, -help.length).trimEnd();
}

/** Runs a dry run that must work and returns its plan. */
async function readPlanned(args: string[]): Promise<SetupPlan> {
  const outcome = await runCli(['new', '--dry-run', ...args]);
  expect(outcome.stderr).toBeUndefined();
  expect(outcome.exitCode).toBe(0);
  return outcome.json as SetupPlan;
}

it('one error names every missing answer and lists the choices of a fixed one (Revert proof)', async () => {
  const refusal = await readRefusal(['--dry-run']);
  for (const flag of ['name', 'kind', 'theme', 'address', 'email', 'ai']) {
    expect(refusal).toMatch(new RegExp(`^ {2}--${flag}: Missing\\. `, 'm'));
  }
  // The kinds, the themes with the options each takes, and the two answers about AI training.
  expect(refusal).toMatch(/^ {6}blog: Blog\. \w/m);
  expect(refusal).toMatch(/^ {6}pennant: Pennant\. .*For --kind organization\./m);
  expect(refusal).toMatch(/^ {6}survey: Survey\. .*Takes --theme-option ink=<value>: water-blue, revision-purple\./m);
  expect(refusal).toMatch(/^ {6}decline: Block AI training\.$/m);
  expect(refusal).toMatch(/^ {6}invite: Allow AI training\.$/m);

  // With the kind known, only its own themes are listed, and an answer that was given isn't named.
  const some = await readRefusal(['--dry-run', ...answerFlags({ theme: undefined, email: undefined })]);
  expect(some.match(/^ {2}--[\w-]+/gm)).toEqual(['  --theme', '  --email']);
  expect(some).not.toContain('pennant');
});

it('an answer the screens refuse is refused with the same words', async () => {
  const cases: [string[], string][] = [
    [answerFlags({ name: ' ' }), '--name: Enter a site name.'],
    [answerFlags({ name: '!!!' }), '--name: siteName needs at least one letter from a to z or one digit.'],
    [answerFlags({ email: 'sam' }), '--email: Enter an email address.'],
    [
      answerFlags({ address: 'https://example.org/blog' }),
      "--address: The site's address has to be your domain or a name under it, such as www.example.com, with no https:// or path.",
    ],
    [answerFlags({ kind: 'shop' }), '--kind: "shop" isn\'t one of the choices.'],
    [answerFlags({ theme: 'pennant' }), '--theme: "pennant" isn\'t one of the choices.'],
    [[...answerFlags(), '--name=Other'], '--name: Give this flag once.'],
    [answerFlags({ name: 'Tern\nnotes' }), '--name: The value has a line break or another control character in it.'],
    ...['', '--profile', '../x'].map((id): [string[], string] => [[...answerFlags(), `--account=${id}`], '--account: Enter the id of a Cloudflare account.']),
  ];
  for (const [flags, words] of cases) {
    const refusal = await readRefusal(['--dry-run', ...flags]);
    expect(refusal).toContain(`  ${words}`);
    expect(refusal.match(/^ {2}--/gm), words).toHaveLength(1);
  }
});

it("a theme option left out is the theme's first value", async () => {
  expect((await readPlanned(answerFlags())).answers.themeOptions).toEqual({ 'map-detail': 'survey-sheet', ink: 'water-blue' });
  const chosen = await readPlanned([...answerFlags(), '--theme-option', 'ink=revision-purple']);
  expect(chosen.answers.themeOptions).toEqual({ 'map-detail': 'survey-sheet', ink: 'revision-purple' });

  const wrong = ['ink=red', 'size=big', 'ink', 'map-detail=trace', 'map-detail=trace', 'ink=\x9b31m'];
  const refusal = await readRefusal(['--dry-run', ...answerFlags(), ...wrong.map((pair) => `--theme-option=${pair}`)]);
  expect(refusal.match(/^ {2}--.*/gm)).toEqual([
    '  --theme-option: "red" isn\'t one of the choices for ink.',
    '  --theme-option: The Survey theme has no option "size".',
    '  --theme-option: "ink" isn\'t in the form <key>=<value>.',
    '  --theme-option: "map-detail" is given more than once.',
    '  --theme-option: The value has a line break or another control character in it.',
  ]);
});

it('the three modes refuse each other, and --apply refuses an answer', async () => {
  const pairs = [['--dry-run', '--plan'], ['--dry-run', '--apply=plan.json'], ['--plan', '--apply=plan.json']];
  for (const modes of pairs) {
    expect(await readRefusal([...modes, ...answerFlags()])).toBe('cairn new: Use only one of --dry-run, --plan, and --apply.');
  }
  expect(await readRefusal(['--apply=plan.json', '--name=Tern notes', '--account=a'])).toBe(
    'cairn new: --apply takes its answers from the plan file. Leave out --name and --account.',
  );
  // Neither runs yet, and neither may fall through to the screens.
  for (const mode of ['--plan', '--apply=plan.json']) {
    expect(await readRefusal([mode])).toMatch(/^cairn new: --(plan|apply) isn't available in this version\./);
  }
});

it('an answer without a mode is refused', async () => {
  expect(await readRefusal(['--name=Tern notes', '--ai=decline'])).toBe(
    'cairn new: Use --name and --ai with --dry-run or --plan. Without one of those, setup asks for each answer on its screens.',
  );
  expect(await readRefusal(['--json'])).toBe('cairn new: Use --json with --dry-run, --plan, or --apply.');
});
