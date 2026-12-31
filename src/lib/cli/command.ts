// cairn-cms: the contract between the `cairn` frame and each command module. A command module
// exports its options, its help text, its failure code, and a `run` function, and the frame does
// the rest: it reads `--help`, parses the options strictly, turns a usage error into its exit code,
// and catches a throw `run` didn't handle. `run` returns an outcome instead of printing, so a test
// reads what a command would print without a process, and the report module alone writes to the
// streams.
import type { ParseArgsOptionsConfig } from 'node:util';
import type { TerminalStreams } from './term/index.js';

/** What one run of a command prints and the code it exits with. */
export interface Outcome {
  /** The process exit code. */
  exitCode: number;
  /** Text for stdout. A final newline is optional; the report prints exactly one. */
  stdout?: string;
  /** Text for stderr, under the same newline rule. */
  stderr?: string;
  /** A value printed as indented JSON on stdout, before any `stdout` text. */
  json?: unknown;
}

/** The option values `node:util` `parseArgs` returns for a command's options. */
type OptionValues = Record<string, string | boolean | (string | boolean)[] | undefined>;

/** Loads one command module, through a literal `import()` the layer check and knip can follow. */
type CommandLoader = () => Promise<Command>;

/** The frame's table of commands, by the name a person types. */
export type CommandTable = Readonly<Record<string, CommandLoader>>;

/** What the frame hands a command's `run`. */
export interface CommandInput {
  /** The parsed option values, `--help` excluded. */
  values: OptionValues;
  /** The positional arguments, at most the command's `maxPositionals`. */
  positionals: string[];
  /** The frame's command table, for a command that reads another command's help. */
  commands: CommandTable;
  /** The terminal and its environment, for a command that draws screens. Absent when the caller has none to give. */
  streams?: TerminalStreams;
}

/** The exports of one command module. */
export interface Command {
  /** The command's options in `parseArgs` form. The frame adds `--help` and `-h`. */
  readonly options: ParseArgsOptionsConfig;
  /** How many positional arguments the command takes; one more is a usage error. */
  readonly maxPositionals: number;
  /** The text `--help` prints, ending with one newline. */
  readonly help: string;
  /** The exit code of a run that throws. */
  readonly failureCode: number;
  /** The exit code of a usage error. The frame uses 2 when a command leaves it out. */
  readonly usageCode?: number;
  /** Runs the command and returns what it prints. */
  run(input: CommandInput): Promise<Outcome>;
}

/** The exit code of a usage error, unless a command declares its own `usageCode`. */
export const USAGE_CODE = 2;

/** The signals that ask a running command to stop: Ctrl+C, a closed terminal, and a plain `kill`. */
export const STOP_SIGNALS = ['SIGINT', 'SIGHUP', 'SIGTERM'] as const;

/** A usage error: the message, a blank line, and the help, on stderr. A command's `run` returns it for a bad argument. */
export function usageError(message: string, help: string, exitCode: number = USAGE_CODE): Outcome {
  return { exitCode, stderr: `${message}\n\n${help}` };
}
