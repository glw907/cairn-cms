// The engine package as an in-memory site's node_modules holds it, for the audit tests that read a
// site's stylesheet chain: the real public sheet and stock sheets under the exports a theme names.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const PACKAGE = '/site/node_modules/@glw907/cairn-cms';

/** Each published sheet: its export key and its path under `dist`, read from its source in `src/lib`. */
const SHEETS: [key: string, dist: string][] = [
  ['./cairn-public.css', 'public/cairn-public.css'],
  ['./stock/tokens.css', 'stock/tokens.css'],
  ['./stock/prose.css', 'stock/prose.css'],
  ['./stock/composition.css', 'stock/composition.css'],
];

/** The in-memory files of the engine package under `/site/node_modules`, keyed by absolute path. */
export function engineSheets(): Record<string, string> {
  const files: Record<string, string> = {
    [`${PACKAGE}/package.json`]: JSON.stringify({
      name: '@glw907/cairn-cms',
      exports: Object.fromEntries(SHEETS.map(([key, dist]) => [key, `./dist/${dist}`])),
    }),
  };
  for (const [, dist] of SHEETS) files[`${PACKAGE}/dist/${dist}`] = readFileSync(`${REPO}src/lib/${dist}`, 'utf8');
  return files;
}
