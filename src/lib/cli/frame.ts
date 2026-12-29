// cairn-cms: the `cairn` frame. It reads the command name, loads that command's module through a
// literal table of `import()` calls, and hands it the rest of the arguments. A literal specifier
// keeps each command visible to the layer check, knip, and the workers-env reach test, and a
// command's import cost lands only when it runs, so `cairn help agents` loads no Vite.
//
// Every command gets the same edges for free. `-h` and `--help` print its help and exit 0. An
// unknown command or option at the root prints the root help on stderr and exits 2. An unknown
// option or an extra argument inside a command prints that command's help on stderr and exits with
// its usage code. A throw `run` didn't handle prints its message, never a stack, and exits with the
// command's failure code. A command module that throws while it loads prints its message the same
// way and exits 1. No usage error throws.
import { parseArgs } from 'node:util';
import { USAGE_CODE, usageError, type Command, type CommandInput, type CommandTable, type Outcome } from './command.js';
import { ROOT_HELP } from './root-help.js';
import type { TerminalStreams } from './term/index.js';

/** The commands `cairn` runs, by name. */
const COMMANDS: CommandTable = {
  doctor: () => import('./commands/doctor.js'),
  audit: () => import('./commands/audit.js'),
  guidance: () => import('./commands/guidance.js'),
  manifest: () => import('./commands/manifest.js'),
  pages: () => import('./commands/pages.js'),
  'take-over': () => import('./commands/take-over.js'),
  changes: () => import('./commands/changes.js'),
  'give-back': () => import('./commands/give-back.js'),
  update: () => import('./commands/update.js'),
  new: () => import('./commands/new.js'),
  help: () => import('./commands/help.js'),
};

/** The exit code of a command whose module fails to load, before its own failure code is known. */
const LOAD_FAILURE_CODE = 1;

/** Options for {@link runCli}. */
export interface RunOptions {
  /** The command table. Defaults to the commands `cairn` ships. */
  commands?: CommandTable;
  /** The terminal a command may draw on. The bin passes the process's own. */
  streams?: TerminalStreams;
}

/** Runs one `cairn` invocation and returns what it prints and its exit code. */
export async function runCli(argv: readonly string[], options: RunOptions = {}): Promise<Outcome> {
  const commands = options.commands ?? COMMANDS;
  const [name, ...rest] = argv;
  if (name === undefined) return usageError('cairn: no command given', ROOT_HELP);
  if (name === '--help' || name === '-h') return { exitCode: 0, stdout: ROOT_HELP };
  if (!Object.hasOwn(commands, name)) {
    const kind = name.startsWith('-') ? 'option' : 'command';
    return usageError(`cairn: unknown ${kind} '${name}'`, ROOT_HELP);
  }
  let command: Command;
  try {
    command = await commands[name]();
  } catch (err) {
    return { exitCode: LOAD_FAILURE_CODE, stderr: err instanceof Error ? err.message : String(err) };
  }
  if (asksForHelp(rest)) return { exitCode: 0, stdout: command.help };
  return runCommand(name, command, rest, { commands, streams: options.streams });
}

/** Parses a command's arguments, then runs it, turning a parse failure or a throw into an outcome. */
async function runCommand(
  name: string,
  command: Command,
  args: string[],
  context: Omit<CommandInput, 'values' | 'positionals'>,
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
