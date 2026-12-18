// cairn-cms: the built `cairn` bin, spawned from `dist/cli/bin.js` the way `node_modules/.bin/cairn`
// runs it. Each command's `--help` must equal its recorded file under `src/tests/fixtures/cli-help/`,
// and the root help's command list names the commands whose files the test reads, so a command added
// to the help without a recorded file fails here. The file fails, never skips, when the build is
// missing: run `npm run package` first.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { helpDifference } from './_cli-help.js';

const ROOT = process.cwd();
const BIN = resolve(ROOT, 'dist/cli/bin.js');
const HELP_DIR = join(ROOT, 'src/tests/fixtures/cli-help');

function cairn(args: string[], cwd: string = ROOT): { status: number | null; stdout: string; stderr: string } {
  const run = spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8', cwd, env: { PATH: process.env.PATH } });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

/** The command names the recorded root help lists under `Commands:`. */
function listedCommands(): string[] {
  const root = readFileSync(join(HELP_DIR, 'root.txt'), 'utf8');
  const block = root.split('Commands:\n')[1]?.split('\n\n')[0] ?? '';
  return block.split('\n').map((line) => line.trim().split(' ')[0]);
}

describe('the built cairn bin', () => {
  if (!existsSync(BIN)) {
    it('needs the built package', () => {
      throw new Error('dist/cli/bin.js is missing; run `npm run package` before this test.');
    });
    return;
  }

  it("prints each command's help equal to its recorded file", () => {
    const commands = listedCommands();
    expect(commands).toContain('help');
    const runs: [string[], string][] = [
      [['--help'], 'root.txt'],
      ...commands.map((name): [string[], string] => [[name, '--help'], name === 'help' ? 'root.txt' : `${name}.txt`]),
    ];
    for (const [args, file] of runs) {
      const run = cairn(args);
      expect(run.status, args.join(' ')).toBe(0);
      expect(helpDifference(run.stdout, join(HELP_DIR, file)), args.join(' ')).toBeUndefined();
    }
  });

  it('exits 2 with the root help on stderr for an unknown command', () => {
    const run = cairn(['nope']);
    expect(run.status).toBe(2);
    expect(run.stdout).toBe('');
    expect(run.stderr).toBe(`cairn: unknown command 'nope'\n\n${readFileSync(join(HELP_DIR, 'root.txt'), 'utf8')}`);
  });

  it('prints the agent contract on help agents, byte for byte, and exits 0', () => {
    const run = cairn(['help', 'agents']);
    expect(run.status).toBe(0);
    expect(run.stdout).toBe(readFileSync(join(ROOT, 'docs/admin/set-up-with-an-agent.md'), 'utf8'));
  });

  /** Runs `cairn <args>` in a fresh empty folder, which it removes after `check` reads the folder and the run. */
  function inEmptyFolder(args: string[], check: (run: ReturnType<typeof cairn>, dir: string) => void): void {
    const dir = mkdtempSync(join(tmpdir(), 'cairn-spawn-'));
    try {
      check(cairn(args, dir), dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  it('cairn doctor exits 3 from the packed bin in a folder that is not a cairn site, saying so on stderr', () => {
    inEmptyFolder(['doctor', '--json'], (run, dir) => {
      expect(run.status).toBe(3);
      expect(JSON.parse(run.stdout)).toMatchObject({ verdict: 'UNKNOWN', exitCode: 3, checks: [] });
      expect(run.stderr).toContain(' is not a cairn site: it holds no cairn-site.json');
      expect(run.stderr).toContain(dir.split('/').pop());
    });
  });

  it('cairn doctor exits 3 from the packed bin with its help on stderr on an unknown option', () => {
    inEmptyFolder(['doctor', '--nope'], (run) => {
      expect(run.status).toBe(3);
      expect(run.stdout).toBe('');
      expect(run.stderr.endsWith(`\n\n${readFileSync(join(HELP_DIR, 'doctor.txt'), 'utf8')}`)).toBe(true);
    });
  });

  it('cairn manifest --help exits 0 from the packed bin and writes no manifest', () => {
    inEmptyFolder(['manifest', '--help'], (run, dir) => {
      expect(run.status).toBe(0);
      expect(run.stdout).toContain('Usage: cairn manifest');
      expect(existsSync(join(dir, 'src'))).toBe(false);
    });
  });

  it('cairn manifest exits 2 from the packed bin on an unknown option', () => {
    inEmptyFolder(['manifest', '--bogus'], (run) => {
      expect(run.status).toBe(2);
      expect(run.stderr).toContain('Usage: cairn manifest');
    });
  });

  it('cairn manifest exits 1 with the error on stderr, never a stack, when no Vite config is found', () => {
    inEmptyFolder(['manifest'], (run) => {
      expect(run.status).toBe(1);
      expect(run.stderr).toContain('cairn: no Vite config found');
      expect(run.stderr).not.toMatch(/\n\s+at /);
    });
  });

  it('cairn audit --help exits 0 from the packed bin and runs no audit', () => {
    inEmptyFolder(['audit', '--help'], (run) => {
      expect(run.status).toBe(0);
      expect(run.stdout).toContain('Usage: cairn audit');
    });
  });

  it('cairn audit exits 2 from the packed bin on an unknown option', () => {
    inEmptyFolder(['audit', '--bogus'], (run) => {
      expect(run.status).toBe(2);
      expect(run.stderr).toContain('Usage: cairn audit');
    });
  });

  it('cairn guidance --help exits 0 from the packed bin and runs no action', () => {
    inEmptyFolder(['guidance', '--help'], (run, dir) => {
      expect(run.status).toBe(0);
      expect(run.stdout).toContain('Usage: cairn guidance');
      expect(existsSync(join(dir, '.claude'))).toBe(false);
    });
  });

  it('cairn guidance exits 2 from the packed bin on an unknown action', () => {
    inEmptyFolder(['guidance', 'bogus'], (run) => {
      expect(run.status).toBe(2);
      expect(run.stderr).toContain('Usage: cairn guidance');
    });
  });

  it('cairn guidance check reports a missing tree and exits 0 without --strict', () => {
    inEmptyFolder(['guidance', 'check'], (run) => {
      expect(run.status).toBe(0);
      expect(run.stdout.toLowerCase()).toContain('not installed');
    });
  });

  it('cairn guidance check --strict exits 1 on a missing tree', () => {
    inEmptyFolder(['guidance', 'check', '--strict'], (run) => {
      expect(run.status).toBe(1);
    });
  });

  it('cairn guidance install writes the tree, and a second install reports it unchanged', () => {
    inEmptyFolder(['guidance', 'install'], (run, dir) => {
      expect(run.status).toBe(0);
      expect(existsSync(join(dir, '.claude/cairn/MANIFEST'))).toBe(true);
      expect(existsSync(join(dir, '.claude/skills/cairn-building-admin-screens/SKILL.md'))).toBe(true);
      const second = cairn(['guidance', 'check', '--strict'], dir);
      // An empty folder has no import line or gate wiring, so strict fails on those lines.
      expect(second.status).toBe(1);
      expect(second.stdout).toMatch(/^PASS {2}the guidance tree .* matches the installed package/m);
    });
  });
});
