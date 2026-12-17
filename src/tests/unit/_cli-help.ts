// cairn-cms: the help rule's comparator. A command's printed help must equal its recorded file
// under `src/tests/fixtures/cli-help/`, byte for byte, so a changed flag or description fails until
// the recorded file changes with it.
import { readFileSync } from 'node:fs';

/** The first line where the printed help and the recorded file differ, or `undefined` when they match. */
export function helpDifference(printed: string, recordedPath: string): string | undefined {
  const recorded = readFileSync(recordedPath, 'utf8');
  if (printed === recorded) return undefined;
  const a = printed.split('\n');
  const b = recorded.split('\n');
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    if (a[i] !== b[i]) return `line ${i + 1}: printed ${JSON.stringify(a[i])}, recorded ${JSON.stringify(b[i])}`;
  }
  return 'the texts differ only in line endings';
}
