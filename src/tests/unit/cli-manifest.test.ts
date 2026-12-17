// cairn-cms: `cairn manifest`, run in process through the frame. The usage edges never reach
// `writeManifest`, so no Vite config is read; the spawned bin's own cases live in
// `cli-dist-spawn.test.ts`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { describe, expect, it } from 'vitest';
import { help, maxPositionals, options } from '../../lib/cli/commands/manifest.js';
import { runCli } from '../../lib/cli/frame.js';

const RECORDED = readFileSync(join(process.cwd(), 'src/tests/fixtures/cli-help/manifest.txt'), 'utf8');

describe('cairn manifest', () => {
  it('cairn manifest: reads no arguments', () => {
    const parsed = parseArgs({ args: [], options, strict: true, allowPositionals: true });
    expect(parsed.values).toEqual({});
    expect(parsed.positionals).toEqual([]);
    expect(maxPositionals).toBe(0);
  });

  it('cairn manifest: prints its help on --help', async () => {
    const outcome = await runCli(['manifest', '--help']);
    expect(outcome).toEqual({ exitCode: 0, stdout: RECORDED });
    expect(help).toBe(RECORDED);
  });

  it('cairn manifest: exits 2 with the help on an unknown option', async () => {
    const outcome = await runCli(['manifest', '--bogus']);
    expect(outcome.exitCode).toBe(2);
    expect(outcome.stdout).toBeUndefined();
    expect(outcome.stderr).toMatch(/^cairn manifest: .*--bogus/);
    expect(outcome.stderr).toContain(RECORDED);
  });

  it('cairn manifest: exits 2 on a positional argument', async () => {
    const outcome = await runCli(['manifest', 'extra']);
    expect(outcome.exitCode).toBe(2);
    expect(outcome.stderr).toContain("cairn manifest: unexpected argument 'extra'");
    expect(outcome.stderr).toContain(RECORDED);
  });
});
