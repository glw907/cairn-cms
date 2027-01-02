// cairn-cms: setup, from the step that writes a new site's files to the runner that goes on after a
// stop. Each case runs it in a scratch folder and reads back what the folder holds. The runner's cases
// put a stand-in `npm` first on `PATH`, which records each call and writes what the real one would, and
// run the real git under an empty global config.
import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parse } from 'yaml';
import { hasSiteFiles, runSetup, writeSiteFiles, type SetupInputs, type SetupOptions } from '../../lib/cli/setup/index.js';
import { checkNewFolder } from '../../lib/cli/setup/write-files.js';
import { APP_KEY_PATH, writeAppKey } from '../../lib/cli/setup/key-file.js';
import { siteFiles } from '../../lib/scaffold/site-files.js';
import type { SiteRecord } from '../../lib/site/record.js';

const SHOWCASE = JSON.parse(readFileSync('examples/showcase/cairn-site.json', 'utf8')) as SiteRecord;
/** The organization set carries a site config of its own, so the set's name is there to replace. */
const RECORD: SiteRecord = { ...SHOWCASE, kind: 'organization' };
// Longer than a line `yaml` would fold, and holding characters YAML reads as syntax.
const SITE_NAME = "Harbor & Hill: the walking club for everybody who lives between the old harbor and the hill #1";
// A test can change a folder at the moment setup reads it.
vi.mock('node:fs/promises', async (load) => {
  const real = await load<typeof import('node:fs/promises')>();
  return { ...real, readdir: vi.fn(real.readdir) };
});

const INPUT = { record: RECORD, siteName: SITE_NAME };
const INDEX = '.cairn-stock/index.json';
const CONFIG = 'src/site/site.config.yaml';
const LAUNCHER_PACKAGE = JSON.stringify({ private: true, dependencies: { '@glw907/cairn-cms': '1.0.0' } });

let site: string;

beforeEach(() => {
  site = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'cairn-setup-'));
});
afterEach(() => {
  rmSync(site, { recursive: true, force: true });
});

const read = (path: string): string => readFileSync(join(site, path), 'utf8');

function put(path: string, text: string): void {
  mkdirSync(dirname(join(site, path)), { recursive: true });
  writeFileSync(join(site, path), text);
}

/** Every file in the folder with its bytes, by path. */
function snapshot(): Record<string, string> {
  const files = readdirSync(site, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  const paths = files.map((entry) => join(entry.parentPath, entry.name)).sort();
  return Object.fromEntries(paths.map((path) => [path.slice(site.length + 1), readFileSync(path, 'base64')]));
}

describe('writeSiteFiles', () => {
  it("writes every file, the site's name over the set's, and the index last", async () => {
    expect(await hasSiteFiles(site)).toBe(false);
    const written = await writeSiteFiles(site, INPUT);
    expect(written.at(-1)).toBe(INDEX);
    expect(Object.keys(snapshot())).toEqual([...written].sort());
    expect(existsSync(join(site, '.cairn'))).toBe(false);
    expect(await hasSiteFiles(site)).toBe(true);

    const set = readFileSync(`sets/organization/${CONFIG}`, 'utf8');
    const name = /^siteName: .*$/m;
    expect(parse(set).siteName).not.toBe(SITE_NAME);
    expect(parse(read(CONFIG))).toEqual({ ...parse(set), siteName: SITE_NAME });
    expect(read(CONFIG).replace(name, '')).toBe(set.replace(name, ''));
  });

  it('runs over what a launcher leaves', async () => {
    put('package.json', LAUNCHER_PACKAGE);
    put('package-lock.json', '{}');
    put('node_modules/@glw907/cairn-cms/package.json', '{}');
    put('.cairn/setup.json', '{}');
    const written = await writeSiteFiles(site, INPUT);
    expect(written).toContain('package.json');
    expect(Object.keys(JSON.parse(read('package.json')).dependencies).length).toBeGreaterThan(1);
    expect(read('package-lock.json')).toBe('{}');
    expect(read('.cairn/setup.json')).toBe('{}');
    expect(readdirSync(join(site, '.cairn'))).toEqual(['setup.json']);
  });

  it('refuses a folder that holds anything else with setup.folder-not-empty and writes nothing', async () => {
    put('package.json', JSON.stringify({ dependencies: { '@glw907/cairn-cms': '1.0.0' }, devDependencies: { vite: '8.0.0' } }));
    put('.git/HEAD', 'ref: refs/heads/main\n');
    put('notes/plan.md', 'mine\n');
    put('src/app.html', '<!-- mine -->\n');
    symlinkSync(join(site, 'notes'), join(site, 'static'));
    const before = snapshot();
    await expect(writeSiteFiles(site, INPUT)).rejects.toMatchObject({
      conditionId: 'setup.folder-not-empty',
      message: expect.stringContaining(
        [`${site} already holds:`, '  .git/', '  notes/', '  package.json', '  src/app.html', '  static', ''].join('\n'),
      ),
    });
    expect(snapshot()).toEqual(before);
    expect(existsSync(join(site, '.cairn'))).toBe(false);
  });

  it('passes over folders that hold no file and no link, whatever their names (Revert proof)', async () => {
    // Claude Code leaves the first one where it works, inside a folder that setup writes to.
    mkdirSync(join(site, '.claude/.cc-writes'), { recursive: true });
    mkdirSync(join(site, 'notes/drafts/old'), { recursive: true });
    await checkNewFolder(site);
    const written = await writeSiteFiles(site, INPUT);
    expect(written).toContain('.claude/settings.json');
    expect(existsSync(join(site, 'notes/drafts/old'))).toBe(true);
  });

  it('refuses a folder with a file or a link deep inside it, and one that stands where a file goes', async () => {
    put('.claude/.cc-writes/deep/note.md', 'mine\n');
    mkdirSync(join(site, 'notes/deep'), { recursive: true });
    symlinkSync('nowhere', join(site, 'notes/deep/link'));
    mkdirSync(join(site, 'package.json'));
    const before = snapshot();
    const paths = ['  .claude/.cc-writes/', '  notes/', '  package.json/', ''].join('\n');
    await expect(writeSiteFiles(site, INPUT)).rejects.toMatchObject({
      conditionId: 'setup.folder-not-empty',
      message: expect.stringContaining(`${site} already holds:\n${paths}`),
    });
    await expect(checkNewFolder(site)).rejects.toMatchObject({
      message: expect.stringContaining(['  .claude/', '  notes/', '  package.json/', ''].join('\n')),
    });
    expect(snapshot()).toEqual(before);
  });

  it("names a folder that it can't read among what the folder holds (Revert proof)", async () => {
    mkdirSync(join(site, 'locked'), { mode: 0o000 });
    try {
      await expect(checkNewFolder(site)).rejects.toMatchObject({
        conditionId: 'setup.folder-not-empty',
        message: expect.stringContaining('  locked/'),
      });
    } finally {
      chmodSync(join(site, 'locked'), 0o755);
    }
  });

  it('names a file after a folder that is removed during the check (Revert proof)', async () => {
    mkdirSync(join(site, '.claude/.cc-writes'), { recursive: true });
    put('notes.md', 'mine\n');
    const removed: string[] = [];
    const real = vi.mocked(readdir).getMockImplementation()!;
    vi.mocked(readdir).mockImplementation(((path: string, options: { withFileTypes: true }) => {
      if (path.endsWith('.cc-writes')) {
        rmSync(path, { recursive: true });
        removed.push(path);
      }
      return real(path, options);
    }) as unknown as typeof readdir);
    try {
      await expect(checkNewFolder(site)).rejects.toMatchObject({
        conditionId: 'setup.folder-not-empty',
        message: expect.stringContaining(`${site} already holds:\n  notes.md\n`),
      });
    } finally {
      vi.mocked(readdir).mockImplementation(real);
    }
    expect(removed).toHaveLength(1);
  });

  it('finishes a run that stopped between two files', async () => {
    put('package.json', LAUNCHER_PACKAGE);
    // A folder that takes no new file stops the run at the first file inside it.
    mkdirSync(join(site, 'src/site'), { recursive: true });
    chmodSync(join(site, 'src/site'), 0o555);
    await expect(writeSiteFiles(site, INPUT)).rejects.toMatchObject({ code: 'EACCES' });
    chmodSync(join(site, 'src/site'), 0o755);
    const stopped = snapshot();
    const first = Object.keys(stopped).filter((path) => !path.startsWith('.cairn/'));
    expect(first.length).toBeGreaterThan(1);
    expect(stopped).not.toHaveProperty([INDEX]);
    expect(await hasSiteFiles(site)).toBe(false);

    const second = await writeSiteFiles(site, INPUT);
    expect(second.at(-1)).toBe(INDEX);
    const finished = snapshot();
    expect(Object.keys(finished)).toEqual([...new Set([...first, ...second])].sort());
    expect(await hasSiteFiles(site)).toBe(true);
    expect(await writeSiteFiles(site, INPUT)).toEqual([]);

    rmSync(site, { recursive: true });
    await writeSiteFiles(site, INPUT);
    expect(snapshot()).toEqual(finished);
  });
});

describe('runSetup', () => {
  const STATE = '.cairn/setup.json';
  const MANIFEST = 'src/content/.cairn/index.json';
  const LOCKFILES = ['package-lock.json', 'node_modules/.package-lock.json'];
  const STEPS = ['write-files', 'install', 'manifest', 'write-config', 'commit'];
  const INSTALL = 'install --ignore-scripts --include=dev --no-audit --no-fund';
  const RUN_MANIFEST = 'exec --no -- cairn manifest';
  const AUTHOR = { name: 'Ada', email: 'ada@example.com' };
  const RESOURCES = {
    workerName: 'harbor',
    authDatabase: { name: 'harbor-auth', id: '0f8fad5b-d9cb-469f-a165-70867728950e' },
    mediaBucket: 'harbor-media',
  };
  const INPUTS = { ...INPUT, author: AUTHOR, resources: RESOURCES };
  const ALREADY = STEPS.map((id) => `${id} already done`);

  let bin: string;

  /** Puts a program named `npm` first on `PATH`: its calls go to a log, then `body` runs. */
  function putNpm(body: string): void {
    const log = JSON.stringify(join(bin, 'calls'));
    const text = `#!${process.execPath}
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(${log}, args.join(' ') + '\\n');
${body}
`;
    writeFileSync(join(bin, 'npm'), text, { mode: 0o755 });
  }

  /** What the real npm leaves: a row for each dependency in both lockfiles, and the manifest. */
  const WORKING = `
if (args[0] === 'install') {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  const packages = Object.fromEntries(names.map((name) => ['node_modules/' + name, {}]));
  fs.mkdirSync('node_modules', { recursive: true });
  for (const path of ${JSON.stringify(LOCKFILES)}) fs.writeFileSync(path, JSON.stringify({ packages }));
} else {
  fs.mkdirSync('src/content/.cairn', { recursive: true });
  // The real command leaves a manifest whose rows didn't change alone.
  if (!fs.existsSync('${MANIFEST}')) fs.writeFileSync('${MANIFEST}', '{}');
}`;

  /** Every npm call since the last read, as its joined arguments. */
  function takeCalls(): string[] {
    const log = join(bin, 'calls');
    const calls = existsSync(log) ? readFileSync(log, 'utf8').trimEnd().split('\n') : [];
    rmSync(log, { force: true });
    return calls;
  }

  /** Writes a person's global git config, in the home folder the tests set. */
  function gitConfig(text: string): void {
    writeFileSync(join(bin, '.gitconfig'), text);
  }

  /** What git prints for the folder's own repository. */
  const git = (...args: string[]): string => execFileSync('git', args, { cwd: site, encoding: 'utf8' }).trim();

  /** Runs setup and returns what `onStep` heard. */
  async function steps(options: SetupOptions = {}): Promise<string[]> {
    const heard: string[] = [];
    await runSetup(site, { ...options, onStep: (id, state) => heard.push(`${id} ${state}`) });
    return heard;
  }

  beforeEach(() => {
    bin = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'cairn-setup-bin-'));
    putNpm(WORKING);
    vi.stubEnv('PATH', `${bin}${delimiter}${process.env.PATH}`);
    // Setup's git inherits no `GIT_` name, so the config goes where git looks by itself.
    vi.stubEnv('HOME', bin);
    vi.stubEnv('XDG_CONFIG_HOME', undefined);
    gitConfig('');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(bin, { recursive: true, force: true });
  });

  it('runs only the steps whose done reads false', async () => {
    expect(await steps({ inputs: INPUTS })).toEqual(STEPS.flatMap((id) => [`${id} running`, `${id} finished`]));
    expect(takeCalls()).toEqual([INSTALL, RUN_MANIFEST]);

    rmSync(join(site, 'node_modules'), { recursive: true });
    expect(await steps()).toEqual([
      'write-files already done',
      'install running',
      'install finished',
      ...ALREADY.slice(2),
    ]);
    expect(takeCalls()).toEqual([INSTALL]);
  });

  it('stops between steps on an abort and resumes from the next', async () => {
    const stop = new AbortController();
    const heard: string[] = [];
    const run = runSetup(site, {
      inputs: INPUTS,
      signal: stop.signal,
      onStep: (id, state) => {
        heard.push(`${id} ${state}`);
        if (id === 'install' && state === 'running') stop.abort();
      },
    });
    await expect(run).rejects.toMatchObject({ name: 'AbortError' });
    // The abort came while npm ran, and that step still finished.
    expect(heard).toEqual(['write-files running', 'write-files finished', 'install running', 'install finished']);
    expect(takeCalls()).toEqual([INSTALL]);

    expect(await steps()).toEqual([
      'write-files already done',
      'install already done',
      'manifest running',
      'manifest finished',
      'write-config running',
      'write-config finished',
      'commit running',
      'commit finished',
    ]);
    expect(takeCalls()).toEqual([RUN_MANIFEST]);
  });

  it('throws the abort and not the failure of the child it ended', async () => {
    putNpm('process.exitCode = 130;');
    const stop = new AbortController();
    const onStep = (id: string): void => void (id === 'install' && stop.abort());
    await expect(runSetup(site, { inputs: INPUTS, signal: stop.signal, onStep })).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('a second run of a finished setup changes nothing', async () => {
    await runSetup(site, { inputs: INPUTS });
    takeCalls();
    const finished = snapshot();
    expect(await steps({ inputs: INPUTS })).toEqual(ALREADY);
    expect(await steps()).toEqual(ALREADY);
    expect(takeCalls()).toEqual([]);
    expect(snapshot()).toEqual(finished);
  });

  it('saves the inputs and no other value', async () => {
    await runSetup(site, { inputs: INPUTS });
    expect(JSON.parse(read(STATE))).toEqual(INPUTS);
    expect(readdirSync(join(site, '.cairn'))).toEqual(['setup.json']);

    rmSync(site, { recursive: true });
    const planted = 'planted-token';
    const extras = [
      { ...INPUTS, token: planted },
      { ...INPUTS, record: { ...RECORD, token: planted } },
      { ...INPUTS, author: { ...AUTHOR, token: planted } },
      { ...INPUTS, resources: { ...RESOURCES, token: planted } },
      { ...INPUTS, resources: { ...RESOURCES, authDatabase: { ...RESOURCES.authDatabase, token: planted } } },
    ];
    // A saved input can't change, so one that could never work isn't saved.
    const unknown = { ...INPUT, record: { ...RECORD, theme: 'waymrk' } };
    await expect(runSetup(site, { inputs: unknown })).rejects.toMatchObject({
      conditionId: 'setup.inputs-invalid',
      message: expect.stringContaining("record.theme isn't one of"),
    });
    const badId = { ...INPUTS, resources: { ...RESOURCES, authDatabase: { name: 'harbor-auth', id: '1; rm' } } };
    await expect(runSetup(site, { inputs: badId })).rejects.toMatchObject({
      conditionId: 'setup.inputs-invalid',
      message: expect.stringContaining('resources.authDatabase.id must match'),
    });
    for (const extra of extras) {
      const err = await runSetup(site, { inputs: extra as SetupInputs }).catch((thrown: unknown) => thrown);
      expect(err).toMatchObject({ conditionId: 'setup.inputs-invalid', message: expect.stringContaining("token isn't expected") });
      expect(String(err)).not.toContain(planted);
      expect(existsSync(site)).toBe(false);
    }
  });

  it('refuses a state file its schema rejects with setup.state-unreadable', async () => {
    const saved = [
      ['{', "isn't valid JSON"],
      ['[]', 'must be object'],
      [JSON.stringify({ ...INPUT, installed: true }), "installed isn't expected"],
      [JSON.stringify({ ...INPUT, author: { name: 'Ada' } }), 'author.email is missing'],
    ];
    for (const [text, where] of saved) {
      put(STATE, text);
      await expect(runSetup(site, { inputs: INPUTS })).rejects.toMatchObject({
        conditionId: 'setup.state-unreadable',
        message: expect.stringContaining(where),
      });
      expect(snapshot()).toEqual({ [STATE]: Buffer.from(text).toString('base64') });
    }
    expect(takeCalls()).toEqual([]);
  });

  it('takes a missing input later and refuses a changed one with setup.inputs-invalid', async () => {
    await expect(runSetup(site, { inputs: { record: RECORD } })).rejects.toMatchObject({
      conditionId: 'setup.inputs-invalid',
      message: expect.stringContaining('write-files step needs siteName'),
    });
    const needsResources = { message: expect.stringContaining('write-config step needs resources') };
    await expect(runSetup(site, { inputs: { siteName: SITE_NAME } })).rejects.toMatchObject(needsResources);
    await expect(runSetup(site, { inputs: { author: AUTHOR, resources: undefined } })).rejects.toMatchObject(needsResources);
    expect(JSON.parse(read(STATE))).toEqual({ ...INPUT, author: AUTHOR });

    const before = snapshot();
    const changes: Partial<SetupInputs>[] = [
      { siteName: 'Another club' },
      { record: { ...RECORD, theme: 'pennant' } },
      { author: { ...AUTHOR, name: 'Grace' }, resources: RESOURCES },
    ];
    for (const inputs of changes) {
      await expect(runSetup(site, { inputs })).rejects.toMatchObject({
        conditionId: 'setup.inputs-invalid',
        message: expect.stringContaining(`${Object.keys(inputs)[0]} differs`),
      });
    }
    expect(snapshot()).toEqual(before);
  });

  it("a step whose child fails or can't start throws setup.step-failed and names the step", async () => {
    putNpm("console.log('out line'); console.error('err line'); process.exitCode = 7;");
    await expect(runSetup(site, { inputs: INPUTS })).rejects.toMatchObject({
      conditionId: 'setup.step-failed',
      message: expect.stringContaining(`The install step failed. npm ${INSTALL} stopped with exit code 7:\nout line\nerr line\n`),
    });
    vi.stubEnv('PATH', join(bin, 'absent'));
    await expect(runSetup(site)).rejects.toMatchObject({
      conditionId: 'setup.step-failed',
      message: expect.stringContaining("The install step couldn't start npm"),
      cause: { code: 'ENOENT' },
    });
  });

  it("install isn't finished until both lockfiles hold every direct dependency", async () => {
    await runSetup(site, { inputs: INPUTS });
    takeCalls();
    const pkg = JSON.parse(read('package.json')) as Record<string, Record<string, string>>;
    for (const path of LOCKFILES) {
      const whole = read(path);
      for (const key of ['dependencies', 'devDependencies']) {
        const lock = JSON.parse(whole) as { packages: Record<string, unknown> };
        delete lock.packages[`node_modules/${Object.keys(pkg[key])[0]}`];
        put(path, JSON.stringify(lock));
        expect(await steps(), `${path} without a row from ${key}`).toContain('install finished');
      }
      put(path, whole.slice(0, -1));
      expect(await steps(), `${path} cut short`).toContain('install finished');
      rmSync(join(site, path));
      expect(await steps(), `no ${path}`).toContain('install finished');
    }
    expect(await steps()).toEqual(ALREADY);

    rmSync(join(site, LOCKFILES[1]));
    putNpm('');
    await expect(runSetup(site)).rejects.toMatchObject({
      conditionId: 'setup.step-failed',
      message: expect.stringContaining('The install step failed'),
    });
  });

  it('manifest runs again when content is newer than the index', async () => {
    await runSetup(site, { inputs: INPUTS });
    takeCalls();
    const ran = ['write-files already done', 'install already done', 'manifest running', 'manifest finished', ...ALREADY.slice(3)];
    const later = (path: string): void => utimesSync(join(site, path), new Date(), new Date(Date.now() + 10));
    const wait = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

    put('src/content/pages/new.md', '# New\n');
    later('src/content/pages/new.md');
    await wait();
    expect(await steps(), 'an added file').toEqual(ran);
    expect(await steps()).toEqual(ALREADY);

    rmSync(join(site, 'src/content/pages/new.md'));
    later('src/content/pages');
    await wait();
    expect(await steps(), 'a deleted file').toEqual(ran);
    expect(await steps()).toEqual(ALREADY);

    // An invalid entry fails the command after it wrote the manifest.
    put('src/content/pages/bad.md', '# Bad\n');
    later('src/content/pages/bad.md');
    await wait();
    putNpm(`fs.writeFileSync('${MANIFEST}', '{"bad":1}'); process.exitCode = 1;`);
    await expect(runSetup(site)).rejects.toMatchObject({ message: expect.stringContaining('The manifest step failed') });
    putNpm(WORKING);
    expect(await steps(), 'after a failure').toEqual(ran);

    rmSync(join(site, MANIFEST));
    putNpm('');
    await expect(runSetup(site)).rejects.toMatchObject({
      conditionId: 'setup.step-failed',
      message: expect.stringContaining(`${MANIFEST} is missing`),
    });
  });

  it('the steps are write-files, install, manifest, write-config, and commit', async () => {
    const running = (await steps({ inputs: INPUTS })).filter((heard) => heard.endsWith(' running'));
    expect(running).toEqual([
      'write-files running',
      'install running',
      'manifest running',
      'write-config running',
      'commit running',
    ]);
  });

  /** Setup up to `write-config`, which stops for want of the Cloudflare resources. */
  async function stopBeforeConfig(): Promise<void> {
    const { resources: _, ...inputs } = INPUTS;
    await expect(runSetup(site, { inputs })).rejects.toMatchObject({ conditionId: 'setup.inputs-invalid' });
  }

  it('write-config adds the config and the two migrate scripts and keeps every other key', async () => {
    await stopBeforeConfig();
    const before = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    const mine = { ...before, description: 'mine', scripts: { ...before.scripts, mine: 'echo mine' } };
    put('package.json', JSON.stringify(mine));
    await runSetup(site, { inputs: { resources: RESOURCES } });

    const whole = new Map(siteFiles(RECORD, { resources: RESOURCES }).map((file) => [file.path, file.text]));
    const { scripts } = JSON.parse(whole.get('package.json')!) as typeof before;
    const added = { migrate: scripts.migrate, 'migrate:remote': scripts['migrate:remote'] };
    expect(Object.values(added).every((script) => script.includes(RESOURCES.authDatabase.id))).toBe(true);
    expect(before.scripts).not.toHaveProperty('migrate');
    expect(JSON.parse(read('package.json'))).toEqual({ ...mine, scripts: { ...mine.scripts, ...added } });
    expect(read('cloudflare.config.ts')).toBe(whole.get('cloudflare.config.ts'));

    // A run stopped between the two files left the config alone, and the next one adds the scripts.
    put('package.json', JSON.stringify(before));
    expect(await steps()).toContain('write-config finished');
    expect(read('package.json')).toBe(whole.get('package.json'));
    expect(await steps()).toEqual(ALREADY);
  });

  it('write-config stops with setup.inputs-invalid until the Cloudflare resources exist', async () => {
    const { resources, ...inputs } = INPUTS;
    for (const given of [inputs, {}]) {
      await expect(runSetup(site, { inputs: given })).rejects.toMatchObject({
        conditionId: 'setup.inputs-invalid',
        message: expect.stringContaining('The write-config step needs resources'),
      });
      expect(existsSync(join(site, 'cloudflare.config.ts'))).toBe(false);
      expect(read('package.json')).not.toContain('migrate');
      expect(existsSync(join(site, '.git'))).toBe(false);
    }
    expect((await steps({ inputs: { resources } })).slice(-4)).toEqual([
      'write-config running',
      'write-config finished',
      'commit running',
      'commit finished',
    ]);
  });

  it('write-config never replaces a config setup did not write', async () => {
    await stopBeforeConfig();
    put('cloudflare.config.ts', '// mine\n');
    await expect(runSetup(site, { inputs: { resources: RESOURCES } })).rejects.toMatchObject({
      conditionId: 'setup.folder-not-empty',
      message: expect.stringContaining(`${site} already holds:\n  cloudflare.config.ts\n`),
    });
    expect(read('cloudflare.config.ts')).toBe('// mine\n');
    expect(read('package.json')).not.toContain('migrate');
  });

  it("makes one commit on the record's branch by the author given", async () => {
    // Every one of these would change the commit, stop it, or name someone else as its author.
    const hooks = join(bin, 'hooks');
    mkdirSync(hooks);
    for (const hook of ['pre-commit', 'prepare-commit-msg', 'commit-msg', 'post-commit']) {
      writeFileSync(join(hooks, hook), `#!/bin/sh\ntouch '${join(bin, 'hooked')}'\nexit 1\n`, { mode: 0o755 });
    }
    gitConfig(`[init]\ndefaultBranch = other\n[user]\nname = Config\nemail = config@example.com
[commit]\ngpgSign = true\n[gpg]\nprogram = false\n[core]\nhooksPath = ${hooks}\n`);
    vi.stubEnv('GIT_AUTHOR_NAME', 'Shell');
    vi.stubEnv('GIT_COMMITTER_EMAIL', 'shell@example.com');
    const { deploy } = RECORD;
    const record = { ...RECORD, deploy: { ...deploy, github: { ...deploy.github, branch: 'site/live' } } };
    await runSetup(site, { inputs: { ...INPUTS, record } });

    expect(git('symbolic-ref', 'HEAD')).toBe('refs/heads/site/live');
    expect(git('log', '--all', '--format=%an <%ae> %cn <%ce>')).toBe('Ada <ada@example.com> Ada <ada@example.com>');
    expect(existsSync(join(bin, 'hooked'))).toBe(false);
    expect(git('status', '--porcelain')).toBe('');
    const committed = git('ls-tree', '-r', '-z', '--name-only', 'HEAD').split('\0').filter(Boolean);
    const unlisted = /^(\.cairn|\.git|node_modules)\//;
    expect(committed.sort()).toEqual(Object.keys(snapshot()).filter((path) => !unlisted.test(path)).sort());
    expect(committed).toEqual(expect.arrayContaining([INDEX, MANIFEST, 'package-lock.json', 'cloudflare.config.ts']));
  });

  it("commits a file that a person's global ignore file names", async () => {
    const ignore = join(bin, 'ignore');
    writeFileSync(ignore, '.mcp.json\npackage-lock.json\n.cairn*\n');
    gitConfig(`[core]\nexcludesFile = ${ignore}\n`);
    await runSetup(site, { inputs: INPUTS });
    const named = ['.mcp.json', 'package-lock.json', INDEX, MANIFEST];
    expect(git('ls-tree', '-r', '--name-only', 'HEAD', ...named).split('\n').sort()).toEqual([...named].sort());
  });

  it("leaves a file setup didn't write out of the commit", async () => {
    await stopBeforeConfig();
    git('init', '--quiet', `--initial-branch=${RECORD.deploy.github.branch}`);
    put('notes.md', 'untracked\n');
    put('src/staged.ts', 'staged\n');
    git('add', 'src/staged.ts');
    // The owner may delete a file setup wrote before the commit.
    rmSync(join(site, 'README.md'));
    await runSetup(site, { inputs: { resources: RESOURCES } });
    const committed = git('ls-tree', '-r', '--name-only', 'HEAD').split('\n');
    expect(committed).toContain(INDEX);
    for (const path of ['notes.md', 'src/staged.ts', 'README.md', STATE]) expect(committed).not.toContain(path);
    expect(git('status', '--porcelain')).toBe('A  src/staged.ts\n?? notes.md');
  });

  it('makes its own repository inside another one', async () => {
    const outer = site;
    const identity = ['-c', 'user.name=Outer', '-c', 'user.email=outer@example.com'];
    git('init', '--quiet');
    git(...identity, 'commit', '--quiet', '--allow-empty', '--message', 'outer');
    // A run stopped inside `git init` leaves a folder Git doesn't take for a repository.
    put('club/.keep', '');
    const before = git('rev-parse', 'HEAD');
    site = join(outer, 'club');
    try {
      rmSync(join(site, '.keep'));
      await stopBeforeConfig();
      mkdirSync(join(site, '.git'));
      // Git sets these for a hook's children, and they name the outer repository.
      vi.stubEnv('GIT_DIR', join(outer, '.git'));
      vi.stubEnv('GIT_INDEX_FILE', join(outer, '.git/index'));
      await runSetup(site, { inputs: { resources: RESOURCES } });
      vi.stubEnv('GIT_DIR', undefined);
      vi.stubEnv('GIT_INDEX_FILE', undefined);
      expect(git('rev-parse', '--show-toplevel')).toBe(realpathSync(site));
      expect(git('log', '--format=%an')).toBe('Ada');
    } finally {
      site = outer;
    }
    expect(git('rev-parse', 'HEAD')).toBe(before);
    expect(git('ls-files')).toBe('');
  });

  it('the commit stops with setup.key-file-refused when git does not ignore the key file', async () => {
    await stopBeforeConfig();
    put('.gitignore', read('.gitignore').replace('/.cairn/', ''));
    // The user's settings ignore the folder, which protects no one else's copy of the site.
    writeFileSync(join(bin, 'ignore'), '.cairn/\n');
    gitConfig(`[core]\n\texcludesFile = ${join(bin, 'ignore')}\n`);
    await expect(runSetup(site, { inputs: { resources: RESOURCES } })).rejects.toMatchObject({
      conditionId: 'setup.key-file-refused',
      message: expect.stringContaining('.cairn/app-key.json'),
    });
    expect(git('for-each-ref')).toBe('');
    expect(git('ls-files')).toBe('');

    // Git never ignores a file it already tracks, so a rule alone isn't enough.
    put('.cairn/.gitignore', '*\n');
    put(APP_KEY_PATH, '{}');
    git('add', '--force', APP_KEY_PATH);
    await expect(runSetup(site)).rejects.toMatchObject({ conditionId: 'setup.key-file-refused' });
    expect(git('for-each-ref')).toBe('');

    // Once a commit holds the key, taking the file out of the index leaves it in that commit.
    git('-c', 'user.name=Ada', '-c', 'user.email=ada@example.com', 'commit', '--quiet', '--message', 'mine');
    git('rm', '--quiet', '--cached', APP_KEY_PATH);
    const head = git('rev-parse', 'HEAD');
    await expect(runSetup(site)).rejects.toMatchObject({
      conditionId: 'setup.key-file-refused',
      message: expect.stringContaining('already holds .cairn/app-key.json'),
    });
    expect(git('rev-parse', 'HEAD')).toBe(head);

    // A merge that drops the file still brings along the branch that held it.
    const tree = git('mktree');
    const asAda = (...args: string[]): string => git('-c', 'user.name=Ada', '-c', 'user.email=ada@example.com', ...args);
    const start = asAda('commit-tree', tree, '-m', 'start');
    const held = asAda('commit-tree', `${head}^{tree}`, '-p', start, '-m', 'held');
    const merge = asAda('commit-tree', tree, '-p', start, '-p', held, '-m', 'merge');
    git('update-ref', 'HEAD', merge);
    const refusal = { conditionId: 'setup.key-file-refused', message: expect.stringContaining('already holds') };
    await expect(runSetup(site)).rejects.toMatchObject(refusal);
    // A replacement hides the commit from Git's own log, and a push sends it all the same.
    git('replace', '--graft', merge, start);
    await expect(runSetup(site)).rejects.toMatchObject(refusal);
    git('replace', '--delete', merge);

    git('update-ref', '-d', 'HEAD');
    expect((await steps()).at(-1)).toBe('commit finished');
  });

  it('the commit never holds the key file', async () => {
    await stopBeforeConfig();
    await writeAppKey(site, 'made-up key');
    await runSetup(site, { inputs: { resources: RESOURCES } });
    const committed = git('ls-tree', '-r', '--name-only', 'HEAD').split('\n');
    expect(committed).toContain(INDEX);
    expect(committed.filter((path) => path.startsWith('.cairn/'))).toEqual([]);
    expect(existsSync(join(site, APP_KEY_PATH))).toBe(true);
  });

  it('commit stops with setup.step-failed on another branch, and when git is missing', async () => {
    await stopBeforeConfig();
    git('init', '--quiet', '--initial-branch=other');
    await expect(runSetup(site, { inputs: { resources: RESOURCES } })).rejects.toMatchObject({
      conditionId: 'setup.step-failed',
      message: expect.stringContaining('is on the branch other, but setup commits to the branch main'),
    });
    expect(git('for-each-ref')).toBe('');

    vi.stubEnv('PATH', join(bin, 'absent'));
    await expect(runSetup(site)).rejects.toMatchObject({
      conditionId: 'setup.step-failed',
      message: expect.stringContaining("The commit step couldn't start git init"),
    });
  });
});
