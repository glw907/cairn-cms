// cairn-cms: the built engine and dev package, packed once per test file for the site copies.
// Every child process here is started asynchronously: the test registry answers npm from this same
// process, so a blocking spawn would leave npm waiting on a server that can never reply.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parsePackManifest } from './_pack-manifest.js';

/** What a finished child process left behind. */
export interface RunResult {
  /** The exit code, or null when a signal ended the process. */
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

/** Where a child process runs and what it sees. */
export interface RunOptions {
  readonly cwd: string;
  readonly env?: NodeJS.ProcessEnv;
  /** Text written to the child's standard input, which is closed afterwards. */
  readonly input?: string;
}

/**
 * Runs a command to its end without blocking the event loop, and never throws on a non-zero exit:
 * the caller reads the code, so a failing step can print its own output.
 */
export function runCommand(command: string, args: readonly string[], options: RunOptions): Promise<RunResult> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, { cwd: options.cwd, env: options.env ?? process.env, stdio: 'pipe' });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => (stdout += chunk));
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => (stderr += chunk));
    child.on('error', reject);
    child.on('close', (code) => resolvePromise({ code, stdout, stderr }));
    child.stdin.end(options.input ?? '');
  });
}

/** Runs a command and throws with its output when it exits non-zero. */
export async function runOrThrow(command: string, args: readonly string[], options: RunOptions): Promise<string> {
  const result = await runCommand(command, args, options);
  if (result.code !== 0) {
    throw new Error(
      `${command} ${args.join(' ')} exited ${result.code} in ${options.cwd}\n${result.stdout}\n${result.stderr}`,
    );
  }
  return result.stdout;
}

/** The root every harness folder sits under: `TMPDIR` when set, otherwise the system default. */
export function harnessRoot(): string {
  return tmpdir();
}

/**
 * Removes the compile cache the npm that started this run wrote under a caller-set `TMPDIR`. npm
 * turns on Node's compile cache as it starts, before any test runs, and that folder would be the one
 * thing a run leaves in `TMPDIR`. It holds only compiled code Node rebuilds on a miss. With no
 * `TMPDIR` the root is the system's shared temporary folder, and the cache there is left alone.
 */
export async function removeRunCompileCache(): Promise<void> {
  if (!process.env.TMPDIR) return;
  await rm(join(harnessRoot(), 'node-compile-cache'), { recursive: true, force: true });
}

/** One packed package: its tarball and the `package.json` inside it. */
export interface PackedPackage {
  readonly tarball: string;
  readonly manifest: Readonly<Record<string, unknown>> & { readonly name: string; readonly version: string };
}

/** The engine and dev package packed from the working tree's build. */
export interface SitePack {
  /** The folder holding the tarballs and every fixture made from them. */
  readonly dir: string;
  /** The npm cache every pack of this pack's fixtures writes to, as {@link npmPack} explains. */
  readonly cache: string;
  readonly engine: PackedPackage;
  readonly dev: PackedPackage;
  /** Removes the folder and everything in it. */
  remove(): Promise<void>;
}

/**
 * Packs the package in `cwd` into `dest` and returns the tarball's path. npm stores what it packs
 * in its cache, so every pack writes to `cache`, a folder the harness owns, never the shared one:
 * a fixture packed into the shared cache would install without a request to the registry.
 */
export async function npmPack(cwd: string, dest: string, cache: string): Promise<string> {
  const stdout = await runOrThrow(
    'npm',
    ['pack', '--ignore-scripts', '--json', '--cache', cache, '--pack-destination', dest],
    { cwd },
  );
  const [entry] = parsePackManifest(stdout) as [{ filename: string }];
  return join(dest, entry.filename);
}

/** The two package folders, engine first, relative to the repository root. */
const PACKAGE_DIRS = ['.', 'packages/cairn-cms-dev'] as const;

/**
 * Packs the engine and the dev package from their built `dist` folders into a new folder under
 * {@link harnessRoot}. The caller builds first: `npm run package` writes both `dist` folders.
 */
export async function packSite(repoRoot: string): Promise<SitePack> {
  const dir = await mkdtemp(join(harnessRoot(), 'cairn-site-pack-'));
  const cache = join(dir, 'npm-cache');
  try {
    const [engine, dev] = await Promise.all(
      PACKAGE_DIRS.map(async (packageDir): Promise<PackedPackage> => {
        const cwd = join(repoRoot, packageDir);
        const tarball = await npmPack(cwd, dir, cache);
        const manifest = JSON.parse(await readFile(join(cwd, 'package.json'), 'utf8')) as PackedPackage['manifest'];
        return { tarball, manifest };
      }),
    );
    return { dir, cache, engine, dev, remove: () => rm(dir, { recursive: true, force: true }) };
  } catch (error) {
    await rm(dir, { recursive: true, force: true });
    throw error;
  }
}
