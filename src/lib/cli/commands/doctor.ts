// cairn-cms: `cairn doctor`. It checks that a site's folder is set up correctly and prints the
// report as text, or as JSON under `--json`. It exits with the verdict's code, so a usage error
// exits 3, UNKNOWN, since the schema gives 2 to CRITICAL. A folder that isn't a cairn site runs no
// check, says so on stderr, and exits 3.
import { resolve } from 'node:path';
import type { CommandInput, Outcome } from '../command.js';
import { CHECKS } from '../doctor/checks.js';
import { jsonReport, notASiteMessage, textReport } from '../doctor/report.js';
import { runDoctor } from '../doctor/run.js';

/** `doctor` reads `--json`. */
export const options = { json: { type: 'boolean' } } as const;

/** `doctor` takes the site's folder at most. */
export const maxPositionals = 1;

/** The text `cairn doctor --help` prints. */
export const help = `Usage: cairn doctor [<dir>] [--json]

Check that a site's folder is set up correctly. It reads cairn-site.json,
wrangler.jsonc, src/site/site.config.yaml, src/hooks.server.ts,
static/_headers, the installed packages, and the Vite config the site builds
with. It needs no credential and makes no network request of its own.

Arguments:
  <dir>        The folder that holds the site's package.json.
               Default: the current folder.

Options:
  --json       Print the report as JSON that follows the package's
               schema/cairn-doctor.schema.json.
  -h, --help   Print this help.

Exit codes follow the report's verdict, the first that applies:
  2  CRITICAL: a check found a problem that stops the site or sign-in.
  3  UNKNOWN: a check couldn't read what it needs, the folder isn't a cairn
     site, or an option is unknown.
  1  WARNING: a check found a problem that blocks nobody yet.
  0  OK: every check passed or didn't apply.
`;

/** A run that throws exits 3, UNKNOWN: the doctor couldn't read what it needed. */
export const failureCode = 3;

/** A usage error exits 3, UNKNOWN, since the doctor's schema gives 2 to CRITICAL. */
export const usageCode = 3;

/** Runs every check over the folder given, or the current one, and reports the verdict. */
export async function run({ values, positionals }: CommandInput): Promise<Outcome> {
  const result = await runDoctor(resolve(positionals[0] ?? process.cwd()), CHECKS);
  const stderr = result.isSite ? {} : { stderr: `${notASiteMessage(result.dir)}\n` };
  if (values.json === true) return { exitCode: result.exitCode, json: jsonReport(result), ...stderr };
  return { exitCode: result.exitCode, stdout: textReport(result), ...stderr };
}
