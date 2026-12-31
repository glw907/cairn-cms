// cairn-cms: the steps that set up the owner's accounts, run whole against a stand-in `cf` and a stand-in
// GitHub. The browser is a function: it reads the local page as the owner would, and comes back from GitHub.
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveInstalledVersion } from '../../lib/guidance/install.js';
import { createCfRunner } from '../../lib/cli/setup/cloudflare/run.js';
import { APPROVAL_MS } from '../../lib/cli/setup/github/server.js';
import { deleteAppKey, writeAppKey } from '../../lib/cli/setup/key-file.js';
import { readRunFile, updateRunFile, type RunFile } from '../../lib/cli/setup/run-file.js';
import { runSetup } from '../../lib/cli/setup/run.js';
import { createScrubber } from '../../lib/cli/setup/scrub.js';
import type { StepReport } from '../../lib/cli/setup/step.js';
import { runAccountSteps } from '../../lib/cli/setup/steps-accounts.js';
import type { SiteRecord } from '../../lib/site/record.js';
import { startFakeGithub, type FakeGithub } from './_fake-github.js';

const FAKE_CF = fileURLToPath(new URL('./_fake-cf.mjs', import.meta.url));
const { theme } = JSON.parse(readFileSync('examples/showcase/cairn-site.json', 'utf8')) as SiteRecord;
const STEPS = ['database', 'bucket', 'email', 'app', 'app-install'];
const ACCOUNT = 'fedcba9876543210fedcba9876543210';
const ZONE = '0123456789abcdef0123456789abcdef';
const DATABASE = '01234567-89ab-4cde-8f01-23456789abcd';
const CODE = 'a180b1a3d263c81bc6441d7b990bae27d4c10679';
const HOST = 'tidewater.example.com';
const APP = { appId: 4521, appSlug: 'cairn-tidewater', clientId: 'Iv23liTidewater', ownerId: 77, ownerLogin: 'marlow' };
const INSTALL = { installationId: 31, repositoryId: 900, repositoryName: 'tidewater' };
const REPOSITORY = { id: 900, name: 'tidewater', owner: { id: 77, login: 'marlow' } };
const { privateKey: PEM } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
});
const START: RunFile = {
  answers: { siteName: 'Tidewater', kind: 'organization', theme, themeOptions: {}, aiPosture: 'invite', address: HOST, email: 'marlow@example.com' },
  cloudflare: { accountId: ACCOUNT, accountName: 'Marlow', zoneId: ZONE, zoneName: 'example.com' },
};

let folder: string;
let root: string;
/** Whether the app is installed on the stand-in. */
let installed: boolean;
/** The id of the app that the stand-in creates. */
let appId: number;
/** Called as the stand-in is asked for the new app. */
let onConvert: () => void;
let github: FakeGithub;

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'cairn-steps-accounts-'));
  root = mkdtempSync(join(folder, 'site-'));
  installed = false;
  appId = 4521;
  onConvert = () => undefined;
  vi.stubEnv('CAIRN_FAKE_CF_SCENARIOS', join(folder, 'scenarios.json'));
  vi.stubEnv('CAIRN_FAKE_CF_LOG', join(folder, 'calls.jsonl'));
  writeFileSync(join(folder, 'calls.jsonl'), '');
  await updateRunFile(root, () => START);
  github = await startFakeGithub({
    [`POST /app-manifests/${CODE}/conversions`]: () => {
      onConvert();
      const app = { id: appId, slug: 'cairn-tidewater', client_id: 'Iv23liTidewater', owner: { id: 77, login: 'marlow' } };
      return { status: 201, json: { ...app, pem: PEM, client_secret: 'not-a-real-client-value', webhook_secret: 'not-a-real-hook-value' } };
    },
    'GET /app/installations': () => ({ json: installed ? [{ id: 31, account: { id: 77 }, repository_selection: 'selected' }] : [] }),
    'POST /app/installations/31/access_tokens': { status: 201, json: { token: 'not-a-real-token' } },
    'GET /installation/repositories': { json: { total_count: 1, repositories: [REPOSITORY] } },
    'GET /repos/marlow/tidewater/git/matching-refs/heads': { status: 409, json: { message: 'Git Repository is empty.' } },
  });
});

afterEach(async () => {
  await github.close();
  vi.unstubAllEnvs();
  rmSync(folder, { recursive: true, force: true });
});

/** Sets what the account already holds. Creating anything works either way. */
function holdAtCloudflare({ database = false, bucket = false, email = false } = {}): void {
  const reply = (match: string[], value: unknown) => ({ match, stdout: JSON.stringify(value) });
  const scenarios = [
    reply(['d1', 'list'], database ? [{ uuid: DATABASE, name: 'tidewater-auth' }] : []),
    reply(['d1', 'create'], { uuid: DATABASE, name: 'tidewater-auth' }),
    reply(['r2', 'buckets', 'list'], { buckets: bucket ? [{ name: 'tidewater-media', location: 'WNAM' }] : [] }),
    reply(['r2', 'buckets', 'create'], { name: 'tidewater-media' }),
    reply(['email-sending', 'subdomains', 'list'], email ? [{ name: HOST, enabled: true }] : []),
    reply(['email-sending', 'subdomains', 'create'], { name: HOST, enabled: true }),
  ];
  writeFileSync(join(folder, 'scenarios.json'), JSON.stringify(scenarios));
}

/** Sets a run that an earlier one left with everything done. */
async function finishAll(): Promise<void> {
  holdAtCloudflare({ database: true, bucket: true, email: true });
  installed = true;
  await updateRunFile(root, (run) => ({ ...run, cloudflare: { ...run.cloudflare, databaseId: DATABASE }, github: { ...APP, ...INSTALL } }));
  await writeAppKey(root, PEM);
}

/** The commands that created something at Cloudflare. */
function listCreates(): string[] {
  const calls = readFileSync(join(folder, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean);
  return calls.map((line) => (JSON.parse(line) as { args: string[] }).args.join(' ')).filter((call) => call.includes(' create'));
}

/** Creates the app and installs it, as the owner does in the browser once the local page opens. */
async function approve(address: string, reports: readonly StepReport[]): Promise<void> {
  const page = await (await fetch(address)).text();
  const state = /settings\/apps\/new\?state=([\w-]+)/.exec(page)?.[1] ?? '';
  const { origin } = new URL(address);
  await fetch(`${origin}/manifest?${new URLSearchParams({ code: CODE, state })}`, { redirect: 'manual' });
  // A person takes longer than setup's first check, and setup refuses a browser that comes back before it waits.
  await vi.waitFor(() => expect(reports).toHaveLength(2));
  installed = true;
  await fetch(`${origin}/installed?installation_id=31&setup_action=install`);
}

/** Runs the steps with a browser that approves everything, and records what the run tells its caller. */
async function runAll({ signal, onState = () => undefined, browse = approve }: { signal?: AbortSignal; onState?: (line: string) => void; browse?: typeof approve } = {}) {
  const scrubber = createScrubber();
  const cf = createCfRunner({ source: { kind: 'token', token: 'given' }, scrub: scrubber.scrub, binary: FAKE_CF });
  const states: string[] = [];
  const reports: StepReport[] = [];
  const visits: Promise<void>[] = [];
  const open = vi.fn((address: string) => void visits.push(browse(address, reports)));
  const onStep = (id: string, state: string) => {
    states.push(`${id} ${state}`);
    onState(`${id} ${state}`);
  };
  const context = { root, cf, endpoints: { api: github.origin, web: 'https://github.com' }, scrubber, report: (report: StepReport) => void reports.push(report), open, signal };
  const outcome = await runAccountSteps(context, onStep).then(
    () => undefined,
    (err: unknown) => err,
  );
  await Promise.all(visits);
  return { outcome, states, reports, open };
}

const INPUTS_PATH = '.cairn/setup.json';
const readInputs = () => JSON.parse(readFileSync(join(root, INPUTS_PATH), 'utf8'));

describe('runAccountSteps', () => {
  it('the account steps are database, bucket, email, app, and app-install', async () => {
    holdAtCloudflare();
    const { outcome, states } = await runAll();
    expect(outcome).toBeUndefined();
    expect(states).toEqual(STEPS.flatMap((id) => [`${id} running`, `${id} finished`]));
    expect(listCreates()).toHaveLength(3);
    const run = await readRunFile(root);
    expect(run.cloudflare?.databaseId).toBe(DATABASE);
    expect(run.github).toEqual({ ...APP, ...INSTALL });
  });

  it('runs only the account steps whose done reads false', async () => {
    await finishAll();
    holdAtCloudflare({ database: true, email: true });
    const { outcome, states, open } = await runAll();
    expect(outcome).toBeUndefined();
    expect(states).toEqual(['database already done', 'bucket running', 'bucket finished', 'email already done', 'app already done', 'app-install already done']);
    expect(listCreates()).toEqual([expect.stringMatching(/^r2 buckets create .*tidewater-media/)]);
    expect(open).not.toHaveBeenCalled();
    // Reading whether a step is done makes nothing at GitHub but the token that the check reads with.
    const writes = github.requests.filter(({ method }) => method !== 'GET').map(({ path }) => path);
    expect(writes).toEqual(['/app/installations/31/access_tokens']);
  });

  it('records the id of a database that a stopped run created', async () => {
    await finishAll();
    await updateRunFile(root, (run) => ({ ...run, cloudflare: START.cloudflare }));
    const { outcome, states } = await runAll();
    expect(outcome).toBeUndefined();
    expect(states.slice(0, 2)).toEqual(['database running', 'database finished']);
    expect(listCreates()).toEqual([]);
    expect((await readRunFile(root)).cloudflare?.databaseId).toBe(DATABASE);
  });

  it('asks GitHub whether the app is installed, whatever the run file says', async () => {
    await finishAll();
    installed = false;
    const browse = async (address: string) => {
      installed = true;
      await fetch(`${new URL(address).origin}/installed?installation_id=31&setup_action=install`);
    };
    const { outcome, states, open } = await runAll({ browse });
    expect(outcome).toBeUndefined();
    expect(states.slice(-3)).toEqual(['app already done', 'app-install running', 'app-install finished']);
    expect(open).toHaveBeenCalledOnce();
  });

  it('stops on an app whose key is gone', async () => {
    await finishAll();
    await deleteAppKey(root);
    const { outcome, open } = await runAll();
    expect(outcome).toMatchObject({ conditionId: 'setup.app-key-lost' });
    expect(open).not.toHaveBeenCalled();
    expect(existsSync(join(root, INPUTS_PATH))).toBe(false);
  });

  it.each([
    ['answers', { cloudflare: START.cloudflare }],
    ['cloudflare.zoneId', { ...START, cloudflare: { ...START.cloudflare, zoneId: undefined } }],
    ['cloudflare.accountId', { ...START, cloudflare: { ...START.cloudflare, accountId: undefined } }],
  ])('creates nothing when the run file has no %s', async (name, run: RunFile) => {
    holdAtCloudflare();
    await updateRunFile(root, () => run);
    const { outcome, states } = await runAll();
    expect(outcome).toMatchObject({ conditionId: 'setup.state-unreadable', message: expect.stringContaining(`.cairn/run.json has no ${name}.`) });
    expect(states).toEqual([]);
  });

  it('stops between account steps on an abort', async () => {
    holdAtCloudflare();
    const stop = new AbortController();
    const onState = (line: string) => {
      if (line === 'bucket finished') stop.abort();
    };
    const { outcome, states } = await runAll({ signal: stop.signal, onState });
    expect(outcome).toBe(stop.signal.reason);
    expect(states).toEqual(['database running', 'database finished', 'bucket running', 'bucket finished']);
    expect(listCreates()).toHaveLength(2);

    // The next run goes on from the step that didn't start.
    holdAtCloudflare({ database: true, bucket: true });
    const next = await runAll();
    expect(next.outcome).toBeUndefined();
    expect(next.states.slice(0, 3)).toEqual(['database already done', 'bucket already done', 'email running']);
  });

  it('gives the reason of a stop that came while it waited, and closes the local page', async () => {
    holdAtCloudflare({ database: true, bucket: true, email: true });
    const stop = new AbortController();
    const browse = async () => stop.abort();
    const { outcome, open } = await runAll({ signal: stop.signal, browse });
    expect(outcome).toBe(stop.signal.reason);
    await expect(fetch(open.mock.calls[0][0])).rejects.toThrow();
  });

  it("saves setup's inputs once, after the install check, with the app, the installation, and the database id", async () => {
    holdAtCloudflare();
    const early: string[] = [];
    const onState = (line: string) => {
      if (existsSync(join(root, INPUTS_PATH))) early.push(line);
    };
    expect((await runAll({ onState })).outcome).toBeUndefined();
    expect(early).toEqual([]);
    expect(readInputs()).toMatchObject({
      siteName: 'Tidewater',
      record: {
        kind: 'organization',
        theme,
        aiPosture: 'invite',
        scaffold: { engine: resolveInstalledVersion() },
        deploy: {
          publicOrigin: `https://${HOST}`,
          emailFrom: `no-reply@${HOST}`,
          github: { owner: 'marlow', repo: 'tidewater', branch: 'main', appId: '4521', installationId: '31' },
        },
      },
      resources: { workerName: 'tidewater', authDatabase: { name: 'tidewater-auth', id: DATABASE }, mediaBucket: 'tidewater-media', accountId: ACCOUNT },
    });

    // A run that goes on from here leaves the file alone.
    const before = statSync(join(root, INPUTS_PATH));
    holdAtCloudflare({ database: true, bucket: true, email: true });
    expect((await runAll()).outcome).toBeUndefined();
    const after = statSync(join(root, INPUTS_PATH));
    expect([after.ino, after.mtimeMs]).toEqual([before.ino, before.mtimeMs]);
  });

  it('goes on with a new app when the key is lost after the inputs are saved', async () => {
    await finishAll();
    expect((await runAll()).outcome).toBeUndefined();
    await deleteAppKey(root);
    expect((await runAll()).outcome).toMatchObject({ conditionId: 'setup.app-key-lost' });

    // The owner deletes the old app, and the next run creates another.
    appId = 4600;
    installed = false;
    expect((await runAll()).outcome).toBeUndefined();
    expect(readInputs().record.deploy.github.appId).toBe('4600');
    const { outcome, states } = await runAll();
    expect(outcome).toBeUndefined();
    expect(states).toEqual(STEPS.map((id) => `${id} already done`));
  });

  it("asks for no new app when the site's files name the lost one", async () => {
    await finishAll();
    expect((await runAll()).outcome).toBeUndefined();
    const stop = new AbortController();
    const onStep = (id: string, state: string) => {
      if (id === 'write-files' && state === 'finished') stop.abort();
    };
    const stopped = await runSetup(root, { signal: stop.signal, onStep }).catch((err: unknown) => err);
    expect(stopped).toBe(stop.signal.reason);
    await deleteAppKey(root);
    expect((await runAll()).outcome).toMatchObject({ conditionId: 'setup.app-key-lost' });
    const saved = readInputs();
    const { outcome, states, open } = await runAll();
    expect(outcome).toMatchObject({ conditionId: 'setup.step-failed', message: expect.stringContaining('the GitHub App with the id 4521') });
    expect(states).toEqual([]);
    expect(open).not.toHaveBeenCalled();
    expect(readInputs()).toEqual(saved);

    // Doing what the message says lets the next run go on.
    for (const name of readdirSync(root).filter((entry) => entry !== '.cairn' && entry !== 'node_modules')) rmSync(join(root, name), { recursive: true });
    appId = 4600;
    installed = false;
    expect((await runAll()).outcome).toBeUndefined();
    expect(readInputs().record.deploy.github.appId).toBe('4600');
  });

  it('refuses a new database id once the site has its files', async () => {
    await finishAll();
    expect((await runAll()).outcome).toBeUndefined();
    const stop = new AbortController();
    const onStep = (id: string, state: string) => {
      if (id === 'write-files' && state === 'finished') stop.abort();
    };
    await runSetup(root, { signal: stop.signal, onStep }).catch(() => undefined);
    const path = join(root, '.cairn/setup.json');
    const saved = readInputs();
    saved.resources.authDatabase.id = '00000000-0000-4000-8000-000000000000';
    writeFileSync(path, JSON.stringify(saved));
    expect((await runAll()).outcome).toMatchObject({ conditionId: 'setup.step-failed', message: expect.stringContaining('a database') });
    expect(readInputs()).toEqual(saved);
  });

  it('saves the name of a repository that the owner renamed', async () => {
    await finishAll();
    await updateRunFile(root, (run) => ({ ...run, github: { ...run.github, repositoryName: 'old-name' } }));
    const { outcome, open } = await runAll();
    expect(outcome).toBeUndefined();
    expect(open).not.toHaveBeenCalled();
    expect(readInputs().record.deploy.github.repo).toBe('tidewater');
  });

  it('names an app whose creation a stop cut short', async () => {
    holdAtCloudflare({ database: true, bucket: true, email: true });
    const stop = new AbortController();
    onConvert = () => stop.abort();
    const browse = async (address: string) => {
      const page = await (await fetch(address)).text();
      const state = /settings\/apps\/new\?state=([\w-]+)/.exec(page)?.[1] ?? '';
      await fetch(`${new URL(address).origin}/manifest?${new URLSearchParams({ code: CODE, state })}`, { redirect: 'manual' }).catch(() => undefined);
    };
    const { outcome } = await runAll({ signal: stop.signal, browse });
    expect(outcome).toBe(stop.signal.reason);
    expect((await readRunFile(root)).leftBehind).toEqual([{ kind: 'GitHub App', name: expect.stringContaining('idewater'), link: 'https://github.com/settings/apps' }]);
  });

  it("the first commit is by the app owner's noreply address", async () => {
    await finishAll();
    expect((await runAll()).outcome).toBeUndefined();
    expect(readInputs().author).toEqual({ name: 'marlow', email: '77+marlow@users.noreply.github.com' });
  });

  it('reports the local link and the deadline while it waits for an approval', async () => {
    holdAtCloudflare();
    const started = Date.now();
    const { outcome, reports, open } = await runAll();
    const ended = Date.now();
    expect(outcome).toBeUndefined();
    const link = open.mock.calls[0][0];
    expect(link).toMatch(/^http:\/\/127\.0\.0\.1:\d+\//);
    const waiting = { kind: 'waiting', link, until: expect.any(Date) };
    expect(reports).toEqual([
      {
        ...waiting,
        sentence: `Waiting for you in the browser. If no page opened, go to ${link}.`,
        // An event is printed for the agent, so it names the page without the key.
        approvals: [
          {
            waiting: 'approve-create-repository',
            sentence: `On the page that opened, make the empty repository tidewater. If no page opened, go to ${new URL(link).origin}.`,
          },
          { waiting: 'approve-create-app', sentence: 'On the same page, create the GitHub app cairn-tidewater.' },
        ],
      },
      {
        ...waiting,
        sentence: 'Waiting for you to install the app on tidewater only.',
        approvals: [{ waiting: 'approve-install-repo', sentence: 'Install the app on tidewater only.' }],
      },
    ]);
    for (const report of reports) {
      const until = report.kind === 'waiting' ? Number(report.until) : 0;
      expect(until).toBeGreaterThanOrEqual(started + APPROVAL_MS);
      expect(until).toBeLessThanOrEqual(ended + APPROVAL_MS);
    }
  });
});
