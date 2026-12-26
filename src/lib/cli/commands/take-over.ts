// cairn-cms: `cairn take-over`. It copies one of the theme's pages or parts into the site for the
// owner to edit. The copy, the refusals, and the writes are `takeOverPage`; this module reads the
// page's name and the site's record and turns the report into an outcome.
import { usageError, type CommandInput, type Outcome } from '../command.js';
import { requireSiteRecord } from '../site/site-record.js';
import { formatTakeOver, formatTakeOverFailure, installedPackage, takeOverPage } from '../site/take-over.js';

/** `take-over` takes no option beside the frame's `--help`. */
export const options = {} as const;

/** `take-over` takes one page or part. */
export const maxPositionals = 1;

/** The text `cairn take-over --help` prints. */
export const help = `Usage: cairn take-over <page>

Copy a page or part into the site so you can edit it. The copy goes to
src/theme/<page>.svelte, with its imports pointing at the package, and each
shell that uses the page or part imports the copy instead. It saves the stock
text under .cairn-stock/ and records the copy in .cairn-stock/index.json, for
the changes, give-back, and update commands to compare with. Commit
.cairn-stock/ with the copy. The update command never edits the copy. It
refuses, and writes nothing, when a shell it would rewrite was edited or a
file already sits at the copy's path. Run it in the folder that holds the
site's package.json.

Arguments:
  <page>       A page or part that cairn pages lists, such as Home or
               EntryRow, in the same case.

Options:
  -h, --help   Print this help.

Exit codes:
  0  Taken over.
  1  The page is unknown or already taken over, a shell was edited, the
     copy's path is taken, or the run failed.
  2  No page named, an extra argument, or an unknown option.
`;

/** A refusal or a run that fails exits 1. */
export const failureCode = 1;

/** Takes over the page the first argument names, in the current folder. */
export async function run({ positionals }: CommandInput): Promise<Outcome> {
  const [name] = positionals;
  if (name === undefined) return usageError('cairn take-over: no page or part given', help);
  const root = process.cwd();
  const record = requireSiteRecord(root, 'take-over');
  const result = await takeOverPage(root, record, name, installedPackage());
  if (!result.ok) return { exitCode: failureCode, stderr: formatTakeOverFailure(name, result.problem, result.left) };
  return { exitCode: 0, stdout: formatTakeOver(result.report) };
}
