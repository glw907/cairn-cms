// cairn-cms: `cairn new`. It sets up a site in the current folder, from the first question to a live
// address. The screens and the steps are `runLiveSetup`; this module refuses a run over SSH and hands
// over the terminal. The root help doesn't list the command yet.
import { CairnError } from '../../diagnostics/error.js';
import type { CommandInput, Outcome } from '../command.js';
import { runLiveSetup } from '../setup/index.js';

/** `new` takes no options. */
export const options = {};

/** `new` takes no arguments, since the site goes in the current folder. */
export const maxPositionals = 0;

/** The text `cairn new --help` prints. */
export const help = `Usage: cairn new

Set up a new cairn site in the current folder and put it live at an address on
your domain. Start in an empty folder. Setup asks about the site, signs you in
to Cloudflare, and shows every setting before it creates anything. It then
opens GitHub in your browser for you to create the repository and the GitHub
App. If a run stops partway, run the command again in the same folder to
continue.

Run it in a terminal on the computer you browse from. It doesn't run over SSH,
or with its input or output sent through a pipe.

Options:
  -h, --help   Print this help.

Environment:
  CAIRN_CF_SETUP_TOKEN
               A Cloudflare API token to use instead of signing in to
               Cloudflare. Setup never stores it.

Exit codes:
  0    The site is live.
  1    There is no terminal, the run is over SSH, or setup couldn't finish.
  2    An argument or an unknown option.
  130  You stopped setup with Ctrl+C.
`;

/** A refusal or a run that fails exits 1. */
export const failureCode = 1;

/**
 * Runs setup in the current folder. The screens print everything, so the outcome is only the exit code.
 * @throws CairnError `setup.over-ssh` in an SSH session, and `setup.no-terminal` when the caller handed over no streams
 */
export async function run({ streams }: CommandInput): Promise<Outcome> {
  if (streams === undefined) throw new CairnError('setup.no-terminal');
  const { env } = streams;
  if (env.SSH_CONNECTION || env.SSH_TTY) {
    const message = "Setup can't run over SSH. GitHub sends each approval back to a browser on the computer that runs setup";
    throw new CairnError('setup.over-ssh', { message });
  }
  return { exitCode: await runLiveSetup({ root: process.cwd(), streams, env }) };
}
