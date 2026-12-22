// cairn-cms: the `cairn` frame, run in process through `runCli` with a fixture command table, so
// each edge the frame gives every command (help, usage errors, the failure code, a throw's
// message) is read without spawning the built bin. The spawned bin lives in `cli-dist-spawn.test.ts`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Command, CommandTable, Outcome } from '../../lib/cli/command.js';
import { runCli } from '../../lib/cli/frame.js';
import { ROOT_HELP } from '../../lib/cli/root-help.js';
import { helpDifference } from './_cli-help.js';

const ROOT = process.cwd();
const HELP_DIR = join(ROOT, 'src/tests/fixtures/cli-help');
const SAMPLE_HELP = readFileSync(join(ROOT, 'src/tests/fixtures/cli-help-sample/sample.txt'), 'utf8');

function sampleCommand(overrides: Partial<Command> = {}): Command {
  return {
    options: { level: { type: 'string' } },
    maxPositionals: 0,
    help: SAMPLE_HELP,
    failureCode: 1,
    run: async ({ values }): Promise<Outcome> => ({ exitCode: 0, stdout: `level ${String(values.level ?? 'none')}\n` }),
    ...overrides,
  };
}

function table(command: Command): CommandTable {
  return { sample: async () => command };
}

describe('the cairn frame', () => {
  it("fails when a fixture command's flag description changes", async () => {
    const recorded = join(ROOT, 'src/tests/fixtures/cli-help-sample/sample.txt');
    const printed = await runCli(['sample', '--help'], { commands: table(sampleCommand()) });
    expect(printed.exitCode).toBe(0);
    expect(helpDifference(printed.stdout ?? '', recorded)).toBeUndefined();

    const changed = sampleCommand({ help: SAMPLE_HELP.replace('How loud to be.', 'How quiet to be.') });
    const drifted = await runCli(['sample', '--help'], { commands: table(changed) });
    expect(helpDifference(drifted.stdout ?? '', recorded)).toMatch(/^line 6: printed .*How quiet/);
  });

  it('prints the root help on --help, -h, and help, matching its recorded file', async () => {
    for (const argv of [['--help'], ['-h'], ['help'], ['help', '--help']]) {
      const out = await runCli(argv);
      expect(out.exitCode, argv.join(' ')).toBe(0);
      expect(helpDifference(out.stdout ?? '', join(HELP_DIR, 'root.txt')), argv.join(' ')).toBeUndefined();
    }
  });

  it('refuses an unknown root option, no command, or an inherited name with the root help on stderr', async () => {
    expect(await runCli(['--nope'])).toEqual({ exitCode: 2, stderr: `cairn: unknown option '--nope'\n\n${ROOT_HELP}` });
    expect(await runCli([])).toEqual({ exitCode: 2, stderr: `cairn: no command given\n\n${ROOT_HELP}` });
    expect(await runCli(['constructor'])).toMatchObject({ exitCode: 2 });
  });

  it("prints a command's help on -h or --help wherever it sits, before it parses the rest", async () => {
    const commands = table(sampleCommand());
    for (const argv of [['sample', '-h'], ['sample', '--nope', '--help'], ['sample', 'extra', '-h']]) {
      expect(await runCli(argv, { commands }), argv.join(' ')).toEqual({ exitCode: 0, stdout: SAMPLE_HELP });
    }
    expect(await runCli(['sample', '--', '--help'], { commands })).toMatchObject({ exitCode: 2 });
  });

  it('parses the options and hands them to run', async () => {
    expect(await runCli(['sample', '--level', '3'], { commands: table(sampleCommand()) })).toEqual({
      exitCode: 0,
      stdout: 'level 3\n',
    });
  });

  it("exits with the command's usage code and its help on stderr on an unknown option or an extra argument", async () => {
    const unknown = await runCli(['sample', '--nope'], { commands: table(sampleCommand()) });
    expect(unknown.exitCode).toBe(2);
    expect(unknown.stderr).toMatch(/^cairn sample: Unknown option '--nope'/);
    expect(unknown.stderr?.endsWith(`\n\n${SAMPLE_HELP}`)).toBe(true);

    const extra = await runCli(['sample', 'x'], { commands: table(sampleCommand({ usageCode: 3 })) });
    expect(extra).toEqual({ exitCode: 3, stderr: `cairn sample: unexpected argument 'x'\n\n${SAMPLE_HELP}` });
  });

  it("exits with the command's failure code and the message alone, no stack, when run throws", async () => {
    const throwing = sampleCommand({
      failureCode: 3,
      run: async () => {
        throw new Error('cairn: the folder is not readable');
      },
    });
    expect(await runCli(['sample'], { commands: table(throwing) })).toEqual({
      exitCode: 3,
      stderr: 'cairn: the folder is not readable',
    });
  });

  it('a command that fails to load prints its message and no stack', async () => {
    const commands: CommandTable = {
      broken: async () => {
        throw new Error('cairn: the broken command failed to load');
      },
    };
    expect(await runCli(['broken'], { commands })).toEqual({
      exitCode: 1,
      stderr: 'cairn: the broken command failed to load',
    });
  });
});

describe('cairn help', () => {
  it("prints a command's help by name", async () => {
    const commands = { ...table(sampleCommand()), help: () => import('../../lib/cli/commands/help.js') };
    expect(await runCli(['help', 'sample'], { commands })).toEqual({
      exitCode: 0,
      stdout: SAMPLE_HELP,
    });
  });

  it('prints the agent contract the package ships', async () => {
    const page = readFileSync(join(ROOT, 'docs/admin/set-up-with-an-agent.md'), 'utf8');
    expect(await runCli(['help', 'agents'])).toEqual({ exitCode: 0, stdout: page });
  });

  it('exits 2 with the root help on stderr for an unknown topic or a second topic', async () => {
    expect(await runCli(['help', 'nope'])).toEqual({ exitCode: 2, stderr: `cairn help: unknown topic 'nope'\n\n${ROOT_HELP}` });
    expect(await runCli(['help', 'agents', 'more'])).toEqual({
      exitCode: 2,
      stderr: `cairn help: unexpected argument 'more'\n\n${ROOT_HELP}`,
    });
  });
});
