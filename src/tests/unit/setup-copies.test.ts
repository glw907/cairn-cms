// cairn-cms: setup, proved on a real site. Each title runs the packed engine's setup in a folder
// outside the repository, with the real npm and git, over the scoped test registry. The folder starts
// as a launcher leaves it, and every run of setup is a child process, so one can be killed. A site is
// heavy, so this file is in the `site-copies` project (`vitest.config.ts` says how to run it), and its
// titles share one folder: the clone removes the site it came from, and each title after it makes its own.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readKindChoices, type SetupInputs } from '../../lib/cli/setup/index.js';
import type { SiteRecord } from '../../lib/site/record.js';
import { DEV, ENGINE } from './_site-copy.js';
import { makeFixture, type Fixture } from './_site-fixture.js';
import { harnessRoot, packSite, removeRunCompileCache, runCommand, runOrThrow, type SitePack } from './_site-pack.js';
import { startSiteRegistry, type SiteRegistry } from './_site-registry.js';

const ROOT = process.cwd();
const STEPS = ['write-files', 'install', 'manifest', 'write-config', 'commit'];
const SITE_NAME = 'Harbor Hill Walking Club';
const AUTHOR = { name: 'Ada', email: 'ada@example.com' };
const RESOURCES = {
  workerName: 'harbor',
  authDatabase: { name: 'harbor-auth', id: '0f8fad5b-d9cb-469f-a165-70867728950e' },
  mediaBucket: 'harbor-media',
};
/** Made-up values, planted in the environment every run of setup starts with. */
const TOKENS = { CLOUDFLARE_API_TOKEN: 'planted-cloudflare-value-5d1c', GH_TOKEN: 'planted-github-value-83ae' };

/**
 * Runs setup in the working folder and prints each step's id and state on a line. Its arguments are
 * the module to import, the inputs, and the step to stop after, or an empty string for a whole run.
 */
const DRIVER = `
const [entry, inputs, last] = process.argv.slice(1);
const { runSetup } = await import(entry);
const stop = new AbortController();
const onStep = (id, state) => {
  console.log(id + ' ' + state);
  if (id === last && state === 'finished') stop.abort();
};
try {
  await runSetup(process.cwd(), { inputs: JSON.parse(inputs), signal: stop.signal, onStep });
} catch (error) {
  if (error.name !== 'AbortError') throw error;
  console.log('stopped');
}`;

/** Prints each kind of site with its themes, and each theme's colors in both modes, as the module to import reads them. */
const CHOICES = `
const { readKindChoices } = await import(process.argv[1]);
const kinds = await readKindChoices();
const colors = kinds.flatMap(({ themes }) => themes).map((theme) => [theme.sampleColors('light'), theme.sampleColors('dark')]);
console.log(JSON.stringify({ kinds, colors }));`;

/** One run of setup: the inputs it's given, and the step it stops after. */
interface SetupRun {
  readonly inputs?: Partial<SetupInputs>;
  readonly stopAfter?: string;
}

describe('setup on a real site', () => {
  if (!existsSync(join(ROOT, 'dist/cli/setup/index.js')) || !existsSync(join(ROOT, 'packages/cairn-cms-dev/dist'))) {
    it('needs the built packages', () => {
      throw new Error('a dist folder is missing; run `npm run package` before this test.');
    });
    return;
  }

  const site = join(harnessRoot(), `cairn-setup-site-${process.pid}`);
  const clone = join(harnessRoot(), `cairn-setup-clone-${process.pid}`);
  let pack: SitePack;
  let registry: SiteRegistry;
  let base: Fixture;
  /** What a site is made from before its Cloudflare resources exist. */
  let inputs: Omit<SetupInputs, 'resources'>;

  beforeAll(async () => {
    pack = await packSite(ROOT);
    registry = await startSiteRegistry();
    base = await makeFixture(pack);
    await registry.publish(base);
    registry.tag(ENGINE, 'latest', base.version);
    registry.tag(DEV, 'latest', base.version);
    const showcase = JSON.parse(await readFile(join(ROOT, 'examples/showcase/cairn-site.json'), 'utf8')) as SiteRecord;
    const record = { ...showcase, kind: 'organization', theme: 'pennant', scaffold: { engine: base.version } } as const;
    inputs = { record, siteName: SITE_NAME, author: AUTHOR };
  });

  afterAll(async () => {
    await rm(site, { recursive: true, force: true });
    await rm(clone, { recursive: true, force: true });
    await registry?.close();
    await pack?.remove();
    await removeRunCompileCache();
  });

  /** Makes the site's folder over again as a launcher leaves it: the engine installed, and nothing else. */
  async function launch(): Promise<void> {
    await rm(site, { recursive: true, force: true });
    await mkdir(site, { recursive: true });
    await writeFile(join(site, 'package.json'), JSON.stringify({ private: true, dependencies: { [ENGINE]: base.version } }));
    // The showcase's lockfile pins what setup installs, which a launcher's folder doesn't do. npm drops
    // the rows this first install doesn't need, so the lockfile goes in again after it.
    const lock = (): Promise<void> => copyFile(join(ROOT, 'examples/showcase/package-lock.json'), join(site, 'package-lock.json'));
    await lock();
    await runOrThrow('npm', ['install', '--ignore-scripts'], { cwd: site, env: registry.env() });
    await lock();
  }

  /** The setup module of the engine installed in the site's folder. */
  const entry = pathToFileURL(join(site, 'node_modules', ENGINE, 'dist/cli/setup/index.js')).href;

  /** The arguments and the environment that start one run of setup. */
  function setupCommand({ inputs: given = {}, stopAfter = '' }: SetupRun): { args: string[]; env: NodeJS.ProcessEnv } {
    return {
      args: ['--input-type=module', '-e', DRIVER, entry, JSON.stringify(given), stopAfter],
      env: registry.env(TOKENS),
    };
  }

  /** Runs setup to its end or its stop, and returns the lines it printed. */
  async function runSetup(run: SetupRun): Promise<string[]> {
    const { args, env } = setupCommand(run);
    return (await runOrThrow(process.execPath, args, { cwd: site, env })).trimEnd().split('\n');
  }

  /** What git prints for the site, without the last line end. */
  const git = async (...args: string[]): Promise<string> =>
    (await runOrThrow('git', args, { cwd: site, env: registry.env() })).trimEnd();

  /** The lines of a run that finds the steps before `from` done and does those up to `to`. */
  const lines = (from: number, to: number): string[] => [
    ...STEPS.slice(0, from).map((id) => `${id} already done`),
    ...STEPS.slice(from, to).flatMap((id) => [`${id} running`, `${id} finished`]),
  ];

  /** Runs setup once for each step, stopping after it, and returns each run's lines and the committed tree. */
  async function makeInTurn(): Promise<{ runs: string[][]; tree: string }> {
    await launch();
    // A later run repeats no input. The resources come only once a step needs them.
    const given: Record<string, Partial<SetupInputs>> = { 'write-files': inputs, 'write-config': { resources: RESOURCES } };
    const runs: string[][] = [];
    for (const stopAfter of STEPS) runs.push(await runSetup({ inputs: given[stopAfter], stopAfter }));
    return { runs, tree: await git('rev-parse', 'HEAD^{tree}') };
  }

  let inTurn: ReturnType<typeof makeInTurn> | undefined;
  /** The site made in turn, made once, by the first title that needs it. */
  const madeInTurn = (): ReturnType<typeof makeInTurn> => (inTurn ??= makeInTurn());

  it('setup stops after each step in turn and resumes to a finished site', async () => {
    const { runs } = await madeInTurn();
    expect(runs).toEqual(
      // Setup looks for a stop before each step, so nothing is left to stop after the last.
      STEPS.map((_, at) => [...lines(at, at + 1), ...(at < STEPS.length - 1 ? ['stopped'] : [])]),
    );
    expect(await runSetup({})).toEqual(lines(STEPS.length, STEPS.length));

    expect(await git('log', '--format=%an <%ae> %D')).toBe('Ada <ada@example.com> HEAD -> main');
    expect(await git('status', '--porcelain')).toBe('');
    expect(await readFile(join(site, 'src/site/site.config.yaml'), 'utf8')).toContain(SITE_NAME);
  });

  it('no file of the site holds a token setup was started with', async () => {
    await madeInTurn();
    /** The site's files that hold any of these texts, `node_modules` and `.git` included. */
    const holders = async (...texts: string[]): Promise<string[]> => {
      const args = ['-rlF', ...texts.flatMap((text) => ['-e', text]), '.'];
      const { code, stdout, stderr } = await runCommand('grep', args, { cwd: site });
      // Grep exits 1 when nothing matches, and higher when it couldn't read something.
      expect(code, stderr).toBeLessThan(2);
      return stdout.split('\n').filter((line) => line !== '');
    };
    // The site's name is in setup's own state file and in the config, so the search reaches both.
    expect(await holders(SITE_NAME)).toEqual(expect.arrayContaining(['./.cairn/setup.json', './src/site/site.config.yaml']));
    expect(await holders(...Object.values(TOKENS))).toEqual([]);

    // Git compresses what it stores, so grep can't see inside it.
    const stored = await git('cat-file', '--batch-all-objects', '--batch');
    expect(stored).toContain(SITE_NAME);
    for (const token of Object.values(TOKENS)) expect(stored).not.toContain(token);
  });

  it('a fresh clone installs with scripts off, then checks, builds, tests, and passes cairn doctor', async () => {
    await madeInTurn();
    const env = registry.env();
    await runOrThrow('git', ['clone', '--quiet', site, clone], { cwd: harnessRoot(), env });
    await rm(site, { recursive: true, force: true });
    const commands = [
      'npm ci --ignore-scripts',
      'npm run check',
      'npm run check:cairn',
      'npm run build',
      'npm run test:unit',
      'npx --no-install cairn doctor',
    ];
    try {
      for (const command of commands) {
        const [program, ...args] = command.split(' ');
        // Throws with the command and its output when it exits with anything but 0.
        await runOrThrow(program, args, { cwd: clone, env });
      }
    } finally {
      await rm(clone, { recursive: true, force: true });
    }
  });

  it('setup makes a Survey blog that builds and passes cairn doctor', async () => {
    await launch();
    const record: SiteRecord = { ...inputs.record, kind: 'blog', theme: 'survey' };
    expect(await runSetup({ inputs: { ...inputs, record, resources: RESOURCES } })).toEqual(lines(0, STEPS.length));

    const posts = 'src/content/posts';
    expect((await readdir(join(site, posts))).sort()).toEqual((await readdir(join(ROOT, 'sets/blog', posts))).sort());
    const env = registry.env();
    await runOrThrow('npm', ['run', 'build'], { cwd: site, env });
    await runOrThrow('npx', ['--no-install', 'cairn', 'doctor'], { cwd: site, env });
  });

  it('an installed package lists its kinds and themes', async () => {
    await launch();
    const args = ['--input-type=module', '-e', CHOICES, entry];
    const installed = JSON.parse(await runOrThrow(process.execPath, args, { cwd: site, env: registry.env() }));
    const kinds = await readKindChoices();
    expect(kinds.map(({ id }) => id)).toEqual(['blog', 'organization']);
    const colors = kinds.flatMap(({ themes }) => themes).map((theme) => [theme.sampleColors('light'), theme.sampleColors('dark')]);
    expect(installed).toEqual(JSON.parse(JSON.stringify({ kinds, colors })));
  });

  it('a run killed inside install resumes and finishes', async () => {
    const { tree } = await madeInTurn();
    await launch();
    // The site needs this package and the engine doesn't, so its folder shows npm partway through.
    const partway = join(site, 'node_modules/prettier-plugin-svelte');
    expect(existsSync(partway)).toBe(false);

    const { args, env } = setupCommand({ inputs: { ...inputs, resources: RESOURCES } });
    // A group of its own, since npm outlives the setup that started it.
    const child = spawn(process.execPath, args, { cwd: site, env, detached: true, stdio: ['ignore', 'pipe', 'inherit'] });
    let heard = '';
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => (heard += chunk));
    const closed = new Promise<NodeJS.Signals | null>((resolve) => child.on('close', (_, signal) => resolve(signal)));
    try {
      await expect.poll(() => existsSync(partway), { interval: 5, timeout: 120_000 }).toBe(true);
    } finally {
      if (child.exitCode === null) process.kill(-child.pid!, 'SIGKILL');
    }
    expect(await closed).toBe('SIGKILL');
    expect(heard.trimEnd().split('\n')).toEqual([...lines(0, 1), 'install running']);

    expect(await runSetup({})).toEqual(lines(1, STEPS.length));
    // The same files, lockfile included, as the site that was never killed.
    expect(await git('rev-parse', 'HEAD^{tree}')).toBe(tree);
  });
});
