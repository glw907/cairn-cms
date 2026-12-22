// cairn-cms: `cairn pages`. It lists the views and parts the site's theme offers and every shell and
// generated file cairn writes, each with its state, from the site's record and its stock index. The
// list is `listPages`; this module reads the record and turns the list into an outcome. It writes
// no file, not even a first index.
import { CairnError } from '../../diagnostics/error.js';
import { resolveInstalledVersion } from '../../guidance/install.js';
import { readSiteRecord, SITE_RECORD_FILE } from '../../site/record.js';
import type { CommandInput, Outcome } from '../command.js';
import { formatPages, listPages } from '../site/pages.js';

/** `--json` prints the list as JSON, beside the frame's `--help`. */
export const options = {
  json: { type: 'boolean' },
} as const;

/** `pages` takes no positional argument. */
export const maxPositionals = 0;

/** The text `cairn pages --help` prints. */
export const help = `Usage: cairn pages [--json]

List the pages and parts the site's theme offers, and every shell and
generated file cairn writes. A page or part is marked stock or taken over. A
shell or generated file is marked stock, if it matches what cairn wrote,
taken over, edited, or missing. Run it in the folder that holds the site's
package.json. It writes no file.

Options:
  --json       Print the list as JSON that follows the package's
               schema/cairn-pages.schema.json.
  -h, --help   Print this help.

Exit codes:
  0  Listed.
  1  The run failed.
  2  An extra argument or an unknown option.
`;

/** A run that fails exits 1. */
export const failureCode = 1;

/** Lists the pages of the site in the current folder. */
export async function run({ values }: CommandInput): Promise<Outcome> {
  const root = process.cwd();
  const read = readSiteRecord(root);
  if (read === undefined) {
    throw new CairnError('config.site-record-invalid', { message: `No ${SITE_RECORD_FILE} in ${root}. Run cairn pages in the site's root folder` });
  }
  if ('problem' in read) throw new CairnError('config.site-record-invalid', { message: read.problem });
  const report = await listPages(root, read.record, resolveInstalledVersion());
  return values.json === true ? { exitCode: 0, json: report } : { exitCode: 0, stdout: formatPages(report) };
}
