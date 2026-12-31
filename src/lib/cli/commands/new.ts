// cairn-cms: `cairn new`. It sets up a site in the current folder, from the first question to a live
// address. The screens and the steps are `runLiveSetup`; this module refuses a run over SSH and hands
// over the terminal. With `--dry-run` or `--plan` it takes the answers as flags and asks nothing. A dry run
// reaches nothing, and a plan checks the answers with Cloudflare. With `--apply` it runs such a plan.
import { CairnError } from '../../diagnostics/error.js';
import { STOP_SIGNALS, usageError, type CommandInput, type Outcome } from '../command.js';
import type { AnswerFlags } from '../setup/answers.js';
import type { PlanEnd, PlanOptions } from '../setup/index.js';
import { refuseOverSsh } from '../setup/ssh.js';

/** The flags that answer setup's questions. Each may repeat, so that a second value is refused and never dropped. */
const answerOptions = {
  name: { type: 'string', multiple: true },
  kind: { type: 'string', multiple: true },
  theme: { type: 'string', multiple: true },
  'theme-option': { type: 'string', multiple: true },
  address: { type: 'string', multiple: true },
  email: { type: 'string', multiple: true },
  ai: { type: 'string', multiple: true },
  account: { type: 'string', multiple: true },
} as const satisfies Record<keyof AnswerFlags, unknown>;

/** `new` takes one mode that never asks, or none, and the answers such a mode needs. */
export const options = {
  'dry-run': { type: 'boolean' },
  plan: { type: 'boolean' },
  apply: { type: 'string' },
  json: { type: 'boolean' },
  ...answerOptions,
} as const;

/** `new` takes no arguments, since the site goes in the current folder. */
export const maxPositionals = 0;

/** The text `cairn new --help` prints. */
export const help = `Usage: cairn new
       cairn new --dry-run <answers>
       cairn new --plan <answers>
       cairn new --apply <plan>

Set up a cairn site in the current folder and publish it at an address on your
domain. Start in an empty folder. You need a domain on Cloudflare and the
Workers Paid plan.

Setup asks about the site, signs you in to Cloudflare, and shows every setting.
Nothing is created until you accept them. Setup then creates what the site
needs on Cloudflare and opens GitHub in your browser, where you create the
repository and the GitHub App.

If a run stops partway, run the command again in the same folder to continue.

Run it in a terminal on the computer you browse from. Setup can't run over SSH
or through a pipe.

With --dry-run, setup asks nothing. It takes the answers as options, checks
their form, and prints the plan as JSON: what setup would create, its steps, and
what you approve in the browser. It connects to nothing and creates nothing, so
it can't tell whether the address is free. It needs no terminal.

With --plan, setup takes the same answers and creates nothing either. It signs
you in to Cloudflare in your browser, checks that the address and the names it
would use are free, and writes the plan to .cairn/plan.json. It prints each
event as a line of JSON, and the last line of a finished plan has the kind
"planned". It needs no terminal, but it can't run over SSH unless
CAIRN_CF_SETUP_TOKEN is set. The sign-in stays on this computer. To sign out,
run npx cf auth delete cairn-setup.

With --apply, setup runs a plan that --plan wrote, in the folder the plan was
made for. It creates everything the plan lists and asks nothing. You still
approve Cloudflare and GitHub in your browser, and setup opens each page. It
prints each event as a line of JSON, and the last line of a finished run has the
kind "summary". Setup opens your first sign-in link in your browser and doesn't
print it. If the run stops, run the same command again to continue. It needs no
terminal, and it can't run over SSH.

Options:
  --dry-run    Print the plan and stop.
  --plan       Check the answers with Cloudflare, write the plan, and stop.
  --apply <plan>
               Run the plan in this file, such as .cairn/plan.json.
  --json       Print JSON. The three options above always do.
  -h, --help   Print this help.

Answers, for --dry-run and --plan:
  --name <text>
               The site's name.
  --kind <id>  The kind of site.
  --theme <id>
               The site's theme.
  --theme-option <key>=<value>
               A choice the theme offers. Repeat it for each choice. One you
               leave out takes the theme's first value.
  --address <host>
               The site's address, on a domain in your Cloudflare account.
  --email <address>
               The email address of the person who signs in first.
  --ai <invite|decline>
               Whether AI companies can use the site's content to train their
               models.
  --account <id>
               The Cloudflare account to use. A plan needs it when your
               sign-in has more than one. A dry run doesn't check it.

Every answer but --theme-option and --account is required. Run
cairn new --dry-run with no answers to list the kinds, themes, and choices.

Environment:
  CAIRN_CF_SETUP_TOKEN
               A Cloudflare API token. Setup uses it instead of signing you
               in, and never stores it.

Exit codes:
  0    The site is live, or the plan was printed or written.
  1    There was no terminal, the run was over SSH, nobody approved a page in
       time, or setup or a plan couldn't finish.
  2    An extra argument, an unknown option, an answer that is missing or
       can't be used, a plan in a folder where setup has started, or a plan
       file that --apply can't use.
  130  You stopped setup with Ctrl+C.
`;

/** A refusal or a run that fails exits 1. */
export const failureCode = 1;

/**
 * Runs setup in the current folder. The screens print everything, so the outcome is only the exit code. A dry
 * run prints a plan instead, needs no terminal, and may run over SSH. `--plan` and `--apply` print events, and need no terminal.
 * @throws CairnError `setup.over-ssh` in an SSH session, and `setup.no-terminal` when the caller handed over no streams
 */
export async function run({ streams, values }: CommandInput): Promise<Outcome> {
  const modes = ['dry-run', 'plan', 'apply'].filter((mode) => values[mode] !== undefined);
  const answers = Object.keys(answerOptions).filter((flag) => values[flag] !== undefined);
  const refusal = refuseCombination(modes, answers, values.json !== undefined);
  if (refusal !== undefined) return usageError(`cairn new: ${refusal}`, help);
  const [mode] = modes;
  if (mode === 'dry-run') return printPlan(values as AnswerFlags, streams?.env ?? process.env);
  if (mode === 'plan') return checkPlan(values as AnswerFlags, streams);
  if (mode === 'apply') return applyPlan(values.apply as string, streams);

  if (streams === undefined) throw new CairnError('setup.no-terminal');
  const { env } = streams;
  refuseOverSsh(env);
  // Setup loads only for a run that can start, so the help and a refusal are quick.
  const { runLiveSetup } = await import('../setup/index.js');
  return { exitCode: await runLiveSetup({ root: process.cwd(), streams, env }) };
}

/** Says why the options given can't go together, or gives nothing when they can. */
function refuseCombination(modes: readonly string[], answers: readonly string[], json: boolean): string | undefined {
  const named = answers.map((flag) => `--${flag}`).join(' and ');
  if (modes.length > 1) return 'Use only one of --dry-run, --plan, and --apply.';
  if (modes[0] === 'apply' && answers.length > 0) return `--apply takes its answers from the plan file. Leave out ${named}.`;
  if (modes.length === 0 && answers.length > 0) {
    return `Use ${named} with --dry-run or --plan. Without one of those, setup asks for each answer on its screens.`;
  }
  if (modes.length === 0 && json) return 'Use --json with --dry-run, --plan, or --apply.';
  return undefined;
}

/** What a plan is made from. */
type PlanInputs = Pick<PlanOptions, 'answers' | 'accountId' | 'kinds' | 'engine'>;

/** Reads a plan's answers from the flags, or says every answer that is missing or wrong. */
async function readPlanInputs(flags: AnswerFlags): Promise<PlanInputs | Outcome> {
  const [{ describeProblems, readAnswers }, { readKindChoices }, { resolveInstalledVersion }] = await Promise.all([
    import('../setup/answers.js'),
    import('../setup/choices.js'),
    import('../../guidance/install.js'),
  ]);
  const kinds = await readKindChoices();
  const result = readAnswers(flags, kinds);
  if ('problems' in result) return usageError(`cairn new: ${describeProblems(result.problems)}`, help);
  return { ...result, kinds, engine: resolveInstalledVersion() };
}

/** Prints the plan the answers make, which nothing has checked. */
async function printPlan(flags: AnswerFlags, env: NodeJS.ProcessEnv): Promise<Outcome> {
  const inputs = await readPlanInputs(flags);
  if ('exitCode' in inputs) return inputs;
  const [{ makePlan }, { credentialSource }] = await Promise.all([import('../setup/plan.js'), import('../setup/cloudflare/run.js')]);
  const { answers, kinds, engine } = inputs;
  const hasToken = credentialSource(env).kind === 'token';
  return { exitCode: 0, json: makePlan({ answers, kinds, engine, folder: process.cwd(), hasToken }) };
}

/** Checks the answers with Cloudflare and writes the plan file. */
async function checkPlan(flags: AnswerFlags, streams: CommandInput['streams']): Promise<Outcome> {
  const inputs = await readPlanInputs(flags);
  if ('exitCode' in inputs) return inputs;
  const { runPlan } = await import('../setup/index.js');
  return runWithEvents(streams, (shared) => runPlan({ ...inputs, ...shared }));
}

/** Runs the plan in a file. */
async function applyPlan(planPath: string, streams: CommandInput['streams']): Promise<Outcome> {
  const [{ readKindChoices, runApply }, { resolveInstalledVersion }] = await Promise.all([
    import('../setup/index.js'),
    import('../../guidance/install.js'),
  ]);
  const kinds = await readKindChoices();
  return runWithEvents(streams, (shared) => runApply({ ...shared, planPath, kinds, engine: resolveInstalledVersion() }));
}

/** Does a run that prints events in the current folder. A signal stops it cleanly, and a second one ends it at once. */
async function runWithEvents(
  streams: CommandInput['streams'],
  start: (shared: Pick<PlanOptions, 'root' | 'streams' | 'env' | 'signal'>) => Promise<PlanEnd>,
): Promise<Outcome> {
  const stop = new AbortController();
  const onSignal = (): void => stop.abort();
  for (const signal of STOP_SIGNALS) process.once(signal, onSignal);
  try {
    const { exitCode, usage } = await start({
      root: process.cwd(),
      streams: { output: streams?.output ?? process.stdout, error: process.stderr },
      env: streams?.env ?? process.env,
      signal: stop.signal,
    });
    return usage === undefined ? { exitCode } : usageError(`cairn new: ${usage}`, help, exitCode);
  } finally {
    for (const signal of STOP_SIGNALS) process.off(signal, onSignal);
  }
}
