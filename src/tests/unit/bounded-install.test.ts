// cairn-cms: the bounded-install action's `run` script, executed under the shell GitHub gives a
// composite step (`bash -eo pipefail`) with stub commands first on PATH. Run 48145201542 stalled in
// `apt-get` under `sudo`, which the install timeout's kill never reaches, so a `--with-deps` install
// writes the dpkg lock wait before attempt 1 and ends a lingering apt-get before its retry.
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { parse } from 'yaml';

const REPO_ROOT = resolve(__dirname, '../../..');
const ACTION = parse(readFileSync(resolve(REPO_ROOT, '.github/actions/bounded-install/action.yml'), 'utf8')) as {
  runs: { steps: { run: string }[] };
};
const SCRIPT = ACTION.runs.steps[0].run;

interface Outcome {
  status: number | null;
  stdout: string;
  log: string[];
  aptConf: string;
}

/**
 * Runs the action's script with the install command `program` stubbed to fail its first call. Every
 * stub appends one line to a shared log, so the order of installs and apt cleanup is readable.
 */
function run(program: 'npx' | 'npm', command: string, { pkillRc = 0, dpkgRc = 0 } = {}): Outcome {
  const dir = mkdtempSync(resolve(tmpdir(), 'bounded-install-'));
  const log = resolve(dir, 'log');
  const aptConf = resolve(dir, 'apt.conf');
  const stub = (name: string, body: string[]): void => {
    writeFileSync(resolve(dir, name), ['#!/bin/bash', ...body].join('\n'));
    chmodSync(resolve(dir, name), 0o755);
  };
  stub(program, [
    `echo "${program} $*" >> "${log}"`,
    `echo "install attempt $(grep -c '^${program} ' "${log}")"`,
    `[ "$(grep -c '^${program} ' "${log}")" -gt 1 ]`
  ]);
  stub('sudo', [
    'echo "sudo $*" >> "' + log + '"',
    `case "$1" in`,
    `  tee) cat > "${aptConf}" ;;`,
    `  pkill) exit ${pkillRc} ;;`,
    `  dpkg) exit ${dpkgRc} ;;`,
    'esac'
  ]);
  // Only the 9.5-minute watchdog sleeps for real, so the pauses between steps cost no time.
  stub('sleep', ['[ "$1" = 570 ] && exec /bin/sleep 570', 'exit 0']);
  const result = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', SCRIPT], {
    encoding: 'utf8',
    env: {
      PATH: `${dir}:${process.env.PATH}`,
      INSTALL_CMD: command,
      INSTALL_CLEAN: '',
      DUMP_SCRIPT: '/bin/true'
    }
  });
  const read = (path: string): string => {
    try {
      return readFileSync(path, 'utf8');
    } catch {
      return '';
    }
  };
  return {
    status: result.status,
    stdout: result.stdout,
    log: read(log).split('\n').filter(Boolean),
    aptConf: read(aptConf)
  };
}

const PLAYWRIGHT = 'npx --prefix examples/showcase playwright install --with-deps chromium';

describe('bounded-install', () => {
  it('ends a lingering apt-get and retries a stalled playwright install', () => {
    const out = run('npx', PLAYWRIGHT);
    expect(out.status).toBe(0);
    expect(out.log).toEqual([
      expect.stringMatching(/^sudo tee /),
      expect.stringMatching(/^npx /),
      'sudo pkill -x apt-get',
      'sudo pkill -KILL -x apt-get',
      'sudo dpkg --configure -a',
      expect.stringMatching(/^npx /)
    ]);
  });

  it('retries when pkill finds no apt-get and dpkg --configure fails', () => {
    const out = run('npx', PLAYWRIGHT, { pkillRc: 1, dpkgRc: 1 });
    expect(out.status).toBe(0);
    expect(out.log.filter((line) => line.startsWith('npx '))).toHaveLength(2);
    expect(out.log).toContain('sudo dpkg --configure -a');
  });

  it('runs no apt cleanup for an npm install', () => {
    const out = run('npm', 'npm ci');
    expect(out.status).toBe(0);
    expect(out.log).toEqual([expect.stringMatching(/^npm /), expect.stringMatching(/^npm /)]);
  });

  it('writes the dpkg lock wait before the first attempt', () => {
    const out = run('npx', PLAYWRIGHT);
    expect(out.aptConf).toContain('DPkg::Lock::Timeout "60";');
    expect(out.log[0]).toMatch(/^sudo tee .*\/etc\/apt\/apt\.conf\.d\//);
    const lines = out.stdout.split('\n');
    expect(lines.findIndex((line) => line.includes('dpkg lock wait'))).toBeGreaterThanOrEqual(0);
    expect(lines.findIndex((line) => line.includes('dpkg lock wait'))).toBeLessThan(
      lines.findIndex((line) => line === 'install attempt 1')
    );
  });
});
