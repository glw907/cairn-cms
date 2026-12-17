// cairn-cms: `cairn audit`. It loads the audit config from the folder the command runs in, runs
// the static rules, and turns the report into an outcome. The exit code follows the report and
// `--fail-on`; a run that cannot start or finish exits 2, never a design verdict.
import { loadConfig } from '../../audit/config.js';
import { exitCodeFor, formatReport } from '../../audit/report.js';
import { staticRules } from '../../audit/rules/static/index.js';
import { runStatic, selectRules } from '../../audit/run.js';
import { usageError, type CommandInput, type Outcome } from '../command.js';

/** `--config`, repeated `--rule`, and `--fail-on`, beside the frame's `--help`. */
export const options = {
  config: { type: 'string' },
  rule: { type: 'string', multiple: true },
  'fail-on': { type: 'string' },
} as const;

/** `audit` takes no positional argument. */
export const maxPositionals = 0;

/** The text `cairn audit --help` prints. */
export const help = `Usage: cairn audit [--config <path>] [--rule <rule-id>]... [--fail-on <tier>]

Check the site's code against cairn's design rules. Run it in the folder that
holds the site's package.json.

Options:
  --config <path>     Read the settings from this file.
                      Default: cairn-audit.config.json.
  --rule <rule-id>    Run only this rule. Repeat it to run several.
  --fail-on <tier>    Fail on findings at this tier or above: error or
                      advisory. Default: error.
  -h, --help          Print this help.

Exit codes:
  0  No finding at or above the --fail-on tier.
  1  At least one such finding.
  2  The audit couldn't run, for example on an unknown option or rule id, or
     a bad config.

To silence a finding, put this directive in a comment just before it:
  cairn-audit-disable-next-line <rule-id> -- <reason>
A directive with no reason, or one that silences no finding, is reported as
an error-tier finding.
`;

/** A run that throws exits 2, the code of a usage error: the audit could not run. */
export const failureCode = 2;

/** Runs the static audit under the current folder and reports its findings. */
export async function run({ values }: CommandInput): Promise<Outcome> {
  const failOn = values['fail-on'];
  if (failOn !== undefined && failOn !== 'error' && failOn !== 'advisory') {
    return usageError(`cairn audit: --fail-on takes error or advisory, not ${String(failOn)}`, help);
  }
  const config = values.config;
  const rules = values.rule;
  try {
    const loaded = loadConfig(process.cwd(), typeof config === 'string' ? config : undefined);
    const report = runStatic(loaded, selectRules(staticRules(), Array.isArray(rules) ? rules.map(String) : undefined));
    return { exitCode: exitCodeFor(report, failOn), stdout: `${formatReport(report)}\n` };
  } catch (err) {
    return { exitCode: failureCode, stderr: `cairn: ${err instanceof Error ? err.message : String(err)}\n` };
  }
}
