// cairn-cms: a copy of the showcase's tracked files outside the repository, installed from the test
// registry the way a made site installs a release. The copy pins both packages exactly to a fixture
// version, installs with the showcase's lockfile and `prefer-offline`, and commits, so a test can
// read `git status` against the installed state. One copy is about 750 MB, so a test file keeps one
// and removes it in `afterAll`.
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Fixture } from './_site-fixture.js';
import type { SiteRegistry } from './_site-registry.js';
import { harnessRoot, runCommand, runOrThrow, type RunResult } from './_site-pack.js';

/** The engine's package name. */
export const ENGINE = '@glw907/cairn-cms';
/** The dev package's name. */
export const DEV = '@glw907/cairn-cms-dev';

/** Git's identity and settings for the copy's commits, independent of the machine's config. */
const GIT_ENV = {
  GIT_AUTHOR_NAME: 'cairn test',
  GIT_AUTHOR_EMAIL: 'test@example.invalid',
  GIT_COMMITTER_NAME: 'cairn test',
  GIT_COMMITTER_EMAIL: 'test@example.invalid',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_CONFIG_GLOBAL: '/dev/null',
};

/** The flags every install in a copy takes. */
const INSTALL_FLAGS = ['--prefer-offline', '--no-audit', '--no-fund'] as const;

/** An installed copy of the showcase. */
export interface SiteCopy {
  /** The copy's root. */
  readonly dir: string;
  /** Runs a command in the copy with the registry's environment. */
  run(command: string, args: readonly string[]): Promise<RunResult>;
  /** Installs both packages of a fixture, pinned exactly, over what is installed. */
  install(fixture: Fixture): Promise<RunResult>;
  /** Returns the copy to its committed install: the two npm files checked out, then installed. */
  restore(): Promise<void>;
  /** Puts every tracked file back and deletes each untracked one, ignored files excepted. */
  discard(): Promise<void>;
  /** The version of a package installed in the copy's `node_modules`. */
  installedVersion(name: string): Promise<string>;
  /** `git status --porcelain` in the copy. */
  status(): Promise<string>;
  /** Removes the copy. */
  remove(): Promise<void>;
}

/** The showcase's tracked files, as paths under `examples/showcase/`. */
async function trackedFiles(repoRoot: string): Promise<string[]> {
  const stdout = await runOrThrow('git', ['ls-files', '-z', '--', 'examples/showcase'], { cwd: repoRoot });
  return stdout
    .split('\0')
    .filter((path) => path !== '')
    .map((path) => path.slice('examples/showcase/'.length));
}

/**
 * Makes the copy at `cairn-site-copy-<pid>` under the harness root, installs `base` from the
 * registry, and commits the result. The registry must already serve `base`.
 */
export async function makeSiteCopy(repoRoot: string, registry: SiteRegistry, base: Fixture): Promise<SiteCopy> {
  const dir = join(harnessRoot(), `cairn-site-copy-${process.pid}`);
  await rm(dir, { recursive: true, force: true });
  const source = join(repoRoot, 'examples/showcase');
  const paths = await trackedFiles(repoRoot);
  for (const folder of new Set(paths.map((path) => dirname(join(dir, path))))) {
    await mkdir(folder, { recursive: true });
  }
  await Promise.all(paths.map((path) => copyFile(join(source, path), join(dir, path))));

  const env = registry.env(GIT_ENV);
  const run = (command: string, args: readonly string[]): Promise<RunResult> =>
    runCommand(command, args, { cwd: dir, env });
  const must = (command: string, args: readonly string[]): Promise<string> =>
    runOrThrow(command, args, { cwd: dir, env });

  const copy: SiteCopy = {
    dir,
    run,
    install: (fixture) =>
      run('npm', ['install', '--save-exact', ...INSTALL_FLAGS, `${ENGINE}@${fixture.version}`, `${DEV}@${fixture.version}`]),
    async restore() {
      await must('git', ['checkout', '--', 'package.json', 'package-lock.json']);
      await must('npm', ['install', ...INSTALL_FLAGS]);
    },
    async discard() {
      await must('git', ['reset', '--quiet', '--hard']);
      await must('git', ['clean', '--quiet', '--force', '-d']);
    },
    async installedVersion(name) {
      const manifest = JSON.parse(await readFile(join(dir, 'node_modules', name, 'package.json'), 'utf8'));
      return manifest.version as string;
    },
    status: () => must('git', ['status', '--porcelain']),
    remove: () => rm(dir, { recursive: true, force: true }),
  };

  try {
    const manifestPath = join(dir, 'package.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    manifest.dependencies[ENGINE] = base.version;
    manifest.devDependencies[DEV] = base.version;
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    await must('npm', ['install', ...INSTALL_FLAGS]);
    await must('git', ['init', '--quiet', '--initial-branch=main']);
    await must('git', ['add', '--all']);
    await must('git', ['commit', '--quiet', '--no-gpg-sign', '--message', 'The site copy, installed']);
  } catch (error) {
    await copy.remove();
    throw error;
  }
  return copy;
}
