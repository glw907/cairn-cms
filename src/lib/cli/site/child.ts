// cairn-cms: the one place the library starts a process. Every command that runs another program
// calls `runChild`, `runNpm` for npm, or `startProgram` for one that outlives it, so what a child may do is
// decided in one file. It runs the
// program directly, never through a shell, so no argument is read as shell syntax. A child gets this
// process's environment without the names in `WITHHELD`, because npm runs code from a site's dependencies.
// Nor does it get a name that starts with `GIT_`: those can point git at another repository, turn off its
// certificate check, or run a program of their choosing.
import { spawn } from 'node:child_process';
import { basename, dirname, join } from 'node:path';

/**
 * The variables no child inherits. The first group is the API tokens, keys, and account emails that cairn,
 * `cf`, `wrangler`, and `gh` commonly read. The second is the names that aim `cf` elsewhere: at another host,
 * which would then receive the owner's session, or at another sign-in app, profile, account, or zone. It ends
 * with the credentials `cf` sends to a host behind Cloudflare Access. Any other name still reaches every child,
 * except one that starts with `GIT_`.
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
  'CLOUDFLARE_AUTH_USE_KEYRING',
  'CLOUDFLARE_AUTH_PROFILE',
  'CLOUDFLARE_API_BASE_URL',
  'CF_API_BASE_URL',
  'CLOUDFLARE_API_HEADERS',
  'CLOUDFLARE_ACCOUNT_ID',
  'CF_ACCOUNT_ID',
  'CLOUDFLARE_ZONE_ID',
  'WRANGLER_API_ENVIRONMENT',
  'WRANGLER_AUTH_DOMAIN',
  'WRANGLER_AUTH_URL',
  'WRANGLER_TOKEN_URL',
  'WRANGLER_REVOKE_URL',
  'CLOUDFLARE_CLIENT_ID',
  'CLOUDFLARE_COMPLIANCE_REGION',
  'CLOUDFLARE_ACCESS_CLIENT_ID',
  'CLOUDFLARE_ACCESS_CLIENT_SECRET',
  'WRANGLER_CF_AUTHORIZATION_TOKEN',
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
   * Variables added to the child's environment. They're applied after the withheld names are taken out,
   * so a caller can hand one child a token by name.
   */
  readonly env?: Readonly<Record<string, string>>;
  /**
   * Ends the child when it aborts. The call rejects with an `AbortError` at once, while the child may still be
   * finishing, so what it was making can exist.
   */
  readonly signal?: AbortSignal;
  /** Called with each chunk the child prints, as it arrives. A chunk can end partway through a line. */
  readonly onOutput?: (chunk: string, stream: 'stdout' | 'stderr') => void;
}

/** This process's environment without the {@link WITHHELD} and `GIT_` names, and with the caller's additions. */
function buildChildEnv(additions: Readonly<Record<string, string>>): NodeJS.ProcessEnv {
  // Windows reads `Path` and `PATH` as one variable, so an addition also replaces any other spelling.
  const fold = (name: string): string => (process.platform === 'win32' ? name.toUpperCase() : name);
  const replaced = new Set([...WITHHELD, ...Object.keys(additions)].map(fold));
  const inherited = Object.entries(process.env).filter(([name]) => !replaced.has(fold(name)) && !fold(name).startsWith('GIT_'));
  return { ...Object.fromEntries(inherited), ...additions };
}

/**
 * Runs a program to its end and collects what it printed. A non-zero exit is a result, not a throw.
 * @param command - the program, found on `PATH`
 * @param args - its arguments
 * @param options - where it runs, what it reads, and what its environment adds
 * @returns the exit code and both streams
 * @throws Node's spawn error when the program can't be started, and an `AbortError` when `signal` aborts
 */
export function runChild(command: string, args: readonly string[], options: ChildOptions): Promise<ChildResult> {
  return new Promise((resolve, reject) => {
    const { cwd, signal, onOutput } = options;
    const child = spawn(command, args, { cwd, signal, env: buildChildEnv(options.env ?? {}) });
    const printed = { stdout: '', stderr: '' };
    for (const stream of ['stdout', 'stderr'] as const) {
      child[stream].setEncoding('utf8').on('data', (chunk: string) => {
        printed[stream] += chunk;
        onOutput?.(chunk, stream);
      });
    }
    // A program that exits without reading its input closes the pipe; its exit code says why.
    child.stdin.on('error', () => {});
    child.stdin.end(options.input ?? '');
    child.on('error', reject);
    child.on('close', (code) => resolve({ code: code ?? 128, ...printed }));
  });
}

/** What `startProgram` needs besides the command. */
export interface StartOptions {
  /** The folder the program runs in. */
  readonly cwd: string;
  /** Called when the program can't start or exits with an error. */
  onFail(): void;
}

/**
 * Starts a program that goes on without this process, such as a browser, and reads nothing it prints.
 * @param command - the program, found on `PATH`
 * @param args - its arguments
 * @param options - where it runs, and who hears of a failure
 */
export function startProgram(command: string, args: readonly string[], options: StartOptions): void {
  const { cwd, onFail } = options;
  const child = spawn(command, args, { cwd, env: buildChildEnv({}), detached: true, stdio: 'ignore' });
  child.on('error', onFail);
  // Windows Explorer exits with 1 even after it opened the file.
  child.on('exit', (code) => code !== 0 && process.platform !== 'win32' && onFail());
  child.unref();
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
