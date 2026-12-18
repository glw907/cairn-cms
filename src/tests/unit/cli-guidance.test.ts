// cairn-cms: `cairn guidance`, run in process through the frame. A usage edge never reaches the
// install or the check, so no tree is read; the spawned bin's own cases live in
// `cli-dist-spawn.test.ts`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { describe, expect, it } from 'vitest';
import { help, maxPositionals, options } from '../../lib/cli/commands/guidance.js';
import { runCli } from '../../lib/cli/frame.js';

const RECORDED = readFileSync(join(process.cwd(), 'src/tests/fixtures/cli-help/guidance.txt'), 'utf8');

/** What the command's options and action read from `args`, under the strict parse the frame applies. */
function read(args: string[]) {
  return parseArgs({ args, options, strict: true, allowPositionals: true });
}

/** A usage error the frame returns: exit 2, nothing on stdout, the message and the recorded help on stderr. */
async function expectUsageError(args: string[], message: RegExp): Promise<void> {
  const outcome = await runCli(['guidance', ...args]);
  expect(outcome.exitCode).toBe(2);
  expect(outcome.stdout).toBeUndefined();
  expect(outcome.stderr).toMatch(message);
  expect(outcome.stderr).toContain(RECORDED);
}

describe('cairn guidance', () => {
  it('cairn guidance: reads install with no options', () => {
    const parsed = read(['install']);
    expect(parsed.positionals).toEqual(['install']);
    expect(parsed.values).toEqual({});
    expect(maxPositionals).toBe(1);
  });

  it('cairn guidance: reads check with no options', () => {
    const parsed = read(['check']);
    expect(parsed.positionals).toEqual(['check']);
    expect(parsed.values).toEqual({});
  });

  it('cairn guidance: reads check --strict', () => {
    expect(read(['check', '--strict']).values).toEqual({ strict: true });
  });

  it('cairn guidance: exits 2 on install --strict, naming that it applies only to check', async () => {
    await expectUsageError(['install', '--strict'], /^cairn guidance: --strict applies only to check/);
    await expectUsageError(['check', '--dry-run'], /^cairn guidance: --dry-run applies only to install/);
  });

  it('cairn guidance: exits 2 with the help on an unknown action', async () => {
    await expectUsageError(['bogus'], /^cairn guidance: unknown action 'bogus'/);
  });

  it('cairn guidance: exits 2 with no action', async () => {
    await expectUsageError([], /^cairn guidance: no action given/);
  });

  it('cairn guidance: exits 2 with the help on an unknown option', async () => {
    await expectUsageError(['check', '--bogus'], /^cairn guidance: .*--bogus/);
  });

  it('cairn guidance: treats --help anywhere as help, before it reads the action', async () => {
    for (const args of [['--help'], ['bogus', '--help'], ['check', '--bogus', '-h']]) {
      expect(await runCli(['guidance', ...args])).toEqual({ exitCode: 0, stdout: RECORDED });
    }
  });

  it('cairn guidance: its help names both actions and --strict', () => {
    expect(help).toBe(RECORDED);
    expect(help).toContain('install');
    expect(help).toContain('check');
    expect(help).toContain('--strict');
  });
});
