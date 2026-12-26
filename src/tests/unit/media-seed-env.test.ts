// cairn-cms: cairn-media-seed can't import the `cairn` command's child.ts, so each holds its own list
// of names a child doesn't inherit. This test plants a value under every name either file spells, starts
// a real child from each, and compares what the two children are missing.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { runNpx } from '../../../packages/cairn-cms-dev/src/media-seed/child.js';
import { runChild } from '../../lib/cli/site/child.js';

const FILES = ['src/lib/cli/site/child.ts', 'packages/cairn-cms-dev/src/media-seed/child.ts'];
let scratch: string;

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), 'cairn-seed-env-'));
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(scratch, { recursive: true, force: true });
});

it('the seed tool and cairn withhold the same names', async () => {
  const spelled = FILES.flatMap((file) => readFileSync(file, 'utf8').match(/(?<=['"`])[A-Z][A-Z0-9_]+(?=['"`])/g) ?? []);
  // PATH stays real, since the child is found on it.
  const names = [...new Set(spelled)].filter((name) => name !== 'PATH').sort();
  for (const name of names) vi.stubEnv(name, 'planted');
  const program = 'console.log(JSON.stringify(process.env));\n';
  writeFileSync(join(scratch, 'npx'), `#!${process.execPath}\n${program}`, { mode: 0o755 });
  vi.stubEnv('PATH', `${scratch}${delimiter}${process.env.PATH}`);

  const missing = (stdout: string): string[] => {
    const seen = JSON.parse(stdout);
    return names.filter((name) => !(name in seen));
  };
  const cairn = missing((await runChild('npx', [], { cwd: scratch })).stdout);
  const seedTool = missing(String(runNpx([], scratch)));
  expect(cairn).toContain('CLOUDFLARE_API_TOKEN');
  expect(seedTool).toEqual(cairn);
});
