// cairn-cms: `cairn new --apply`, against a stand-in Cloudflare account and a stand-in GitHub. A plan runs the same
// steps as the screens. These tests stop it at each one, change it, let its waits end, and look for a secret in all
// it says.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { afterEach, expect, it, vi } from 'vitest';
import { readAnswers } from '../../lib/cli/setup/answers.js';
import { APPROVAL_MS } from '../../lib/cli/setup/github/server.js';
import { readKindChoices, runApply, runPlan, type ApplyOptions } from '../../lib/cli/setup/index.js';
import type { SetupPlan } from '../../lib/cli/setup/plan.js';
import { STEP_ROWS } from '../../lib/cli/setup/step-rows.js';
import { API_TOKENS_SWITCH } from '../../lib/cli/term/index.js';
import { CODE_PROMPT, HOST, SECRETS, type World } from './_fake-owner.js';
import { expectOneOfEach, listCreations, listForms, readEverything, ROWS, useWorlds } from './_setup-rows.js';

/** One line of a run's stream, with the fields these tests read. */
interface Line {
  kind: string;
  step?: string;
  waiting?: string;
  sentence?: string;
  link?: string;
  code?: string;
  until?: string;
  summary?: Record<string, unknown>;
  failure?: { reason: string; happened: string; did: string; left?: string; do: string };
}

const isEvent = new Ajv2020({ strict: false }).compile(JSON.parse(readFileSync('schema/cairn-setup-event.schema.json', 'utf8')));
const ENGINE = '1.2.3';
const STEPS = STEP_ROWS.map(({ id }) => id);
const EMAIL = 'marlow@example.com';
/** The answers as flags, which is how `--plan` gets them. */
const FLAGS = { name: ['Tidewater'], kind: ['blog'], theme: ['survey'], address: [HOST], email: [EMAIL], ai: ['decline'] };

const open = useWorlds();

afterEach(() => {
  vi.restoreAllMocks();
});

/** An account or a domain that no stand-in has. */
const OTHER_ID = 'a'.repeat(32);

/** Changes the ids in a plan. The plan still reads as unedited, since nothing in it is made from them. */
function changeIds(text: string, ids: { accountId?: string; zoneId?: string }): string {
  const made = JSON.parse(text) as SetupPlan;
  return JSON.stringify({ ...made, cloudflare: { ...made.cloudflare, ...ids } });
}

const planFile = (world: World): string => join(world.root, '.cairn/plan.json');

/** Makes a plan in the world's folder. The owner stays signed in to Cloudflare after it. */
async function plan(world: World, changes: Partial<typeof FLAGS> = {}): Promise<string> {
  const silent = { write: () => true };
  const kinds = await readKindChoices();
  const read = readAnswers({ ...FLAGS, ...changes }, kinds);
  if ('problems' in read) throw new Error(JSON.stringify(read.problems));
  const ended = await runPlan({
    root: world.root,
    streams: { output: silent, error: silent },
    env: { HOME: world.folder },
    endpoints: world.endpoints,
    answers: read.answers,
    kinds,
    engine: ENGINE,
  });
  expect(ended).toEqual({ exitCode: 0 });
  return readFileSync(planFile(world), 'utf8');
}

/** Starts `--apply` in the world's folder. Every line it prints has to match the event schema. */
function apply(world: World, changes: Partial<ApplyOptions> = {}) {
  const stop = new AbortController();
  const said = { stdout: '', stderr: '' };
  const lines: Line[] = [];
  const output = {
    write(text: string): void {
      said.stdout += text;
      expect(text).toMatch(/^[^\n]+\n$/);
      const line = JSON.parse(text) as Line;
      expect(isEvent(line), `${text}${JSON.stringify(isEvent.errors)}`).toBe(true);
      lines.push(line);
    },
  };
  const ended = readKindChoices().then((kinds) =>
    runApply({
      root: world.root,
      planPath: '.cairn/plan.json',
      streams: { output, error: { write: (text) => (said.stderr += text) } },
      env: { HOME: world.folder },
      endpoints: world.endpoints,
      kinds,
      engine: ENGINE,
      signal: stop.signal,
      ...changes,
    }),
  );
  return { said, lines, ended, stop: () => stop.abort() };
}

/** Runs `--apply` to its end, with an owner who approves everything. */
async function applyWhole(world: World, changes: Partial<ApplyOptions> = {}) {
  const finish = world.approve();
  const run = apply(world, changes);
  const ended = await run.ended;
  await finish();
  return { ...run, ended };
}

const listSteps = (lines: readonly Line[], kind: string) => lines.filter((line) => line.kind === kind).map(({ step }) => step);

it('an applied plan runs the step table the plan lists, in order, and ends in summary', async () => {
  const world = await open();
  const made = JSON.parse(await plan(world)) as SetupPlan;
  const { ended, lines, said } = await applyWhole(world);
  expect(ended, said.stderr).toEqual({ exitCode: 0 });
  expect(made.steps.map(({ id }) => id)).toEqual(STEPS);
  expect(listSteps(lines, 'step_started')).toEqual(STEPS);
  expect(listSteps(lines, 'step_done')).toEqual(STEPS);
  expect(lines.filter(({ kind }) => kind === 'summary')).toHaveLength(1);
  const { deployToken: _, ...names } = made.creates;
  expect(lines.at(-1)).toMatchObject({
    kind: 'summary',
    summary: {
      ...names,
      siteName: 'Tidewater',
      folder: world.root,
      addresses: [`https://${HOST}`],
      zone: made.cloudflare?.zoneName,
      ownerEmail: EMAIL,
      posture: 'decline',
      theme: 'survey',
      admin: `https://${HOST}/admin`,
      opened: true,
      credential: 'approval',
    },
  });
  expectOneOfEach(world);
});

it('a run stopped at each of the twelve steps continues with the same command and creates nothing twice (Revert proof)', { timeout: 300_000 }, async () => {
  const stopAt = async (index: number): Promise<void> => {
    const [label, reach] = ROWS[index];
    const world = await open();
    await plan(world);
    const finish = world.approve({ create: index !== 1, install: index > 2 });
    const reached = reach(world);
    const first = apply(world);
    const failed = first.ended.then((ended) => Promise.reject(new Error(`${label}: ${JSON.stringify(ended)}\n${first.said.stderr}`)));
    const release = await Promise.race([reached, failed]);
    failed.catch(() => undefined);
    // A row can be reached a moment before the one ahead of it reports its end.
    await vi.waitUntil(() => listSteps(first.lines, 'step_started').includes(STEPS[index]), { timeout: 60_000 });
    first.stop();
    if (typeof release === 'function') release();
    expect(await first.ended, label).toEqual({ exitCode: 130 });
    await finish();
    expect(first.lines.filter(({ kind }) => kind === 'step_failed' || kind === 'summary'), label).toEqual([]);
    expect(listSteps(first.lines, 'step_started'), label).toEqual(STEPS.slice(0, index + 1));

    world.setOrders({ hold: undefined });
    world.world.hold = undefined;
    const second = await applyWhole(world);
    expect(second.ended, `${label}\n${second.said.stderr}`).toEqual({ exitCode: 0 });
    expect(second.lines[0], label).toMatchObject({ kind: 'resumed', step: STEPS[index] });
    expect(listSteps(second.lines, 'step_done'), label).toEqual(STEPS.slice(index));
    expect(listSteps(second.lines, 'step_started'), label).toEqual(STEPS.slice(index));
    expect(second.lines.at(-1)?.kind, label).toBe('summary');
    expectOneOfEach(world);
  };
  const rows = ROWS.map((_, index) => index);
  while (rows.length > 0) await Promise.all(rows.splice(0, 4).map(stopAt));
});

it('a plan that is unchecked, edited, from another folder, or from another engine is refused before any request (Revert proof)', async () => {
  const world = await open();
  const good = JSON.parse(await plan(world)) as SetupPlan;
  const calls = world.listCalls().length;
  const { cloudflare: _, ...unchecked } = good;
  const cases: readonly (readonly [plan: unknown, words: string])[] = [
    [{ ...unchecked, checked: false }, "Cloudflare hasn't checked this plan"],
    [{ ...good, folder: join(world.folder, 'elsewhere') }, 'This plan is for another folder'],
    [{ ...good, engine: '1.2.4' }, 'Version 1.2.4 of cairn made this plan, and this is version 1.2.3'],
    [{ ...good, creates: { ...good.creates, worker: 'harbor' } }, 'This plan was changed after setup made it'],
    [{ ...good, answers: { ...good.answers, siteName: 'Harbor' } }, 'This plan was changed after setup made it'],
    [{ ...good, answers: { ...good.answers, address: 'example.net' } }, 'This plan was changed after setup made it'],
    [{ ...good, steps: good.steps.slice(1) }, 'plan'],
    [{ ...good, extra: true }, 'plan'],
    ['not a plan', 'plan'],
  ];
  for (const [changed, words] of cases) {
    writeFileSync(planFile(world), JSON.stringify(changed));
    const run = apply(world);
    const ended = await run.ended;
    expect(ended, words).toEqual({ exitCode: 2, usage: expect.stringContaining(words) });
    expect(ended.usage).toContain('npx cairn new --plan');
    expect(run.said, words).toEqual({ stdout: '', stderr: '' });
  }
  const missing = await apply(world, { planPath: 'none.json' }).ended;
  expect(missing).toEqual({ exitCode: 2, usage: expect.stringContaining('There is no plan file at none.json') });
  expect(world.listCalls()).toHaveLength(calls);
  expect(world.github.requests).toEqual([]);
  expect(world.readRun().answers).toBeUndefined();
});

it('answers that differ from the started run are refused, and the message names one', async () => {
  const world = await open();
  const others = [
    [await plan(world, { ai: ['invite'] }), 'answer about AI training'],
    [await plan(world, { name: ['Harbor'] }), "site's name"],
    [await plan(world, { email: ['wren@example.com'] }), 'email address'],
  ];
  const started = await plan(world);
  others.push([changeIds(started, { accountId: OTHER_ID }), 'Cloudflare account'], [changeIds(started, { zoneId: OTHER_ID }), 'domain']);
  world.setOrders({ hold: 'r2 buckets create' });
  const first = apply(world);
  await world.waitHeld();
  first.stop();
  expect(await first.ended).toEqual({ exitCode: 130 });
  world.setOrders({ hold: undefined });
  const calls = world.listCalls().length;
  for (const [other, named] of others) {
    writeFileSync(planFile(world), other);
    const run = apply(world);
    expect(await run.ended).toEqual({ exitCode: 2, usage: expect.stringContaining(`The ${named}`) });
    expect(run.said.stdout).toBe('');
  }
  // `--plan` makes no plan in a folder where setup has started, so no refusal points at it.
  const lost = await apply(world, { planPath: 'none.json' }).ended;
  expect(lost).toEqual({ exitCode: 2, usage: expect.stringContaining('use `npx cairn new` in a terminal') });
  expect(lost.usage).not.toContain('--plan');
  expect(world.listCalls()).toHaveLength(calls);
});

it('each wait names its page, its sentence, its link, and its end', async () => {
  const world = await open();
  const { creates } = JSON.parse(await plan(world)) as SetupPlan;
  world.setAccount({ isSignedIn: false });
  const before = world.listVisits().length;
  const started = Date.now();
  const { ended, lines } = await applyWhole(world);
  expect(ended).toEqual({ exitCode: 0 });
  const waits = lines.filter(({ kind }) => kind === 'waiting');
  expect(waits.map(({ step, waiting }) => [step, waiting])).toEqual([
    ['cloudflare', 'approve-cloudflare'],
    ['app', 'approve-create-repository'],
    ['app', 'approve-create-app'],
    ['app-install', 'approve-install-repo'],
  ]);
  const [cloudflare, repository, app, install] = waits;
  expect(cloudflare.sentence).toBe(
    `Sign in to Cloudflare in the page that opened, check that the code is ${cloudflare.code}, turn on ${API_TOKENS_SWITCH}, and approve. If no page opened, go to ${cloudflare.link}.`,
  );
  expect(repository.sentence).toBe(`On the page that opened, make the empty repository ${creates.repository}. If no page opened, go to ${repository.link}.`);
  expect(app.sentence).toBe(`On the same page, create the GitHub app ${creates.app}.`);
  expect(install.sentence).toBe(`Install the app on ${creates.repository} only.`);
  // The link is the page setup opened, without the key that only the owner's browser gets.
  const [signIn, local] = world.listVisits().slice(before).map(({ address }) => new URL(address));
  expect(new URL(cloudflare.link ?? '').host).toBe(signIn.host);
  for (const { link } of [repository, app, install]) expect(link).toBe(local.origin);
  for (const { until } of [repository, app, install]) {
    expect(Date.parse(until ?? '')).toBeGreaterThanOrEqual(started + APPROVAL_MS);
    expect(Date.parse(until ?? '')).toBeLessThanOrEqual(Date.now() + APPROVAL_MS);
  }
  expect(Date.parse(cloudflare.until ?? '')).toBeGreaterThan(started);
});

it('a wait nobody answers ends in approval-timed-out and exit 1', async () => {
  const failure = { kind: 'step_failed', failure: { reason: 'setup.approval-timed-out' } };

  const unsigned = await open();
  await plan(unsigned);
  unsigned.setAccount({ isSignedIn: false });
  unsigned.setOrders({ refusal: { words: 'auth create', stdout: CODE_PROMPT, stderr: 'The device code expired.' } });
  const signIn = apply(unsigned);
  expect(await signIn.ended).toEqual({ exitCode: 1 });
  expect(signIn.lines.at(-1)).toMatchObject({ ...failure, step: 'cloudflare' });
  expect(signIn.lines.filter(({ waiting }) => waiting === 'approve-cloudflare')).toHaveLength(3);

  // The fifteen minutes pass at once.
  const wait = globalThis.setTimeout;
  const quick = (run: () => void, ms?: number, ...args: []) => wait(run, ms === APPROVAL_MS ? 50 : ms, ...args);
  vi.spyOn(globalThis, 'setTimeout').mockImplementation(quick as typeof setTimeout);
  const uncreated = await open();
  await plan(uncreated);
  const create = apply(uncreated);
  expect(await create.ended).toEqual({ exitCode: 1 });
  expect(create.lines.at(-1)).toMatchObject({ ...failure, step: 'app' });
  vi.restoreAllMocks();

  const uninstalled = await open();
  await plan(uninstalled);
  const finish = uninstalled.approve({ install: false });
  const now = Date.now.bind(Date);
  let passed = 0;
  vi.spyOn(Date, 'now').mockImplementation(() => now() + passed);
  const install = apply(uninstalled);
  await vi.waitUntil(() => install.lines.some(({ waiting }) => waiting === 'approve-install-repo'), { timeout: 60_000 });
  passed = APPROVAL_MS;
  expect(await install.ended).toEqual({ exitCode: 1 });
  expect(install.lines.at(-1)).toMatchObject({ ...failure, step: 'app-install' });
  vi.restoreAllMocks();
  await finish();

  const { ended } = await applyWhole(uninstalled);
  expect(ended).toEqual({ exitCode: 0 });
  expectOneOfEach(uninstalled);
}, 120_000);

it('no secret a provider returned appears in an event, on stderr, or in the plan (Revert proof)', async () => {
  const world = await open();
  await plan(world);
  const provided = [SECRETS.deployToken, SECRETS.installationToken, SECRETS.pem].flatMap(listForms);
  // Cloudflare repeats what setup knows by then, in each form, as a proxy or a debug line might.
  world.setOrders({ refusal: { words: 'd1 query', stderr: `${provided.join('\n')}\n` } });
  const failed = await applyWhole(world);
  expect(failed.ended).toEqual({ exitCode: 1 });
  expect(failed.lines.at(-1)?.kind).toBe('step_failed');
  world.setOrders({ refusal: undefined });
  const finished = await applyWhole(world);
  expect(finished.ended).toEqual({ exitCode: 0 });

  // The address of the local page has a key, and the page has the state that GitHub's answer needs.
  const keys = world.listVisits().map(({ address }) => new URL(address)).filter(({ host }) => host.startsWith('127.0.0.1'));
  expect(keys.length).toBeGreaterThan(0);
  const secrets = [...Object.values(SECRETS).flatMap(listForms), ...keys.map(({ pathname, search }) => pathname.slice(1) + search)];
  const said = [failed, finished].flatMap(({ said: { stdout, stderr } }) => [stdout, stderr]);
  for (const text of [...said, readFileSync(planFile(world), 'utf8'), ...readEverything(world.root)]) {
    for (const secret of secrets) expect(text.includes(secret), secret).toBe(false);
  }
});

it('the first sign-in link is opened and never printed (Revert proof)', async () => {
  const world = await open();
  await plan(world);
  const { ended, lines, said } = await applyWhole(world);
  expect(ended).toEqual({ exitCode: 0 });
  const links = await vi.waitUntil(() => {
    const found = world.listVisits().map(({ address }) => new URL(address)).filter(({ host }) => host === HOST);
    return found.length > 0 && found;
  }, { timeout: 60_000 });
  expect(links).toHaveLength(1);
  const token = links[0].searchParams.get('token') ?? '';
  expect(token).not.toBe('');
  for (const form of [links[0].href, ...listForms(token)]) {
    expect(said.stdout).not.toContain(form);
    expect(said.stderr).not.toContain(form);
  }
  expect(lines.at(-1)).toMatchObject({
    summary: { opened: true },
    sentence: `Setup opened a sign-in page in your browser. Select Confirm sign-in there to open your site's admin. If the page didn't open, go to https://${HOST}/admin and ask for a sign-in link with ${EMAIL}.`,
  });
});

it('the closing sentence says the owner still has to confirm the sign-in (Revert proof)', async () => {
  const world = await open();
  await plan(world);
  const { lines } = await applyWhole(world);
  expect(lines.at(-1)).toMatchObject({
    summary: { opened: true },
    sentence: expect.stringContaining('Select Confirm sign-in there'),
  });
  expect(lines.at(-1)?.sentence).not.toContain('signed in');
});

it('every line matches the event schema', async () => {
  const world = await open();
  await plan(world);
  world.setAccount({ isSignedIn: false });
  world.setOrders({ refusal: { words: 'deploy', stderr: 'The upload failed.\nTry it again.' } });
  const failed = await applyWhole(world);
  expect(failed.ended).toEqual({ exitCode: 1 });
  world.setOrders({ refusal: undefined });
  const finished = await applyWhole(world);
  expect(finished.ended).toEqual({ exitCode: 0 });
  // `apply` checks each line as it is printed, so these runs have to print every kind that a run can.
  const kinds = new Set([...failed.lines, ...finished.lines].map(({ kind }) => kind));
  expect([...kinds].sort()).toEqual(['resumed', 'step_done', 'step_failed', 'step_started', 'summary', 'waiting']);
});

it('a session over SSH and a taken folder create nothing', async () => {
  const remote = await open();
  await plan(remote);
  const calls = remote.listCalls().length;
  const overSsh = apply(remote, { env: { HOME: remote.folder, SSH_TTY: '/dev/pts/3', CAIRN_CF_SETUP_TOKEN: SECRETS.suppliedToken } });
  expect(await overSsh.ended).toEqual({ exitCode: 1 });
  expect(overSsh.lines.at(-1)).toMatchObject({ kind: 'step_failed', failure: { reason: 'setup.over-ssh' } });
  expect(remote.listCalls().slice(calls).filter((call) => !call.startsWith('auth '))).toEqual([]);

  writeFileSync(join(remote.root, 'notes.txt'), 'mine');
  const taken = apply(remote);
  expect(await taken.ended).toEqual({ exitCode: 1 });
  expect(taken.lines.at(-1)?.failure?.happened).toContain("holds something setup doesn't expect");
  expect(listCreations(remote)).toEqual([]);
});

it('a supplied token asks for no Cloudflare approval', async () => {
  const world = await open();
  await plan(world);
  world.setAccount({ isSignedIn: false });
  const { ended, lines, said } = await applyWhole(world, { env: { HOME: world.folder, CAIRN_CF_SETUP_TOKEN: SECRETS.suppliedToken } });
  expect(ended, said.stderr).toEqual({ exitCode: 0 });
  expect(lines.some(({ waiting }) => waiting === 'approve-cloudflare')).toBe(false);
  expect(lines.at(-1)?.summary?.credential).toBe('token');
});

it('a name taken since the plan was made stops the run before it creates anything', async () => {
  const world = await open();
  await plan(world);
  world.setAccount({ workers: ['tidewater'] });
  const { ended, lines } = await applyWhole(world);
  expect(ended).toEqual({ exitCode: 1 });
  expect(lines.at(-1)?.kind).toBe('step_failed');
  expect(listCreations(world)).toEqual([]);
});

it("a sign-in that can't use the plan's account stops a new run and a started one", async () => {
  const world = await open();
  await plan(world);
  const accounts = [{ id: OTHER_ID, name: 'Wren' }];
  const refusal = { kind: 'step_failed', step: 'cloudflare', failure: { reason: 'setup.sign-in-failed' } };
  const own = world.readAccount().accounts;
  world.setAccount({ accounts });
  const fresh = apply(world);
  expect(await fresh.ended).toEqual({ exitCode: 1 });
  expect(fresh.lines.at(-1)).toMatchObject(refusal);
  expect(listCreations(world)).toEqual([]);
  expect(world.readRun().answers).toBeUndefined();

  world.setAccount({ accounts: own });
  world.setOrders({ hold: 'r2 buckets create' });
  const first = apply(world);
  await world.waitHeld();
  first.stop();
  expect(await first.ended).toEqual({ exitCode: 130 });
  world.setOrders({ hold: undefined });
  const made = listCreations(world);
  world.setAccount({ accounts });
  const started = apply(world);
  expect(await started.ended).toEqual({ exitCode: 1 });
  expect(started.lines.at(-1)).toMatchObject(refusal);
  expect(listCreations(world)).toEqual(made);
});

it("a domain that isn't the one the plan was checked with stops the run before it creates anything", async () => {
  const world = await open();
  writeFileSync(planFile(world), changeIds(await plan(world), { zoneId: OTHER_ID }));
  const run = apply(world);
  expect(await run.ended).toEqual({ exitCode: 1 });
  expect(run.lines.at(-1)).toMatchObject({ kind: 'step_failed', failure: { reason: 'setup.inputs-invalid' } });
  expect(listCreations(world)).toEqual([]);
  expect(world.readRun().answers).toBeUndefined();
});

it('a plan with the supplied token in an answer is refused before anything is sent or saved', async () => {
  const world = await open();
  await plan(world, { email: [`${SECRETS.suppliedToken}@example.org`] });
  const calls = world.listCalls().length;
  const run = apply(world, { env: { HOME: world.folder, CAIRN_CF_SETUP_TOKEN: SECRETS.suppliedToken } });
  const ended = await run.ended;
  expect(ended).toEqual({ exitCode: 2, usage: expect.stringContaining('CAIRN_CF_SETUP_TOKEN') });
  expect(ended.usage).not.toContain(SECRETS.suppliedToken);
  expect(run.said).toEqual({ stdout: '', stderr: '' });
  expect(world.listCalls()).toHaveLength(calls);
  expect(world.readRun().answers).toBeUndefined();
});
