// cairn-cms: `cairn manifest`. It evaluates the cairnManifest virtual module in write mode through
// the Vite resolution the site builds with and writes the canonical content manifest. The write
// itself is `writeManifest`, so it stays testable apart from the frame; this module only turns its
// report into an outcome.
import { formatManifestSummary, manifestExitCode } from '../../vite/assemble.js';
import { writeManifest } from '../../vite/internal.js';
import type { Outcome } from '../command.js';

/** `manifest` reads no options beyond the frame's `--help`. */
export const options = {};

/** `manifest` takes no positional argument. */
export const maxPositionals = 0;

/** The text `cairn manifest --help` prints. */
export const help = `Usage: cairn manifest

Write the site's content manifest, src/content/.cairn/index.json, from its
content files. Run it in the folder that holds the site's package.json.

It keeps each listed entry's first-publish date. An entry that fails
validation gets no row, so its date is lost. It prints one line on stdout with
the entry count and how many changed, and names the first invalid entry.

Options:
  -h, --help   Print this help.

Exit codes:
  0  Written, or already current. An invalid draft doesn't change this.
  1  An invalid entry that isn't a draft, with the manifest still written, or
     a run that failed, for example with no Vite config.
  2  An unknown option.
`;

/** A run that fails to write exits 1, the code of an invalid entry too. */
export const failureCode = 1;

/** Writes the manifest under the current folder and reports its one-line summary. */
export async function run(): Promise<Outcome> {
  const report = await writeManifest(process.cwd());
  return {
    exitCode: manifestExitCode(report),
    stdout: `${formatManifestSummary(report)}\n`,
    ...(report.warning ? { stderr: `${report.warning}\n` } : {}),
  };
}
