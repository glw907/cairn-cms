// cairn-cms: the `cairn` frame. It reads the command name, loads that command's module through a
// literal table of `import()` calls, and hands it the rest of the arguments. A literal specifier
// keeps each command visible to the layer check, knip, and the workers-env reach test, and a
// command's import cost lands only when it runs, so `cairn help agents` loads no Vite.
//
// Every command gets the same edges for free. `-h` and `--help` print its help and exit 0. An
// unknown command or option at the root prints the root help on stderr and exits 2. An unknown
// option or an extra argument inside a command prints that command's help on stderr and exits with
// its usage code. A throw `run` didn't handle prints its message, never a stack, and exits with the
// command's failure code. No usage error throws.
import { parseArgs } from 'node:util';
import type { Command, CommandTable, Outcome } from './command.js';
import { ROOT_HELP } from './root-help.js';

/** The commands `cairn` runs, by name. */
const COMMANDS: CommandTable = {
  help: () => import('./commands/help.js'),
};

/** The exit code of a usage error at the root, and of a command that names none. */
const USAGE_CODE = 2;

/** Options for {@link runCli}. Tests pass their own table and folder. */
export interface RunOptions {
  /** The folder the command runs in. Defaults to the process's. */
  cwd?: string;
  /** The command table. Defaults to the commands `cairn` ships. */
  commands?: CommandTable;
}

/** Runs one `cairn` invocation and returns what it prints and its exit code. */
export async function runCli(argv: readonly string[], options: RunOptions = {}): Promise<Outcome> {
  const commands = options.commands ?? COMMANDS;
  const cwd = options.cwd ?? process.cwd();
  const [name, ...rest] = argv;
  if (name === undefined) return usageError('cairn: no command given', ROOT_HELP, USAGE_CODE);
  if (name === '--help' || name === '-h') return { exitCode: 0, stdout: ROOT_HELP };
  if (!Object.hasOwn(commands, name)) {
    const kind = name.startsWith('-') ? 'option' : 'command';
    return usageError(`cairn: unknown ${kind} '${name}'`, ROOT_HELP, USAGE_CODE);
  }
  const command = await commands[name]();
  if (asksForHelp(rest)) return { exitCode: 0, stdout: command.help };
  return runCommand(name, command, rest, { cwd, commands });
}

/** Parses a command's arguments, then runs it, turning a parse failure or a throw into an outcome. */
async function runCommand(
  name: string,
  command: Command,
  args: string[],
  context: { cwd: string; commands: CommandTable },
): Promise<Outcome> {
  const usageCode = command.usageCode ?? USAGE_CODE;
  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs({ args, options: command.options, strict: true, allowPositionals: true });
  } catch (err) {
    return usageError(`cairn ${name}: ${err instanceof Error ? err.message : String(err)}`, command.help, usageCode);
  }
  const extra = parsed.positionals[command.maxPositionals];
  if (extra !== undefined) return usageError(`cairn ${name}: unexpected argument '${extra}'`, command.help, usageCode);
  try {
    return await command.run({ values: parsed.values, positionals: parsed.positionals, ...context });
  } catch (err) {
    return { exitCode: command.failureCode, stderr: err instanceof Error ? err.message : String(err) };
  }
}

/** Whether `-h` or `--help` appears before any `--` terminator, wherever the other arguments sit. */
function asksForHelp(args: readonly string[]): boolean {
  const end = args.indexOf('--');
  const options = end === -1 ? args : args.slice(0, end);
  return options.includes('--help') || options.includes('-h');
}

/** A usage error: the message, a blank line, and the help, on stderr. */
function usageError(message: string, help: string, exitCode: number): Outcome {
  return { exitCode, stderr: `${message}\n\n${help}` };
}
