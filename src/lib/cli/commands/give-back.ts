// cairn-cms: `cairn give-back`. It deletes the site's copy of a page or part and draws the stock one
// again. The refusals, the writes, and the deletes are `giveBackPage`; this module reads the page's
// name and the site's record and turns the report into an outcome.
import { resolveInstalledVersion } from '../../guidance/install.js';
import { usageError, type CommandInput, type Outcome } from '../command.js';
import { formatGiveBack, giveBackPage } from '../site/give-back.js';
import { requireSiteRecord } from '../site/site-record.js';

/** `--force` gives back an edited copy, beside the frame's `--help`. */
export const options = {
  force: { type: 'boolean' },
} as const;

/** `give-back` takes one page or part. */
export const maxPositionals = 1;

/** The text `cairn give-back --help` prints. */
export const help = `Usage: cairn give-back <page> [--force]

Delete the site's copy of a page or part and use the stock one. It deletes
the copy and the stock text saved under .cairn-stock/, and rewrites the
shells that used the copy to use the stock page or part again. If the
installed version no longer writes a shell that imports the copy, the command
deletes that shell and the other files in its folder that cairn no longer
writes, and lists them. It refuses when the copy was edited, which means any
difference from the saved text, formatting included. It also refuses, and
writes nothing, when a shell it would rewrite was edited or is missing, or a
file it would delete was edited. Run it in the folder that holds the site's
package.json.

Arguments:
  <page>       A page or part the site took over, as cairn pages lists it.

Options:
  --force      Give the page back even though the copy was edited. The edits
               are deleted.
  -h, --help   Print this help.

Exit codes:
  0  Given back.
  1  The copy was edited and --force wasn't given, a file it would
     rewrite or delete was edited, a shell is missing, the page isn't taken
     over, or the run failed.
  2  No page named, an extra argument, or an unknown option.
`;

/** A refusal or a run that fails exits 1. */
export const failureCode = 1;

/** Gives back the page the first argument names, in the current folder. */
export async function run({ positionals, values }: CommandInput): Promise<Outcome> {
  const [name] = positionals;
  if (name === undefined) return usageError('cairn give-back: no page or part given', help);
  const root = process.cwd();
  const record = requireSiteRecord(root, 'give-back');
  const report = await giveBackPage(root, record, name, resolveInstalledVersion(), values.force === true);
  return { exitCode: 0, stdout: formatGiveBack(report) };
}
