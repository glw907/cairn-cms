// cairn-cms: the site copies. Each title runs against a copy of the showcase installed from packed
// fixture versions through a scoped test registry, the way a made site installs a release. The
// copy is heavy (about 750 MB and a minute to make), so this file runs in its own Vitest project,
// `site-copies`, which `npm test` and the fast lane leave out: run it with `npm run test:site-copies`
// after `npm run package`, and with `TMPDIR` on a disk-backed folder. The file fails, never skips,
// when the build is missing.
import { existsSync } from 'node:fs';
import { lstat, readFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEV, ENGINE, makeSiteCopy, type SiteCopy } from './_site-copy.js';
import { makeFixture, type Fixture } from './_site-fixture.js';
import { harnessRoot, packSite, removeRunCompileCache, runCommand, type SitePack } from './_site-pack.js';
import { startSiteRegistry, type SiteRegistry } from './_site-registry.js';

const ROOT = process.cwd();
const DENY_NETWORK = resolve(ROOT, 'src/tests/fixtures/deny-network.mjs');
const ROBOTS = 'src/routes/robots.txt/+server.ts';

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

  let pack: SitePack | undefined;
  let registry: SiteRegistry | undefined;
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

  /** Prints the robots shell as the installed engine's published `./scaffold` entry writes it. */
  async function childRobotsShell(): Promise<string> {
    const script = [
      "import { readFileSync } from 'node:fs';",
      "import { shellFor } from '@glw907/cairn-cms/scaffold';",
      "const record = JSON.parse(readFileSync('cairn-site.json', 'utf8'));",
      `process.stdout.write(shellFor(${JSON.stringify(ROBOTS)}, record));`,
    ].join('\n');
    const result = await copy.run(process.execPath, ['--input-type=module', '-e', script]);
    expect(result.code, result.stderr).toBe(0);
    return result.stdout;
  }

  it('a copy installs the packed engine from the test registry', async () => {
    const manifest = JSON.parse(await readFile(join(copy.dir, 'package.json'), 'utf8'));
    expect(manifest.dependencies[ENGINE]).toBe(base.version);
    expect(manifest.devDependencies[DEV]).toBe(base.version);
    for (const name of [ENGINE, DEV]) {
      expect(await copy.installedVersion(name)).toBe(base.version);
      // A package installed from a registry is a folder; the showcase's own install is a link.
      expect((await lstat(join(copy.dir, 'node_modules', name))).isSymbolicLink()).toBe(false);
      expect(registry!.requests).toContain(`GET /${name}`);
    }
    expect(await copy.status()).toBe('');
  });

  it('a fixture version never installed by path is fetched as a tarball from the test registry', async () => {
    const fresh = await makeFixture(pack!, { unique: true });
    await registry!.publish(fresh);
    const before = registry!.requests.length;
    try {
      const install = await copy.install(fresh);
      expect(install.code, install.stderr).toBe(0);
      const served = registry!.requests.slice(before);
      expect(served, served.join('\n')).toContain(`GET ${registry!.tarballPath(ENGINE, fresh.version)}`);
      expect(served, served.join('\n')).toContain(`GET ${registry!.tarballPath(DEV, fresh.version)}`);
      expect(await copy.installedVersion(ENGINE)).toBe(fresh.version);
      expect(await copy.installedVersion(DEV)).toBe(fresh.version);
    } finally {
      await copy.restore();
    }
  });

  it('a fixture version installs over it and restores', async () => {
    const edited = await makeFixture(pack!, {
      engine: {
        'src/lib/themes/waymark/Home.svelte': (text) =>
          text.replace('TAG_FILTER_MIN_ENTRIES = 12;', 'TAG_FILTER_MIN_ENTRIES = 10;'),
        'dist/themes/waymark/Home.svelte': (text) =>
          text.replace('TAG_FILTER_MIN_ENTRIES = 12;', 'TAG_FILTER_MIN_ENTRIES = 10;'),
      },
    });
    await registry!.publish(edited);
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
    const edited = await makeFixture(pack!, {
      engine: {
        'dist/scaffold/shell.js': (text) =>
          text.replace('"export { robotsTxt as GET }', `"${marker}\\nexport { robotsTxt as GET }`),
      },
    });
    await registry!.publish(edited);
    expect(await childRobotsShell()).not.toContain(marker);
    try {
      const install = await copy.install(edited);
      expect(install.code, install.stderr).toBe(0);
      expect(await childRobotsShell()).toMatch(new RegExp(`^${marker}\\nexport \\{ robotsTxt as GET \\}`));
    } finally {
      await copy.restore();
    }
    expect(await childRobotsShell()).not.toContain(marker);
  });

  it('a fetch under the network preload throws', async () => {
    const script = `fetch(${JSON.stringify(registry!.url + ENGINE)}).then((r) => console.log('reached', r.status), (e) => console.log(e.cause?.message))`;
    const denied = await runCommand(process.execPath, ['--import', DENY_NETWORK, '-e', script], { cwd: copy.dir });
    expect(denied.code, denied.stderr).toBe(0);
    expect(denied.stdout.trim()).toBe('network denied: socket');
    // The control: the same fetch without the preload reaches the loopback registry.
    const control = await runCommand(process.execPath, ['-e', script], { cwd: copy.dir });
    expect(control.code, control.stderr).toBe(0);
    expect(control.stdout.trim()).toBe('reached 200');
  });

  it('the copy type-checks and builds', async () => {
    const check = await copy.run('npm', ['run', 'check']);
    expect(check.code, `${check.stdout}\n${check.stderr}`).toBe(0);
    expect(check.stdout).toMatch(/0 ERRORS/);
    const build = await copy.run('npm', ['run', 'build']);
    expect(build.code, `${build.stdout}\n${build.stderr}`).toBe(0);
    expect(existsSync(join(copy.dir, '.svelte-kit/output/prerendered/pages/index.html'))).toBe(true);
  });

  it('puts every folder it makes under TMPDIR', async () => {
    const root = harnessRoot();
    if (process.env.TMPDIR) expect(root).toBe(resolve(process.env.TMPDIR));
    for (const dir of [pack!.dir, registry!.dir, copy.dir]) {
      expect(inside(root, dir), `${dir} is outside ${root}`).toBe(true);
      expect(existsSync(dir)).toBe(true);
    }
    expect(copy.dir).toBe(join(root, `cairn-site-copy-${process.pid}`));
    for (const packed of [base.engine, base.dev]) expect(inside(pack!.dir, packed.tarball)).toBe(true);
    expect(inside(registry!.dir, registry!.npmrc)).toBe(true);
  });
});
