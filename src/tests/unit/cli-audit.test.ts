// cairn-cms: `cairn audit`, run in process through the frame. A usage edge never reaches the
// audit, so no tree is read; the spawned bin's own cases live in `cli-dist-spawn.test.ts`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { describe, expect, it } from 'vitest';
import { help, maxPositionals, options } from '../../lib/cli/commands/audit.js';
import { runCli } from '../../lib/cli/frame.js';

const RECORDED = readFileSync(join(process.cwd(), 'src/tests/fixtures/cli-help/audit.txt'), 'utf8');

/** What the command's options read from `args`, under the strict parse the frame applies. */
function read(args: string[]) {
  return parseArgs({ args, options, strict: true, allowPositionals: true });
}

/** A usage error the frame returns: exit 2, nothing on stdout, the message and the recorded help on stderr. */
async function expectUsageError(args: string[], message: RegExp): Promise<void> {
  const outcome = await runCli(['audit', ...args]);
  expect(outcome.exitCode).toBe(2);
  expect(outcome.stdout).toBeUndefined();
  expect(outcome.stderr).toMatch(message);
  expect(outcome.stderr).toContain(RECORDED);
}

describe('cairn audit', () => {
  it('cairn audit: reads a bare invocation as the static audit', () => {
    const parsed = read([]);
    expect(parsed.values).toEqual({});
    expect(parsed.positionals).toEqual([]);
    expect(maxPositionals).toBe(0);
  });

  it('cairn audit: reads --config with its path', () => {
    expect(read(['--config', 'audit.json']).values).toEqual({ config: 'audit.json' });
  });

  it('cairn audit: exits 2 with the help on an unknown option', async () => {
    await expectUsageError(['--sideways'], /^cairn audit: .*--sideways/);
  });

  it('cairn audit: exits 2 when --config has no value', async () => {
    await expectUsageError(['--config'], /^cairn audit: .*--config/);
  });

  it('cairn audit: exits 2 on the removed --rendered flag and norms subcommand', async () => {
    await expectUsageError(['--rendered'], /^cairn audit: .*--rendered/);
    await expectUsageError(['norms', 'x'], /^cairn audit: unexpected argument 'norms'/);
  });

  it('cairn audit: prints its help and runs no audit on --help', async () => {
    const outcome = await runCli(['audit', '--help']);
    expect(outcome).toEqual({ exitCode: 0, stdout: RECORDED });
    expect(help).toBe(RECORDED);
  });

  it('cairn audit: reads a single --rule', () => {
    expect(read(['--rule', 'motion-reduced-delay']).values).toEqual({ rule: ['motion-reduced-delay'] });
  });

  it('cairn audit: reads --rule repeated, in the order given', () => {
    expect(read(['--rule', 'viewport-overflow', '--rule', 'panel-width']).values).toEqual({
      rule: ['viewport-overflow', 'panel-width'],
    });
  });

  it('cairn audit: exits 2 when --rule has no value', async () => {
    await expectUsageError(['--rule'], /^cairn audit: .*--rule/);
  });

  it('cairn audit: reads --fail-on advisory and error', () => {
    expect(read(['--fail-on', 'advisory']).values).toEqual({ 'fail-on': 'advisory' });
    expect(read(['--fail-on', 'error']).values).toEqual({ 'fail-on': 'error' });
  });

  it('cairn audit: leaves the failing tier at error on a bare call', () => {
    expect(read([]).values['fail-on']).toBeUndefined();
  });

  it('cairn audit: exits 2 on an unknown --fail-on value', async () => {
    await expectUsageError(['--fail-on', 'warning'], /^cairn audit: --fail-on takes error or advisory, not warning/);
  });

  it('cairn audit: exits 2 when --fail-on has no value', async () => {
    await expectUsageError(['--fail-on'], /^cairn audit: .*--fail-on/);
  });
});
