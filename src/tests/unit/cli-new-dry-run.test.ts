// cairn-cms: `cairn new --dry-run`, which prints a plan and reaches nothing. The test that proves it reaches nothing
// runs the built bin, so run `npm run package` first. The file fails, never skips, when the build is missing.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { runCli } from '../../lib/cli/frame.js';
import { resolveInstalledVersion } from '../../lib/guidance/install.js';
import { deriveNames } from '../../lib/cli/setup/names.js';
import { makePlan, PLAN_PATH, readPlan, type SetupPlan } from '../../lib/cli/setup/plan.js';
import { readKindChoices } from '../../lib/cli/setup/choices.js';
import { answerFlags } from './_new-flags.js';

const BIN = resolve('dist/cli/bin.js');
const validate = new Ajv2020({ strict: false }).compile(JSON.parse(readFileSync('schema/cairn-setup-plan.schema.json', 'utf8')));

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'cairn-dry-run-'));
});
afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

async function readDryRun(args = answerFlags()): Promise<SetupPlan> {
  const outcome = await runCli(['new', '--dry-run', ...args]);
  expect(outcome).toEqual({ exitCode: 0, json: expect.anything() });
  return JSON.parse(JSON.stringify(outcome.json)) as SetupPlan;
}

it('a dry run prints a plan that matches its schema, marked unchecked', async () => {
  const plan = await readDryRun();
  expect(validate(plan), JSON.stringify(validate.errors)).toBe(true);
  expect(plan).toMatchObject({
    engine: resolveInstalledVersion(),
    folder: process.cwd(),
    checked: false,
    answers: {
      siteName: 'Tern notes',
      kind: 'blog',
      theme: 'survey',
      aiPosture: 'decline',
      address: 'notes.example.org',
      email: 'sam@example.org',
    },
  });
  expect(plan).not.toHaveProperty('cloudflare');
  expect(await readDryRun([...answerFlags(), '--json'])).toEqual({ ...plan, madeAt: expect.any(String) });

  // The schema ties the account to a checked plan, both ways.
  const cloudflare = { accountId: 'a1', accountName: 'Sam', zoneId: 'z1', zoneName: 'example.org' };
  const kinds = await readKindChoices();
  const checked = makePlan({ answers: plan.answers, kinds, engine: plan.engine, folder: plan.folder, cloudflare });
  expect(validate(checked), JSON.stringify(validate.errors)).toBe(true);
  expect(checked.review).toContainEqual({ label: 'Domain', value: 'example.org' });
  expect(validate({ ...plan, checked: true })).toBe(false);
  expect(validate({ ...plan, cloudflare })).toBe(false);

  // What the schema takes is what a later run reads back.
  expect(await readPlan(folder)).toBeUndefined();
  mkdirSync(join(folder, '.cairn'));
  writeFileSync(join(folder, PLAN_PATH), JSON.stringify(checked));
  expect(await readPlan(folder)).toEqual(checked);
  writeFileSync(join(folder, PLAN_PATH), JSON.stringify({ ...checked, checked: 'yes' }));
  await expect(readPlan(folder)).rejects.toThrow(".cairn/plan.json doesn't match its schema: checked must be boolean");
});

it('a dry run opens no connection, looks up no name, and starts no program (Revert proof)', () => {
  if (!existsSync(BIN)) throw new Error('dist/cli/bin.js is missing; run `npm run package` before this test.');
  // Each way out throws, and says so on stderr even where the caller catches the throw.
  const guard = join(folder, 'guard.mjs');
  writeFileSync(
    guard,
    `import { createRequire, syncBuiltinESMExports } from 'node:module';
const require = createRequire(import.meta.url);
const ways = {
  net: ['connect', 'createConnection'],
  tls: ['connect'],
  dns: ['lookup', 'resolve'],
  'dns/promises': ['lookup', 'resolve'],
  child_process: ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork'],
};
const refuse = (way) => () => {
  process.stderr.write('reached ' + way + '\\n');
  throw new Error('reached ' + way);
};
for (const [name, methods] of Object.entries(ways)) {
  for (const method of methods) require('node:' + name)[method] = refuse(name + '.' + method);
}
require('node:net').Socket.prototype.connect = refuse('net.Socket.connect');
globalThis.fetch = refuse('fetch');
syncBuiltinESMExports();
`,
  );
  const site = join(folder, 'site');
  mkdirSync(site);
  const run = (command: string[]) =>
    spawnSync(process.execPath, ['--import', guard, ...command], { encoding: 'utf8', cwd: site, env: { PATH: process.env.PATH, SSH_TTY: '/dev/pts/3' } });

  const planned = run([BIN, 'new', '--dry-run', ...answerFlags()]);
  expect(planned.stderr).toBe('');
  expect(planned.status).toBe(0);
  expect(JSON.parse(planned.stdout)).toMatchObject({ checked: false, folder: site });
  expect(readdirSync(site)).toEqual([]);

  // The guard stands in the way of each kind of reach.
  for (const [code, way] of [
    ["import('node:net').then(({ connect }) => connect(1))", 'net.connect'],
    ["import('node:tls').then(({ connect }) => connect(1))", 'tls.connect'],
    ["import('node:dns').then(({ lookup }) => lookup('example.org', () => {}))", 'dns.lookup'],
    ["import('node:child_process').then(({ spawn }) => spawn('true'))", 'child_process.spawn'],
  ]) {
    expect(run(['-e', code]).stderr).toContain(`reached ${way}`);
  }
});

it('a plan names what deriveNames gives and lists the twelve steps in order', async () => {
  const plan = await readDryRun();
  const { slug, ...names } = deriveNames('Tern notes');
  expect(plan.creates).toEqual(names);
  expect(plan.steps.map(({ id }) => id)).toEqual([
    'cloudflare', 'app', 'app-install', 'files', 'build', 'migrate', 'deploy', 'https', 'deploy-token', 'push', 'owner', 'cleanup',
  ]);
  expect(plan.approvals.map(({ waiting }) => waiting)).toEqual([
    'approve-cloudflare', 'approve-create-repository', 'approve-create-app', 'approve-install-repo',
  ]);
  expect(plan.approvals[3].sentence).toBe(`Install the app on ${slug} only.`);
  expect(plan.review).toEqual([
    { label: 'Site name', value: 'Tern notes' },
    { label: 'Kind of site', value: 'Blog' },
    { label: 'Theme', value: 'Survey' },
    { label: 'Map detail', value: 'Survey sheet: map details throughout' },
    { label: 'Ink color', value: 'Water blue' },
    { label: 'AI crawlers', value: 'Block AI training' },
    { label: 'Address', value: 'notes.example.org' },
    { label: 'Sign-in email', value: 'sam@example.org' },
    { label: 'Repository', value: names.repository },
    { label: 'Worker', value: names.worker },
    { label: 'Database', value: names.database },
    { label: 'Bucket', value: names.bucket },
    { label: 'GitHub App', value: names.app },
    { label: 'Folder', value: process.cwd() },
    { label: 'Deploy token', value: 'All Workers and databases in this account' },
  ]);
});
