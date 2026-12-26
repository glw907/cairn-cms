// cairn-cms: the one place the library starts a process. Every command that runs another program
// calls `runChild`, or `runNpm` for npm, so what a child may do is decided in one file. It runs the
// program directly, never through a shell, so no argument is read as shell syntax. A child gets this
// process's environment without the deploy tokens, because npm runs code from a site's dependencies.
import { spawn } from 'node:child_process';
import { basename, dirname, join } from 'node:path';

/**
 * The variables no child inherits: the API tokens, keys, and account emails that cairn, `cf`,
 * `wrangler`, and `gh` commonly read. Any other name still reaches every child.
 */
const WITHHELD = [
  'CLOUDFLARE_API_TOKEN',
  'CLOUDFLARE_API_KEY',
  'CLOUDFLARE_EMAIL',
  'CF_API_TOKEN',
  'CF_API_KEY',
  'CF_EMAIL',
  'GITHUB_TOKEN',
  'GH_TOKEN',
  'GITHUB_APP_PRIVATE_KEY_B64',
  'CAIRN_CF_API_TOKEN',
  'CAIRN_CF_READ_TOKEN',
  'CAIRN_CF_SETUP_TOKEN',
  'CAIRN_GH_READ_TOKEN',
] as const;

/**
 * The flags every npm install cairn runs on a site takes: no package's install script runs, dev
 * packages are installed whatever `NODE_ENV` says, and npm skips its audit and funding reports. A
 * site cairn makes works without install scripts, and a new release of any dependency could bring a
 * hostile one.
 */
export const INSTALL_FLAGS = ['--ignore-scripts', '--include=dev', '--no-audit', '--no-fund'] as const;

/** What a finished process left behind. */
export interface ChildResult {
  /** The exit code; 128 for a process a signal stopped. */
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

/** Where a process runs, what it reads, and what its environment adds. */
export interface ChildOptions {
  /** The folder the process runs in. */
  readonly cwd: string;
  /** The text written to its standard input, which then closes. */
  readonly input?: string;
  /**
   * Variables added to the child's environment. They're applied after the tokens are taken out, so a
   * caller can hand one child a token by name.
   */
  readonly env?: Readonly<Record<string, string>>;
}

/** This process's environment without the {@link WITHHELD} names, and with the caller's additions. */
function buildChildEnv(additions: Readonly<Record<string, string>>): NodeJS.ProcessEnv {
  // Windows reads `Path` and `PATH` as one variable, so an addition also replaces any other spelling.
  const fold = (name: string): string => (process.platform === 'win32' ? name.toUpperCase() : name);
  const replaced = new Set([...WITHHELD, ...Object.keys(additions)].map(fold));
  const inherited = Object.entries(process.env).filter(([name]) => !replaced.has(fold(name)));
  return { ...Object.fromEntries(inherited), ...additions };
}

/**
 * Runs a program to its end and collects what it printed. A non-zero exit is a result, not a throw.
 * @param command - the program, found on `PATH`
 * @param args - its arguments
 * @param options - where it runs, what it reads, and what its environment adds
 * @returns the exit code and both streams
 * @throws Node's spawn error when the program can't be started
 */
export function runChild(command: string, args: readonly string[], options: ChildOptions): Promise<ChildResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: options.cwd, env: buildChildEnv(options.env ?? {}) });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => (stdout += chunk));
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => (stderr += chunk));
    // A program that exits without reading its input closes the pipe; its exit code says why.
    child.stdin.on('error', () => {});
    child.stdin.end(options.input ?? '');
    child.on('error', reject);
    child.on('close', (code) => resolve({ code: code ?? 128, stdout, stderr }));
  });
}

/**
 * Runs npm to its end, as {@link runChild} runs any program. On Windows npm is `npm.cmd`, which Node
 * can't start without a shell, so npm's own script runs under this process's Node instead.
 * @param args - npm's arguments
 * @param options - where it runs, what it reads, and what its environment adds
 * @returns the exit code and both streams; on Windows a missing npm is a non-zero exit from Node
 * @throws Node's spawn error when the program can't be started
 */
export function runNpm(args: readonly string[], options: ChildOptions): Promise<ChildResult> {
  if (process.platform !== 'win32') return runChild('npm', args, options);
  // Another package manager sets `npm_execpath` to its own script, so only npm's is taken from it.
  const launcher = process.env.npm_execpath;
  const script =
    launcher !== undefined && basename(launcher) === 'npm-cli.js'
      ? launcher
      : join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
  return runChild(process.execPath, [script, ...args], options);
}

/** What a child printed, for a message: both streams, stdout first. */
export function childOutput(result: ChildResult): string {
  return [result.stdout, result.stderr].map((text) => text.trim()).filter((text) => text !== '').join('\n');
}
