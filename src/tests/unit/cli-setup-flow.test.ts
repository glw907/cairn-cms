// cairn-cms: whole runs of setup on a fake terminal, against a stand-in Cloudflare account and a stand-in
// GitHub. They show that a stopped run goes on and creates nothing twice, and that no secret leaves memory.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import type { WriteStream } from 'node:tty';
import { stripVTControlCharacters } from 'node:util';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { credentialSource } from '../../lib/cli/setup/cloudflare/run.js';
import { APP_KEY_PATH } from '../../lib/cli/setup/key-file.js';
import { runAccountSteps } from '../../lib/cli/setup/steps-accounts.js';
import type { SetupEvent } from '../../lib/cli/term/progress-state.js';
import { startFakeGithub } from './_fake-github.js';
import { HOST, makeWorld, SECRETS, stubPrograms, ZONE, type World } from './_fake-owner.js';
import { CLEAR, DARK, ENTER, expectGivenBack, readSentences, type FakeTerminal } from './_fake-terminal.js';

/** Every event a run of this file gave the Progress screen. */
const events: SetupEvent[] = vi.hoisted(() => []);
/** Every address a run of this file asked the browser to open. */
const opened: string[] = vi.hoisted(() => []);
vi.mock('../../lib/cli/term/index.js', async (importOriginal) => {
  const term = await importOriginal<typeof import('../../lib/cli/term/index.js')>();
  const showProgress: typeof term.showProgress = (terminal, options) =>
    term.showProgress(terminal, {
      ...options,
      run: (report, signal) =>
        options.run((event) => {
          events.push(event);
          report(event);
        }, signal),
    });
  return { ...term, showProgress };
});
vi.mock('../../lib/cli/setup/browser.js', async (importOriginal) => {
  const browser = await importOriginal<typeof import('../../lib/cli/setup/browser.js')>();
  const createOpener: typeof browser.createOpener = (...args) => {
    const opener = browser.createOpener(...args);
    return {
      ...opener,
      open(address) {
        opened.push(address);
        opener.open(address);
      },
    };
  };
  return { ...browser, createOpener };
});
vi.mock('../../lib/cli/setup/steps-accounts.js', async (importOriginal) => {
  const steps = await importOriginal<typeof import('../../lib/cli/setup/steps-accounts.js')>();
  return { ...steps, runAccountSteps: vi.fn(steps.runAccountSteps) };
});
vi.mock('../../lib/cli/setup/cloudflare/run.js', async (importOriginal) => {
  const runs = await importOriginal<typeof import('../../lib/cli/setup/cloudflare/run.js')>();
  return { ...runs, createCfRunner: vi.fn(runs.createCfRunner), credentialSource: vi.fn(runs.credentialSource) };
});

/** The rows of the Progress screen, each with how the owner's Ctrl+C meets it half done. */
const ROWS: readonly (readonly [label: string, reach: (world: World) => Promise<unknown>])[] = [
  ['Create the database, storage bucket, and email', holdCommand('r2 buckets create')],
  ['Create the repository and the GitHub App', (world) => vi.waitUntil(() => world.listVisits().length === 2, { timeout: 60_000 })],
  ['Install the app on the repository', (world) => vi.waitUntil(() => world.readRun().github?.appId !== undefined, { timeout: 60_000 })],
  [
    'Write the site files',
    async (world) => {
      const hold = join(world.folder, 'hold-npm');
      writeFileSync(hold, '');
      await world.waitHeld();
      return () => rmSync(hold);
    },
  ],
  ['Build the site', holdCommand('build')],
  ['Set up the database tables', holdCommand('d1 migrations apply')],
  ['Deploy the site', holdCommand('deploy')],
  ['Connect your address', holdRequest('site')],
  ['Store the deploy token in GitHub', holdCommand('accounts tokens create')],
  ['Push the site to GitHub', holdRequest('runs')],
  ['Create your sign-in', holdCommand('email-sending send')],
  ['Finish', holdCommand('auth delete')],
];

let bin: string;
const worlds: World[] = [];

beforeAll(() => {
  bin = mkdtempSync(join(tmpdir(), 'cairn-flow-bin-'));
});

afterAll(() => rmSync(bin, { recursive: true, force: true }));

afterEach(async () => {
  await Promise.all(worlds.splice(0).map((world) => world.close()));
  events.length = 0;
  opened.length = 0;
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

/** Makes a world that goes away after the test. */
async function open(): Promise<World> {
  if (!process.env.PATH?.startsWith(bin)) stubPrograms(bin);
  const world = await makeWorld();
  worlds.push(world);
  return world;
}

function holdCommand(words: string) {
  return async (world: World): Promise<void> => {
    world.setOrders({ hold: words });
    await world.waitHeld();
  };
}

function holdRequest(hold: 'site' | 'runs') {
  return async ({ world, waitHeld }: World): Promise<void> => {
    world.hold = hold;
    await waitHeld();
  };
}

/** Runs setup from an empty folder to its end, with an owner who approves everything. */
async function runWhole(world: World, options: Parameters<World['start']>[0] = {}) {
  const finish = world.approve();
  const run = world.start(options);
  await run.answer();
  await run.accept();
  const code = await run.code;
  await finish();
  return { ...run, code };
}

/** The titles of the screens a terminal showed, in order. */
function listScreens({ writes }: FakeTerminal): string[] {
  const titles = [
    'SET UP A NEW SITE',
    'DESCRIBE THE SITE',
    'SIGN IN TO CLOUDFLARE',
    'CHOOSE A DOMAIN',
    'REVIEW THE SETTINGS',
    'CONTINUE SETTING UP',
    'SETTING UP YOUR SITE',
    'YOUR SITE IS LIVE',
  ];
  const shown = writes.flatMap((text) => titles.filter((title) => stripVTControlCharacters(text).includes(title)));
  return shown.filter((title, index) => title !== shown[index - 1]);
}

/** What a run made at Cloudflare and GitHub, from the calls that make something. */
function listCreations({ listCalls, github }: World): string[] {
  const made = listCalls().filter((call) => / create |^deploy|^email-sending send/.test(call) && !call.startsWith('auth '));
  const conversions = github.requests.filter(({ path }) => path.startsWith('/app-manifests/')).map(() => 'app');
  return [...made.map((call) => call.split(' --')[0]), ...conversions];
}

/** Expects one of everything a site needs, whatever the runs that led there. */
function expectOneOfEach(world: World): void {
  const { databases, buckets, senders, workers, tokens, isSignedIn } = world.readAccount();
  expect({ databases, buckets, senders, workers }).toEqual({ databases: ['tidewater-auth'], buckets: ['tidewater-media'], senders: [HOST], workers: ['tidewater'] });
  expect(tokens).toHaveLength(1);
  expect(world.readRun().deployToken).toEqual({ id: tokens[0].id, stored: true });
  expect(isSignedIn).toBe(false);
  const made = listCreations(world);
  for (const once of ['d1 create', 'r2 buckets create', 'email-sending subdomains create', 'app']) {
    expect(made.filter((name) => name === once), once).toHaveLength(1);
  }
  const git = (...args: string[]): string => execFileSync('git', args, { cwd: world.hosted, encoding: 'utf8' }).trim();
  expect(git('rev-list', '--count', 'main')).toBe('1');
  expect(existsSync(join(world.root, APP_KEY_PATH))).toBe(false);
}

it('a run against both stand-ins ends on the finished screen with exit 0', async () => {
  const world = await open();
  const { fake, code } = await runWhole(world);
  expect(code).toBe(0);
  expectOneOfEach(world);
  const screen = readSentences(fake);
  expect(screen).toContain('YOUR SITE IS LIVE');
  expect(screen).toContain(`https://${HOST}`);
  expect(screen).toContain('Setup deleted the app\'s key file and signed out of Cloudflare.');
  expectGivenBack(fake);
  // The browser got each address, and other users of the computer can read none of them in its arguments.
  const visits = world.listVisits();
  expect(visits.map(({ address }) => new URL(address).host.replace(/:\d+$/, ''))).toEqual(['dash.cloudflare.com', '127.0.0.1', HOST]);
  for (const { args } of visits) expect(args).toEqual([expect.stringMatching(/\.cairn\/open-\w+\.html$/)]);
  expect(readdirSync(join(world.root, '.cairn')).filter((name) => name.startsWith('open-'))).toEqual([]);
});

it('shows Welcome, the questions, the sign-in, the domain, Review, then Progress', async () => {
  const { fake } = await runWhole(await open());
  expect(listScreens(fake)).toEqual([
    'SET UP A NEW SITE',
    'DESCRIBE THE SITE',
    'SIGN IN TO CLOUDFLARE',
    'CHOOSE A DOMAIN',
    'REVIEW THE SETTINGS',
    'SETTING UP YOUR SITE',
    'YOUR SITE IS LIVE',
  ]);
});

it('creates nothing and opens no GitHub page before Review is accepted', async () => {
  const world = await open();
  const run = world.start();
  await run.answer();
  await run.see('REVIEW THE SETTINGS');
  expect(listCreations(world)).toEqual([]);
  expect(world.github.requests).toEqual([]);
  // A browser that is still starting has recorded no visit, so this reads what setup asked for.
  expect(opened.map((address) => new URL(address).host)).toEqual(['dash.cloudflare.com']);
  expect(readdirSync(world.root)).toEqual(['.cairn']);
  run.stop();
  expect(await run.code).toBe(130);
  expect(run.fake.writes.join('')).toContain('To sign out, run npx cf auth delete cairn-setup.');
  expect(listCreations(world)).toEqual([]);
  expect(world.github.requests).toEqual([]);
  // Nothing was accepted, so the next run asks again.
  expect(world.readRun().answers).toBeUndefined();
});

/** What the stopped screen says of something that the provider may have made before setup had its id. */
const CUT_SHORT: Readonly<Partial<Record<string, string>>> = {
  'Store the deploy token in GitHub': 'Deploy token cairn-deploy-tidewater. Setup might have stopped before creating it.',
};

it('stopped with Ctrl+C at each of the twelve rows, a second run finishes and creates nothing twice', { timeout: 300_000 }, async () => {
  const stopAt = async (index: number): Promise<void> => {
    const [label, reach] = ROWS[index];
    const world = await open();
    const finish = world.approve({ create: index !== 1, install: index > 2 });
    const first = world.start();
    await first.answer();
    const reached = reach(world);
    await first.accept();
    // A run that fails before the row would never get there.
    const failed = first.code.then((code) => Promise.reject(new Error(`${label}: ended with ${code}\n${readSentences(first.fake)}`)));
    const release = await Promise.race([reached, failed]);
    failed.catch(() => undefined);
    first.stop();
    await first.see('Run `npx cairn new` in this folder to continue.'.replaceAll('`', ''));
    const cutShort = CUT_SHORT[label];
    if (cutShort !== undefined) expect(readSentences(first.fake), label).toContain(cutShort);
    if (typeof release === 'function') release();
    expect(await first.code, label).toBe(130);
    await finish();
    expect(world.readRun().finishedRows, label).toBe(index);

    world.setOrders({ hold: undefined });
    world.world.hold = undefined;
    const finishSecond = world.approve();
    const second = world.start();
    await second.resume();
    expect(await second.code, `${label}\n${readSentences(second.fake)}`).toBe(0);
    await finishSecond();
    expectOneOfEach(world);
  };
  const rows = ROWS.map((_, index) => index);
  // Four at a time, so that no run waits long for the processor.
  for (let index = 0; index < rows.length; index += 4) await Promise.all(rows.slice(index, index + 4).map(stopAt));
});

/** Stops a first run while the site is being built. */
async function stopAtBuild(world: World): Promise<void> {
  world.setOrders({ hold: 'build' });
  const finish = world.approve();
  const run = world.start();
  await run.answer();
  await run.accept();
  await world.waitHeld();
  run.stop();
  expect(await run.code).toBe(130);
  await finish();
  world.setOrders({ hold: undefined });
}

it('a second run shows the resumed screen and asks no question again', async () => {
  const world = await open();
  await stopAtBuild(world);
  const { answers } = world.readRun();
  const second = world.start();
  await second.resume();
  expect(await second.code).toBe(0);
  expect(listScreens(second.fake)).toEqual(['CONTINUE SETTING UP', 'SETTING UP YOUR SITE', 'YOUR SITE IS LIVE']);
  expect(world.readRun().answers).toEqual(answers);
});

it('the sign-in screen shows again only when the session is gone', async () => {
  const world = await open();
  await stopAtBuild(world);
  world.setAccount({ isSignedIn: false });
  world.setOrders({ hold: 'd1 migrations apply' });
  rmSync(join(world.folder, 'held'));
  const second = world.start();
  await second.resume();
  await world.waitHeld();
  second.stop();
  expect(await second.code).toBe(130);
  expect(listScreens(second.fake)).toContain('SIGN IN TO CLOUDFLARE');
  world.setOrders({ hold: undefined });
  const third = world.start();
  await third.resume();
  expect(await third.code).toBe(0);
  expect(listScreens(third.fake)).not.toContain('SIGN IN TO CLOUDFLARE');
});

it('a second run stopped on the resumed screen names what the first one left', async () => {
  const world = await open();
  await stopAtBuild(world);
  const second = world.start();
  await second.see('CONTINUE SETTING UP');
  second.stop();
  expect(await second.code).toBe(130);
  const text = stripVTControlCharacters(second.fake.writes.join(''));
  for (const left of ['tidewater-auth', 'tidewater-media', 'cairn-tidewater', APP_KEY_PATH, 'npx cf auth delete cairn-setup']) {
    expect(text).toContain(left);
  }
  expect(text).toContain('Run npx cairn new in this folder to continue.');
  expect(text).not.toContain('**');
});

it('a stop between the approval and the answer from Cloudflare says the sign-in is left', async () => {
  const world = await open();
  const run = world.start();
  const described = run.describe();
  // The first lookup finds no one signed in. The next one follows the owner's approval.
  await vi.waitUntil(() => world.listCalls().some((call) => call.startsWith('auth whoami')), { timeout: 60_000, interval: 5 });
  world.setOrders({ hold: 'auth whoami' });
  await described;
  await world.waitHeld();
  expect(world.readAccount().isSignedIn).toBe(true);
  run.stop();
  expect(await run.code).toBe(130);
  expect(run.fake.writes.join('')).toContain('To sign out, run npx cf auth delete cairn-setup.');
});

it('a failure before the steps says the sign-in is left', async () => {
  const world = await open();
  await stopAtBuild(world);
  world.setOrders({ refusal: { words: 'auth whoami', stderr: 'Cloudflare is down.\n' } });
  const second = world.start();
  await second.resume();
  expect(await second.code).toBe(1);
  expect(readSentences(second.fake)).toContain('npx cf auth delete cairn-setup');
});

it('a failed step shows the four parts and exits 1', async () => {
  const world = await open();
  world.setOrders({ refusal: { words: 'd1 migrations apply', stderr: 'The migration was refused.\n' } });
  const { fake, code } = await runWhole(world);
  expect(code).toBe(1);
  const failure = events.find((event) => event.kind === 'step_failed');
  expect(failure).toMatchObject({ step: 'migrate' });
  const { happened, did, left, do: toDo } = (failure as Extract<SetupEvent, { kind: 'step_failed' }>).failure;
  const screen = readSentences(fake);
  for (const part of [happened, did, left, toDo]) {
    expect(part).toBeTruthy();
    // The screen draws marks as weight and color, so each part is found by its first plain words.
    const words = part!.split('\n')[0].split(/[*`]/).find((piece) => piece.trim().length > 8)!;
    expect(screen).toContain(words.trim().replaceAll(/\s+/g, ' '));
  }
  expect(left).toContain('tidewater-auth');
  expect(screen).not.toContain('YOUR SITE IS LIVE');
  expectGivenBack(fake);
});

it('no domain ends with nothing created', async () => {
  const world = await open();
  world.setAccount({ zones: [] });
  const run = world.start();
  await run.describe();
  const code = await run.code;
  expect(code).toBe(1);
  const text = stripVTControlCharacters(run.fake.writes.join(''));
  expect(text.trimEnd()).toMatch(
    /Setup stopped\. Nothing was created\.\nThis Cloudflare account has no active domain\. Add a domain to Cloudflare, wait until it shows Active, then run setup again\.\n\nThis computer is still signed in to Cloudflare\. To sign out, run npx cf auth delete cairn-setup\.$/,
  );
  expect(listCreations(world)).toEqual([]);
  expect(world.github.requests).toEqual([]);
  expect(world.readRun()).toEqual({});
});

it('a taken name stops before Review', async () => {
  const world = await open();
  world.setAccount({ buckets: ['tidewater-media'] });
  const run = world.start();
  await run.answer();
  expect(await run.code).toBe(1);
  expect(readSentences(run.fake)).toContain('tidewater-media');
  expect(listScreens(run.fake)).not.toContain('REVIEW THE SETTINGS');
  expect(listCreations(world)).toEqual([]);
  expect(world.readRun()).toEqual({});
});

it('a name changed at Review to a taken one creates nothing', async () => {
  const world = await open();
  world.setAccount({ buckets: ['harbor-media'] });
  const run = world.start();
  await run.answer();
  await run.see('REVIEW THE SETTINGS');
  run.press(ENTER);
  await run.see('Enter keep');
  run.press(CLEAR, 'Harbor', ENTER);
  await run.see('Site name Harbor');
  await run.accept();
  expect(await run.code).toBe(1);
  expect(readSentences(run.fake)).toContain('harbor-media');
  expect(listCreations(world)).toEqual([]);
  expect(world.readRun()).toEqual({});
});

it('Review shows the names that a changed site name gives, and setup creates those', async () => {
  const world = await open();
  world.setOrders({ hold: 'build' });
  const finish = world.approve();
  const run = world.start();
  await run.answer();
  await run.see('REVIEW THE SETTINGS');
  run.press(ENTER);
  await run.see('Enter keep');
  run.press(CLEAR, 'Harbor', ENTER);
  await run.see('Site name Harbor');
  const shown = ['Repository harbor', 'Worker harbor', 'Database harbor-auth', 'Bucket harbor-media', 'GitHub App cairn-harbor'];
  for (const row of shown) expect(readSentences(run.fake)).toContain(row);
  await run.accept();
  await world.waitHeld();
  run.stop();
  expect(await run.code).toBe(130);
  await finish();
  const made = world.listCalls().filter((call) => /^(d1|r2 buckets) create /.test(call));
  expect(made).toEqual([expect.stringContaining('harbor-auth'), expect.stringContaining('harbor-media')]);
});

it('a site name with no letter that a provider takes ends at Review with nothing created', async () => {
  const world = await open();
  const run = world.start();
  await run.answer();
  await run.see('REVIEW THE SETTINGS');
  run.press(ENTER);
  await run.see('Enter keep');
  run.press(CLEAR, '\u6e2f', ENTER);
  await run.see('Site name \u6e2f');
  await run.accept();
  expect(await run.code).toBe(1);
  expect(readSentences(run.fake)).toContain('needs at least one letter');
  expect(listCreations(world)).toEqual([]);
});

it('a run file that setup cannot read is not taken for a run that created nothing', async () => {
  const world = await open();
  await stopAtBuild(world);
  writeFileSync(join(world.root, '.cairn', 'run.json'), '{');
  const second = world.start();
  expect(await second.code).toBe(1);
  const text = readSentences(second.fake);
  expect(text).toContain('Setup left the file untouched.');
  expect(text).toContain('npx cf auth delete cairn-setup');
  expect(text).not.toContain('created anything');
});

it('a stop while Cloudflare creates the database names it', async () => {
  const world = await open();
  world.setOrders({ hold: 'd1 create' });
  const run = world.start();
  await run.answer();
  await run.accept();
  await world.waitHeld();
  run.stop();
  expect(await run.code).toBe(130);
  expect(readSentences(run.fake)).toContain('Database tidewater-auth. Setup might have stopped before creating it.');
});

it('a folder that holds files stops before any question', async () => {
  const world = await open();
  writeFileSync(join(world.root, 'notes.txt'), 'mine');
  const run = world.start();
  expect(await run.code).toBe(1);
  expect(readSentences(run.fake)).toContain('notes.txt');
  expect(world.listCalls()).toEqual([]);
});

/** Every form a secret can take on its way out: whole, encoded, and, for a key, a line of it. */
function listForms(secret: string): string[] {
  const lines = secret.split('\n').filter((line) => line.length > 20 && !line.startsWith('-----'));
  const bytes = Buffer.from(secret);
  return [...(lines.length > 1 ? lines : []), secret, bytes.toString('base64'), bytes.toString('base64url'), encodeURIComponent(secret)];
}

/** The text of every file under a folder but the app's key file, and of every object in its Git repositories. */
function readEverything(folder: string): string[] {
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((path) => join(folder, path));
  const repositories = files.filter((path) => path.endsWith('.git') && existsSync(join(path, 'objects')));
  const objects = repositories.map((cwd) => {
    const contents = execFileSync('git', ['cat-file', '--batch-all-objects', '--batch'], { cwd, maxBuffer: 2 ** 28, encoding: 'utf8' });
    return contents + execFileSync('git', ['config', '--list', '--local'], { cwd, encoding: 'utf8' });
  });
  return [...files.filter((path) => statSync(path).isFile() && !path.endsWith(APP_KEY_PATH)).map((path) => readFileSync(path, 'utf8')), ...objects];
}

it('no secret reaches the screen, an event, an error, the run file, or git in a whole run', async () => {
  const world = await open();
  const provided = [SECRETS.deployToken, SECRETS.installationToken, SECRETS.pem].flatMap(listForms);
  // Cloudflare repeats what setup knows by then, in each form, as a proxy or a debug line might.
  world.setOrders({ refusal: { words: 'd1 query', stderr: `${provided.join('\n')}\n` } });
  const finish = world.approve();
  const failed = world.start();
  await failed.answer();
  await failed.accept();
  expect(await failed.code).toBe(1);
  await finish();
  const beforeEnd = readEverything(world.root);
  world.setOrders({ refusal: undefined });
  const second = world.start();
  await second.resume();
  expect(await second.code).toBe(0);

  // The browser may still be writing down the last page it opened.
  const links = await vi.waitUntil(() => {
    const found = world.listVisits().map(({ address }) => new URL(address)).filter(({ host }) => host === HOST);
    return found.length > 0 && found;
  }, { timeout: 60_000 });
  const signIns = links.flatMap((link) => listForms(link.searchParams.get('token') ?? ''));
  expect(signIns.length).toBeGreaterThan(0);
  expect(events.filter(({ kind }) => kind === 'step_failed')).toMatchObject([{ step: 'owner' }]);
  // A long value wraps, so the lines of a drawing join up.
  const drawings = [failed, second].flatMap(({ fake }) => fake.writes.map((text) => stripVTControlCharacters(text).replaceAll(/\s+/g, '')));
  for (const secret of provided) expect(drawings.join('').includes(secret), secret.slice(0, 24)).toBe(false);
  // The finished screen shows the sign-in link on purpose, and nothing else does.
  const screens = drawings.filter((text) => !text.includes('YOURSITEISLIVE'));
  expect(drawings.length).toBeGreaterThan(screens.length);
  // A command's arguments and the browser's are open to every user of the computer.
  const told = [...screens, JSON.stringify(events), ...world.listCalls(), ...world.listVisits().map(({ args }) => args.join(' '))];
  const kept = [...beforeEnd, ...readEverything(world.root), ...readEverything(world.hosted)];
  expect(kept.some((text) => text.includes('Tidewater'))).toBe(true);
  // Cloudflare never learns these, so nothing repeats them and setup drops them at once.
  const dropped = [SECRETS.clientSecret, SECRETS.webhookSecret, SECRETS.manifestCode].flatMap(listForms);
  for (const secret of [...provided, ...signIns, ...dropped]) {
    for (const text of [...told, ...kept]) expect(text.includes(secret), secret.slice(0, 24)).toBe(false);
  }
  // GitHub gets the token sealed, and Cloudflare gets every command in one account.
  expect(JSON.stringify(world.github.requests.map(({ path, body }) => [path, body]))).not.toContain(SECRETS.deployToken);
  expect(world.readRun().cloudflare?.accountId).toBe(ZONE.account.id);
});

it('a failure that repeats a secret is shown without it', async () => {
  const world = await open();
  const repeated = [SECRETS.installationToken, SECRETS.pem].flatMap(listForms);
  world.setOrders({ refusal: { words: 'deploy', stderr: `Refused:\n${repeated.join('\n')}\n` } });
  const { fake, code } = await runWhole(world);
  expect(code).toBe(1);
  expect(events.at(-1)).toMatchObject({ kind: 'step_failed', failure: { detail: expect.stringContaining('Refused') } });
  const text = stripVTControlCharacters(fake.writes.join('')).replaceAll(/\s+/g, '') + JSON.stringify(events);
  for (const secret of repeated) expect(text.includes(secret), secret.slice(0, 24)).toBe(false);
});

it('a failure is scrubbed of a secret with control codes inside it', async () => {
  const world = await open();
  const { installationToken: secret } = SECRETS;
  // Pieces of five are shorter than the shortest run that the scrubber looks for.
  const pieces = secret.match(/.{1,5}/g) ?? [];
  const split = `Refused: ${pieces.join('\x1b[31m')} ${pieces.join('\x1b[3\x1b[31m1m')} ${pieces.join('\x07')}`;
  vi.mocked(runAccountSteps).mockImplementationOnce(async ({ scrubber }) => {
    scrubber.add(secret);
    throw new Error(split);
  });
  const { fake, code } = await runWhole(world);
  expect(code).toBe(1);
  expect(readSentences(fake)).toContain('Refused');
  expect((stripVTControlCharacters(fake.writes.join('')) + JSON.stringify(events)).includes(secret)).toBe(false);
});

it('the endpoints come from an argument, and no environment variable or flag changes them', async () => {
  const decoy = await startFakeGithub({});
  const { argv } = process;
  try {
    const names = ['API', 'WEB', 'REMOTE_BASE', 'LOOKUP_URL', 'CF', 'OPENER', 'ENDPOINTS'];
    const set = Object.fromEntries(
      [...names.flatMap((name) => [`CAIRN_${name}`, `CAIRN_GITHUB_${name}`, `CAIRN_SETUP_${name}`]), 'GITHUB_API_URL', 'GITHUB_SERVER_URL', 'GH_HOST', 'CLOUDFLARE_API_BASE_URL'].map((name) => [name, decoy.origin]),
    );
    const world = await open();
    for (const [name, value] of Object.entries(set)) vi.stubEnv(name, value);
    process.argv = [...argv.slice(0, 2), ...names.map((name) => `--${name.toLowerCase().replaceAll('_', '-')}=${decoy.origin}`)];
    const env = { ...process.env, ...DARK };

    const { code } = await runWhole(world, { env });
    expect(code).toBe(0);
    expect(decoy.requests).toEqual([]);

    // Without the argument, a run goes to the real services. Its steps are cut off before they reach one.
    const { createCfRunner } = await import('../../lib/cli/setup/cloudflare/run.js');
    const createReal = vi.mocked(createCfRunner).getMockImplementation()!;
    const binaries: unknown[] = [];
    vi.mocked(createCfRunner).mockImplementation((options) => {
      binaries.push(options.binary);
      return createReal({ ...options, binary: world.endpoints.cf });
    });
    const steps = vi.mocked(runAccountSteps).mockClear().mockRejectedValueOnce(new Error('cut off'));
    const other = await open();
    mkdirSync(join(other.root, '.cairn'));
    const { answers, cloudflare } = world.readRun();
    writeFileSync(join(other.root, '.cairn/run.json'), JSON.stringify({ answers, cloudflare }));
    world.setAccount({ isSignedIn: true });
    const run = other.start({ env, endpoints: undefined });
    expect(await run.code).toBe(1);
    vi.mocked(createCfRunner).mockImplementation(createReal);
    expect(new Set(binaries)).toEqual(new Set([undefined]));
    expect(steps.mock.calls[0][0].endpoints).toEqual({
      api: 'https://api.github.com',
      web: 'https://github.com',
      remoteBase: 'https://github.com',
      lookupUrl: 'https://1.1.1.1/dns-query',
    });
    expect(decoy.requests).toEqual([]);
  } finally {
    process.argv = argv;
    await decoy.close();
  }
});

it('a supplied token skips the sign-in screen and is never stored', async () => {
  const token = SECRETS.suppliedToken;
  const world = await open();
  const env = { ...DARK, CAIRN_CF_SETUP_TOKEN: token };
  const { fake, code } = await runWhole(world, { env });
  expect(vi.mocked(credentialSource).mock.results[0].value).toEqual({ kind: 'token', token });
  expect(code).toBe(0);
  expect(listScreens(fake)).not.toContain('SIGN IN TO CLOUDFLARE');
  expect(world.listCalls().filter((call) => /^auth (create|delete)/.test(call))).toEqual([]);
  // Setup signed no one in, so it doesn't say that it signed anyone out.
  expect(readSentences(fake)).not.toContain('signed out');
  const texts = [...readEverything(world.root), ...readEverything(world.hosted), ...world.listCalls(), JSON.stringify(events), fake.writes.join('')];
  expect(texts.filter((text) => text.includes(token))).toEqual([]);
});

it('a failure that repeats a supplied token is shown without it', async () => {
  const token = SECRETS.suppliedToken;
  const world = await open();
  world.setOrders({ refusal: { words: 'd1 migrations apply', stderr: `Refused: ${token}\n` } });
  const { fake, code } = await runWhole(world, { env: { ...DARK, CAIRN_CF_SETUP_TOKEN: token } });
  expect(code).toBe(1);
  expect(events.at(-1)).toMatchObject({ kind: 'step_failed', failure: { detail: expect.stringContaining('Refused') } });
  const text = stripVTControlCharacters(fake.writes.join('')).replaceAll(/\s+/g, '') + JSON.stringify(events);
  expect(text.includes(token)).toBe(false);
});

it('a finished site runs again to the finished screen without a new app', async () => {
  const world = await open();
  await runWhole(world);
  const second = world.start();
  expect(await second.code).toBe(0);
  expect(listCreations(world).filter((name) => name === 'app')).toHaveLength(1);
  const screen = readSentences(second.fake);
  expect(screen).toContain('An earlier run of setup opened your sign-in link.');
  expect(screen).toContain(`https://${HOST}/admin/login`);
});

it('without a terminal, one sentence says so and the exit code is 1', async () => {
  const world = await open();
  const said = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  const piped = world.start({ streams: { input: process.stdin, output: new PassThrough() as unknown as WriteStream } });
  const code = await piped.code;
  const text = said.mock.calls.map(([line]) => line).join('');
  said.mockRestore();
  expect(code).toBe(1);
  expect(text).toBe('Setup needs a terminal. Run npx cairn new in a terminal window, not through a pipe or a script.\n');
  expect(world.listCalls()).toEqual([]);
});
