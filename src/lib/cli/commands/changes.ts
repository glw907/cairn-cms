// cairn-cms: `cairn changes`. It prints what the installed version changed in a page or part the
// site took over. The refusal and the comparison are `pageChanges`; this module reads the page's
// name and the site's record and turns the report into an outcome.
import { resolveInstalledVersion, resolveSourceRoot } from '../../guidance/install.js';
import { usageError, type CommandInput, type Outcome } from '../command.js';
import { pageChanges } from '../site/changes.js';
import { requireSiteRecord } from '../site/site-record.js';

/** `changes` takes no option beside the frame's `--help`. */
export const options = {} as const;

/** `changes` takes one page or part. */
export const maxPositionals = 1;

/** The text `cairn changes --help` prints. */
export const help = `Usage: cairn changes <page>

Show what the installed version of cairn changed in a page or part since the
site took it over. The diff runs from the stock text saved under .cairn-stock/
to the installed version's text. Your edits to the copy aren't part of it. It
reads only files in the site and makes no network request. Run it in the
folder that holds the site's package.json. It writes no file.

Arguments:
  <page>       A page or part the site took over, as cairn pages lists it.

Options:
  -h, --help   Print this help.

Exit codes:
  0  Compared. No diff prints when the installed version didn't change the
     page.
  1  The page isn't taken over, or the run failed.
  2  No page named, an extra argument, or an unknown option.
`;

/** A refusal or a run that fails exits 1. */
export const failureCode = 1;

/** Shows what changed in the page the first argument names, in the current folder. */
export async function run({ positionals }: CommandInput): Promise<Outcome> {
  const [name] = positionals;
  if (name === undefined) return usageError('cairn changes: no page or part given', help);
  const root = process.cwd();
  const record = requireSiteRecord(root, 'changes');
  const installed = { root: resolveSourceRoot('.'), version: resolveInstalledVersion() };
  const report = await pageChanges(root, record, name, installed);
  if (!report.ok) return { exitCode: failureCode, stderr: `cairn changes: git couldn't compare the texts.\n${report.problem}` };
  return { exitCode: 0, stdout: report.diff === '' ? undefined : report.diff };
}
