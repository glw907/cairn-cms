// cairn-cms: `cairn update`. It moves the site in the current folder to another version of cairn, or
// leaves it as it was. The install, the checks, and the restore are `updateSite`; this module reads
// the version and the site's record and turns the report into an outcome.
import { resolveInstalledVersion } from '../../guidance/install.js';
import type { CommandInput, Outcome } from '../command.js';
import { requireSiteRecord } from '../site/site-record.js';
import { formatFailure, formatUpdate, updateSite } from '../site/update.js';

/** `update` takes no option beside the frame's `--help`. */
export const options = {} as const;

/** `update` takes one version or npm tag at most. */
export const maxPositionals = 1;

/** The text `cairn update --help` prints. */
export const help = `Usage: cairn update [<version>]

Install @glw907/cairn-cms and @glw907/cairn-cms-dev at one exact version, and
update the files cairn wrote. Run it in the folder that holds the site's
package.json, in a Git working tree with no uncommitted change. For each shell
and generated file that still matches what cairn last wrote, it writes the new
version's text. It writes the shells the new version adds, and keeps and names
a file already at one of their paths. It deletes the shells of routes the new
version drops, and a dropped route that imports a taken-over copy keeps its
files, each named. A file that differs from what cairn last wrote is kept and
named, and for a generated file the report prints the change to make by hand.
After the install, it runs the site's type check and cairn doctor, and a
doctor warning counts as a failure. If anything fails, including a taken-over
page the new version no longer has, it restores every file and the version it
started with, and prints what failed.

Arguments:
  <version>    The version or npm tag to install. Default: latest.

Options:
  -h, --help   Print this help.

Exit codes:
  0  Updated.
  1  The tree had uncommitted changes, the install failed, a check failed or
     warned, or the run failed. No file is left changed.
  2  An extra argument or an unknown option.
`;

/** A refusal or a run that fails exits 1. */
export const failureCode = 1;

/** The npm tag installed when no version is named. */
const DEFAULT_TAG = 'latest';

/** Updates the site in the current folder to the version the first argument names. */
export async function run({ positionals }: CommandInput): Promise<Outcome> {
  const [spec = DEFAULT_TAG] = positionals;
  const root = process.cwd();
  const record = requireSiteRecord(root, 'update');
  const report = await updateSite(root, record, spec, resolveInstalledVersion());
  if (report.ok) return { exitCode: 0, stdout: formatUpdate(report.from, report.to, report.files) };
  return { exitCode: failureCode, stderr: formatFailure(report.problem, report.files, report.restored) };
}
