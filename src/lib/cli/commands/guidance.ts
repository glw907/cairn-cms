// cairn-cms: `cairn guidance`. `install` copies the package's skills, review agent, and CLAUDE.md
// fragment into the site's `.claude/`, and `check` reports whether that copy and the site's gate
// wiring match the installed package. The work is `installGuidance` and `runGuidanceCheck`; this
// module only reads the action and turns each report into an outcome.
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { formatCheckReport, hasFixes, runGuidanceCheck } from '../../guidance/check.js';
import { installGuidance, readGuidanceSource, type InstallReport } from '../../guidance/install.js';
import { usageError, type CommandInput, type Outcome } from '../command.js';

/** `--dry-run` for `install`, `--strict` for `check`, beside the frame's `--help`. */
export const options = {
  'dry-run': { type: 'boolean' },
  strict: { type: 'boolean' },
} as const;

/** `guidance` takes one action: `install` or `check`. */
export const maxPositionals = 1;

/** The text `cairn guidance --help` prints. */
export const help = `Usage: cairn guidance install [--dry-run]
       cairn guidance check [--strict]

Install or check the guidance cairn ships for Claude Code: its skills, its
review agent, and its CLAUDE.md fragment. Run it in the folder that holds the
site's package.json.

Actions:
  install     Copy the guidance into .claude/. Before it replaces a file that
              differs from the shipped copy, it saves the existing file as
              <file>.orig, unless that .orig already exists. Copy any change
              you still need from each .orig, then delete it.
  check       Print one PASS or FIX line for each of seven checks: the
              installed guidance, the CLAUDE.md import line, the check:cairn
              script in package.json, cairn-audit.config.json,
              .github/workflows/check.yml, the Tailwind build's exclusion of
              .claude/, and leftover .orig files. Then print recommendations
              and a count.

Options:
  --dry-run   With install, change nothing and print the files it would
              write, remove, and keep.
  --strict    With check, exit 1 when a line reports FIX.
  -h, --help  Print this help.

Exit codes:
  0  The action finished. install writes only under .claude/, and it exits 0
     even when it refuses a path or a write fails, so read its stderr.
     Without --strict, check exits 0 even when a line reports FIX.
  1  With --strict, check found a FIX line, or the run failed.
  2  A missing or unknown action, an unknown option, or an option used with
     the wrong action, such as --strict with install.
`;

/** A run that throws, or a strict check that finds a FIX line, exits 1. */
export const failureCode = 1;

/** Runs the action the first argument names, in the current folder. */
export async function run({ values, positionals }: CommandInput): Promise<Outcome> {
  const [action] = positionals;
  if (action === undefined) return usageError('cairn guidance: no action given', help);
  if (action !== 'install' && action !== 'check') {
    return usageError(`cairn guidance: unknown action '${action}'`, help);
  }
  if (action === 'install' && values.strict === true) {
    return usageError('cairn guidance: --strict applies only to check', help);
  }
  if (action === 'check' && values['dry-run'] === true) {
    return usageError('cairn guidance: --dry-run applies only to install', help);
  }
  const source = await readGuidanceSource();
  if (action === 'install') {
    return installOutcome(await installGuidance(process.cwd(), source, { dryRun: values['dry-run'] === true }), values['dry-run'] === true);
  }
  const report = await runGuidanceCheck(readUnder(process.cwd()), source, await cssPaths(process.cwd()));
  return { exitCode: values.strict === true && hasFixes(report) ? 1 : 0, stdout: `${formatCheckReport(report)}\n` };
}

/** Turns an install report into the lines on stdout and the refusals on stderr. */
function installOutcome(report: InstallReport, dryRun: boolean): Outcome {
  const out: string[] = [];
  const err: string[] = [];
  const verb = dryRun ? 'would write' : 'wrote';
  for (const path of report.written) out.push(`${verb} ${path}`);
  for (const path of report.origWritten) out.push(`${verb} ${path}`);
  for (const path of report.origPresent) out.push(`left existing ${path}`);
  for (const path of report.sourceRefused) err.push(`refused packaged entry ${path}: not a regular file`);
  for (const path of report.refused) err.push(`refused ${path}: outside .claude/, a symlink, or not a regular file`);
  for (const { path, code } of report.writeErrors) err.push(`write error ${path}: ${code}`);
  for (const path of report.removed) out.push(`${dryRun ? 'would remove' : 'removed'} (no longer shipped): ${path}`);
  for (const path of report.origLeft) {
    out.push(`left ${path}: the copy of an edit you made; read it, then delete it by hand`);
  }
  for (const dir of report.emptiedDirs) out.push(`removed empty directory ${dir}`);
  for (const { path, reason } of report.kept) {
    const why =
      reason === 'edited'
        ? 'edited since install'
        : reason === 'unrecognized'
          ? 'not a file this package ever shipped'
          : 'a symlink, a directory, or behind a symlink';
    out.push(`kept ${path}: ${why}; delete it by hand if you no longer need it`);
  }
  for (const dir of report.unmanaged) {
    out.push(
      `found ${dir}: an old skill with no .claude/cairn/MANIFEST to say this package wrote it; delete it by hand if you did not write it`,
    );
  }
  out.push('', 'The guidance tree belongs in your commit. .orig files are meant to be read and deleted, not ignored.');
  return { exitCode: 0, stdout: `${out.join('\n')}\n`, ...(err.length > 0 && { stderr: `${err.join('\n')}\n` }) };
}

/**
 * Builds the reader `check` uses. `resolve` does not contain: a path with enough `..` segments
 * walks outside `cwd`, so every read is checked against `cwd` whatever produced the path. The
 * write-side twin is `isContained` in `install.ts`.
 */
function readUnder(cwd: string): (relPath: string) => Promise<string | null> {
  return async (relPath) => {
    const resolved = resolve(cwd, relPath);
    if (resolved !== cwd && !resolved.startsWith(cwd + sep)) {
      throw new Error(`cairn: refusing to read outside the project directory: ${relPath}`);
    }
    try {
      return await readFile(resolved, 'utf8');
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw err;
    }
  };
}

/** Every `.css` file under `src/`, as a sorted `src/`-relative path, or none when the folder is absent. */
async function cssPaths(cwd: string): Promise<string[]> {
  try {
    const entries = await readdir(join(cwd, 'src'), { recursive: true });
    return entries
      .filter((rel) => rel.endsWith('.css'))
      .map((rel) => `src/${rel.split(sep).join('/')}`)
      .sort();
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    return [];
  }
}
