// cairn-cms: the one module that starts `cf`, Cloudflare's command-line tool, which holds the owner's
// Cloudflare session. It decides which copy runs, which credential it gets, and what a failure becomes.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import { CairnError } from '../../../diagnostics/error.js';
import { childOutput, runChild, type ChildResult } from '../../site/child.js';

/** The `cf` profile that holds setup's sign-in, apart from any sign-in the owner already has. */
export const PROFILE = 'cairn-setup';

/** The `cf auth` commands that refuse the `--profile` flag: two take a profile's name instead, and one lists them all. */
const REFUSES_PROFILE_FLAG = ['create', 'delete', 'list'];

/**
 * How `cf` words a request that got no answer. "Request timed out" is spelled out, since a sign-in the owner
 * never finished also times out, and that one did reach Cloudflare. `cf` words a refresh it couldn't send and one
 * Cloudflare turned down the same way. Both count here, since running setup again signs the owner in if need be.
 */
const NETWORK_FAILURE =
  /fetch failed|request timed out|could not refresh your stored oauth token|cloudflare auth server|socket hang up|\b(?:ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ENETDOWN|ENETUNREACH|EHOSTDOWN|EHOSTUNREACH|ETIMEDOUT|UND_ERR_\w+)\b/i;

/** How `cf` words a keychain failure. The bare words won't do, since a site or a folder can have one in its name. */
const KEYRING = /CLOUDFLARE_AUTH_USE_KEYRING is set|the keyring backend|`@napi-rs\/keyring`|via secret-tool \(exit|macOS Keychain \(exit/;

/** The advice `cf` ends a keychain error with, to keep the sign-in in a plain file. Setup never does. */
const PLAIN_FILE_ADVICE = /\n+Or disable keyring storage:.*/;

/** Where the credential comes from: the signed-in profile, or a token the owner supplied. */
export type CredentialSource = { readonly kind: 'profile' } | { readonly kind: 'token'; readonly token: string };

/** What a runner is made from. */
export interface CfRunnerOptions {
  readonly source: CredentialSource;
  /**
   * Removes every secret from a text. Every line of output and every error message goes through it. It has to
   * know a supplied token already, since the runner doesn't name one to it.
   */
  readonly scrub: (text: string) => string;
  /** The script to run in place of the engine's own `cf`. Only a test gives one. */
  readonly binary?: string;
  /** The Cloudflare account the owner chose. Without one, `cf` finds the account itself. */
  readonly accountId?: string;
}

/** Where one command runs, and what can stop it. */
export interface CfCallOptions {
  readonly cwd: string;
  /** Ends the command, which then rejects with an `AbortError`. */
  readonly signal?: AbortSignal;
}

/** What a command run for its output also takes. */
export interface CfRunOptions extends CfCallOptions {
  /** Called with each whole line `cf` prints to either stream, scrubbed, as it arrives. */
  readonly onOutput?: (line: string) => void;
}

/** How `cf` classed a failure. A `setup.provider-refused` has it as its `cause` when `cf` gave a reason. */
export interface CfFailure {
  /** `api` is an answer from Cloudflare, and `command` is `cf`'s own refusal. */
  readonly kind: unknown;
  /** Cloudflare's HTTP status, on an `api` failure. */
  readonly status?: unknown;
}

/** Reads how `cf` classed a refused command, or nothing for any other failure. */
export const readFailure = (err: unknown): Partial<CfFailure> =>
  err instanceof CairnError && err.conditionId === 'setup.provider-refused' ? ((err.cause ?? {}) as CfFailure) : {};

/** Runs `cf` commands with one credential. */
export interface CfRunner {
  /** Which kind of credential the commands get. */
  readonly source: CredentialSource['kind'];
  /**
   * Runs a command to its end.
   * @returns what it printed to stdout, scrubbed
   * @throws CairnError `setup.provider-unreachable` when `cf` got no answer from the network, and
   *   `setup.provider-refused` for any other failure
   */
  run(args: readonly string[], options: CfRunOptions): Promise<string>;
  /**
   * Runs a command that prints JSON. The caller adds `--json` for a command that needs the flag, since
   * `cf` refuses it on the commands that always print JSON.
   * @returns the parsed reply, once `isExpected` accepts it. It isn't scrubbed, since scrubbing could change a
   *   value, so a caller names any secret in it to the scrubber before anything prints it.
   * @throws CairnError as `run` does, and `setup.provider-refused` when the reply isn't JSON of that shape
   */
  runJson<T>(
    args: readonly string[],
    options: CfCallOptions & { readonly isExpected: (value: unknown) => value is T },
  ): Promise<T>;
}

/** Chooses the token in `CAIRN_CF_SETUP_TOKEN` when the environment holds one, and the profile otherwise. */
export function credentialSource(env: NodeJS.ProcessEnv): CredentialSource {
  const token = env.CAIRN_CF_SETUP_TOKEN;
  return token ? { kind: 'token', token } : { kind: 'profile' };
}

/** Finds the script of the `cf` the engine depends on, wherever npm put it. */
async function findCf(): Promise<string> {
  const manifest = import.meta.resolve('cf/package.json');
  const { bin } = JSON.parse(await readFile(new URL(manifest), 'utf8'));
  return fileURLToPath(new URL(bin.cf, manifest));
}

/** What the runner adds to the environment `cf` inherits, which holds no token and no account. */
function cfEnv({ source, accountId = '' }: CfRunnerOptions): Record<string, string> {
  return {
    // `cf` fills a missing token or account from a `.env` file in its folder, even over a profile. It
    // leaves a name alone that is set and empty, and then acts as if there were none.
    CLOUDFLARE_API_TOKEN: source.kind === 'token' ? source.token : '',
    CLOUDFLARE_ACCOUNT_ID: accountId,
    ...(source.kind === 'profile' && { CLOUDFLARE_AUTH_USE_KEYRING: 'true' }),
    // Marks the process as already handed over. Otherwise `cf` starts the copy installed in its folder.
    CF_DELEGATION: '1',
    // The folder's `.env` file can fill these too, and an empty environment name is an error to `cf`.
    CLOUDFLARE_ZONE_ID: '',
    WRANGLER_API_ENVIRONMENT: 'production',
    // Workers Builds sets these. The first sends a deploy, and the App's key with it, to the Worker it names. The
    // next two stop a deploy whose Worker has another tag, and the last makes a build that `cf` won't deploy.
    CLOUDFLARE_CI_OVERRIDE_WORKER_NAME: '',
    CLOUDFLARE_CI_MATCH_WORKER_TAG: '',
    WRANGLER_CI_MATCH_TAG: '',
    CLOUDFLARE_PREVIEW_BUILD: '',
    // An end-to-end build keeps the development backend, which a deployed site must not have.
    VITE_CAIRN_E2E: '',
    // A shell can turn certificate checks off, and anyone on the network could then read the credential.
    NODE_TLS_REJECT_UNAUTHORIZED: '1',
    // With any value here, `cf` prints the replies it gets while it signs in.
    DEBUG: '',
    CF_SEND_TELEMETRY: 'false',
    DO_NOT_TRACK: '1',
  };
}

/** Calls `onLine` with each whole line of a stream that arrives in pieces, and at `end` with the last one. */
function createLineReader(onLine: (line: string) => void): { push(chunk: string): void; end(): void } {
  let rest = '';
  return {
    push(chunk) {
      const lines = (rest + chunk).split('\n');
      rest = lines.pop() ?? '';
      lines.forEach(onLine);
    },
    end() {
      if (rest !== '') onLine(rest);
    },
  };
}

/** Reads the last `{"error": …}` line in what a failed command printed to stderr. */
function readErrorLine(stderr: string): { kind?: unknown; status?: unknown; message: string } | undefined {
  for (const line of stderr.split('\n').reverse()) {
    if (!line.startsWith('{"error":')) continue;
    try {
      const { error } = JSON.parse(line);
      if (typeof error?.message !== 'string') continue;
      return { ...error, message: error.message.replace(PLAIN_FILE_ADVICE, '') };
    } catch {
      // A line that doesn't parse is no reply, so the search goes on.
    }
  }
  return undefined;
}

/** The command as a message names it: the words before any flag, since a flag's value can be private. */
function commandName(args: readonly string[]): string {
  const flag = args.findIndex((arg) => arg.startsWith('-'));
  return ['cf', ...(flag === -1 ? args : args.slice(0, flag))].join(' ');
}

/** Makes a runner that starts the engine's own `cf` with one credential. */
export function createCfRunner(options: CfRunnerOptions): CfRunner {
  const { source, binary } = options;
  // Control sequences go first: one inside a secret would hide it, and a reply can carry one that drives the terminal.
  // The second pass takes the bare control characters, since a nested sequence leaves a working one behind.
  const scrub = (text: string): string =>
    options.scrub(stripVTControlCharacters(text).replace(/[^\P{Cc}\n\t]/gu, ''));

  const refused = (args: readonly string[], why: string, cause?: CfFailure): CairnError =>
    new CairnError('setup.provider-refused', { message: scrub(`\`${commandName(args)}\` ${why}`), cause });

  /**
   * Runs a command to its end and returns stdout as `cf` printed it. A failure's message leaves stdout out when
   * `isReply` is set, since a reply can hold a secret no one has named yet.
   */
  const start = async (args: readonly string[], call: CfRunOptions, isReply = false): Promise<string> => {
    const { cwd, signal, onOutput } = call;
    const takesProfile = source.kind === 'profile' && !(args[0] === 'auth' && REFUSES_PROFILE_FLAG.includes(args[1]));
    const profile = takesProfile ? ['--profile', PROFILE] : [];
    // A secret can arrive split between two chunks, so only whole lines are scrubbed and handed on.
    const print = (line: string): void => onOutput?.(scrub(line));
    const readers = { stdout: createLineReader(print), stderr: createLineReader(print) };
    let result: ChildResult;
    try {
      result = await runChild(process.execPath, [binary ?? (await findCf()), ...args, ...profile], {
        cwd,
        signal,
        env: cfEnv(options),
        onOutput: (chunk, stream) => readers[stream].push(chunk),
      });
    } catch (err) {
      if (signal?.aborted) throw err;
      throw refused(args, `didn't start: ${err instanceof Error ? err.message : String(err)}`);
    }
    readers.stdout.end();
    readers.stderr.end();
    if (result.code === 0) return result.stdout;

    const error = readErrorLine(result.stderr);
    // An `api` error quotes Cloudflare, so a keychain it names isn't the owner's.
    if (error && source.kind === 'profile' && error.kind !== 'api' && KEYRING.test(error.message)) {
      const message = scrub(`\`${commandName(args)}\` failed: ${error.message}`);
      throw new CairnError('setup.no-keyring', { message });
    }
    // Only `cf`'s own error counts here. A build's log can mention a network failure of the site's, and an `api`
    // error is an answer from Cloudflare, whatever it quotes.
    if (error && (error.kind === 'transport' || (error.kind !== 'api' && NETWORK_FAILURE.test(error.message)))) {
      throw new CairnError('setup.provider-unreachable', {
        message: scrub(`\`${commandName(args)}\` couldn't reach Cloudflare: ${error.message}`),
      });
    }
    // An `exit` error says only that a program `cf` ran failed, so the reason is in what that program printed.
    const stderr = result.stderr.replace(/^\{"error":.*$/gm, '');
    const printed = childOutput({ ...result, stderr, ...(isReply && { stdout: '' }) });
    const why = error && error.kind !== 'exit' ? error.message : printed;
    if (why === '') throw refused(args, `stopped with exit code ${result.code} and gave no reason`);
    // The cause leaves out `cf`'s message, which isn't scrubbed.
    const failure = error && { kind: error.kind, status: error.status };
    throw refused(args, `failed:${why.includes('\n') ? '\n' : ' '}${why}`, failure);
  };

  return {
    source: source.kind,
    run: async (args, call) => scrub(await start(args, call)),
    async runJson(args, { isExpected, cwd, signal }) {
      // Only these two go on. The type also lets in options with an `onOutput`, which would get a secret in the reply.
      const stdout = await start(args, { cwd, signal }, true);
      let reply: unknown;
      try {
        reply = JSON.parse(stdout);
      } catch {
        reply = undefined;
      }
      if (isExpected(reply)) return reply;
      throw refused(args, 'gave no reply setup can read');
    },
  };
}
