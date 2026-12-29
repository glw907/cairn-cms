// cairn-cms: the steps that put a site live, run whole against a stand-in `cf`, a stand-in GitHub, a bare
// repository that takes the push, and a site that answers over HTTPS on loopback.
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import type { ServerResponse } from 'node:http';
import { createServer, type Server } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sodium from 'libsodium-wrappers';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { createCfRunner } from '../../lib/cli/setup/cloudflare/run.js';
import { APP_KEY_PATH, writeAppKey } from '../../lib/cli/setup/key-file.js';
import { readRunFile, updateRunFile, type RunFile } from '../../lib/cli/setup/run-file.js';
import { createScrubber } from '../../lib/cli/setup/scrub.js';
import type { StepReport } from '../../lib/cli/setup/step.js';
import { runDeploySteps } from '../../lib/cli/setup/steps-deploy.js';
import type { SiteRecord } from '../../lib/site/record.js';
import { certify } from './_certify.js';
import { startFakeGithub, type FakeGithub, type FakeReply } from './_fake-github.js';

const FAKE_CF = fileURLToPath(new URL('./_fake-cf.mjs', import.meta.url));
const { theme } = JSON.parse(readFileSync('examples/showcase/cairn-site.json', 'utf8')) as SiteRecord;
const STEPS = ['build', 'migrate', 'deploy', 'https', 'deploy-token', 'push', 'workflow', 'owner', 'cleanup'];
const DATABASE = '01234567-89ab-4cde-8f01-23456789abcd';
const HOST = 'tidewater.example.com';
const REPOSITORY = 'marlow/tidewater';
const IDENTITY = ['-c', 'user.name=T', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false'];
const TOKEN = { id: 'c0ffee', name: 'cairn-deploy-tidewater', value: 'not-a-real-deploy-value' };
const START: RunFile = {
  answers: { siteName: 'Tidewater', kind: 'organization', theme, themeOptions: {}, aiPosture: 'invite', address: HOST, email: 'marlow@example.com' },
  cloudflare: { accountId: 'fedcba9876543210fedcba9876543210', databaseId: DATABASE },
  github: {
    appId: 4521,
    appSlug: 'cairn-tidewater',
    clientId: 'Iv23liTidewater',
    ownerId: 77,
    ownerLogin: 'marlow',
    installationId: 31,
    repositoryId: 900,
    repositoryName: 'tidewater',
  },
};
const { privateKey: PEM } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
});

let certificate: ReturnType<typeof certify>;
let pair: { publicKey: Uint8Array; privateKey: Uint8Array };
let folder: string;
let root: string;
let hosted: string;
let github: FakeGithub;
let site: Server;
/** Answers a request for the site's address. */
let answerSite: (reply: ServerResponse) => unknown;
/** How GitHub's run of the site's workflow ended. */
let conclusion: string;
/** What GitHub answers when it's given the secret. */
let storeReply: () => FakeReply;

/** Runs git in a folder and returns what it printed. */
const git = (cwd: string, ...args: string[]): string => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

beforeAll(async () => {
  await sodium.ready;
  pair = sodium.crypto_box_keypair();
  certificate = certify(HOST);
});

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'cairn-steps-deploy-'));
  root = join(folder, 'site');
  hosted = join(folder, 'host', `${REPOSITORY}.git`);
  mkdirSync(root);
  mkdirSync(hosted, { recursive: true });
  git(hosted, 'init', '--quiet', '--bare');
  git(root, 'init', '--quiet', '--initial-branch=main');
  git(root, ...IDENTITY, 'commit', '--quiet', '--allow-empty', '--message', 'First');
  vi.stubEnv('CAIRN_FAKE_CF_SCENARIOS', join(folder, 'scenarios.json'));
  vi.stubEnv('CAIRN_FAKE_CF_LOG', join(folder, 'calls.jsonl'));
  writeFileSync(join(folder, 'calls.jsonl'), '');
  holdAtCloudflare();
  await writeAppKey(root, PEM);
  await updateRunFile(root, () => START);

  answerSite = (reply) => reply.end();
  site = createServer(certificate, (_, reply) => void answerSite(reply));
  await new Promise<void>((resolve) => site.listen(0, '127.0.0.1', resolve));

  conclusion = 'success';
  storeReply = () => ({ status: 201 });
  const head = git(root, 'rev-parse', 'HEAD');
  const isPushed = (): boolean => git(hosted, 'for-each-ref').includes(head);
  github = await startFakeGithub({
    'GET /dns-query': ({ path }) => ({ json: { Status: 0, Answer: path.includes('type=AAAA') ? [] : [{ name: HOST, type: 1, TTL: 300, data: '127.0.0.1' }] } }),
    'POST /app/installations/31/access_tokens': { status: 201, json: { token: 'not-a-real-token' } },
    [`GET /repos/${REPOSITORY}/actions/secrets/public-key`]: { json: { key_id: '568', key: Buffer.from(pair.publicKey).toString('base64') } },
    [`PUT /repos/${REPOSITORY}/actions/secrets/CLOUDFLARE_API_TOKEN`]: () => storeReply(),
    [`GET /repos/${REPOSITORY}/compare/${head}...main`]: () => (isPushed() ? { json: { status: 'identical' } } : { status: 404, json: {} }),
    [`GET /repos/${REPOSITORY}/actions/runs`]: () => ({
      json: { workflow_runs: isPushed() ? [{ id: 12, head_sha: head, status: 'completed', conclusion }] : [] },
    }),
  });
});

afterEach(async () => {
  await github.close();
  site.closeAllConnections();
  await new Promise((resolve) => site.close(resolve));
  vi.unstubAllEnvs();
  rmSync(folder, { recursive: true, force: true });
});

/** Sets what `cf` answers. Without options, the account is as the account steps leave it. */
function holdAtCloudflare({ live = false, tokens = [] as { id: string; name: string }[], signedIn = true, unusedSignIn = false, signOutFails = false } = {}): void {
  const reply = (match: string[], value: unknown) => ({ match, stdout: JSON.stringify(value) });
  const query = ['d1', 'query', DATABASE, '--sql'];
  const refusal = JSON.stringify({ error: { kind: 'command', message: 'The keychain is locked' } });
  const scenarios = [
    { match: ['build'] },
    reply(['d1', 'migrations', 'list'], live ? [] : [{ Name: '0000_auth.sql' }]),
    reply(['d1', 'migrations', 'apply'], [{ name: '0000_auth.sql', status: '✅' }]),
    reply(['workers', 'list'], live ? [{ id: 'tidewater', name: 'tidewater' }] : []),
    { match: ['deploy'] },
    reply(['accounts', 'tokens', 'list'], tokens),
    reply(['accounts', 'tokens', 'create'], TOKEN),
    reply(['accounts', 'tokens', 'delete'], {}),
    reply([...query, 'SELECT email FROM magic_token WHERE email = ? AND expires_at = ?'], [
      { results: unusedSignIn ? [{ email: 'marlow@example.com' }] : [], success: true, meta: {} },
    ]),
    reply(query, [{ results: [], success: true, meta: {} }]),
    reply(['email-sending', 'send'], {}),
    // An unrenewable sign-in is still listed, though `whoami` calls it signed out.
    reply(['auth', 'whoami'], { authenticated: false }),
    reply(['auth', 'list'], signedIn ? [{ name: 'cairn-setup', boundDirectories: [] }] : []),
    signOutFails ? { match: ['auth', 'delete'], stderr: `${refusal}\n`, exit: 1 } : { match: ['auth', 'delete'] },
  ];
  writeFileSync(join(folder, 'scenarios.json'), JSON.stringify(scenarios));
}

/** Every command `cf` was given so far, one line each. */
function listCalls(): string[] {
  const lines = readFileSync(join(folder, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean);
  return lines.map((line) => (JSON.parse(line) as { args: string[] }).args.join(' '));
}

/** The commands so far that begin with these words. */
const findCalls = (words: string): string[] => listCalls().filter((call) => call.startsWith(words));

/** The commands and requests so far that change something at a provider. A token GitHub gives for a read isn't one. */
function listChanges(): string[] {
  const reads = [/^d1 migrations list /, /^workers list /, /^accounts tokens list /, /^auth list$/, /^d1 query \S+ --sql SELECT /];
  const sent = github.requests.filter(({ method, path }) => method !== 'GET' && !path.endsWith('/access_tokens'));
  return [...listCalls().filter((call) => !reads.some((read) => read.test(call))), ...sent.map(({ method, path }) => `${method} ${path}`)];
}

/** The sign-in rows written so far. */
const listSignIns = (): string[] => listCalls().filter((call) => call.includes('INSERT INTO magic_token'));

interface RunOptions {
  onState?: (line: string) => void;
  remoteBase?: string;
  source?: Parameters<typeof createCfRunner>[0]['source'];
}

/** Runs the steps, and records what the run tells its caller. */
async function runAll({ onState = () => undefined, remoteBase = pathToFileURL(join(folder, 'host')).href, source = { kind: 'profile' } }: RunOptions = {}) {
  const scrubber = createScrubber();
  const cf = createCfRunner({ source, scrub: scrubber.scrub, binary: FAKE_CF });
  const states: string[] = [];
  const reports: StepReport[] = [];
  const open = vi.fn();
  const testServer = { port: (site.address() as AddressInfo).port, ca: certificate.cert };
  const endpoints = { api: github.origin, web: 'https://github.com', remoteBase, lookupUrl: `${github.origin}/dns-query`, testServer };
  const onStep = (id: string, state: string) => {
    states.push(`${id} ${state}`);
    onState(`${id} ${state}`);
  };
  const running = runDeploySteps({ root, cf, endpoints, scrubber, report: (report) => void reports.push(report), open }, onStep);
  const [result] = await Promise.allSettled([running]);
  const outcome = result.status === 'fulfilled' ? result.value : undefined;
  return { outcome, error: result.status === 'rejected' ? (result.reason as unknown) : undefined, states, reports, open };
}

/** Runs every step to its end, then sets the stand-ins to hold what the run made. */
async function finishAll(): Promise<void> {
  expect((await runAll()).error).toBeUndefined();
  // The stand-in builds nothing, so the file a real build ends with is put there, newer than the commit.
  const result = join(root, '.cloudflare/output/v1/config.json');
  mkdirSync(join(result, '..'), { recursive: true });
  writeFileSync(result, '{}');
  const later = new Date(Date.now() + 60_000);
  utimesSync(result, later, later);
  holdAtCloudflare({ live: true, tokens: [TOKEN], signedIn: false, unusedSignIn: true });
}

it('the deploy steps are build, migrate, deploy, https, deploy-token, push, workflow, owner, and cleanup', async () => {
  const { outcome, error, states, open } = await runAll();
  expect(error).toBeUndefined();
  // The stand-ins answer at once, so there is nothing to wait for.
  const waits = ['https', 'workflow'];
  expect(states).toEqual(STEPS.flatMap((id) => (waits.includes(id) ? [`${id} already done`] : [`${id} running`, `${id} finished`])));
  expect(git(hosted, 'rev-parse', 'main')).toBe(git(root, 'rev-parse', 'HEAD'));
  const run = await readRunFile(root);
  expect(run).toMatchObject({ cloudflare: { deployed: true }, deployToken: { id: TOKEN.id, stored: true } });
  expect(run.attention).toBeUndefined();
  expect(run.signIn?.expiresAt).toBeGreaterThan(Date.now());
  expect(outcome).toEqual({
    signInLink: expect.stringMatching(new RegExp(`^https://${HOST}/admin/auth/confirm\\?token=.`)),
    workflowLink: `https://github.com/${REPOSITORY}/actions/runs/12`,
  });
  expect(open.mock.calls).toEqual([[outcome?.signInLink]]);
});

it('the first deploy runs before the push', async () => {
  const { error } = await runAll({ remoteBase: pathToFileURL(join(folder, 'nowhere')).href });
  expect(error).toMatchObject({ conditionId: expect.stringMatching(/^setup\./) });
  expect(git(hosted, 'for-each-ref')).toBe('');
  expect(findCalls('deploy --prebuilt')).toHaveLength(1);
});

it('a run file that lacks a value stops the run before it changes anything', async () => {
  await updateRunFile(root, (run) => ({ ...run, github: { ...run.github, repositoryId: undefined } }));
  expect((await runAll()).error).toMatchObject({ conditionId: 'setup.state-unreadable' });
  expect(listCalls()).toEqual([]);
});

it('deletes a token it recorded and never stored, then creates one', async () => {
  await updateRunFile(root, (run) => ({ ...run, deployToken: { id: 'deadbeef', stored: false } }));
  expect((await runAll()).error).toBeUndefined();
  const calls = findCalls('accounts tokens').map((call) => call.split(' ').slice(2, 4).join(' '));
  expect(calls).toEqual(['list --per-page', 'delete deadbeef', 'create --name']);
  expect((await readRunFile(root)).deployToken).toEqual({ id: TOKEN.id, stored: true });
});

it('makes a new token when the account no longer has the stored one', async () => {
  await updateRunFile(root, (run) => ({ ...run, deployToken: { id: 'deadbeef', stored: true } }));
  expect((await runAll()).error).toBeUndefined();
  expect((await readRunFile(root)).deployToken).toEqual({ id: TOKEN.id, stored: true });
});

it('records the token id before it stores the secret', async () => {
  let recorded: unknown;
  storeReply = () => {
    recorded = (JSON.parse(readFileSync(join(root, '.cairn/run.json'), 'utf8')) as RunFile).deployToken;
    return { status: 422, json: {} };
  };
  expect((await runAll()).error).toMatchObject({ conditionId: 'setup.provider-refused' });
  expect(recorded).toEqual({ id: TOKEN.id, stored: false });
  expect((await readRunFile(root)).deployToken).toEqual({ id: TOKEN.id, stored: false });
});

it('the value is created and stored in one step and written nowhere', async () => {
  const seen: Record<string, [created: number, stored: number]> = {};
  const listStores = () => github.requests.filter(({ method }) => method === 'PUT');
  const onState = (state: string) => {
    seen[state] = [findCalls('accounts tokens create').length, listStores().length];
  };
  const { error, reports, outcome } = await runAll({ onState });
  expect(error).toBeUndefined();
  expect(seen['deploy-token running']).toEqual([0, 0]);
  expect(seen['deploy-token finished']).toEqual([1, 1]);
  const { encrypted_value: sealed } = JSON.parse(listStores()[0].body) as { encrypted_value: string };
  expect(sodium.to_string(sodium.crypto_box_seal_open(Buffer.from(sealed, 'base64'), pair.publicKey, pair.privateKey))).toBe(TOKEN.value);
  // The stand-in's own replies hold the value, and nothing else may.
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((path) => path !== 'scenarios.json');
  const texts = files.map((path) => join(folder, path)).filter((path) => statSync(path).isFile());
  expect(texts).toContain(join(root, '.cairn/run.json'));
  expect(texts.filter((path) => readFileSync(path, 'utf8').includes(TOKEN.value))).toEqual([]);
  expect(JSON.stringify([github.requests, reports, outcome])).not.toContain(TOKEN.value);
});

it('a failed first workflow run is reported and the steps go on', async () => {
  conclusion = 'failure';
  const { outcome, error, states } = await runAll();
  expect(error).toBeUndefined();
  expect(states.slice(-6)).toEqual(['workflow running', 'workflow finished', 'owner running', 'owner finished', 'cleanup running', 'cleanup finished']);
  expect((await readRunFile(root)).attention).toEqual(['workflow-failed']);
  expect(outcome?.workflowLink).toBe(`https://github.com/${REPOSITORY}/actions/runs/12`);
});

it('a run that goes on clears a slow deploy that has since passed', async () => {
  storeReply = () => ({ status: 422, json: {} });
  await runAll();
  storeReply = () => ({ status: 204 });
  git(root, 'push', '--quiet', hosted, 'main');
  await updateRunFile(root, (run) => ({ ...run, attention: ['workflow-slow'] }));
  const { error, states } = await runAll();
  expect(error).toBeUndefined();
  expect(states).toContain('push already done');
  expect((await readRunFile(root)).attention).toBeUndefined();
});

it('writes the sign-in only after the address answers', async () => {
  const written: number[] = [];
  answerSite = (reply) => {
    written.push(listSignIns().length);
    // The step's own check finds nothing, so the step has to wait.
    if (written.length === 1) reply.destroy();
    else reply.end();
  };
  const { error, states, reports } = await runAll();
  expect(error).toBeUndefined();
  expect(states).toContain('https finished');
  expect(reports[0]).toMatchObject({ kind: 'waiting', sentence: expect.stringContaining(HOST) });
  expect(written).toEqual([0, 0]);
  expect(listSignIns()).toHaveLength(1);
});

it('a second run writes a new sign-in when the old one expired', async () => {
  await finishAll();
  await updateRunFile(root, (run) => ({ ...run, signIn: { expiresAt: Date.now() - 1 } }));
  const { outcome, error } = await runAll();
  expect(error).toBeUndefined();
  expect(outcome?.signInLink).toContain(HOST);
  expect(listSignIns()).toHaveLength(2);
  expect((await readRunFile(root)).signIn?.expiresAt).toBeGreaterThan(Date.now());
  // Cloudflare took the first mail, so the owner doesn't get it twice.
  expect(findCalls('email-sending send')).toHaveLength(1);
});

it('a second run writes a new sign-in when the owner used the old one', async () => {
  await finishAll();
  holdAtCloudflare({ live: true, tokens: [TOKEN], signedIn: false });
  expect((await runAll()).outcome?.signInLink).toContain(HOST);
  expect(listSignIns()).toHaveLength(2);
});

it('deletes the key file and signs out', async () => {
  let kept: boolean | undefined;
  const { error } = await runAll({
    onState: (state) => {
      if (state === 'cleanup running') kept = existsSync(join(root, APP_KEY_PATH));
    },
  });
  expect(error).toBeUndefined();
  expect(kept).toBe(true);
  expect(existsSync(join(root, APP_KEY_PATH))).toBe(false);
  expect(listCalls().at(-1)).toBe('auth delete cairn-setup');
});

it('a failed sign-out adds sign-out-failed, and a key file that cannot be deleted adds key-file-kept', async () => {
  holdAtCloudflare({ signOutFails: true });
  const first = await runAll({
    onState: (state) => {
      if (state !== 'cleanup running') return;
      // Setup deletes a file here and never a folder.
      rmSync(join(root, APP_KEY_PATH));
      mkdirSync(join(root, APP_KEY_PATH));
    },
  });
  expect(first.error).toBeUndefined();
  expect((await readRunFile(root)).attention).toEqual(['key-file-kept', 'sign-out-failed']);
  // The owner removes the key by hand, as the finished screen asks. The sign-in is still there, so its note stays.
  rmSync(join(root, APP_KEY_PATH), { recursive: true });
  holdAtCloudflare({ live: true, tokens: [TOKEN], unusedSignIn: true, signOutFails: true });
  expect((await runAll()).error).toBeUndefined();
  expect((await readRunFile(root)).attention).toEqual(['sign-out-failed']);
  // Once the owner has signed out too, the next run sees it.
  holdAtCloudflare({ live: true, tokens: [TOKEN], signedIn: false, unusedSignIn: true, signOutFails: true });
  expect((await runAll()).error).toBeUndefined();
  expect((await readRunFile(root)).attention).toBeUndefined();
});

it('a run with a supplied token keeps the note that an earlier sign-in is still here', async () => {
  await finishAll();
  await updateRunFile(root, (run) => ({ ...run, attention: ['sign-out-failed'] }));
  expect((await runAll({ source: { kind: 'token', token: 'not-a-real-supplied-token' } })).error).toBeUndefined();
  expect((await readRunFile(root)).attention).toEqual(['sign-out-failed']);
});

it('makes no deploy token when GitHub refuses setup a token', async () => {
  await updateRunFile(root, (run) => ({ ...run, github: { ...run.github, installationId: 32 } }));
  const { error, states } = await runAll();
  expect(error).toMatchObject({ conditionId: expect.stringMatching(/^setup\./) });
  expect(states.at(-1)).toBe('deploy-token running');
  expect(findCalls('accounts tokens create')).toEqual([]);
});

it('a second run of finished steps calls no provider to change anything', async () => {
  await finishAll();
  const [before, asked] = [listChanges(), listCalls().length];
  expect(before).not.toEqual([]);
  const { outcome, error, states, open } = await runAll();
  expect(error).toBeUndefined();
  expect(states).toEqual(STEPS.map((id) => `${id} already done`));
  expect(listChanges()).toEqual(before);
  // The steps still asked Cloudflare what is there.
  expect(listCalls().length).toBeGreaterThan(asked);
  expect(open).not.toHaveBeenCalled();
  expect(outcome).toEqual({ signInLink: undefined, workflowLink: `https://github.com/${REPOSITORY}/actions` });
});
