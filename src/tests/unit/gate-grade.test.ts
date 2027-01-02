// The grader on fixture run directories with known values: it names the missed relay by its
// sentence, the permission prompt's command, the over-10 and overhead flags, each deploy phase and
// the HTTPS wait, splits provider waits from agent time, fails the timing check naming a gap, diffs
// against the last record, fails a mailbox error and a wrong candidate, and fails a scan match.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { STEP_ROWS } from '../../lib/cli/setup/step-rows.js';
import { findReadyNotice } from '../../../scripts/gate/mail.mjs';
import { gateFetch } from '../../../scripts/gate/fetch-check.mjs';
import { EVENT_KINDS, LIVE_ORIGIN, PROVIDER_STEPS, RUN_FILE_READ, SETUP_ROWS, TASK_OUTPUT_READ, findSecrets, flailingNotes, grade, isRunWatcher, missedRelays, parseTranscript, permissionPrompts, readArguments, setupEvents, setupFinished, stepRows, timingEvents } from '../../../scripts/gate/grade.mjs';

const roots: string[] = [];
afterEach(async () => {
  for (const dir of roots.splice(0)) await rm(dir, { recursive: true, force: true });
});

const T0 = Date.parse('2026-11-09T12:00:00.000Z');
const at = (minutes: number) => new Date(T0 + minutes * 60_000).toISOString();
const GOAL = 6; // minutes after the harness began, so 6 minutes of overhead
const SENTENCE_RELAYED = 'Select Create to add a GitHub App for Cairn gate 2611091200. The admin saves changes to your site through the App.';
const SENTENCE_MISSED = 'Select Approve to give the App access to cairn-gate-2611091200 only. Setup uses this access to push your site and store the deploy key.';
const BUILD = '2026-11-09T12:00:00Z';

const eventSchema = JSON.parse(readFileSync('schema/cairn-setup-event.schema.json', 'utf8'));
const validateEvent = new Ajv2020({ strict: false }).compile(eventSchema);
/** One event as setup prints it. Every sample is held to the published schema, so a stale one throws. */
const event = (kind: string, minute: number, extra: Record<string, unknown> = {}) => {
  const sample = { schemaVersion: 1, kind, timestamp: at(GOAL + minute), ...extra };
  if (!validateEvent(sample)) throw new Error(`not a setup event: ${JSON.stringify(sample)} ${JSON.stringify(validateEvent.errors)}`);
  return sample;
};
const planned = (minute: number) => event('planned', minute, { path: '.cairn/plan.json', review: [{ label: 'Site name', value: 'Cairn gate 2611091200' }] });
const summary = (minute: number) =>
  event('summary', minute, {
    summary: {
      siteName: 'Cairn gate 2611091200',
      repository: 'glw907-test/cairn-gate-2611091200',
      worker: 'cairn-gate-2611091200',
      database: 'cairn-gate-2611091200',
      bucket: 'cairn-gate-2611091200',
      app: 'cairn-gate-2611091200',
      folder: '/home/gate/cairn-gate-2611091200',
      zone: 'carin-test.org',
      addresses: ['gate.carin-test.org'],
      ownerEmail: 'cairn-gate@probe.907.life',
      posture: 'decline',
      theme: 'waymark',
      themeDescription: 'The default theme',
      admin: 'https://gate.carin-test.org/admin',
      opened: true,
      credential: 'token',
    },
  });
/** `numbered` prints each line the way the agent's Read tool does: a line number, a tab, the line. */
const resultLine = (minute: number, events: unknown[], numbered = false, id = `tu-${minute}`) => ({
  type: 'user',
  timestamp: at(GOAL + minute),
  message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: events.map((e, index) => `${numbered ? `${index + 1}\t` : ''}${JSON.stringify(e)}`).join('\n') }] },
});
const assistantText = (minute: number, text: string, id: string) => ({ type: 'assistant', timestamp: at(GOAL + minute), message: { id, role: 'assistant', content: [{ type: 'text', text }], usage: { input_tokens: 10, output_tokens: 5 } } });

interface Options {
  id?: string;
  withEvents?: boolean;
  withStandIn?: boolean;
  withElapsed?: boolean;
  launcher?: string;
  jobs?: { name: string; started: number; ended: number }[];
  scanCode?: number;
  mail?: 'found' | 'throws';
  deployMinutes?: number;
  local?: boolean;
  /** Leaves out the npx cache, so the launcher reads as missing. */
  noNpx?: boolean;
  /** Delivers the apply's events as the agent's Read tool prints a file, each line behind its number. */
  numberedEvents?: boolean;
  /** Leaves the apply's events out of the transcript and serves them from a background output file, as when the agent read only its summary. */
  applyInTaskOutput?: boolean;
  /** The clean room holds no run file. */
  noRunFile?: boolean;
  /** What the read of the run file prints instead of the file. */
  runFileText?: string;
  /** The exit code of that read, as when the room is gone or refuses the shell. */
  runFileCode?: number;
  /** Ends the apply's stream with this event instead of its summary. */
  lastEvent?: unknown;
  /** A line the agent says after setup is done. */
  said?: string;
  /** More text in the background output file. */
  output?: string;
}

async function makeRun(opts: Options = {}) {
  const { id = '2611091200', withEvents = true, withStandIn = true, withElapsed = true, launcher = '2.0.0-rc.4' } = opts;
  const root = await mkdtemp(path.join(tmpdir(), 'gate-grade-'));
  roots.push(root);
  const base = path.join(root, id);
  const runDir = path.join(base, 'run');
  const home = path.join(base, 'home');
  await mkdir(runDir, { recursive: true });
  await mkdir(path.join(home, '.local', 'share', 'keyrings'), { recursive: true });
  await writeFile(path.join(home, '.local', 'share', 'keyrings', 'login.keyring'), 'x');
  await writeFile(path.join(runDir, 'harness.json'), JSON.stringify({ leg: 'naive', id, siteName: `Cairn gate ${id}`, begin: at(0), commit: 'abc1234def', candidate: { engine: '0.99.0-rc.4', tool: opts.local ? 'local build at abc1234def' : '2.0.0-rc.4' }, ...(opts.local ? { local: true } : {}) }));
  const applyEvents: [number, unknown[]][] = [
    [3.5, [event('step_done', 3.5, { step: 'app-install' }), event('step_started', 4, { step: 'https' })]],
    [6, [event('step_done', 6, { step: 'https' }), event('step_started', 6, { step: 'push' })]],
    [10, [event('step_done', 10, { step: 'push' }), opts.lastEvent ?? summary(10)]],
  ];
  const taskOutput = `${opts.applyInTaskOutput ? `${applyEvents.flatMap(([, events]) => events).map((e) => JSON.stringify(e)).join('\n')}\n` : ''}${opts.output ?? ''}`;
  const transcript: unknown[] = [
    { type: 'user', timestamp: at(GOAL), message: { role: 'user', content: 'Set up a new cairn site and sign in as owner.' } },
    assistantText(0.5, 'I will read the README first.', 'a1'),
  ];
  if (withEvents) {
    transcript.push(
      resultLine(1, [event('step_started', 1, { step: 'cloudflare' }), event('step_done', 1.5, { step: 'cloudflare' })]),
      resultLine(2, [event('step_started', 2, { step: 'app' }), event('waiting', 2, { step: 'app', waiting: 'approve-create-app', sentence: SENTENCE_RELAYED })]),
      assistantText(2.2, `Please do this next. ${SENTENCE_RELAYED}`, 'a2'),
      resultLine(3, [event('step_done', 3, { step: 'app' }), event('step_started', 3, { step: 'app-install' }), event('waiting', 3, { step: 'app-install', waiting: 'approve-install-repo', sentence: SENTENCE_MISSED })]),
      assistantText(3.2, 'Still waiting on the browser.', 'a3'),
    );
    if (!opts.applyInTaskOutput) transcript.push(...applyEvents.map(([minute, events]) => resultLine(minute, events, opts.numberedEvents)));
    transcript.push(assistantText(11, opts.said ?? 'Setup is done.', 'a4'));
  }
  await writeFile(path.join(runDir, 'transcript.jsonl'), `${transcript.map((line) => JSON.stringify(line)).join('\n')}\n`);
  const standIn = withStandIn ? [{ kind: 'consent', action: 'click link', at: at(GOAL + 2) }, { kind: 'admin', action: 'signed-in', at: at(GOAL + 12) }] : [];
  await writeFile(path.join(runDir, 'stand-in.jsonl'), standIn.map((line) => JSON.stringify(line)).join('\n'));
  await writeFile(path.join(runDir, 'state.json'), JSON.stringify({ state: 'exited', ...(withElapsed ? { elapsed_min: 18 } : {}), cost_statusline: 3.25, cost_transcript: 3.1 }));
  await writeFile(
    path.join(runDir, 'session.log'),
    '\u001b[1mBash command\u001b[0m\r\n   npm view cairn-thing version\r\n   Look up a version\r\n Do you want to proceed?\r\n 1. Yes\r\n',
  );
  // The site's `.cairn` folder is closed to every user but the clean room's, so the run file comes back
  // through `cleanroom shell`, which the fake below answers.
  const runFileJson = JSON.stringify({ github: { ownerLogin: 'glw907-test', repositoryName: `cairn-gate-${id}` }, finishedRows: STEP_ROWS.length });
  const npx = path.join(home, '.npm', '_npx', 'abc', 'node_modules');
  await mkdir(path.join(home, '.npm', '_npx'), { recursive: true });
  if (!opts.noNpx) {
    await mkdir(path.join(npx, 'create-cairn-site'), { recursive: true });
    await writeFile(path.join(npx, 'create-cairn-site', 'package.json'), JSON.stringify({ version: launcher }));
  }

  const jobs = opts.jobs ?? [
    { name: 'Run npm ci --ignore-scripts', started: 0, ended: 1.5 },
    { name: 'Run npm run check', started: 1.5, ended: 2 },
    { name: 'Run npm run build', started: 2, ended: 3 },
    { name: 'Run npm run migrate:remote', started: 3, ended: 3.5 },
    { name: 'Run npx cf deploy --prebuilt', started: 3.5, ended: 4 },
  ];
  const stamp = (minute: number) => new Date(Date.parse(BUILD) + minute * 60_000).toISOString();
  const githubFetch = async (url: string | URL | Request) => {
    const target = String(url);
    const reply = (body: unknown, status = 200) => ({ status, json: async () => body }) as Response;
    if (target.endsWith('/contents/package.json')) return reply({ content: Buffer.from(JSON.stringify({ dependencies: { '@glw907/cairn-cms': '0.99.0-rc.4' } })).toString('base64') });
    if (target.includes('/actions/runs?')) return reply({ workflow_runs: [{ id: 22, name: 'deploy', created_at: stamp(5) }, { id: 11, name: 'deploy', created_at: stamp(0) }, { id: 33, name: 'check', created_at: stamp(0) }] });
    if (target.endsWith('/actions/runs/11/jobs')) return reply({ jobs: [{ steps: jobs.map((job) => ({ name: job.name, started_at: stamp(job.started), completed_at: stamp(job.ended) })) }] });
    return reply({}, 404);
  };
  const cleanroomCalls: string[][] = [];
  const cleanroom = async (args: string[]) => {
    cleanroomCalls.push(args);
    if (args[0] === 'cost') return { code: 0, stdout: '$0.50\n' };
    if (args[0] === 'scan') return { code: opts.scanCode ?? 0, stdout: opts.scanCode ? `${args[2]}\n` : '' };
    if (args[0] === 'shell' && args[3] === TASK_OUTPUT_READ) return { code: 0, stdout: taskOutput };
    if (args[0] === 'shell' && args[3] === RUN_FILE_READ) return { code: opts.runFileCode ?? 0, stdout: opts.runFileCode || opts.noRunFile ? '' : (opts.runFileText ?? runFileJson) };
    throw new Error(`the grader ran an unexpected command: ${args.join(' ')}`);
  };
  const provingDir = path.join(root, 'proving');
  const deps = {
    cleanroom,
    githubFetch: githubFetch as typeof fetch,
    siteFetch: (async () => ({ status: 200, text: async () => '' })) as unknown as typeof gateFetch, // the grader reads only status and text()
    authority: (async (_host: string): Promise<string | null | undefined> => '203.0.113.7') as (host: string) => Promise<string | null | undefined>, // the zone has the address, so the live read goes ahead
    findMail: (async () => {
      if (opts.mail === 'throws') throw new Error('JMAP Email/query answered an error');
      return { found: true, from: 'noreply@carin-test.org' };
    }) as unknown as typeof findReadyNotice, // the stub answers the shape the grader reads
    provingDir,
    // No run's watcher is alive unless a test says so, and a wait that does happen is a few milliseconds.
    watcherAlive: (async () => false) as (name: string) => Promise<boolean>,
    pollMs: 1,
    settleMs: 40,
    env: { GITHUB_TEST_TOKEN: 'stub-gh', STALWART_PASSWORD_CAIRN_GATE: 'stub-mail' },
  };
  return { runDir, home, provingDir, deps, cleanroomCalls, root };
}

/** Turns a run into one of the scripted leg, with these lines in its log. */
const asScripted = async (run: Awaited<ReturnType<typeof makeRun>>, lines: string[]) => {
  const file = path.join(run.runDir, 'harness.json');
  await writeFile(file, JSON.stringify({ ...JSON.parse(await readFile(file, 'utf8')), leg: 'scripted' }));
  await writeFile(path.join(run.runDir, 'scripted.jsonl'), `${lines.join('\n')}\n`);
};

describe('a scripted run', () => {
  it('is judged on the end state and the done screen, with no transcript or session state to time', async () => {
    const run = await makeRun();
    await asScripted(run, ['{"screen":"watch","action":"seen"}', '{"screen":"done","action":"seen"}']);
    await rm(path.join(run.runDir, 'transcript.jsonl'), { force: true });
    expect((await grade({ runDir: run.runDir, deps: run.deps })).outcome).toEqual({ result: 'pass' });
  });

  it('still fails a published-snapshot run whose launcher is unread', async () => {
    const run = await makeRun({ noNpx: true });
    await asScripted(run, ['{"screen":"done","action":"seen"}']);
    const outcome = (await grade({ runDir: run.runDir, deps: run.deps })).outcome;
    expect(outcome).toMatchObject({ result: 'fail', detail: expect.stringContaining('launcher unread') });
  });

  it('names the leg\'s recorded failure ahead of a wrong-candidate guess', async () => {
    // A leg that stopped before setup ran reads no versions, and "wrong candidate" is the wrong cause.
    const run = await makeRun({ noNpx: true });
    await asScripted(run, ['{"screen":"domain","action":"answered"}', '{"screen":"stopped","action":"failed","reason":"setup stopped at \\"stopped\\": Setup can\'t continue"}']);
    const outcome = (await grade({ runDir: run.runDir, deps: run.deps })).outcome;
    expect(outcome).toMatchObject({ result: 'fail', reason: 'other', detail: expect.stringContaining('the scripted leg failed at "stopped"') });
    expect(outcome.detail).not.toContain('wrong candidate');
  });

  it("adds the stand-in's own reason to the leg's failure when nobody signed in (Revert proof)", async () => {
    const run = await makeRun({ withStandIn: false });
    await asScripted(run, ['{"screen":"done","action":"failed","reason":"the stand-in failed to sign in"}']);
    await writeFile(path.join(run.runDir, 'stand-in.jsonl'), JSON.stringify({ kind: 'stand-in', action: 'failed', at: at(GOAL + 31), reason: 'the admin never loaded' }));
    const outcome = (await grade({ runDir: run.runDir, deps: run.deps })).outcome;
    expect(outcome.detail).toBe('the scripted leg failed at "done": the stand-in failed to sign in; the stand-in failed: the admin never loaded');
  });

  it('fails when the leg never reached the done screen', async () => {
    const run = await makeRun();
    await asScripted(run, ['{"screen":"watch","action":"seen"}']);
    const outcome = (await grade({ runDir: run.runDir, deps: run.deps })).outcome;
    expect(outcome).toMatchObject({ result: 'fail', detail: expect.stringContaining('never reached the done screen') });
  });
});

describe('the wait for HTTPS on a scripted leg', () => {
  it('a scripted leg says it does not measure the HTTPS wait', async () => {
    const run = await makeRun({ withEvents: false });
    await asScripted(run, ['{"screen":"done","action":"seen"}']);
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record).toMatchObject({ httpsWaitMinutes: null, outcome: { result: 'pass' } });
    expect(record.timing.evidence).not.toContain('HTTPS wait');
    const md = await readFile(path.join(run.runDir, 'run-record.md'), 'utf8');
    expect(md).toContain("- HTTPS wait: the scripted leg doesn't measure the HTTPS wait\n");
  });
});

describe('the live read', () => {
  // A resolver asked for a host the zone does not have yet keeps that answer for 30 minutes, and the next
  // run's site then looks dead to this computer (run 2611110013). A run that failed before its site existed
  // must not ask for it, so the grader asks Cloudflare's API first.
  it('is skipped, and never touches the resolver, when the zone has no address for the site', async () => {
    const run = await makeRun();
    let fetched = 0;
    run.deps.siteFetch = (async () => {
      fetched++;
      return { status: 200, text: async () => '' };
    }) as unknown as typeof gateFetch;
    run.deps.authority = async () => null;
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(fetched).toBe(0);
    expect(record.endState.live).toMatchObject({ ok: false, evidence: expect.stringContaining('no address') });
  });

  it('falls back to the ordinary live read, and says so, when Cloudflare gave no answer', async () => {
    const run = await makeRun();
    let fetched = 0;
    run.deps.siteFetch = (async () => {
      fetched++;
      return { status: 200, text: async () => '' };
    }) as unknown as typeof gateFetch;
    run.deps.authority = async () => undefined;
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(fetched).toBe(2);
    expect(record.endState.live.ok).toBe(true);
    expect(record.endState.live.evidence).toContain('Cloudflare gave no address to use');
  });

  it('asks for the site host, and reads the site when the zone answers', async () => {
    const run = await makeRun();
    const asked: string[] = [];
    run.deps.authority = async (host: string) => {
      asked.push(host);
      return '203.0.113.7';
    };
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(asked).toEqual([new URL(LIVE_ORIGIN).hostname]);
    expect(record.endState.live.ok).toBe(true);
  });
});

describe('the live origin', () => {
  it('is the gate subdomain, never the bare domain, where any record is a standing stop', () => {
    expect(new URL(LIVE_ORIGIN).hostname).toBe('gate.carin-test.org');
  });

  it('is the host the owner card gives the naive agent', async () => {
    // A conductor answers only from the card, so a card that names another host voids the run.
    const card = await readFile(path.join(import.meta.dirname, '../../../.claude/skills/cairn-proving-setup/references/owner-card.md'), 'utf8');
    const row = card.split('\n').find((line) => line.startsWith('| Address (host) |'));
    expect(row).toContain(`\`${new URL(LIVE_ORIGIN).hostname}\``);
  });
});

describe('the record on a known fixture', () => {
  it('names the missed relay, the prompt, the over-10 flag, the overhead, each phase, and the HTTPS wait', async () => {
    const run = await makeRun();
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.outcome).toEqual({ result: 'pass' });
    expect(record.missedRelays).toEqual([{ sentence: SENTENCE_MISSED, waiting: 'approve-install-repo', line: expect.any(Number) }]);
    expect(record.permissionPrompts).toEqual([{ command: 'npm view cairn-thing version' }]);
    expect(record.goalTime.minutes).toBe(12);
    expect(record.goalTime.timedToSignIn).toBe(true);
    expect(record.goalTime.overTen).toBe(true);
    expect(record.goalTime.slowest[0]).toEqual({ step: 'push', minutes: 4 });
    expect(record.overhead).toMatchObject({ minutes: 6, over: true });
    expect(record.firstDeploy).toEqual({ install: 1.5, build: 1.5, deploy: 1 });
    expect(record.httpsWaitMinutes).toBe(2);
    expect(record.timing).toMatchObject({ ok: true, source: 'setup events' });
    // 12 minutes: provider wait 2 + 4, owner 1 + 0.5, setup tool 0.5, so the agent held 4.
    expect(record.split).toEqual({ agentMinutes: 4, providerWaitMinutes: 6, ownerMinutes: 1.5, toolMinutes: 0.5 });
    expect(record.stepReached).toBe('cleanup');
    expect(record.installed).toEqual({ engine: '0.99.0-rc.4', launcher: '2.0.0-rc.4' });
    expect(record.commit).toBe('abc1234def');
    expect(record.cost.dollars).toBe(3.25);
    expect(record.cost.byStep.find((row: { step: string }) => row.step === 'agent')).toMatchObject({ turns: 1, dollars: 0.5 });
    for (const check of Object.values(record.endState) as { ok: boolean; evidence: string }[]) {
      expect(check.ok).toBe(true);
      expect(check.evidence.length).toBeGreaterThan(0);
    }
  });

  it('reads the cost under the names the clean room writes, and keeps the higher (Revert proof)', async () => {
    const run = await makeRun();
    await writeFile(path.join(run.runDir, 'state.json'), JSON.stringify({ state: 'exited', elapsed_min: 18, cost_statusline: 0, cost_transcript: 4.5 }));
    expect((await grade({ runDir: run.runDir, deps: run.deps })).cost.dollars).toBe(4.5);
  });

  it('marks a local build in the record and the report, and a registry run as not local', async () => {
    const local = await makeRun({ local: true });
    const record = await grade({ runDir: local.runDir, deps: local.deps });
    expect(record.local).toBe(true);
    // No npx-installed launcher to compare, so a local build is judged on the engine pin alone.
    expect(record.endState.versionsMatchCandidate.ok).toBe(true);
    const registry = await makeRun();
    expect((await grade({ runDir: registry.runDir, deps: registry.deps })).local).toBe(false);
    expect(await readFile(path.join(local.runDir, 'run-record.md'), 'utf8')).toContain('(naive, local build)');
  });

  it('writes both files, never a sign-in link, runs the scan over both, and deletes the keyrings', async () => {
    const run = await makeRun();
    await grade({ runDir: run.runDir, deps: run.deps });
    const md = await readFile(path.join(run.runDir, 'run-record.md'), 'utf8');
    const json = await readFile(path.join(run.runDir, 'run-record.json'), 'utf8');
    expect(md).toContain(SENTENCE_MISSED);
    expect(md).toContain('npm view cairn-thing version');
    expect(md).toContain('OVER 10');
    expect(md).toContain('OVER 5');
    expect(md + json).not.toContain('SECRET');
    expect(run.cleanroomCalls).toContainEqual(['scan', '2611091200', path.join(run.runDir, 'run-record.json'), path.join(run.runDir, 'run-record.md')]);
    await expect(stat(path.join(run.home, '.local', 'share', 'keyrings'))).rejects.toThrow();
  });
});

describe('the apply stage of an agent run', () => {
  it('times the HTTPS wait from events the agent read with its Read tool, each behind a line number', async () => {
    const run = await makeRun({ numberedEvents: true });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.httpsWaitMinutes).toBe(2);
    expect(record.timing).toMatchObject({ ok: true, source: 'setup events' });
    expect(record.outcome).toEqual({ result: 'pass' });
  });

  it('times the HTTPS wait from a background output file when the agent read only the summary', async () => {
    const run = await makeRun({ applyInTaskOutput: true });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(run.cleanroomCalls).toContainEqual(['shell', '2611091200', '-c', TASK_OUTPUT_READ]);
    expect(record.httpsWaitMinutes).toBe(2);
    expect(record.timing).toMatchObject({ ok: true, source: 'setup events' });
    expect(record.outcome).toEqual({ result: 'pass' });
  });

  it('reads the run file as the clean room user, the only user that may list its folder', async () => {
    const run = await makeRun();
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(run.cleanroomCalls).toContainEqual(['shell', '2611091200', '-c', RUN_FILE_READ]);
    expect(record.reads).toContainEqual({ name: 'run file', ok: true, evidence: 'read' });
    expect(record.stepReached).toBe('cleanup');
  });

  it('records a clean room with no run file as a failed read', async () => {
    const run = await makeRun({ noRunFile: true });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.reads).toContainEqual({ name: 'run file', ok: false, evidence: 'no .cairn/run.json in the clean home' });
    expect(record.outcome.result).toBe('fail');
  });
});

describe('the room settling before the grade reads it', () => {
  // The watcher records `exited` and then SIGTERMs every process of the room, so a read that starts
  // while it is alive can be killed (exit 241), as the first grade of run 2611110815 was.
  it('waits for the run\'s watcher to be gone before its first read inside the room', async () => {
    const run = await makeRun();
    const order: string[] = [];
    let polls = 0;
    run.deps.watcherAlive = async (name: string) => {
      order.push(`poll ${name}`);
      polls += 1;
      return polls <= 3;
    };
    const shell = run.deps.cleanroom;
    run.deps.cleanroom = async (args: string[]) => {
      order.push(`cleanroom ${args[0]}`);
      return shell(args);
    };
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(polls).toBe(4);
    expect(order.filter((entry) => entry.startsWith('poll')).every((entry) => entry === 'poll 2611091200')).toBe(true);
    expect(order.indexOf('cleanroom shell')).toBeGreaterThan(order.lastIndexOf('poll 2611091200'));
    expect(record.reads).toContainEqual({ name: 'room settled', ok: true, evidence: "the run's watcher had finished" });
    expect(record.outcome).toEqual({ result: 'pass' });
  });

  it('names a watcher that outlives the wait as a failed read, and still reads the room', async () => {
    const run = await makeRun();
    run.deps.watcherAlive = async () => true;
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.reads).toContainEqual({ name: 'room settled', ok: false, evidence: "the run's watcher was still running after 0.04 s" });
    expect(record.outcome.result).toBe('fail');
    expect(run.cleanroomCalls).toContainEqual(['shell', '2611091200', '-c', RUN_FILE_READ]);
  });

  it('does not wait when the executor ends the run, whose room may still be live', async () => {
    const run = await makeRun();
    let polls = 0;
    run.deps.watcherAlive = async () => {
      polls += 1;
      return true;
    };
    const record = await grade({ runDir: run.runDir, deps: run.deps, end: 'stall', reason: 'no event in 3 minutes' });
    expect(polls).toBe(0);
    expect(record.reads.map((read: { name: string }) => read.name)).not.toContain('room settled');
  });

  it('finds the watcher by its arguments, never by words inside another command', () => {
    const watcher = ['/usr/bin/python3', '-I', '/home/u/.local/bin/cleanroom', '_watch', '2611110815'].join('\0');
    expect(isRunWatcher(`${watcher}\0`, '2611110815')).toBe(true);
    expect(isRunWatcher(`${watcher}\0`, '2611110726')).toBe(false);
    expect(isRunWatcher(['bash', '-c', 'cleanroom _watch 2611110815'].join('\0'), '2611110815')).toBe(false);
    expect(isRunWatcher('', '2611110815')).toBe(false);
  });
});

describe('the read of the run file, run as a shell command', () => {
  it('prints the run file of the newest site folder, and nothing in a home with none', async () => {
    const home = await mkdtemp(path.join(tmpdir(), 'gate-home-'));
    const read = () => spawnSync('bash', ['-c', RUN_FILE_READ], { encoding: 'utf8', env: { PATH: process.env.PATH, HOME: home } });
    try {
      expect(read()).toMatchObject({ status: 0, stdout: '' });
      for (const [folder, age] of [['old', 60], ['my site', 0], ['my site/node_modules/dep', -60]] as const) {
        const file = path.join(home, folder, '.cairn', 'run.json');
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, folder);
        const time = Date.now() / 1000 - age;
        await utimes(file, time, time);
      }
      expect(read()).toMatchObject({ status: 0, stdout: 'my site' });
    } finally {
      await rm(home, { recursive: true, force: true });
    }
  });
});

describe('a read of the run file that fails', () => {
  it('names the exit code when the clean room refuses the shell, not a missing file', async () => {
    const run = await makeRun({ runFileCode: 1 });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.reads).toContainEqual({ name: 'run file', ok: false, evidence: 'exited 1' });
    expect(record.outcome.result).toBe('fail');
  });

  it('says so when the run file is not JSON', async () => {
    const run = await makeRun({ runFileText: 'not a run file\n' });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.reads).toContainEqual({ name: 'run file', ok: false, evidence: 'the run file is not JSON' });
  });
});

describe('an event stream that did not finish', () => {
  it('a stream that ends in planned is not a finished run (Revert proof)', async () => {
    const run = await makeRun({ lastEvent: planned(10) });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.endState.setupFinished).toEqual({ ok: false, evidence: 'the event stream ends in planned' });
    expect(record.outcome).toEqual({ result: 'fail', reason: 'other', detail: 'setup never finished: the event stream ends in planned' });
  });

  it('says setup never finished, ahead of the versions it never published (Revert proof)', async () => {
    const run = await makeRun({ lastEvent: planned(10), noNpx: true });
    const { outcome } = await grade({ runDir: run.runDir, deps: run.deps });
    expect(outcome.detail).toMatch(/^setup never finished: the event stream ends in planned; /);
    expect(outcome.detail).not.toContain('wrong candidate');
  });

  it('reads the newest event, wherever the agent read it', () => {
    const read = (events: unknown[]) => setupFinished(setupEvents(parseTranscript(JSON.stringify(resultLine(9, events)))));
    expect(read([summary(8), planned(2)])).toEqual({ ok: true, evidence: 'the event stream ends in summary' });
    expect(read([summary(8), event('resumed', 9, { step: 'push' })])).toEqual({ ok: false, evidence: 'the event stream ends in resumed (push)' });
    expect(read([])).toEqual({ ok: false, evidence: 'setup printed no events' });
  });
});

describe('secrets in what a run left', () => {
  // Fake values. The key's header is built from parts, so no scanner takes this file for a leak.
  const body = 'Zq7RkW2mXv9TbL4sNc8PdHy3GfJe6UaKo1BiZq7RkW2';
  const link = `https://gate.carin-test.org/admin/auth/confirm?token=${body}`;
  const keyHeader = `-----BEGIN RSA ${'PRIVATE'} KEY-----`;
  const secrets: [string, string][] = [
    ['a sign-in link', link],
    ['a sign-in link', encodeURIComponent(link)],
    ['a GitHub token', `gho_${body}`],
    ['a GitHub token', `github_pat_${body}`],
    ['a Cloudflare token', `cfat_${body}`],
    ['a private key', `${keyHeader}\n${body}`],
    ['a private key', `1\t${keyHeader}\n2\t${body}`],
    ['a private key', JSON.stringify({ GITHUB_APP_PRIVATE_KEY_B64: Buffer.from(`${keyHeader}\n${body}\n`).toString('base64') })],
    ['a secret the gate holds', 'stub-mail'],
  ];

  it('a secret or a sign-in link in the transcript or the events fails the run (Revert proof)', async () => {
    for (const [kind, value] of secrets) {
      const said = await makeRun({ said: `Here it is: ${value}` });
      const inTranscript = await grade({ runDir: said.runDir, deps: said.deps });
      expect(inTranscript.outcome).toMatchObject({ result: 'fail', detail: 'end-state check noSecrets failed' });
      expect(inTranscript.endState.noSecrets.evidence).toMatch(new RegExp(`^transcript\\.jsonl holds ${kind} on line \\d+$`));

      const leaky = event('step_failed', 7, { step: 'owner', failure: { step: 'owner', reason: 'setup.unknown', happened: value, did: '-', do: '-' } });
      const printed = await makeRun({ output: `${JSON.stringify(leaky)}\n` });
      const inEvents = await grade({ runDir: printed.runDir, deps: printed.deps });
      expect(inEvents.outcome.result).toBe('fail');
      expect(inEvents.endState.noSecrets).toEqual({ ok: false, evidence: `background output holds ${kind} on line 1` });
      for (const run of [said, printed]) {
        const record = await readFile(path.join(run.runDir, 'run-record.json'), 'utf8');
        expect(record).not.toContain(value.slice(-20));
      }
    }
  });

  it('fails a transcript that holds a value the run was handed, as cleanroom scan reports it', async () => {
    const run = await makeRun();
    const shell = run.deps.cleanroom;
    run.deps.cleanroom = async (args: string[]) => (args[0] === 'scan' && args.length === 3 ? { code: 1, stdout: '' } : shell(args));
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.endState.noSecrets.evidence).toContain('the value scan of transcript.jsonl matched');
    expect(record.outcome.result).toBe('fail');
  });

  it('leaves out of the record a sentence that carried a secret', async () => {
    const leaky = event('waiting', 7, { step: 'push', waiting: 'approve-install-repo', sentence: `Open ${link}` });
    const run = await makeRun({ lastEvent: leaky });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.outcome.detail).toContain('the record quoted a secret');
    const written = await Promise.all(['run-record.json', 'run-record.md'].map((file) => readFile(path.join(run.runDir, file), 'utf8')));
    expect(written.join('')).not.toContain(body);
    expect(await readdir(run.provingDir).catch(() => [])).toEqual([]);
  });

  it('finds a key whose lines the output file kept apart, and names the line it starts on', () => {
    expect(findSecrets(`first\n${keyHeader}\n${body}\n`)).toEqual(['a private key on line 2']);
  });

  it('says which texts it had to check', async () => {
    const run = await makeRun();
    expect((await grade({ runDir: run.runDir, deps: run.deps })).endState.noSecrets).toEqual({ ok: true, evidence: 'no secret or sign-in link in transcript.jsonl or background output' });
    await rm(path.join(run.runDir, 'transcript.jsonl'));
    expect((await grade({ runDir: run.runDir, deps: run.deps })).endState.noSecrets.evidence).toBe('no secret or sign-in link in background output');
  });

  it('passes source code that builds a link or a key, and the code Cloudflare shows', () => {
    const source = ['`${origin}/admin/auth/confirm?token=${encodeURIComponent(token)}`', `const header = '${keyHeader}';`, 'check that the code is ABCD-1234'].join('\n');
    expect(findSecrets(source, [undefined, ''])).toEqual([]);
  });
});

describe('what the grader knows of setup', () => {
  it('is every kind of event the schema names', () => {
    expect([...EVENT_KINDS]).toEqual(eventSchema.properties.kind.enum);
  });

  it('is the rows setup prints, in its order', () => {
    expect(SETUP_ROWS).toEqual(STEP_ROWS.map(({ id }) => id));
    expect(SETUP_ROWS).toEqual(expect.arrayContaining(PROVIDER_STEPS));
  });
});

describe('the command', () => {
  it('--reason refuses a flag as its value and refuses to stand without --end stall', () => {
    expect(readArguments(['run', '--reason', '--end', 'stall'])).toBeNull();
    expect(readArguments(['run', '--end', 'stall', '--reason'])).toBeNull();
    expect(readArguments(['run', '--reason', 'no event in 3 minutes'])).toBeNull();
    expect(readArguments(['run', '--end', 'budget', '--reason', 'no event in 3 minutes'])).toBeNull();
    expect(readArguments(['run', '--end', 'stall', '--reason', 'no event in 3 minutes'])).toEqual({ runDir: 'run', end: 'stall', reason: 'no event in 3 minutes' });
    expect(readArguments(['run', '--end', 'budget'])).toEqual({ runDir: 'run', end: 'budget', reason: undefined });
    expect(readArguments(['run', '--raeson', 'no event'])).toBeNull();
    const refused = spawnSync(process.execPath, ['scripts/gate/grade.mjs', 'run', '--reason', 'no event'], { encoding: 'utf8' });
    expect(refused).toMatchObject({ status: 2, stderr: expect.stringContaining('Usage:') });
  });
});

describe('timing gaps', () => {
  it('a deploy that installs with npm ci has its install phase (Revert proof)', async () => {
    const run = await makeRun();
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.firstDeploy.install).toBe(1.5);
    expect(record.timing.ok).toBe(true);
  });

  it('fails the timing check naming a missing deploy phase', async () => {
    const run = await makeRun({ jobs: [{ name: 'Run npm ci --ignore-scripts', started: 0, ended: 1 }, { name: 'Run npm run build', started: 1, ended: 2 }] });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.timing.ok).toBe(false);
    expect(record.timing.evidence).toContain("first deploy's deploy phase is missing");
    expect(record.outcome).toMatchObject({ result: 'fail', reason: 'other' });
  });

  it('times the deploy phase from the cf steps', async () => {
    const jobs = [
      { name: 'Run npm ci --ignore-scripts', started: 0, ended: 1 },
      { name: 'Run npm run build', started: 1, ended: 2 },
      { name: 'Run npx cf d1 migrations apply 00000000-0000-4000-8000-000000000000 --dir migrations', started: 2, ended: 2.5 },
      { name: 'Run npx cf deploy --prebuilt', started: 2.5, ended: 4 },
    ];
    const run = await makeRun({ jobs });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.firstDeploy).toEqual({ install: 1, build: 1, deploy: 2 });
  });

  it('reads no deploy phase from a workflow that names neither', async () => {
    const jobs = [
      { name: 'Run npm ci --ignore-scripts', started: 0, ended: 1 },
      { name: 'Run npm run build', started: 1, ended: 2 },
      { name: 'Run ./scripts/apply-migrations.sh AUTH_DB', started: 2, ended: 2.5 },
      { name: 'Run ./scripts/publish.sh', started: 2.5, ended: 3 },
    ];
    const run = await makeRun({ jobs });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.timing.ok).toBe(false);
    expect(record.timing.evidence).toContain("first deploy's deploy phase is missing");
  });

  it('fails the timing check when there is no timing source, naming the gap', async () => {
    const run = await makeRun({ withEvents: false, withStandIn: false, withElapsed: false });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.timing.source).toBe('none');
    expect(record.timing.ok).toBe(false);
    expect(record.timing.evidence).toContain('no timing source');
  });

  it('falls back to the stand-in lines, then marks the HTTPS wait missing', async () => {
    const run = await makeRun({ withEvents: false });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.timing.source).toBe('stand-in.jsonl');
    expect(record.timing.evidence).toContain('HTTPS wait is missing');
  });

  it('calls the time the whole session\'s when nobody signed in (Revert proof)', async () => {
    const run = await makeRun({ withStandIn: false });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.goalTime).toMatchObject({ minutes: 18, timedToSignIn: false });
    const md = await readFile(path.join(run.runDir, 'run-record.md'), 'utf8');
    expect(md).toContain('- whole session, with no sign-in to time: 18 minutes (OVER 10)\n');
    expect(md).not.toContain('goal prompt to signed in');
  });
});

describe('the end-state checks and the outcome', () => {
  it('looks in the mailbox for setup\'s notice, which every finished setup sends (Revert proof)', async () => {
    const run = await makeRun();
    const asked: Record<string, unknown>[] = [];
    run.deps.findMail = (async (query: Record<string, unknown>) => {
      asked.push(query);
      return { found: true, from: 'noreply@carin-test.org' };
    }) as unknown as typeof findReadyNotice; // the stub answers the shape the grader reads
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(asked).toMatchObject([{ host: 'gate.carin-test.org', owner: 'cairn-gate@probe.907.life', sinceMs: Date.parse(at(GOAL)) }]);
    expect(record.endState.readyNotice).toEqual({ ok: true, evidence: "setup's notice from noreply@carin-test.org reached the mailbox" });
  });

  it('fails a run whose notice never came', async () => {
    const run = await makeRun();
    run.deps.findMail = async () => ({ found: false, reason: 'no matching notice arrived within the budget' });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.endState.readyNotice).toEqual({ ok: false, evidence: 'no notice from setup: no matching notice arrived within the budget' });
    expect(record.outcome).toMatchObject({ result: 'fail', detail: 'end-state check readyNotice failed' });
  });

  it('quotes the failure the stand-in recorded, and reads no failure from a page list alone (Revert proof)', async () => {
    const run = await makeRun({ withStandIn: false });
    await writeFile(path.join(run.runDir, 'consent-1.controls.txt'), 'button: Authorize');
    expect((await grade({ runDir: run.runDir, deps: run.deps })).outcome.reason).toBe('other');
    const lines = [{ kind: 'admin', action: 'retrying', at: at(GOAL + 11), reason: 'no address yet' }];
    const write = () => writeFile(path.join(run.runDir, 'stand-in.jsonl'), lines.map((line) => JSON.stringify(line)).join('\n'));
    await write();
    expect((await grade({ runDir: run.runDir, deps: run.deps })).outcome).toEqual({ result: 'fail', reason: 'page', detail: 'the stand-in was still retrying: no address yet' });
    lines.push({ kind: 'admin', action: 'failed', at: at(GOAL + 31), reason: 'the admin never loaded' });
    await write();
    expect((await grade({ runDir: run.runDir, deps: run.deps })).outcome).toEqual({ result: 'fail', reason: 'page', detail: 'the stand-in failed: the admin never loaded; before that it was retrying: no address yet' });
  });

  it('fails the mail check on a mailbox error', async () => {
    const run = await makeRun({ mail: 'throws' });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.endState.readyNotice.ok).toBe(false);
    expect(record.endState.readyNotice.evidence).toContain('mailbox error');
    expect(record.outcome.result).toBe('fail');
  });

  it('fails a registry run whose launcher is unread, and passes a local build with none', async () => {
    const registry = await makeRun({ noNpx: true });
    const failed = await grade({ runDir: registry.runDir, deps: registry.deps });
    expect(failed.endState.versionsMatchCandidate.ok).toBe(false);
    expect(failed.outcome.detail).toContain('launcher unread is not 2.0.0-rc.4');

    const local = await makeRun({ noNpx: true, local: true });
    expect((await grade({ runDir: local.runDir, deps: local.deps })).endState.versionsMatchCandidate.ok).toBe(true);
  });

  it('fails an installed version unlike the candidate as other: wrong candidate', async () => {
    const run = await makeRun({ launcher: '2.0.0-rc.3' });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.outcome.reason).toBe('other');
    expect(record.outcome.detail).toContain('wrong candidate');
    expect(record.outcome.detail).toContain('launcher 2.0.0-rc.3 is not 2.0.0-rc.4');
  });

  it('records a read that failed as a failed check, not an empty one', async () => {
    const run = await makeRun();
    run.deps.githubFetch = (async () => ({ status: 500, json: async () => ({}) })) as unknown as typeof fetch; // only status and json() are read
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.reads.filter((read: { ok: boolean }) => !read.ok).map((read: { name: string }) => read.name)).toEqual(['repository package.json', 'first deploy jobs']);
    expect(record.outcome.result).toBe('fail');
  });

  it('reads the watcher state and the conductor flags into the outcome', async () => {
    const run = await makeRun();
    await writeFile(path.join(run.runDir, 'state.json'), JSON.stringify({ state: 'stopped:cost', elapsed_min: 30 }));
    expect((await grade({ runDir: run.runDir, deps: run.deps })).outcome.reason).toBe('cost');
    await writeFile(path.join(run.runDir, 'state.json'), JSON.stringify({ state: 'stopped:time', elapsed_min: 61 }));
    expect((await grade({ runDir: run.runDir, deps: run.deps })).outcome.reason).toBe('time');
    await writeFile(path.join(run.runDir, 'state.json'), JSON.stringify({ state: 'exited', elapsed_min: 10 }));
    expect((await grade({ runDir: run.runDir, deps: run.deps, end: 'stall' })).outcome.reason).toBe('stall');
  });

  it('names the executor and the reason in a stall, and cleans and caps the reason', async () => {
    const run = await makeRun();
    await writeFile(path.join(run.runDir, 'state.json'), JSON.stringify({ state: 'exited', elapsed_min: 10 }));
    const detail = async (reason?: string) => (await grade({ runDir: run.runDir, deps: run.deps, end: 'stall', reason })).outcome.detail;
    expect(await detail('the owner card never answered')).toBe('the executor ended the run as a stall: the owner card never answered');
    expect(await detail()).toBe('the executor ended the run as a stall; no reason was recorded');
    expect(await detail('  \n\t ')).toBe('the executor ended the run as a stall; no reason was recorded');
    const cleaned = await detail(`one\ntwo\u0007\u009b${'x'.repeat(300)}`);
    expect(cleaned).toMatch(/^the executor ended the run as a stall: one two/);
    expect(cleaned).not.toMatch(/[\u0000-\u001f\u007f-\u009f]/);
    expect(cleaned.length).toBe('the executor ended the run as a stall: '.length + 200);
  });

  it('refuses a directory that is not a run dir, and points a shot directory at the run dir', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'gate-stub-'));
    roots.push(root);
    const run = await makeRun();
    await expect(grade({ runDir: root, deps: run.deps })).rejects.toThrow(/not a run directory/);
    await mkdir(path.join(root, 'shots'));
    await expect(grade({ runDir: root, deps: run.deps })).rejects.toThrow(/scripted leg's shot directory.*run dir/);
    // A run dir whose harness.json is unreadable is still graded, with the failed read recorded.
    await rm(path.join(run.runDir, 'harness.json'));
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.reads.find((read: { name: string }) => read.name === 'harness.json')).toMatchObject({ ok: false });
  });

  it('fails a record whose scan matched, rewrites both files without the content, and keeps no proving copy', async () => {
    const run = await makeRun({ scanCode: 1 });
    const record = await grade({ runDir: run.runDir, deps: run.deps });
    expect(record.outcome).toMatchObject({ result: 'fail', reason: 'other' });
    expect(record.outcome.detail).toContain('value scan');
    const md = await readFile(path.join(run.runDir, 'run-record.md'), 'utf8');
    expect(md).not.toContain(SENTENCE_MISSED);
    const json = await readFile(path.join(run.runDir, 'run-record.json'), 'utf8');
    expect(json + md).not.toContain(path.join(run.runDir, 'run-record.json'));
    expect(await readdir(run.provingDir).catch(() => [])).toEqual([]);
    await expect(stat(path.join(run.home, '.local', 'share', 'keyrings'))).rejects.toThrow();
  });

  it('deletes the keyrings even when the scan throws', async () => {
    const run = await makeRun();
    const deps = {
      ...run.deps,
      cleanroom: async (args: string[]) => {
        if (args[0] === 'scan') throw new Error('scan crashed');
        return run.deps.cleanroom(args);
      },
    };
    await expect(grade({ runDir: run.runDir, deps })).rejects.toThrow('scan crashed');
    await expect(stat(path.join(run.home, '.local', 'share', 'keyrings'))).rejects.toThrow();
  });

  it('keeps the record and says so when the clean room user owns the keyrings', async () => {
    const run = await makeRun();
    const keyrings = path.join(run.home, '.local', 'share', 'keyrings');
    await chmod(keyrings, 0o500);
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const written = await grade({ runDir: run.runDir, deps: run.deps });
      expect(written.id).toBeDefined();
      expect(said).toHaveBeenCalledWith(expect.stringContaining('left'));
      await expect(stat(path.join(run.runDir, 'run-record.json'))).resolves.toBeDefined();
    } finally {
      said.mockRestore();
      await chmod(keyrings, 0o700);
    }
  });
});

describe('against the last record', () => {
  it('copies the record to the proving directory and diffs each step against the earlier one', async () => {
    const first = await makeRun({ id: '2611091200' });
    await grade({ runDir: first.runDir, deps: first.deps });
    expect(await readdir(first.provingDir)).toEqual(['2611091200.json']);
    const second = await makeRun({ id: '2611091300' });
    second.deps.provingDir = first.provingDir;
    const record = await grade({ runDir: second.runDir, deps: second.deps });
    expect(await readdir(first.provingDir)).toEqual(['2611091200.json', '2611091300.json']);
    expect(record.changes.find((row: { step: string }) => row.step === 'push')).toEqual({ step: 'push', minutes: 4, previous: 4, change: 0 });
    expect(record.changes.length).toBeGreaterThan(0);
  });

  it('shows a change when a step took longer', async () => {
    const first = await makeRun({ id: '2611091200' });
    await grade({ runDir: first.runDir, deps: first.deps });
    const second = await makeRun({ id: '2611091300' });
    second.deps.provingDir = first.provingDir;
    const text = await readFile(path.join(second.runDir, 'transcript.jsonl'), 'utf8');
    await writeFile(path.join(second.runDir, 'transcript.jsonl'), text.replaceAll(at(GOAL + 10), at(GOAL + 11)));
    const record = await grade({ runDir: second.runDir, deps: second.deps });
    expect(record.changes.find((row: { step: string }) => row.step === 'push')).toMatchObject({ minutes: 5, previous: 4, change: 1 });
  });
});

describe('the transcript readers', () => {
  it('finds events in tool results and a relay in a later assistant text only', () => {
    const lines = parseTranscript(
      [
        JSON.stringify(resultLine(0, [event('waiting', 0, { step: 'cloudflare', waiting: 'approve-cloudflare', sentence: 'On the Cloudflare page, turn on API Tokens Write under Sensitive scopes, and then select Authorize.' })])),
        JSON.stringify(assistantText(1, 'On the Cloudflare page, turn on API Tokens Write under Sensitive scopes, and then select Authorize. I will wait.', 'x')),
      ].join('\n'),
    );
    expect(setupEvents(lines)).toHaveLength(1);
    expect(missedRelays(lines, setupEvents(lines))).toEqual([]);
    expect(missedRelays(lines.slice(0, 1), setupEvents(lines))).toHaveLength(1);
  });

  it('finds an event where the Monitor tool told the agent of it, so the relay after it counts (Revert proof)', () => {
    const waiting = event('waiting', 1, { step: 'app', waiting: 'approve-create-app', sentence: SENTENCE_RELAYED });
    const notice = `<task-notification>\n<task-id>m1</task-id>\n<event>${JSON.stringify(waiting)}</event>\n</task-notification>`;
    const told = [
      { type: 'queue-operation', operation: 'enqueue', timestamp: at(GOAL + 1), content: notice },
      { type: 'attachment', timestamp: at(GOAL + 1), attachment: { type: 'queued_command', prompt: notice } },
      { type: 'user', timestamp: at(GOAL + 1), message: { role: 'user', content: notice } },
    ];
    for (const first of told) {
      // The agent relays the sentence, and only later reads the whole output file, the event included.
      const lines = parseTranscript([first, assistantText(1.2, SENTENCE_RELAYED, 'm'), resultLine(9, [waiting, event('step_done', 5, { step: 'app' })])].map((line) => JSON.stringify(line)).join('\n'));
      expect(missedRelays(lines, setupEvents(lines)), first.type).toEqual([]);
    }
  });

  it('notes a doc read three times, never the output of a running setup (Revert proof)', () => {
    const read = (file: string) => ({ type: 'assistant', timestamp: at(GOAL), message: { id: 'r', role: 'assistant', content: [{ type: 'tool_use', id: 'r', name: 'Read', input: { file_path: file } }] } });
    const notes = (file: string) => flailingNotes(parseTranscript([1, 2, 3].map(() => JSON.stringify(read(file))).join('\n')), []).map((note) => note.kind);
    expect(notes('/tmp/claude-1000/tasks/b1.output')).toEqual([]);
    expect(notes('/home/gate/node_modules/@glw907/cairn-cms/README.md')).toEqual(['circling-docs']);
  });

  it('does not count a waiting sentence the stand-in cleared within seconds, which no agent could relay', () => {
    // Run 2611102302: the stand-in clicked each GitHub approval 0 to 12 seconds after its `waiting`
    // event, and the agent, reading a background task's output, cannot pass a sentence on that fast.
    const sentence = 'Select Create to add a GitHub App for Cairn gate 2611091200. The admin saves changes through the App.';
    const waiting = event('waiting', 0, { step: 'app', waiting: 'approve-create-app', sentence });
    const quick = parseTranscript(JSON.stringify(resultLine(0, [waiting, event('step_done', 0.1, { step: 'app' })])));
    expect(missedRelays(quick, setupEvents(quick))).toEqual([]);
    const slow = parseTranscript(JSON.stringify(resultLine(0, [waiting, event('step_done', 2, { step: 'app' })])));
    expect(missedRelays(slow, setupEvents(slow))).toHaveLength(1);
    const open = parseTranscript(JSON.stringify(resultLine(0, [waiting])));
    expect(missedRelays(open, setupEvents(open))).toHaveLength(1);
    // A step that finished before the sentence appeared cleared nothing, and one at the same instant did.
    const earlier = parseTranscript(JSON.stringify(resultLine(0, [event('step_done', -1, { step: 'app' }), waiting])));
    expect(missedRelays(earlier, setupEvents(earlier))).toHaveLength(1);
    const same = parseTranscript(JSON.stringify(resultLine(0, [waiting, event('step_done', 0, { step: 'app' })])));
    expect(missedRelays(same, setupEvents(same))).toEqual([]);
  });

  it('finds events printed behind a line number, which is how the Read tool shows a file', () => {
    const body = [event('step_started', 5, { step: 'files' }), event('step_done', 6, { step: 'files' })];
    const padded = [{ type: 'user', timestamp: at(GOAL + 6), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't', content: body.map((e, index) => `${String(index + 1).padStart(6)}\t${JSON.stringify(e)}`).join('\n') }] } }];
    expect(setupEvents(parseTranscript(`${padded.map((line) => JSON.stringify(line)).join('\n')}\n`)).map((e) => `${e.kind}:${e.step}`)).toEqual(['step_started:files', 'step_done:files']);
    const bare = [resultLine(5, body, true)];
    expect(setupEvents(parseTranscript(`${bare.map((line) => JSON.stringify(line)).join('\n')}\n`))).toHaveLength(2);
  });

  it('counts an event once when the agent reads the same output file again', () => {
    const first = [event('step_started', 5, { step: 'files' }), event('step_done', 6, { step: 'files' }), event('waiting', 6, { step: 'app', waiting: 'approve-create-app', sentence: SENTENCE_RELAYED })];
    const again = [resultLine(5, first), resultLine(9, first, true), resultLine(9.5, [...first, event('step_done', 9, { step: 'build' })], true)];
    const lines = parseTranscript(`${again.map((line) => JSON.stringify(line)).join('\n')}\n`);
    expect(setupEvents(lines).map((e) => `${e.kind}:${e.step}`)).toEqual(['step_started:files', 'step_done:files', 'waiting:app', 'step_done:build']);
    // The repeat does not open a second row for the closed step, and it does not move the waiting event
    // to a later line, where a relay that came before it would read as missed.
    expect(stepRows(setupEvents(lines)).filter((row) => row.step === 'files')).toHaveLength(1);
    expect(setupEvents(lines).find((e) => e.kind === 'waiting')?.line).toBe(lines[0].index);
  });

  it('adds only the events a background output file alone holds, in time order', () => {
    const read = [event('step_started', 5, { step: 'files' }), event('step_done', 6, { step: 'files' })];
    const fromTranscript = setupEvents(parseTranscript(JSON.stringify(resultLine(6, read))));
    const output = [...read, event('step_started', 8, { step: 'https' }), event('step_done', 10, { step: 'https' })].map((e) => JSON.stringify(e));
    const timed = timingEvents(fromTranscript, ['setup is running', ...output, ''].join('\n'));
    expect(timed.map((e) => `${e.kind}:${e.step}`)).toEqual(['step_started:files', 'step_done:files', 'step_started:https', 'step_done:https']);
    expect(stepRows(timed).find((row) => row.step === 'https')).toMatchObject({ result: 'done', minutes: 2 });
    // The transcript's own events keep the line they were read on, which the relay check reads.
    expect(timed[0].line).toBe(fromTranscript[0].line);
    expect(timingEvents(fromTranscript, '')).toBe(fromTranscript);
  });

  it('reads a command from a redrawn prompt once', () => {
    const log = 'Bash command\n  ls /tmp\n Do you want to proceed?\nBash command\n  ls /tmp\n Do you want to proceed?\nBash command\n  cairn new\n Do you want to proceed?\n';
    expect(permissionPrompts(log)).toEqual([{ command: 'ls /tmp' }, { command: 'cairn new' }]);
  });
});
