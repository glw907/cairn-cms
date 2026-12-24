// cairn-cms: setup, from the step that writes a new site's files to the runner that goes on after a
// stop. Each case runs it in a scratch folder and reads back what the folder holds. The runner's cases
// put a stand-in `npm` first on `PATH`, which records each call and writes what the real one would.
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parse } from 'yaml';
import { hasSiteFiles, runSetup, writeSiteFiles, type SetupInputs, type SetupOptions } from '../../lib/cli/setup/index.js';
import type { SiteRecord } from '../../lib/site/record.js';

const SHOWCASE = JSON.parse(readFileSync('examples/showcase/cairn-site.json', 'utf8')) as SiteRecord;
/** The organization set carries a site config of its own, so the set's name is there to replace. */
const RECORD: SiteRecord = { ...SHOWCASE, kind: 'organization' };
// Longer than a line `yaml` would fold, and holding characters YAML reads as syntax.
const SITE_NAME = "Harbor & Hill: the walking club for everybody who lives between the old harbor and the hill #1";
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
  const STEPS = ['write-files', 'install', 'manifest'];
  const INSTALL = 'install --ignore-scripts --include=dev --no-audit --no-fund';
  const RUN_MANIFEST = 'exec --no -- cairn manifest';
  const AUTHOR = { name: 'Ada', email: 'ada@example.com' };
  const RESOURCES = {
    workerName: 'harbor',
    authDatabase: { name: 'harbor-auth', id: '0f8fad5b-d9cb-469f-a165-70867728950e' },
    mediaBucket: 'harbor-media',
  };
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
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(bin, { recursive: true, force: true });
  });

  it('runs only the steps whose done reads false', async () => {
    expect(await steps({ inputs: INPUT })).toEqual(STEPS.flatMap((id) => [`${id} running`, `${id} finished`]));
    expect(takeCalls()).toEqual([INSTALL, RUN_MANIFEST]);

    rmSync(join(site, 'node_modules'), { recursive: true });
    expect(await steps()).toEqual([
      'write-files already done',
      'install running',
      'install finished',
      'manifest already done',
    ]);
    expect(takeCalls()).toEqual([INSTALL]);
  });

  it('stops between steps on an abort and resumes from the next', async () => {
    const stop = new AbortController();
    const heard: string[] = [];
    const run = runSetup(site, {
      inputs: INPUT,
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
    ]);
    expect(takeCalls()).toEqual([RUN_MANIFEST]);
  });

  it('throws the abort and not the failure of the child it ended', async () => {
    putNpm('process.exitCode = 130;');
    const stop = new AbortController();
    const onStep = (id: string): void => void (id === 'install' && stop.abort());
    await expect(runSetup(site, { inputs: INPUT, signal: stop.signal, onStep })).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('a second run of a finished setup changes nothing', async () => {
    await runSetup(site, { inputs: INPUT });
    takeCalls();
    const finished = snapshot();
    expect(await steps({ inputs: INPUT })).toEqual(ALREADY);
    expect(await steps()).toEqual(ALREADY);
    expect(takeCalls()).toEqual([]);
    expect(snapshot()).toEqual(finished);
  });

  it('saves the inputs and no other value', async () => {
    const inputs = { ...INPUT, author: AUTHOR, resources: RESOURCES };
    await runSetup(site, { inputs });
    expect(JSON.parse(read(STATE))).toEqual(inputs);
    expect(readdirSync(join(site, '.cairn'))).toEqual(['setup.json']);

    rmSync(site, { recursive: true });
    const planted = 'planted-token';
    const extras = [
      { ...inputs, token: planted },
      { ...inputs, record: { ...RECORD, token: planted } },
      { ...inputs, author: { ...AUTHOR, token: planted } },
      { ...inputs, resources: { ...RESOURCES, token: planted } },
      { ...inputs, resources: { ...RESOURCES, authDatabase: { ...RESOURCES.authDatabase, token: planted } } },
    ];
    // A saved input can't change, so one that could never work isn't saved.
    const unknown = { ...INPUT, record: { ...RECORD, theme: 'waymrk' } };
    await expect(runSetup(site, { inputs: unknown })).rejects.toMatchObject({
      conditionId: 'setup.inputs-invalid',
      message: expect.stringContaining("record.theme isn't one of"),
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
      await expect(runSetup(site, { inputs: INPUT })).rejects.toMatchObject({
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
    await runSetup(site, { inputs: { siteName: SITE_NAME } });
    await runSetup(site, { inputs: { author: AUTHOR, resources: undefined } });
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
    await expect(runSetup(site, { inputs: INPUT })).rejects.toMatchObject({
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
    await runSetup(site, { inputs: INPUT });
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
    await runSetup(site, { inputs: INPUT });
    takeCalls();
    const ran = ['write-files already done', 'install already done', 'manifest running', 'manifest finished'];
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
});
