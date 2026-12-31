// cairn-cms: what the tests of a whole setup run share, whether the run is on the screens or under `--apply`: how to
// stop each row half done, what a run made, and every form a secret could leave in.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, expect, vi } from 'vitest';
import { APP_KEY_PATH } from '../../lib/cli/setup/key-file.js';
import { HOST, makeWorld, stubPrograms, type World } from './_fake-owner.js';

/**
 * Gives the tests of a file their worlds, with the programs setup starts replaced by stand-ins.
 * @returns a function that makes a world, which goes away after the test
 */
export function useWorlds(): () => Promise<World> {
  let bin: string;
  const worlds: World[] = [];
  beforeAll(() => {
    bin = mkdtempSync(join(tmpdir(), 'cairn-setup-bin-'));
  });
  afterAll(() => rmSync(bin, { recursive: true, force: true }));
  afterEach(async () => {
    await Promise.all(worlds.splice(0).map((world) => world.close()));
    vi.unstubAllEnvs();
  });
  return async () => {
    if (!process.env.PATH?.startsWith(bin)) stubPrograms(bin);
    const world = await makeWorld();
    worlds.push(world);
    return world;
  };
}

/** The rows of a run, each with how a stop meets it half done. */
export const ROWS: readonly (readonly [label: string, reach: (world: World) => Promise<unknown>])[] = [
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

/** What a run made at Cloudflare and GitHub, from the calls that make something. */
export function listCreations({ listCalls, github }: World): string[] {
  const made = listCalls().filter((call) => / create |^deploy|^email-sending send/.test(call) && !call.startsWith('auth '));
  const conversions = github.requests.filter(({ path }) => path.startsWith('/app-manifests/')).map(() => 'app');
  return [...made.map((call) => call.split(' --')[0]), ...conversions];
}

/** Expects one of everything a site needs, whatever the runs that led there. */
export function expectOneOfEach(world: World): void {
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

/** Every form a secret can take on its way out: whole, encoded, and, for a key, a line of it. */
export function listForms(secret: string): string[] {
  const lines = secret.split('\n').filter((line) => line.length > 20 && !line.startsWith('-----'));
  const bytes = Buffer.from(secret);
  return [...(lines.length > 1 ? lines : []), secret, bytes.toString('base64'), bytes.toString('base64url'), encodeURIComponent(secret)];
}

/** The text of every file under a folder but the app's key file, and of every object in its Git repositories. */
export function readEverything(folder: string): string[] {
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((path) => join(folder, path));
  const repositories = files.filter((path) => path.endsWith('.git') && existsSync(join(path, 'objects')));
  const objects = repositories.map((cwd) => {
    const contents = execFileSync('git', ['cat-file', '--batch-all-objects', '--batch'], { cwd, maxBuffer: 2 ** 28, encoding: 'utf8' });
    return contents + execFileSync('git', ['config', '--list', '--local'], { cwd, encoding: 'utf8' });
  });
  return [...files.filter((path) => statSync(path).isFile() && !path.endsWith(APP_KEY_PATH)).map((path) => readFileSync(path, 'utf8')), ...objects];
}
