// cairn-cms: the dead internal code check. It runs knip in production mode over the root and the dev
// package, where only the published entry points `knip.jsonc` marks with `!` count as callers and a
// test is no caller. Each finding is flattened to `<file>::<kind>::<name>` and compared with
// `dead-code-baseline.json`, the findings that predate the check. A finding the baseline lacks fails,
// and so does a baseline entry knip no longer reports. The baseline only shrinks: `--prune` drops the
// stale entries, and nothing adds one. Wired as `npm run check:dead-code`.
//
// knip loads every workspace's config files even when it reports on two, so the showcase must be
// installed and synced (`npx svelte-kit sync` in `examples/showcase`) or knip exits 2 on its
// `$app/tsconfig`.
//
// Interface:
//   node scripts/checks/check-dead-code.mjs [--prune]
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, runCheck } from './shared.mjs';

/** The baseline, relative to the repo root. */
const BASELINE_PATH = 'scripts/checks/dead-code-baseline.json';

/** The workspaces the check reads. The showcase is a consumer, so its code is out of scope. */
const WORKSPACES = ['.', 'packages/cairn-cms-dev', 'packages/create-cairn-site'];

const KNIP_BIN = join(ROOT, 'node_modules', 'knip', 'bin', 'knip.js');

/**
 * One row of knip's JSON report: a file, and one array of findings per issue kind.
 * @typedef {{ file: string } & Record<string, unknown>} KnipRow
 */

/**
 * Flatten a knip JSON report into one key per finding. Every non-empty issue array counts, so a
 * kind the baseline never held (an unused dependency, say) is a new finding too. A duplicate-export
 * finding is a list of names, which joins with `|`.
 * @param {{ issues: KnipRow[] }} report - knip's `--reporter json` output.
 * @returns {string[]} The keys, sorted and unique.
 */
export function findingKeys(report) {
  const keys = new Set();
  for (const row of report.issues) {
    for (const [kind, entries] of Object.entries(row)) {
      if (!Array.isArray(entries)) continue;
      for (const entry of entries) {
        const name = Array.isArray(entry) ? entry.map((part) => part.name).join('|') : entry.name;
        keys.add(`${row.file}::${kind}::${name}`);
      }
    }
  }
  return [...keys].sort();
}

/**
 * Compare today's findings with the baseline.
 * @param {readonly string[]} found - The keys knip reports now.
 * @param {readonly string[]} baseline - The baseline's keys.
 * @returns {{ added: string[], stale: string[] }} Findings the baseline lacks, and baseline entries
 *   knip no longer reports.
 */
export function compareBaseline(found, baseline) {
  const known = new Set(baseline);
  const current = new Set(found);
  return {
    added: found.filter((key) => !known.has(key)),
    stale: baseline.filter((key) => !current.has(key)),
  };
}

/**
 * Run knip in production mode and parse its JSON report. knip exits 1 when it finds anything, which
 * is the normal case here; any other failure throws.
 * @param {string} cwd - The project root knip reads.
 * @param {readonly string[]} workspaces - The workspaces to read.
 * @returns {{ issues: KnipRow[] }} The parsed report.
 * @throws {Error} When knip is not installed, exits above 1, or prints no JSON.
 */
function runKnip(cwd, workspaces) {
  if (!existsSync(KNIP_BIN)) throw new Error(`knip is not installed at ${KNIP_BIN}; run npm ci`);
  const args = [KNIP_BIN, '--no-progress', '--production', '--reporter', 'json'];
  for (const workspace of workspaces) args.push('--workspace', workspace);
  const run = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (run.error) throw run.error;
  if (run.status !== 0 && run.status !== 1) {
    throw new Error(`knip exited ${run.status}:\n${run.stderr || run.stdout}`);
  }
  try {
    return JSON.parse(run.stdout);
  } catch {
    throw new Error(`knip printed no JSON report:\n${run.stdout}\n${run.stderr}`);
  }
}

/**
 * Check one project against its baseline, and with `prune` rewrite the baseline without its stale
 * entries. A prune never adds a finding, so a new one still fails.
 * @param {{ cwd: string, baselinePath: string, workspaces?: readonly string[], prune: boolean }} options
 *   The project root, the baseline's absolute path, the workspaces (the repo's three by default), and
 *   whether to prune.
 * @returns {string[]} The problems found; none is a pass.
 */
export function checkDeadCode({ cwd, baselinePath, workspaces = WORKSPACES, prune }) {
  /** @type {unknown} */
  const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
  if (!Array.isArray(baseline) || !baseline.every((key) => typeof key === 'string')) {
    return [`  ${baselinePath} is not a flat array of strings`];
  }
  const found = findingKeys(runKnip(cwd, workspaces));
  const { added, stale } = compareBaseline(found, baseline);
  const problems = added.map(
    (key) => `  new finding: ${key} (nothing in production reaches it; remove it or give it a caller)`,
  );
  if (prune) {
    if (stale.length > 0) {
      const current = new Set(found);
      const kept = baseline.filter((key) => current.has(key));
      writeFileSync(baselinePath, `${JSON.stringify(kept, null, 2)}\n`);
      console.error(`check-dead-code: pruned ${stale.length} stale entries, ${kept.length} remain`);
    }
  } else {
    for (const key of stale) {
      problems.push(`  stale baseline entry: ${key} (knip no longer reports it; run npm run check:dead-code -- --prune)`);
    }
  }
  return problems;
}

/**
 * Parse the command line.
 * @param {string[]} argv - The arguments after the script path.
 * @returns {{ prune: boolean }} Whether to prune.
 * @throws {Error} On any argument but `--prune`.
 */
export function parseArgs(argv) {
  const unknown = argv.filter((arg) => arg !== '--prune');
  if (unknown.length > 0) throw new Error(`unknown argument: ${unknown.join(' ')}\nusage: check-dead-code.mjs [--prune]`);
  return { prune: argv.includes('--prune') };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCheck('check-dead-code', () => {
    const { prune } = parseArgs(process.argv.slice(2));
    return checkDeadCode({ cwd: ROOT, baselinePath: join(ROOT, BASELINE_PATH), prune });
  });
}
