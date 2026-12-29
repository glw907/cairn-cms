// cairn-cms: `cairn new`. It sets up a site in the current folder, from the first question to a live
// address. The screens and the steps are `runLiveSetup`; this module refuses a run over SSH and hands
// over the terminal.
import { CairnError } from '../../diagnostics/error.js';
import type { CommandInput, Outcome } from '../command.js';

/** `new` takes no options. */
export const options = {};

/** `new` takes no arguments, since the site goes in the current folder. */
export const maxPositionals = 0;

/** The text `cairn new --help` prints. */
export const help = `Usage: cairn new

Set up a new cairn site in the current folder and put it live at an address on
your domain. Start in an empty folder. You need a domain on Cloudflare and the
Workers Paid plan. Setup asks about the site, signs you in to Cloudflare, and
shows every setting before it creates anything. Once you accept them, it
creates what the site needs on Cloudflare and opens GitHub in your browser,
where you create the repository and the GitHub App. If a run stops partway, run
the command again in the same folder to continue.

Run it in a terminal on the computer you browse from. Setup can't run over SSH
or through a pipe.

Options:
  -h, --help   Print this help.

Environment:
  CAIRN_CF_SETUP_TOKEN
               A Cloudflare API token. Setup uses it instead of signing you
               in, and never stores it.

Exit codes:
  0    The site is live.
  1    There was no terminal, the run was over SSH, or setup couldn't finish.
  2    An extra argument or an unknown option.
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
  // Setup loads only for a run that can start, so the help and a refusal are quick.
  const { runLiveSetup } = await import('../setup/index.js');
  return { exitCode: await runLiveSetup({ root: process.cwd(), streams, env }) };
}
