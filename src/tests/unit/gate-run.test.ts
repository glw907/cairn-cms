// run-gate.sh's start forms against a fake `cleanroom`, a fake `tmux`, and a stub `gate.mjs`:
// what `naive`, `scripted`, `probe`, `grade`, and `shell` run, what `sweep --apply` clears, and every
// reason `naive` and `sweep --apply` refuse. The real clean room is never run, and no secret store is read: the rig's
// HOME holds a secrets file of stub values.
import { describe, it, expect, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';

const CF = 'cfut_StubCleanroomTokenNeverPrinted';
const GH = 'ghp_StubMachineTokenNeverPrinted';
const MAIL = 'stub-mail-password-never-printed';
const TEMPLATE = '{"template":true}\n';
const SHA = createHash('sha256').update(TEMPLATE).digest('hex');
const GOAL = 'Set up a new cairn site and sign in as owner. cairn is at https://github.com/glw907/cairn-cms.';

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const sh = (body: string) => `#!/usr/bin/env bash\n${body}\n`;

function rig(options: { ledger?: object[]; probes?: object[]; sweepCount?: number } = {}) {
  const base = mkdtempSync(join(tmpdir(), 'gate-run-'));
  dirs.push(base);
  const home = join(base, 'home');
  const bin = join(base, 'bin');
  const gate = join(base, 'gate');
  const root = join(base, 'cr');
  for (const dir of [home, bin, gate, root, join(home, '.local', 'share', 'cleanroom')]) mkdirSync(dir, { recursive: true });
  const exe = (name: string, body: string) => writeFileSync(join(bin, name), sh(body), { mode: 0o755 });
  const log = (name: string) => join(base, `${name}.log`);

  exe('cleanroom', `echo "$@" >> "${log('cleanroom')}"\ncase "$1" in\n  init) mkdir -p "${root}/$2/run" "${root}/$2/home" ;;\n  cost) echo '$1.00' ;;\nesac`);
  // `tmux list-sessions` reads the sessions the test planted, per socket; every other call is logged whole.
  exe(
    'tmux',
    [
      `echo "$@" >> "${log('tmux')}"`,
      'if [ "$1" = -S ]; then sock=scripted; shift 2; else sock=default; fi',
      `if [ "$1" = list-sessions ]; then cat "${base}/sessions-$sock" 2>/dev/null || exit 1; fi`,
    ].join('\n'),
  );
  exe('id', 'exit 1');
  exe('npm', 'case "$2" in\n  @glw907/cairn-cms@gate) echo 0.99.0-rc.4 ;;\n  create-cairn-site@gate) echo 2.0.0-rc.4 ;;\n  *) exit 1 ;;\nesac');
  copyFileSync(resolve('scripts/gate/run-gate.sh'), join(gate, 'run-gate.sh'));
  writeFileSync(
    join(gate, 'gate.mjs'),
    `import { appendFileSync } from 'node:fs';\nappendFileSync(${JSON.stringify(log('gate'))}, process.argv.slice(2).join(' ') + '\\n');\nconsole.log('sweep: ' + (process.env.GATE_STUB_COUNT ?? '0') + ' target(s) to delete, 0 old gate name(s), 0 record(s) on the address');\n`,
  );
  writeFileSync(
    join(gate, 'grade.mjs'),
    `import { appendFileSync } from 'node:fs';\nappendFileSync(${JSON.stringify(log('grade'))}, process.argv.slice(2).join(' ') + ' | ' + Object.keys(process.env).sort().join(',') + '\\n');\n`,
  );
  writeFileSync(join(home, '.local', 'secrets'), `CF_WS_CAIRN_CLEANROOM_TOKEN=${CF}\nGITHUB_TEST_TOKEN=${GH}\nSTALWART_PASSWORD_CAIRN_GATE=${MAIL}\nUNRELATED_SECRET=leaks-if-inherited\n`);
  writeFileSync(join(home, '.local', 'share', 'cleanroom', 'settings.json'), TEMPLATE);
  const write = (name: string, rows: object[]) => writeFileSync(join(root, name), rows.map((row) => JSON.stringify(row)).join('\n') + '\n');
  write('ledger.jsonl', options.ledger ?? []);
  write('probes.jsonl', options.probes ?? [{ sha256: SHA, verdict: 'pass', path: 'x' }]);
  writeFileSync(join(base, 'transcript.jsonl'), '{}\n');

  const env = (extra: Record<string, string> = {}) => ({
    PATH: `${bin}:${process.env.PATH}`,
    HOME: home,
    CLEANROOM_ROOT: root,
    GATE_STUB_COUNT: String(options.sweepCount ?? 0),
    ...extra,
  });
  const run = (args: string[], extra: Record<string, string> = {}) =>
    spawnSync('bash', [join(gate, 'run-gate.sh'), ...args], { env: env(extra), encoding: 'utf8', timeout: 60_000 });
  const read = (name: string) => (existsSync(log(name)) ? readFileSync(log(name), 'utf8') : '');
  const sessions = (names: string[], sock = 'default') => writeFileSync(join(base, `sessions-${sock}`), `${names.join('\n')}\n`);
  return { base, home, bin, gate, root, run, read, sessions, exe, env, transcript: join(base, 'transcript.jsonl') };
}

const naive = (r: ReturnType<typeof rig>, extra: Record<string, string> = {}) => r.run(['naive', '--round', 'round-9'], extra);
const row = (name: string, over: Record<string, unknown> = {}) => ({ name, state: 'exited', cost: 1, ...over });
/** The rows of `count` agent runs of one round: the one the script writes, then the one `cleanroom` keeps. */
const agentRuns = (count: number, round: string, day = 0) =>
  Array.from({ length: count }, (_, i) => `2611${String(day + i + 1).padStart(2, '0')}0000`).flatMap((name) => [
    row(name, { state: 'starting', leg: 'naive', round, plugin: false, version: '0.99.0-rc.4' }),
    row(name),
  ]);
const idOf = (stdout: string) => /run id: (\d{10})/.exec(stdout)?.[1] as string;
const ledgerOf = (r: ReturnType<typeof rig>) =>
  readFileSync(join(r.root, 'ledger.jsonl'), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));

describe('naive', () => {
  it('prints the run id, session, and run directory, then starts the stand-in and the run', () => {
    const r = rig();
    const result = naive(r);
    expect(result.status).toBe(0);
    const id = /^run id: (\d{10})$/m.exec(result.stdout)?.[1] as string;
    expect(id).toMatch(/^\d{10}$/);
    expect(result.stdout).toContain(`session: cleanroom-${id}`);
    expect(result.stdout).toContain(`run dir: ${r.root}/${id}/run`);
    const cleanroom = r.read('cleanroom').split('\n');
    expect(cleanroom).toContain(`init ${id}`);
    expect(cleanroom).toContain(
      `run ${id} --goal ${GOAL} --secret CF_WS_CAIRN_CLEANROOM_TOKEN:CAIRN_CF_SETUP_TOKEN --secret CLAUDE_CLEANROOM_OAUTH_TOKEN:CLAUDE_CODE_OAUTH_TOKEN --env npm_config_tag=gate --cap-usd 20 --cap-min 60`,
    );
    const tmux = r.read('tmux');
    expect(tmux).toContain(`new-session -d -s cleanroom-${id}-stand-in`);
    expect(tmux).toContain('stand-in.mjs');
  });

  it("puts --headed on the stand-in's command line only when it was asked for", () => {
    const standIn = (args: string[]) => {
      const r = rig();
      const result = r.run(['naive', '--round', 'round-9', ...args]);
      expect(result.status, result.stderr).toBe(0);
      return r.read('tmux').split('\n').find((line) => line.includes('stand-in.mjs'))!;
    };
    expect(standIn(['--headed'])).toMatch(/stand-in\.mjs \S+\/run --headed/);
    expect(standIn([])).not.toContain('--headed');
  });

  it('records the leg, the commit, and the candidate versions beside the run', () => {
    const r = rig();
    const id = idOf(naive(r).stdout);
    const harness = JSON.parse(readFileSync(join(r.root, id, 'run', 'harness.json'), 'utf8'));
    expect(harness).toMatchObject({ leg: 'naive', id, siteName: `Cairn gate ${id}`, candidate: { engine: '0.99.0-rc.4', tool: '2.0.0-rc.4' } });
    expect(Date.parse(harness.begin)).not.toBeNaN();
  });

  it('hands the stand-in its names in a 0600 file, never in argv, and keeps the Cloudflare token out', () => {
    const r = rig();
    const id = idOf(naive(r, { GATE_OWNER_EMAIL: 'owner@example.test', DISPLAY: ':7' }).stdout);
    const everything = r.read('tmux') + r.read('cleanroom') + r.read('gate');
    for (const value of [CF, GH, MAIL, 'leaks-if-inherited']) expect(everything).not.toContain(value);
    const dir = join(r.home, '.local', 'state', 'cairn-gate', 'cairn-gate');
    const file = join(dir, `${id}-stand-in.env`);
    expect(statSync(file).mode & 0o777).toBe(0o600);
    const text = readFileSync(file, 'utf8');
    expect(text).toContain('export GITHUB_TEST_TOKEN=');
    expect(text).toContain('export STALWART_PASSWORD_CAIRN_GATE=');
    expect(text).toContain(`export GATE_SITE_NAME=Cairn\\ gate\\ ${id}`);
    expect(text).toContain('export GATE_OWNER_EMAIL=owner@example.test');
    expect(text).toContain('export DISPLAY=:7');
    expect(text).not.toContain('CF_WS_CAIRN_CLEANROOM_TOKEN');
    expect(text).not.toContain('UNRELATED_SECRET');
  });

  it('still takes the conductor transcript, and ignores it', () => {
    const r = rig();
    expect(r.run(['naive', '--conductor-transcript', r.transcript, '--round', 'round-9']).status).toBe(0);
    expect(r.read('cleanroom')).not.toContain(r.transcript);
  });

  it('an agent run with no round is refused', () => {
    for (const args of [['naive'], ['naive', '--round'], ['naive', '--round', ''], ['naive', '--round', '--plugin']]) {
      const r = rig();
      const result = r.run(args);
      expect(result.status, args.join(' ')).toBe(2);
      expect(result.stderr).toContain('--round <name>');
      expect(r.read('cleanroom') + r.read('gate')).toBe('');
    }
  });

  it('--plugin installs the plugin before the agent starts, and the ledger row says so', () => {
    const calls = (r: ReturnType<typeof rig>, id: string) =>
      r.read('cleanroom').split('\n').filter((line) => line.includes(id)).map((line) => line.split(' ')[0]);
    const withPlugin = rig();
    const id = idOf(withPlugin.run(['naive', '--round', 'round-9', '--plugin']).stdout);
    expect(calls(withPlugin, id)).toEqual(['init', 'shell', 'run']);
    expect(withPlugin.read('cleanroom')).toContain(
      `shell ${id} -c claude plugin marketplace add glw907/cairn-cms && claude plugin install cairn@cairn`,
    );
    const [written] = ledgerOf(withPlugin);
    expect(written).toMatchObject({ name: id, leg: 'naive', round: 'round-9', plugin: true, version: '0.99.0-rc.4' });
    // `cleanroom` reads `start` on every row when it rewrites the file.
    expect(typeof written.start).toBe('number');
    expect(existsSync(written.dir)).toBe(true);

    const without = rig();
    const bare = idOf(naive(without).stdout);
    expect(calls(without, bare)).toEqual(['init', 'run']);
    expect(ledgerOf(without)[0]).toMatchObject({ name: bare, plugin: false });
  });

  it('starts nothing and counts no run when the plugin does not install', () => {
    const r = rig();
    r.exe('cleanroom', `echo "$@" >> "${r.base}/cleanroom.log"\ncase "$1" in\n  init) mkdir -p "${r.root}/$2/run" ;;\n  shell) exit 1 ;;\nesac`);
    const result = r.run(['naive', '--round', 'round-9', '--plugin']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('The plugin did not install');
    expect(r.read('cleanroom')).not.toMatch(/^run /m);
    expect(r.read('tmux')).not.toContain('new-session');
    expect(ledgerOf(r)).toEqual([]);
  });

  /** A refusal exits 1 naming what it found, and nothing starts. */
  function refused(r: ReturnType<typeof rig>, extra: Record<string, string> = {}) {
    const result = naive(r, extra);
    expect(result.status).toBe(1);
    expect(r.read('cleanroom')).not.toMatch(/^(init|run) /m);
    expect(r.read('tmux')).not.toContain('new-session');
    return result.stderr;
  }

  it('refuses a live cleanroom tmux session on the default socket, naming it', () => {
    const r = rig();
    r.sessions(['work', 'cleanroom-2611010000']);
    expect(refused(r)).toContain('the tmux session cleanroom-2611010000 is live');
  });

  it('refuses a live cleanroom tmux session on the scripted socket, naming it', () => {
    const r = rig();
    r.sessions(['cleanroom-2611010000-scripted'], 'scripted');
    expect(refused(r)).toContain('cleanroom-2611010000-scripted is live on the scripted socket');
  });

  it('hints at the stop of each room that a live session, a process, or a running row names', () => {
    const live = rig();
    live.sessions(['cleanroom-2611010000', 'cleanroom-2611020000-stand-in', 'cleanroom-retry-probe']);
    const stderr = refused(live);
    for (const room of ['2611010000', '2611020000', 'retry-probe']) expect(stderr).toContain(`\`cleanroom stop ${room}\``);
    expect(refused(rig({ ledger: [row('2611030000', { state: 'running' })] }))).toContain('`cleanroom stop 2611030000`');
    const owned = rig({ ledger: agentRuns(2, 'round-9') });
    owned.exe('id', 'if [ "$1" = -u ] && [ "$2" = cleanroom ]; then echo 999; else exit 1; fi');
    owned.exe('pgrep', 'echo 4242');
    expect(refused(owned)).toContain('`cleanroom stop 2611020000`');
  });

  it('refuses a ledger row that reads running', () => {
    const r = rig({ ledger: [row('2611010000', { state: 'running' })] });
    expect(refused(r)).toContain('the ledger row 2611010000 reads running');
  });

  it('refuses while a process owned by the cleanroom user is alive', () => {
    const r = rig();
    r.exe('id', 'if [ "$1" = -u ] && [ "$2" = cleanroom ]; then echo 999; else exit 1; fi');
    r.exe('pgrep', 'echo 4242');
    expect(refused(r)).toContain('1 process(es) owned by cleanroom are alive (first pid 4242)');
  });

  it('a sixth agent run in a round is refused (Revert proof)', () => {
    expect(refused(rig({ ledger: agentRuns(5, 'round-9') }))).toContain('round round-9 holds 5 agent runs');
    expect(naive(rig({ ledger: agentRuns(4, 'round-9') })).status).toBe(0);
    expect(naive(rig({ ledger: agentRuns(5, 'round-8') })).status).toBe(0);
  });

  it('a sixteenth agent run is refused (Revert proof)', () => {
    const three = (last: number) => [...agentRuns(5, 'round-6'), ...agentRuns(5, 'round-7', 5), ...agentRuns(last, 'round-8', 10)];
    expect(refused(rig({ ledger: three(5) }))).toContain('the ledger holds 15 agent runs');
    expect(naive(rig({ ledger: three(4) })).status).toBe(0);
  });

  it('counts a run however much it cost, and no probe, scripted leg, or start that reached no agent', () => {
    const others = [
      row('probe', { cost: 200 }),
      row('2611280000', { leg: 'scripted', round: 'round-9' }),
      row('2611290000', { leg: 'naive', round: 'round-9', state: 'starting' }),
      row('2611300000', { leg: 'naive', round: 'round-9', state: 'failed' }),
    ];
    const r = rig({ ledger: [...agentRuns(4, 'round-9'), ...others] });
    expect(naive(r).status).toBe(0);
    expect(r.read('cleanroom')).toContain('--cap-usd 20 --cap-min 60');
  });

  it('refuses when the stowed template differs from the last passing probe row, or no probe passed', () => {
    const different = refused(rig({ probes: [{ sha256: 'f'.repeat(64), verdict: 'pass', path: 'x' }] }));
    expect(different).toContain('differs from the last passing probe');
    expect(refused(rig({ probes: [{ sha256: SHA, verdict: 'fail', path: 'x' }] }))).toContain('no passing probe row');
    expect(naive(rig({ probes: [{ sha256: 'old', verdict: 'pass' }, { sha256: SHA, verdict: 'pass' }, { sha256: 'bad', verdict: 'fail' }] })).status).toBe(0);
  });

  it('refuses while the sweep dry run lists any target, and deletes nothing', () => {
    const r = rig({ sweepCount: 2 });
    expect(refused(r)).toContain('lists leftovers');
    expect(r.read('gate').trim().split('\n')).toEqual(['sweep']);
  });

  it('refuses a run id whose directory exists', () => {
    const r = rig();
    const minute = (offset: number) => {
      const t = new Date(Date.now() + offset * 60_000).toISOString();
      return `${t.slice(2, 4)}${t.slice(5, 7)}${t.slice(8, 10)}${t.slice(11, 13)}${t.slice(14, 16)}`;
    };
    for (const id of [minute(0), minute(1)]) mkdirSync(join(r.root, id));
    expect(refused(r)).toContain('already has a directory');
  });
});

describe('scripted --cairn-bin', () => {
  const binary = (r: ReturnType<typeof rig>) => {
    const path = join(r.base, 'cairn-build');
    writeFileSync(path, '#!/bin/sh\n', { mode: 0o755 });
    return path;
  };
  const handoff = (r: ReturnType<typeof rig>, id: string) => readFileSync(join(r.home, '.local', 'state', 'cairn-gate', 'cairn-gate', `${id}-scripted.env`), 'utf8');

  it('runs a copy of the binary, hands its path to the driver, and records the run as a local build', () => {
    const r = rig();
    const result = r.run(['scripted', '--cairn-bin', binary(r)]);
    expect(result.status).toBe(0);
    const id = idOf(result.stdout);
    expect(statSync(join(r.root, id, 'cairn')).mode & 0o111).not.toBe(0);
    const harness = JSON.parse(readFileSync(join(r.root, id, 'run', 'harness.json'), 'utf8'));
    expect(harness.local).toBe(true);
    expect(harness.candidate.tool).toMatch(/^local build at /);
    expect(handoff(r, id)).toContain(`GATE_CAIRN_BIN=${join(r.root, id, 'cairn')}`);
  });

  it('records a registry run as not local and hands the driver no binary', () => {
    const r = rig();
    const id = idOf(r.run(['scripted']).stdout);
    const harness = JSON.parse(readFileSync(join(r.root, id, 'run', 'harness.json'), 'utf8'));
    expect(harness.local).toBe(false);
    expect(harness.candidate.tool).toBe('2.0.0-rc.4');
    expect(handoff(r, id)).not.toContain('GATE_CAIRN_BIN');
  });

  it('never hands the driver a binary from the caller environment, which would run unrecorded', () => {
    const r = rig();
    const id = idOf(r.run(['scripted'], { GATE_CAIRN_BIN: '/tmp/elsewhere/cairn' }).stdout);
    expect(handoff(r, id)).not.toContain('GATE_CAIRN_BIN');
    const harness = JSON.parse(readFileSync(join(r.root, id, 'run', 'harness.json'), 'utf8'));
    expect(harness.local).toBe(false);
  });

  it('refuses a path that is not an executable file, or no path, and starts nothing', () => {
    const r = rig();
    const plain = join(r.base, 'plain');
    writeFileSync(plain, 'x', { mode: 0o644 });
    expect(r.run(['scripted', '--cairn-bin', plain]).status).toBe(2);
    expect(r.run(['scripted', '--cairn-bin', join(r.base, 'missing')]).status).toBe(2);
    expect(r.run(['scripted', '--cairn-bin']).status).toBe(2);
    expect(r.read('cleanroom')).toBe('');
  });
});

describe('scripted and probe', () => {
  it('starts only the scripted driver, which owns the stand-in, and refuses on a live session', () => {
    const r = rig();
    const result = r.run(['scripted']);
    expect(result.status).toBe(0);
    const id = idOf(result.stdout);
    expect(r.read('cleanroom')).toContain(`init ${id}`);
    const tmux = r.read('tmux');
    expect(tmux).not.toContain(`cleanroom-${id}-stand-in`);
    expect(tmux).toMatch(new RegExp(`new-session -d -s cleanroom-${id} .*scripted\\.mjs ${r.root}/${id}/run --shots \\S+/runs/\\S+-scripted/shots`));
    expect(result.stdout).toMatch(/^shots: \S+\/runs\/\S+-scripted\/shots$/m);
    const live = rig();
    live.sessions(['cleanroom-x']);
    expect(live.run(['scripted']).status).toBe(1);
    expect(live.read('cleanroom')).toBe('');
  });

  it('runs the probe from a fresh probe home with the three secrets by name, and refuses on a ledger row running', () => {
    const r = rig();
    const result = r.run(['probe'], { CLEANROOM_PROBE_COMMANDS: '/x/commands.md' });
    expect(result.status).toBe(0);
    const lines = r.read('cleanroom').split('\n');
    expect(lines).toContain('init probe --fresh --discard');
    expect(lines).toContain(
      'probe probe --commands /x/commands.md --secret CLAUDE_CLEANROOM_OAUTH_TOKEN:CLAUDE_CODE_OAUTH_TOKEN --secret CF_WS_CAIRN_CLEANROOM_TOKEN:CAIRN_CF_SETUP_TOKEN --secret GITHUB_TEST_TOKEN:GH_TOKEN --env npm_config_tag=gate',
    );
    expect(result.stdout).toContain('session: cleanroom-probe');
    const busy = rig({ ledger: [row('probe', { state: 'running' })] });
    expect(busy.run(['probe']).status).toBe(1);
    expect(busy.read('cleanroom')).toBe('');
  });
});

describe('sweep --apply', () => {
  it('refuses while a cleanroom session is live, before the gate starts', () => {
    const r = rig();
    r.sessions(['cleanroom-2611010000']);
    const result = r.run(['sweep', '--apply']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('cleanroom-2611010000');
    expect(r.read('gate')).toBe('');
  });

  it('runs the dry run and the scope check without the refusal', () => {
    const r = rig();
    r.sessions(['cleanroom-2611010000']);
    expect(r.run(['sweep']).status).toBe(0);
    expect(r.run(['sweep', '--check-scopes']).status).toBe(0);
    expect(r.read('gate').trim().split('\n')).toEqual(['sweep', 'sweep --check-scopes']);
  });

  it('applies when nothing is live, and writes the exit file', () => {
    const r = rig();
    const result = r.run(['sweep', '--apply']);
    expect(result.status).toBe(0);
    expect(r.read('gate').trim()).toBe('sweep --apply');
    const dir = /^run dir: (.+)$/m.exec(result.stdout)?.[1] as string;
    expect(readFileSync(join(dir, 'exit'), 'utf8').trim()).toBe('0');
  });

  /** Run folders on both sides that started `days` ago, and the row that names them. */
  function plant(r: ReturnType<typeof rig>, days: number, version?: string) {
    const digits = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().replace(/\D/g, '');
    const id = digits.slice(2, 12);
    const dir = join(r.home, '.local', 'state', 'cairn-gate', 'runs', `${digits.slice(0, 8)}T${digits.slice(8, 14)}-naive`);
    const room = join(r.root, id);
    mkdirSync(dir, { recursive: true });
    mkdirSync(join(room, 'run'), { recursive: true });
    if (version) appendFileSync(join(r.root, 'ledger.jsonl'), `${JSON.stringify(row(id, { leg: 'naive', version, dir }))}\n`);
    return { dir, room, there: () => [existsSync(dir), existsSync(room)] };
  }

  it('a sweep removes run folders over 30 days old and keeps one a ledger row names', () => {
    const r = rig();
    const old = plant(r, 40);
    const earlier = plant(r, 41, '0.99.0-rc.3');
    const named = plant(r, 42, '0.99.0-rc.4');
    const recent = plant(r, 28);
    const other = join(r.root, 'probe');
    mkdirSync(other);

    expect(r.run(['sweep']).status).toBe(0);
    expect(old.there()).toEqual([true, true]);

    const result = r.run(['sweep', '--apply']);
    expect(result.status).toBe(0);
    expect(old.there()).toEqual([false, false]);
    expect(earlier.there()).toEqual([false, false]);
    expect(named.there()).toEqual([true, true]);
    expect(recent.there()).toEqual([true, true]);
    expect(existsSync(other)).toBe(true);
    expect(result.stdout).toContain(`removed old run folder ${old.dir}`);
    expect(result.stdout).toContain(`removed old run folder ${old.room}`);
  });

  it("removes a clean room's home as the user who owns it", () => {
    const r = rig();
    const old = plant(r, 40);
    const home = join(old.room, 'home');
    mkdirSync(join(home, '.claude'), { recursive: true });
    writeFileSync(join(home, '.claude', 'session.jsonl'), '{}\n');
    // The caller can't empty a folder of the other user's; here the mode bits stand in for the owner.
    chmodSync(join(home, '.claude'), 0o555);
    r.exe('id', 'if [ "$1" = -u ] && [ "$2" = cleanroom ]; then echo 999; else exit 1; fi');
    r.exe('pgrep', 'exit 1');

    r.exe('sudo', 'exit 1');
    expect(r.run(['sweep', '--apply']).stdout).toContain(`old run folder ${old.room} stays in part`);
    expect(existsSync(join(home, '.claude', 'session.jsonl'))).toBe(true);

    r.exe('sudo', `printf "%s\\n" "$*" >> "${r.base}/sudo.log"\nchmod -R u+w "${home}" && rm -r "${home}"`);
    const result = r.run(['sweep', '--apply']);
    expect(result.status).toBe(0);
    expect(existsSync(old.room)).toBe(false);
    expect(r.read('sudo').trim()).toBe(
      `-n -u cleanroom --preserve-env=CLEANROOM_ROOT -- /usr/bin/python3 -I ${realpathSync(join(r.bin, 'cleanroom'))} _child ${basename(old.room)} remove`,
    );
  });

  it('removes no run folder when the candidate does not resolve, and still sweeps', () => {
    const r = rig();
    const old = plant(r, 40);
    r.exe('npm', 'exit 1');
    const result = r.run(['sweep', '--apply']);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain('no old run folder is removed');
    expect(old.there()).toEqual([true, true]);
    expect(r.read('gate').trim()).toBe('sweep --apply');
  });
});

describe('grade and shell', () => {
  it('runs grade.mjs on the run directory with the allowlisted names and no other', () => {
    const r = rig();
    const result = r.run(['grade', '/x/run', '--end', 'stall'], { UNRELATED: 'x' });
    expect(result.status).toBe(0);
    const [args, names] = r.read('grade').trim().split(' | ');
    expect(args).toBe('/x/run --end stall');
    expect(names).toContain('GITHUB_TEST_TOKEN');
    expect(names).toContain('STALWART_PASSWORD_CAIRN_GATE');
    expect(names).not.toContain('UNRELATED');
    expect(existsSync(join(r.home, '.local', 'state', 'cairn-gate', 'lock'))).toBe(false);
  });

  /** A `cleanroom` whose `stop` ends sessions as the real one does: the room's own, by name and by prefix. */
  const stopping = (r: ReturnType<typeof rig>) =>
    r.exe('cleanroom', `echo "$@" >> "${r.base}/cleanroom.log"\n[ "$1" = stop ] && sed -i -E "/^cleanroom-$2(-.*)?$/d" "${r.base}/sessions-default"`);

  it("grading a run ends that run's sessions and no other (Revert proof)", () => {
    const own = ['cleanroom-2611010000', 'cleanroom-2611010000-stand-in'];
    for (const flags of [[], ['--end', 'stall', '--reason', 'it asked twice']]) {
      const r = rig();
      stopping(r);
      r.sessions(['work', ...own]);
      expect(r.run(['grade', ...flags, join(r.root, '2611010000', 'run')]).status).toBe(0);
      expect(readFileSync(join(r.base, 'sessions-default'), 'utf8').trim().split('\n')).toEqual(['work']);
      expect(r.read('cleanroom').trim()).toBe('stop 2611010000');
    }
    // The real stop ends every process of the clean room's user, so it never runs beside a live room.
    for (const sock of ['default', 'scripted']) {
      const r = rig();
      r.sessions(['work', ...own]);
      r.sessions([...(sock === 'default' ? ['work', ...own] : []), 'cleanroom-2611020000'], sock);
      const result = r.run(['grade', join(r.root, '2611010000', 'run')]);
      expect(result.status).toBe(0);
      expect(r.read('cleanroom')).toBe('');
      const killed = r.read('tmux').split('\n').filter((line) => line.includes('kill-session'));
      expect(killed).toEqual(own.map((name) => `kill-session -t =${name}`));
      expect(result.stderr).toContain('Another room is live (cleanroom-2611020000)');
      expect(result.stderr).toContain('`cleanroom stop 2611010000`');
    }
  });

  it("keeps the grade's exit status, and stops nothing when the run was not graded", () => {
    for (const [status, stops] of [[1, 'stop 2611010000'], [2, '']] as const) {
      const r = rig();
      writeFileSync(join(r.gate, 'grade.mjs'), `process.exit(${status});\n`);
      expect(r.run(['grade', join(r.root, '2611010000', 'run')]).status).toBe(status);
      expect(r.read('cleanroom').trim()).toBe(stops);
    }
  });

  it('hands shell to cleanroom shell with its arguments', () => {
    const r = rig();
    expect(r.run(['shell', '2611010000', '-c', 'id -un']).status).toBe(0);
    expect(r.read('cleanroom').trim()).toBe('shell 2611010000 -c id -un');
  });
});
