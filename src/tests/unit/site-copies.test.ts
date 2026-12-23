// cairn-cms: the site copies. Each title runs against a copy of the showcase installed from packed
// fixture versions through a scoped test registry, the way a made site installs a release. The
// copy is heavy (about 750 MB and a minute to make), so this file runs in its own Vitest project,
// `site-copies`, which `npm test` and the fast lane leave out: run it with `npm run test:site-copies`
// after `npm run package`, and with `TMPDIR` on a disk-backed folder. The file fails, never skips,
// when the build is missing.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { appendFile, lstat, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEV, ENGINE, makeSiteCopy, type SiteCopy } from './_site-copy.js';
import { makeFixture, type Fixture, type FixtureSpec } from './_site-fixture.js';
import { harnessRoot, packSite, removeRunCompileCache, runCommand, type SitePack } from './_site-pack.js';
import { startSiteRegistry, type SiteRegistry } from './_site-registry.js';

const ROOT = process.cwd();
const DENY_NETWORK = resolve(ROOT, 'src/tests/fixtures/deny-network.mjs');
const ROBOTS = 'src/routes/robots.txt/+server.ts';
const HOME_SHELL = 'src/routes/(site)/+page.svelte';
const HOME_HTML = '.svelte-kit/output/prerendered/pages/index.html';
/** A version that changes one line of the `waymark` home view, in its source and its build. */
const HOME_EDIT = Object.fromEntries(
  ['src/lib/themes/waymark/Home.svelte', 'dist/themes/waymark/Home.svelte'].map((path) => [
    path,
    (text: string) => text.replace('TAG_FILTER_MIN_ENTRIES = 12;', 'TAG_FILTER_MIN_ENTRIES = 10;'),
  ]),
);

/**
 * A built page with what changes between two builds of one site replaced by fixed text: Svelte's
 * scoped class and head marker, which follow a component's file path, the hashed asset names, and
 * SvelteKit's version stamp.
 */
function normalizeHtml(html: string): string {
  return html
    .replace(/svelte-[a-z0-9]+/g, 'svelte-H')
    .replace(/<!--[a-z0-9]{6,8}-->/g, '<!--H-->')
    .replace(/(_app\/immutable\/[a-z]+\/[A-Za-z0-9_.-]*\.)[A-Za-z0-9_-]{8}\.(js|css)/g, '$1H.$2')
    .replace(/__sveltekit_[a-z0-9]+/g, '__sveltekit_H')
    .replace(/version: "[0-9]+"/, 'version: "V"');
}

/**
 * A normalized page with the two names a site's copy of a chrome part changes folded too. The bundler
 * names a shared chunk after the modules in it, so the copy renames the chrome's sheet and one script
 * chunk whose name is only a hash. Every other sheet keeps its name, and every link its place.
 */
function foldChromeNames(html: string): string {
  return normalizeHtml(html)
    .replace(/(_app\/immutable\/chunks\/)[A-Za-z0-9_-]{8}\.js/g, '$1H.js')
    .replace(/(_app\/immutable\/assets\/)Site(?:Header|Footer)\.H\.css/g, '$1Chrome.H.css');
}

/** True when `path` sits inside `root`. */
function inside(root: string, path: string): boolean {
  const rel = relative(root, path);
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}

describe('the site copies', () => {
  if (!existsSync(join(ROOT, 'dist/cli/bin.js')) || !existsSync(join(ROOT, 'packages/cairn-cms-dev/dist'))) {
    it('needs the built packages', () => {
      throw new Error('a dist folder is missing; run `npm run package` before this test.');
    });
    return;
  }

  let pack: SitePack;
  let registry: SiteRegistry;
  let base: Fixture;
  let copy: SiteCopy;

  beforeAll(async () => {
    pack = await packSite(ROOT);
    registry = await startSiteRegistry();
    base = await makeFixture(pack);
    await registry.publish(base);
    registry.tag(ENGINE, 'latest', base.version);
    registry.tag(DEV, 'latest', base.version);
    copy = await makeSiteCopy(ROOT, registry, base);
  });

  afterAll(async () => {
    await copy?.remove();
    await registry?.close();
    await pack?.remove();
    await removeRunCompileCache();
  });

  /** Prints a shell as the installed engine's published `./scaffold` entry writes it. */
  async function childShell(path: string): Promise<string> {
    const script = [
      "import { readFileSync } from 'node:fs';",
      "import { shellFor } from '@glw907/cairn-cms/scaffold';",
      "const record = JSON.parse(readFileSync('cairn-site.json', 'utf8'));",
      `process.stdout.write(shellFor(${JSON.stringify(path)}, record));`,
    ].join('\n');
    return must(process.execPath, ['--input-type=module', '-e', script]);
  }

  /** A file of the copy, as text. */
  const read = (path: string): Promise<string> => readFile(join(copy.dir, path), 'utf8');

  /** Runs a command in the copy that must exit 0, and returns its stdout. */
  async function must(command: string, args: readonly string[]): Promise<string> {
    const result = await copy.run(command, args);
    expect(result.code, `${command} ${args.join(' ')}\n${result.stdout}\n${result.stderr}`).toBe(0);
    return result.stdout;
  }

  /** Builds the copy and returns its home page's HTML. */
  async function buildHome(): Promise<string> {
    await must('npm', ['run', 'build']);
    return read(HOME_HTML);
  }

  /** The route files of the copy that hold `needle`, from the site's root, sorted. */
  async function routesWith(needle: string): Promise<string[]> {
    const entries = await readdir(join(copy.dir, 'src/routes'), { recursive: true, withFileTypes: true });
    const paths = entries.filter((entry) => entry.isFile()).map((entry) => relative(copy.dir, join(entry.parentPath, entry.name)));
    const texts = await Promise.all(paths.map(read));
    return paths.filter((_, at) => texts[at].includes(needle)).sort();
  }

  let stockHome: Promise<string> | undefined;
  /** The home page of the untouched copy, built once, by the first title that compares with it. */
  const stockHomeHtml = (): Promise<string> => (stockHome ??= buildHome());

  it('a copy installs the packed engine from the test registry', async () => {
    const manifest = JSON.parse(await readFile(join(copy.dir, 'package.json'), 'utf8'));
    expect(manifest.dependencies[ENGINE]).toBe(base.version);
    expect(manifest.devDependencies[DEV]).toBe(base.version);
    for (const name of [ENGINE, DEV]) {
      expect(await copy.installedVersion(name)).toBe(base.version);
      // A package installed from a registry is a folder; the showcase's own install is a link.
      expect((await lstat(join(copy.dir, 'node_modules', name))).isSymbolicLink()).toBe(false);
      expect(registry.requests).toContain(`GET /${name}`);
    }
    expect(await copy.status()).toBe('');
  });

  it('a fixture version never installed by path is fetched as a tarball from the test registry', async () => {
    const fresh = await makeFixture(pack, { unique: true });
    await registry.publish(fresh);
    const before = registry.requests.length;
    try {
      const install = await copy.install(fresh);
      expect(install.code, install.stderr).toBe(0);
      const served = registry.requests.slice(before);
      expect(served, served.join('\n')).toContain(`GET ${registry.tarballPath(ENGINE, fresh.version)}`);
      expect(served, served.join('\n')).toContain(`GET ${registry.tarballPath(DEV, fresh.version)}`);
      expect(await copy.installedVersion(ENGINE)).toBe(fresh.version);
      expect(await copy.installedVersion(DEV)).toBe(fresh.version);
    } finally {
      await copy.restore();
    }
  });

  let published: Promise<Fixture> | undefined;
  /** The `HOME_EDIT` fixture, made and published once. */
  const homeEdit = (): Promise<Fixture> =>
    (published ??= makeFixture(pack, { engine: HOME_EDIT }).then(async (fixture) => {
      await registry.publish(fixture);
      return fixture;
    }));

  it('a fixture version installs over it and restores', async () => {
    const edited = await homeEdit();
    const installedHome = join(copy.dir, 'node_modules', ENGINE, 'dist/themes/waymark/Home.svelte');
    try {
      const install = await copy.install(edited);
      expect(install.code, install.stderr).toBe(0);
      expect(await copy.installedVersion(ENGINE)).toBe(edited.version);
      expect(await readFile(installedHome, 'utf8')).toContain('TAG_FILTER_MIN_ENTRIES = 10;');
      expect(await copy.status()).toMatch(/^ M package\.json$/m);
    } finally {
      await copy.restore();
    }
    expect(await copy.installedVersion(ENGINE)).toBe(base.version);
    expect(await copy.installedVersion(DEV)).toBe(base.version);
    expect(await readFile(installedHome, 'utf8')).toContain('TAG_FILTER_MIN_ENTRIES = 12;');
    expect(await copy.status()).toBe('');
  });

  it('a fixture edit to the built shell table reaches a child read', async () => {
    const marker = '// fixture: changed robots shell';
    const edited = await makeFixture(pack, {
      engine: {
        'dist/scaffold/shell.js': (text) =>
          text.replace('"export { robotsTxt as GET }', `"${marker}\\nexport { robotsTxt as GET }`),
      },
    });
    await registry.publish(edited);
    expect(await childShell(ROBOTS)).not.toContain(marker);
    try {
      const install = await copy.install(edited);
      expect(install.code, install.stderr).toBe(0);
      expect(await childShell(ROBOTS)).toMatch(new RegExp(`^${marker}\\nexport \\{ robotsTxt as GET \\}`));
    } finally {
      await copy.restore();
    }
    expect(await childShell(ROBOTS)).not.toContain(marker);
  });

  it('a fetch under the network preload throws', async () => {
    const script = `fetch(${JSON.stringify(registry.url + ENGINE)}).then((r) => console.log('reached', r.status), (e) => console.log(e.cause?.message))`;
    const denied = await runCommand(process.execPath, ['--import', DENY_NETWORK, '-e', script], { cwd: copy.dir });
    expect(denied.code, denied.stderr).toBe(0);
    expect(denied.stdout.trim()).toBe('network denied: socket');
    // The control: the same fetch without the preload reaches the loopback registry.
    const control = await runCommand(process.execPath, ['-e', script], { cwd: copy.dir });
    expect(control.code, control.stderr).toBe(0);
    expect(control.stdout.trim()).toBe('reached 200');
  });

  it('the copy type-checks and builds', async () => {
    // svelte-check picks its output format from the environment, so ask for the one asserted below.
    const check = await copy.run('npm', ['run', 'check', '--', '--output', 'machine']);
    expect(check.code, `${check.stdout}\n${check.stderr}`).toBe(0);
    expect(check.stdout).toMatch(/0 ERRORS/);
    await stockHomeHtml();
    expect(existsSync(join(copy.dir, HOME_HTML))).toBe(true);
  });

  /** What `cairn pages --json` prints for the copy. */
  const sitePages = async () => JSON.parse(await must('npx', ['--no-install', 'cairn', 'pages', '--json']));

  it('take-over: Item 1', async () => {
    const before = await stockHomeHtml();
    try {
      await must('npx', ['--no-install', 'cairn', 'take-over', 'Home']);
      const text = await read('src/theme/Home.svelte');
      expect(text).not.toMatch(/from '\.\.?\//);
      expect((await read(HOME_SHELL)).split('#theme/Home.svelte')).toHaveLength(2);
      expect(JSON.parse(await read('.cairn-stock/index.json')).takenOver.Home).toEqual({
        copy: 'src/theme/Home.svelte',
        module: 'themes/waymark/Home.svelte',
        engine: base.version,
        pristine: '.cairn-stock/src/theme/Home.svelte',
      });
      expect(await read('.cairn-stock/src/theme/Home.svelte')).toBe(text);
      await must('npm', ['run', 'check']);
      await must('npm', ['run', 'check:cairn']);
      const after = await buildHome();
      expect(normalizeHtml(after)).toBe(normalizeHtml(before));
    } finally {
      await copy.discard();
    }
  });

  it('take-over: Layout', async () => {
    const before = await stockHomeHtml();
    try {
      await must('npx', ['--no-install', 'cairn', 'take-over', 'Layout']);
      const after = await buildHome();
      expect(normalizeHtml(after)).toBe(normalizeHtml(before));
      // The count is of lines that link a sheet, as `grep -c` counts them: the layout view's four
      // links share one line, and each component sheet SvelteKit links has a line of its own.
      const lines = after.split('\n').filter((line) => line.includes('rel="stylesheet"'));
      expect(lines).toHaveLength(6);
      expect(lines[0]).toMatch(/assets\/theme\.[^"]*\.css".*assets\/site\.[^"]*\.css"/);
    } finally {
      await copy.discard();
    }
  });

  it('take-over: Listed', async () => {
    try {
      await must('npx', ['--no-install', 'cairn', 'take-over', 'Home']);
      const list = await sitePages();
      const home = list.pages.find((page: { name: string }) => page.name === 'Home');
      expect(home).toMatchObject({ state: 'taken-over', copy: 'src/theme/Home.svelte' });
      const route = list.files.find((file: { path: string }) => file.path === HOME_SHELL);
      expect(route.state).toBe('taken-over');
      const folded = (await read(HOME_SHELL)).replace(/\r\n/g, '\n');
      const index = JSON.parse(await read('.cairn-stock/index.json'));
      expect(index.files[HOME_SHELL].sha256).toBe(createHash('sha256').update(folded).digest('hex'));
    } finally {
      await copy.discard();
    }
  });

  it('take-over-part: Part', async () => {
    const shells = [
      'src/routes/(site)/+page.svelte',
      'src/routes/(site)/[...path]/+page.svelte',
      'src/routes/(site)/archive/[page]/+page.svelte',
      'src/routes/(site)/preview/[token]/+page.svelte',
    ].sort();
    try {
      await must('npx', ['--no-install', 'cairn', 'take-over', 'EntryRow']);
      expect(await routesWith('#theme/EntryRow.svelte')).toEqual(shells);
      expect(await routesWith('parts={{ EntryRow }}')).toEqual(shells);
      await must('npm', ['run', 'check']);
      await must('npm', ['run', 'build']);
    } finally {
      await copy.discard();
    }
  });

  it('take-over-part: Chrome', async () => {
    const before = await stockHomeHtml();
    try {
      await must('npx', ['--no-install', 'cairn', 'take-over', 'SiteHeader']);
      expect(await routesWith('parts={{ SiteHeader }}')).toEqual(
        ['src/routes/(site)/+layout.svelte', 'src/routes/+error.svelte'].sort(),
      );
      const after = await buildHome();
      expect(foldChromeNames(after)).toBe(foldChromeNames(before));
    } finally {
      await copy.discard();
    }
  });

  /** Commits what `prepare` did to the copy, runs `body`, then returns the copy to the commit it began on. */
  async function onPrepared(prepare: () => Promise<unknown>, body: () => Promise<void>): Promise<void> {
    const start = (await must('git', ['rev-parse', 'HEAD'])).trim();
    try {
      await prepare();
      await must('git', ['add', '--all']);
      await must('git', ['commit', '--quiet', '--no-gpg-sign', '--message', 'Prepare the copy']);
      await body();
    } finally {
      await must('git', ['reset', '--quiet', '--hard', start]);
      await copy.discard();
    }
  }

  /** Takes over one page of the copy. */
  const takeOver = (page: string): Promise<string> => must('npx', ['--no-install', 'cairn', 'take-over', page]);

  /** Runs `body` on a copy that took over `Home`. */
  const onTakenOverHome = (body: () => Promise<void>): Promise<void> => onPrepared(() => takeOver('Home'), body);

  /** The copy is back on the stock `Home`: its shell, its files, its list, and its index. */
  async function expectStockHome(): Promise<void> {
    expect(await read(HOME_SHELL)).toBe(await childShell(HOME_SHELL));
    expect(existsSync(join(copy.dir, 'src/theme/Home.svelte'))).toBe(false);
    expect(existsSync(join(copy.dir, '.cairn-stock/src/theme/Home.svelte'))).toBe(false);
    expect(await must('git', ['diff', '--stat', 'HEAD~1', '--', 'src/routes'])).toBe('');
    const list = await sitePages();
    expect(list.pages.find((page: { name: string }) => page.name === 'Home').state).toBe('stock');
    expect(list.files.find((file: { path: string }) => file.path === HOME_SHELL).state).toBe('stock');
    expect(JSON.parse(await read('.cairn-stock/index.json')).takenOver).not.toHaveProperty('Home');
  }

  it('give-back: Item 2', async () => {
    await onTakenOverHome(async () => {
      await must('npx', ['--no-install', 'cairn', 'give-back', 'Home']);
      await expectStockHome();
    });
  });

  it('give-back: Edited', async () => {
    await onTakenOverHome(async () => {
      await appendFile(join(copy.dir, 'src/theme/Home.svelte'), '<!-- site edit -->\n');
      const refused = await copy.run('npx', ['--no-install', 'cairn', 'give-back', 'Home']);
      expect(refused.code, refused.stderr).toBe(1);
      expect(refused.stderr).toContain('site.copy-edited');
      expect(await copy.status()).toBe(' M src/theme/Home.svelte\n');
      await must('npx', ['--no-install', 'cairn', 'give-back', 'Home', '--force']);
      await expectStockHome();
    });
  });

  /** Runs `cairn changes Home` with the network denied, and returns the lines its diff changes. */
  async function changedLines(): Promise<string[]> {
    const bin = `node_modules/${ENGINE}/dist/cli/bin.js`;
    const stdout = await must('env', [`NODE_OPTIONS=--import=${DENY_NETWORK}`, process.execPath, bin, 'changes', 'Home']);
    return stdout.split('\n').filter((line) => /^[-+][^-+]/.test(line));
  }

  /** Takes over `Home`, gives its copy a line of the site's, and runs `body`. */
  async function onEditedHome(body: () => Promise<void>): Promise<void> {
    await onTakenOverHome(async () => {
      await appendFile(join(copy.dir, 'src/theme/Home.svelte'), '<!-- site edit -->\n');
      await body();
    });
  }

  it('changes: Item 3', async () => {
    const edited = await homeEdit();
    await onEditedHome(async () => {
      try {
        const install = await copy.install(edited);
        expect(install.code, install.stderr).toBe(0);
        const lines = await changedLines();
        expect(lines.map((line) => line.replace(/\s+/, ' '))).toEqual([
          expect.stringMatching(/^-.*TAG_FILTER_MIN_ENTRIES = 12;$/),
          expect.stringMatching(/^\+.*TAG_FILTER_MIN_ENTRIES = 10;$/),
        ]);
      } finally {
        await copy.restore();
      }
    });
  });

  it('changes: Unchanged', async () => {
    await onEditedHome(async () => {
      expect(await changedLines()).toEqual([]);
    });
  });

  /** The declaration edit that takes `home` from `ArticleView`, which `Home` and the preview shell pass it. */
  const NO_HOME_PROP = {
    'dist/themes/waymark/ArticleView.svelte.d.ts': (text: string) => text.replace(/^\s*home\?: HomeData;\n/m, ''),
  };

  /** A version whose `ArticleView` no longer takes `home`. */
  const brokenHome = (): Promise<Fixture> => publishFixture(NO_HOME_PROP);

  /** A version a site updates to with no failure: one shell's text gains a comment. */
  const goodUpdate = (): Promise<Fixture> =>
    publishFixture({
      'dist/scaffold/shell.js': (text) =>
        text.replace('"export { robotsTxt as GET }', '"// fixture: a later robots shell\\nexport { robotsTxt as GET }'),
    });

  /** Makes a fixture from edits to the engine and serves it. */
  async function publishFixture(engine: FixtureSpec['engine']): Promise<Fixture> {
    const fixture = await makeFixture(pack, { engine });
    await registry.publish(fixture);
    return fixture;
  }

  /** The version of each package installed in the copy, the engine's first. */
  const installedPair = (): Promise<string[]> => Promise.all([ENGINE, DEV].map((name) => copy.installedVersion(name)));

  /** The copy has no uncommitted change, and the base version is installed. */
  async function expectAtBase(): Promise<void> {
    expect(await copy.status()).toBe('');
    expect(await installedPair()).toEqual([base.version, base.version]);
  }

  /** Runs an update's `body` on a prepared copy, then puts the base version back. */
  async function onUpdated(prepare: () => Promise<unknown>, body: () => Promise<void>): Promise<void> {
    try {
      await onPrepared(prepare, body);
    } finally {
      await copy.restore();
    }
  }

  /** Runs an update's `body` on a copy that took over `Home`. */
  const onUpdatedHome = (body: () => Promise<void>): Promise<void> => onUpdated(() => takeOver('Home'), body);

  /** Runs `cairn update` in the copy as a person types it. */
  const runUpdate = (...args: string[]) => copy.run('npx', ['--no-install', 'cairn', 'update', ...args]);

  /** An update that must exit 0 with `version` installed, saved exactly, and recorded. */
  async function expectUpdated(version: string, ...args: string[]): Promise<void> {
    const result = await runUpdate(...args);
    expect(result.code, `${result.stdout}\n${result.stderr}`).toBe(0);
    const manifest = JSON.parse(await read('package.json'));
    expect([manifest.dependencies[ENGINE], manifest.devDependencies[DEV]]).toEqual([version, version]);
    expect(await installedPair()).toEqual([version, version]);
    const index = JSON.parse(await read('.cairn-stock/index.json'));
    expect(index.engine).toBe(version);
    expect(index.takenOver.Home.engine).toBe(base.version);
  }

  it('update-install: Item 4', async () => {
    const broken = await brokenHome();
    await onUpdatedHome(async () => {
      const result = await runUpdate(broken.version);
      expect(result.code, result.stdout).toBe(1);
      expect(result.stderr).toContain('  Home, at src/theme/Home.svelte');
      expect(result.stderr).toMatch(/src\/theme\/Home\.svelte.*\n?.*'\\*"home\\*"' does not exist in type 'Props'/);
      expect(result.stderr).toContain(`cairn ${base.version} is installed again`);
      await expectAtBase();
    });
  });

  it('update-install: Updated', async () => {
    const good = await goodUpdate();
    await onUpdatedHome(async () => {
      // The control: the doctor passes on the version the update starts from.
      await must('npx', ['--no-install', 'cairn', 'doctor']);
      await expectUpdated(good.version, good.version);
    });
  });

  it('update-install: Tags', async () => {
    const good = await goodUpdate();
    try {
      for (const name of [ENGINE, DEV]) registry.tag(name, 'next', good.version);
      await onUpdatedHome(() => expectUpdated(good.version, 'next'));
      registry.tag(ENGINE, 'latest', good.version);
      await onUpdatedHome(async () => {
        const split = await runUpdate();
        expect(split.code, split.stdout).toBe(1);
        expect(split.stderr).toContain('site.update-versions-differ');
        await expectAtBase();
      });
      registry.tag(DEV, 'latest', good.version);
      await onUpdatedHome(() => expectUpdated(good.version));
    } finally {
      for (const name of [ENGINE, DEV]) registry.tag(name, 'latest', base.version);
    }
  });

  it('update-install: Ignored', async () => {
    const broken = await brokenHome();
    const ignored = { '.dev.vars': 'SITE_TEST=one\r\n', '.env': 'SITE_TEST=two' };
    try {
      for (const [path, text] of Object.entries(ignored)) await writeFile(join(copy.dir, path), text);
      expect(await copy.status()).toBe('');
      const result = await runUpdate(broken.version);
      expect(result.code, result.stdout).toBe(1);
      for (const [path, text] of Object.entries(ignored)) expect(await read(path)).toBe(text);
      await expectAtBase();
    } finally {
      for (const path of Object.keys(ignored)) await rm(join(copy.dir, path), { force: true });
      await copy.restore();
    }
  });

  it('update-install: Ctrl+C during the checks restores the site', async () => {
    const good = await goodUpdate();
    try {
      // Its own process group, so the signal reaches the command and its children, as a terminal's does.
      const child = spawn(process.execPath, [`node_modules/${ENGINE}/dist/cli/bin.js`, 'update', good.version], {
        cwd: copy.dir,
        env: registry.env(),
        detached: true,
        stdio: ['ignore', 'ignore', 'pipe'],
      });
      let stderr = '';
      child.stderr.setEncoding('utf8').on('data', (chunk: string) => (stderr += chunk));
      const exit = new Promise<number | null>((settle) => child.on('close', settle));
      const manifest = join(copy.dir, `node_modules/${ENGINE}/package.json`);
      await expect.poll(async () => JSON.parse(await readFile(manifest, 'utf8')).version, { timeout: 60_000 }).toBe(good.version);
      // Once npm has saved the lockfile the type check is next, and it runs for longer than the wait.
      await expect.poll(() => read('package-lock.json'), { timeout: 60_000 }).toContain(good.version);
      await new Promise((settle) => setTimeout(settle, 1500));
      process.kill(-child.pid!, 'SIGINT');
      expect(await exit, stderr).toBe(1);
      expect(stderr).toContain(`cairn ${base.version} is installed again`);
      await expectAtBase();
    } finally {
      await copy.discard();
      await copy.restore();
    }
  });

  /**
   * The edits that make a version with new files. It adds the `humans.txt` and `security.txt` routes,
   * changes the robots shell, `vite.config.ts`, and `check.yml`, and drops `feed.json`. A fixture's
   * version hashes the text of each edit, so these call no helper a change could hide in.
   */
  const NEW_FILES = {
    'dist/scaffold/shell.js': (text: string) =>
      text
        .replace(/ {4}\[\n {8}'src\/routes\/feed\.json\/\+server\.ts',\n.*\n {4}\],\n/, '')
        .replace('"export { robotsTxt as GET }', '"// fixture: a later robots shell\\nexport { robotsTxt as GET }')
        .replace(
          'const STOCK_SHELLS = new Map([\n',
          `const STOCK_SHELLS = new Map([
    ['src/routes/humans.txt/+server.ts', "export const GET = () => new Response('cairn');\\n"],
    ['src/routes/security.txt/+server.ts', "export const GET = () => new Response('Contact: cairn');\\n"],
`,
        ),
    'dist/scaffold/generated.js': (text: string) =>
      text
        .replace('export default defineConfig({', '// fixture: a later Vite config\nexport default defineConfig({')
        .replace('name: check\n', 'name: check # fixture: a later workflow\n'),
  };

  const SITEMAP = 'src/routes/sitemap.xml/+server.ts';
  const CHECK_YML = '.github/workflows/check.yml';
  const HUMANS = 'src/routes/humans.txt/+server.ts';
  const SECURITY = 'src/routes/security.txt/+server.ts';
  const FEED = 'src/routes/feed.json/+server.ts';
  const ARCHIVE_PAGE = 'src/routes/(site)/archive/[page]/+page.svelte';
  const ARCHIVE_LOAD = 'src/routes/(site)/archive/[page]/+page.server.ts';
  const ARCHIVE_COPY = 'src/theme/Archive.svelte';

  /** The state `cairn pages` gives the robots shell. */
  async function robotsState(): Promise<string> {
    const list = await sitePages();
    return list.files.find((file: { path: string }) => file.path === ROBOTS).state;
  }

  /** Whether each path is unchanged since the last commit. */
  const unchanged = async (...paths: string[]): Promise<boolean> =>
    (await must('git', ['status', '--porcelain', '--', ...paths])) === '';

  it('update-files: Items 5, 7, 8 and a dropped shell', async () => {
    const next = await publishFixture(NEW_FILES);
    const prepare = async (): Promise<void> => {
      await appendFile(join(copy.dir, SITEMAP), '// site edit\n');
      await appendFile(join(copy.dir, CHECK_YML), '# site edit\n');
      await mkdir(join(copy.dir, dirname(HUMANS)));
      await writeFile(join(copy.dir, HUMANS), "export const GET = () => new Response('mine');\n");
    };
    await onUpdated(prepare, async () => {
      expect(await robotsState()).toBe('stock');
      const config = await read('vite.config.ts');
      const robots = await read(ROBOTS);
      const result = await runUpdate(next.version);
      expect(result.code, `${result.stdout}\n${result.stderr}`).toBe(0);

      expect(await read(ROBOTS)).toBe(`// fixture: a later robots shell\n${robots}`);
      expect(await read('vite.config.ts')).toBe(
        config.replace('export default defineConfig({', '// fixture: a later Vite config\nexport default defineConfig({'),
      );
      expect(await read(SECURITY)).toBe("export const GET = () => new Response('Contact: cairn');\n");
      expect(await unchanged(SITEMAP, CHECK_YML, HUMANS)).toBe(true);
      expect(existsSync(join(copy.dir, FEED))).toBe(false);
      expect(await robotsState()).toBe('stock');

      expect(result.stdout).toContain(`Rewritten with the new version's text:\n  ${ROBOTS}\n  vite.config.ts\n\n`);
      expect(result.stdout).toContain(`Added:\n  ${SECURITY}\n\n`);
      expect(result.stdout).toContain(`Deleted, because the new version no longer writes them:\n  ${FEED}\n\n`);
      expect(result.stdout).toContain(`  ${SITEMAP} (edited)\n`);
      expect(result.stdout).toContain(`  ${CHECK_YML} (edited)\n`);
      expect(result.stdout).toContain(`  ${HUMANS} (the new version writes a file here, but the site already has one)\n`);
      expect(result.stdout.split('\n').filter((line) => /^[-+][^-+]/.test(line))).toEqual([
        '-name: check',
        '+name: check # fixture: a later workflow',
      ]);
    });
  });

  it('update-files: Item 9', async () => {
    const dropped = await publishFixture({
      'dist/scaffold/shell.js': (text) =>
        text
          .replace(/ {4}\[\n {8}'src\/routes\/\(site\)\/archive\/\[page\]\/\+page\.server\.ts',\n.*\n {4}\],\n/, '')
          .replace(/ {4}\[ARCHIVE, \{.*\}\],\n/, ''),
    });
    await onUpdated(
      () => takeOver('Archive'),
      async () => {
        const result = await runUpdate(dropped.version);
        expect(result.code, `${result.stdout}\n${result.stderr}`).toBe(0);
        // The control: the installed version writes neither shell.
        await expect(childShell(ARCHIVE_PAGE)).rejects.toThrow('shellFor has no shell for');
        await expect(childShell(ARCHIVE_LOAD)).rejects.toThrow('shellFor has no shell for');
        expect(await unchanged(ARCHIVE_PAGE, ARCHIVE_LOAD, ARCHIVE_COPY)).toBe(true);
        const why = 'cairn no longer writes it; kept because';
        expect(result.stdout).toContain(`  ${ARCHIVE_PAGE} (${why} it uses ${ARCHIVE_COPY})\n`);
        expect(result.stdout).toContain(`  ${ARCHIVE_LOAD} (${why} +page.svelte beside it uses ${ARCHIVE_COPY})\n`);
        expect(result.stdout).not.toContain('Deleted');
      },
    );
  });

  it("every shell and generated file is a fixed point of the site's Prettier", async () => {
    const list = await sitePages();
    const files = list.files as { path: string; state: string }[];
    expect(files).toHaveLength(43);
    expect(files.filter((file) => file.state !== 'stock')).toEqual([]);
    const paths = files.map((file) => file.path);
    const changed = await copy.run('npx', ['--no-install', 'prettier', '--ignore-unknown', '--list-different', ...paths]);
    expect(changed).toMatchObject({ code: 0, stdout: '', stderr: '' });
  });

  /** An update to a version that breaks the preview shell, which must put every file back. */
  async function expectFilesRestored(): Promise<void> {
    const broken = await publishFixture({ ...NEW_FILES, ...NO_HOME_PROP });
    const result = await runUpdate(broken.version);
    expect(result.code, result.stdout).toBe(1);
    const [before, after] = result.stderr.split('site.update-check-failed');
    expect(before).toContain(`Added:\n  ${HUMANS}\n  ${SECURITY}\n`);
    expect(before).toContain(`Deleted, because the new version no longer writes them:\n  ${FEED}\n`);
    expect(after).toMatch(/preview\/\[token\]\/\+page\.svelte.*\n?.*'\\*"home\\*"' does not exist in type 'Props'/);
    expect(after).toContain(`cairn ${base.version} is installed again`);
    expect(await must('git', ['status', '--short', '--untracked-files=all'])).toBe('');
    expect(await installedPair()).toEqual([base.version, base.version]);
  }

  it('update-files: Restore, with an index', async () => {
    const prepare = async (): Promise<void> => {
      await takeOver('Archive');
      await must('npx', ['--no-install', 'cairn', 'give-back', 'Archive']);
    };
    await onUpdated(prepare, async () => {
      expect(existsSync(join(copy.dir, '.cairn-stock/index.json'))).toBe(true);
      await expectFilesRestored();
    });
  });

  it('update-files: Restore, with no index', async () => {
    expect(existsSync(join(copy.dir, '.cairn-stock/index.json'))).toBe(false);
    try {
      await expectFilesRestored();
      expect(existsSync(join(copy.dir, '.cairn-stock/index.json'))).toBe(false);
    } finally {
      await copy.discard();
      await copy.restore();
    }
  });

  it('update-files: a new index schema does not stop a site with no index', async () => {
    // The command that runs is the old version's, so it holds the index it wrote to its own schema.
    const stricter = await publishFixture({
      'schema/cairn-stock-index.schema.json': (text) => text.replace('"required": ["engine", "files"', '"required": ["later", "engine", "files"'),
    });
    expect(existsSync(join(copy.dir, '.cairn-stock/index.json'))).toBe(false);
    await onUpdated(
      () => appendFile(join(copy.dir, SITEMAP), '// site edit\n'),
      async () => {
        const result = await runUpdate(stricter.version);
        expect(result.code, `${result.stdout}\n${result.stderr}`).toBe(0);
        expect(JSON.parse(await read('.cairn-stock/index.json')).engine).toBe(stricter.version);
      },
    );
  });

  it('update-files: Dropped view', async () => {
    const files = ['src/lib/themes/waymark/Archive.svelte', 'dist/themes/waymark/Archive.svelte', 'dist/themes/waymark/Archive.svelte.d.ts'];
    const dropped = await publishFixture(Object.fromEntries(files.map((path) => [path, null])));
    await onUpdated(
      () => takeOver('Archive'),
      async () => {
        const result = await runUpdate(dropped.version);
        expect(result.code, result.stdout).toBe(1);
        expect(result.stderr).toContain('site.view-dropped');
        expect(result.stderr).toContain(`  Archive, at ${ARCHIVE_COPY}\n`);
        await expectAtBase();
      },
    );
  });

  it('puts every folder it makes under TMPDIR', async () => {
    const root = harnessRoot();
    if (process.env.TMPDIR) expect(root).toBe(resolve(process.env.TMPDIR));
    for (const dir of [pack.dir, registry.dir, copy.dir]) {
      expect(inside(root, dir), `${dir} is outside ${root}`).toBe(true);
      expect(existsSync(dir)).toBe(true);
    }
    expect(copy.dir).toBe(join(root, `cairn-site-copy-${process.pid}`));
    for (const packed of [base.engine, base.dev]) expect(inside(pack.dir, packed.tarball)).toBe(true);
    expect(inside(registry.dir, registry.npmrc)).toBe(true);
  });
});
