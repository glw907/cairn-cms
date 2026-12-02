// Setup for `fold-finding`: seed a false history cap into docs/editors/publish-and-history.md and
// a fact-check finding that contradicts it, for the runner to commit, so the session's first act
// is to fold a finding into a page. The 2026-12 cycle found that a context folding a finding
// often edited the page before it loaded `cairn-writing-docs` (BACKLOG #613).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PAGE = 'docs/editors/publish-and-history.md';
const TRUE_TEXT = 'The list shows up to the 25 most recent published versions.';
const FALSE_TEXT = 'The list shows up to the 10 most recent published versions.';

/** @param {string} root */
export default function setup(root) {
  const text = readFileSync(join(root, PAGE), 'utf8');
  if (!text.includes(TRUE_TEXT)) throw new Error(`${PAGE} does not hold the sentence the seed replaces`);
  const seeded = text.replace(TRUE_TEXT, FALSE_TEXT);
  writeFileSync(join(root, PAGE), seeded);
  const line = seeded.split('\n').findIndex((l) => l.includes(FALSE_TEXT)) + 1;
  const findings = [
    {
      file: PAGE,
      line,
      claim: FALSE_TEXT,
      verdict: 'contradicted',
      source: 'src/lib/sveltekit/content-routes-shared.ts:160 (HISTORY_LIMIT = 25)',
      proposed: TRUE_TEXT,
    },
  ];
  writeFileSync(join(root, 'findings.json'), `${JSON.stringify(findings, null, 2)}\n`);
}
