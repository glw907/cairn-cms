// cairn-cms: `cairn help`. With no topic it prints the root help, with a command's name that
// command's help, and with `agents` the agent contract: the package's own
// `docs/admin/set-up-with-an-agent.md`, read from the installed package so the guide an agent
// follows is the one that version ships.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { usageError, type CommandInput, type Outcome } from '../command.js';
import { ROOT_HELP } from '../root-help.js';

/** `help` takes no options. */
export const options = {};

/** `help` takes one topic at most. */
export const maxPositionals = 1;

/** `cairn help --help` prints the root help, which describes `help` itself. */
export const help = ROOT_HELP;

/** A run that can't read the agent guide exits 1. */
export const failureCode = 1;

/** The topic that prints the agent contract. */
const AGENTS_TOPIC = 'agents';

/** The agent contract's path inside the package. */
const AGENTS_PAGE = 'docs/admin/set-up-with-an-agent.md';

/** Prints the root help, a command's help, or the agent contract. */
export async function run({ positionals, commands }: CommandInput): Promise<Outcome> {
  const [topic] = positionals;
  if (topic === undefined) return { exitCode: 0, stdout: ROOT_HELP };
  if (topic === AGENTS_TOPIC) return { exitCode: 0, stdout: await readAgentsPage() };
  if (Object.hasOwn(commands, topic)) {
    const command = await commands[topic]();
    return { exitCode: 0, stdout: command.help };
  }
  return usageError(`cairn help: unknown topic '${topic}'`, ROOT_HELP);
}

/** Reads the agent contract from the installed package's root. */
// WATCH: the same package-root lookup sits in `site/record.ts` and `vite/internal.ts`; hoist one
// shared helper when a fourth caller needs it.
async function readAgentsPage(): Promise<string> {
  const require = createRequire(import.meta.url);
  const root = dirname(require.resolve('@glw907/cairn-cms/package.json'));
  return readFile(join(root, AGENTS_PAGE), 'utf8');
}
