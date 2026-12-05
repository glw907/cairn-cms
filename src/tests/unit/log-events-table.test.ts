// The log-event vocabulary is public-observable API (see src/lib/log/events.ts's own header), so
// the packaged skill's table is the contract, not a description of it: a name added to
// CAIRN_LOG_EVENTS with no matching row, or a stale row for a name no longer in it, is a silent doc
// drift the R6 rename table exists to close.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CAIRN_LOG_EVENTS } from '../../lib/log/events.js';

const ROOT = resolve(__dirname, '../../..');

/** Every event name in the `CairnLogEvent` union, read from the table it derives from. */
function unionEventNames(): string[] {
  return [...CAIRN_LOG_EVENTS].sort();
}

/** Every event name documented as a table row's first cell in the packaged skill's log-events reference. */
function tableEventNames(): string[] {
  const doc = readFileSync(resolve(ROOT, 'skills/cairn-extending-a-site/references/log-events.md'), 'utf-8');
  return [...doc.matchAll(/^\|\s*`([a-z][a-z0-9_.]*)`\s*\|/gm)].map((m) => m[1]).sort();
}

describe('the log-event vocabulary matches its packaged table 1:1', () => {
  it('documents every event the union declares, and declares no event the table does not', () => {
    const union = unionEventNames();
    const table = tableEventNames();
    expect(union.length).toBeGreaterThan(0);
    expect(table).toEqual(union);
  });
});
