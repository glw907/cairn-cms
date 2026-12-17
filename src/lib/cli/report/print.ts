// cairn-cms: the one place a `cairn` command writes to the streams. It sets `process.exitCode`
// and never calls `process.exit`, so a piped stdout flushes the whole report before the process
// ends.
import type { Outcome } from '../command.js';

/** Prints an outcome's JSON and text on their streams and sets the process exit code from it. */
export function printOutcome(outcome: Outcome): void {
  if (outcome.json !== undefined) console.log(JSON.stringify(outcome.json, null, 2));
  if (outcome.stdout) console.log(withoutFinalNewline(outcome.stdout));
  if (outcome.stderr) console.error(withoutFinalNewline(outcome.stderr));
  process.exitCode = outcome.exitCode;
}

/** Drops one final newline, since `console.log` adds one back. */
function withoutFinalNewline(text: string): string {
  return text.endsWith('\n') ? text.slice(0, -1) : text;
}
