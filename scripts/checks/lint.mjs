// Lint the paths eslint.config.js names in LINT_TARGETS, so `npm run lint` and the comment gate
// read the one list a linted script joins. Prints ESLint's stylish report and sets a nonzero exit
// code on any error, as the eslint command does.
import { ESLint } from 'eslint';
import { LINT_TARGETS } from '../../eslint.config.js';
import { repoRoot } from '../repo-root.mjs';

const eslint = new ESLint({ cwd: repoRoot(import.meta.url) });
const results = await eslint.lintFiles(LINT_TARGETS);
const report = await (await eslint.loadFormatter('stylish')).format(results);
if (report) console.log(report);
process.exitCode = results.some((result) => result.errorCount > 0) ? 1 : 0;
