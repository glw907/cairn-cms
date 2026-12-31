// GET /healthz, a site-root route outside /admin. Signs a dummy JWT through the real App-signing
// path so a broken PKCS#1-to-PKCS#8 conversion is caught early. The payload is
// pass/fail, a coarse detail, and the public key's fingerprint only; it never carries the key or a
// token. With `?live=1` from a signed-in owner it also mints one installation token to prove GitHub
// accepts the key, bounded per isolate. Everyone else gets the plain answer, so an anonymous caller
// cannot spend the GitHub limits that publishing shares.
import { InstallationTokenError, installationToken, signingSelfTest } from '../github/signing.js';
import { isGithubApp } from '../github/backend.js';
import type { AppCredentials } from '../github/types.js';
import { log } from '../log/emit.js';
import type { GithubTokenCheckReason } from '../log/events.js';
import type { CairnRuntime } from '../site/types.js';
import type { CairnEvent } from './types.js';
import { env, waitUntil } from './workers-env.js';

/**
 * The `/healthz` payload.
 * @public
 */
export interface HealthData {
  /** The signing check's result, and the live token check's when the request asked for one. */
  ok: boolean;
  checks: {
    /**
     * The offline signing self-test, with the public key's `SHA256:` fingerprint when it passes
     * (the fingerprint GitHub shows in the App's settings, omitted when it cannot be computed). A
     * failure's `detail` is one of three fixed strings, never the raw crypto error:
     * `GITHUB_APP_PRIVATE_KEY_B64 is not configured`, `key import or sign failed`, or
     * `malformed JWT`. A backend that is not a GitHub App reports `{ ok: true, detail: 'not-applicable' }`.
     */
    githubAppSigning: { ok: boolean; detail?: string; fingerprint?: string };
    /**
     * The live installation-token mint, present only on an owner's `?live=1` request that had a
     * GitHub App and a key to mint with. A failure's `detail` is `key_refused`,
     * `installation_not_found`, `installation_suspended`, `token_request_refused` (GitHub refused
     * the request, a 422), or `unreachable`.
     */
    githubAppToken?: { ok: boolean; detail?: string };
  };
}

/** One live token check's outcome; `detail` names the failure class and is absent on success. */
type TokenCheck = { ok: boolean; detail?: GithubTokenCheckReason };

/** A timer a live check races its mint against. `clear` releases it once the race is decided. */
interface CheckTimer {
  readonly fired: Promise<void>;
  clear(): void;
}

/** The time source a live check reads: the current time in milliseconds, and a one-shot timer. */
export interface CheckClock {
  now(): number;
  timer(ms: number): CheckTimer;
}

const realClock: CheckClock = {
  now: () => Date.now(),
  timer(ms) {
    let id: ReturnType<typeof setTimeout> | undefined;
    const fired = new Promise<void>((resolve) => {
      id = setTimeout(resolve, ms);
    });
    return { fired, clear: () => clearTimeout(id) };
  },
};

/** How long a settled verdict answers every later live call in the isolate. */
const VERDICT_TTL_MS = 60_000;

/** The mint's abort deadline, and the age at which an in-flight slot is dead. */
const MINT_TIMEOUT_MS = 5_000;

/**
 * How long past the mint's deadline each caller waits. A mint that lands at its deadline, or
 * aborts there and classifies itself, answers the caller rather than losing a tie to a guess.
 */
const CALLER_GRACE_MS = 500;

const UNREACHABLE: TokenCheck = { ok: false, detail: 'unreachable' };

/** Map a failed mint onto its class. Total: anything that is not a 401, 403, 404, or 422 is unreachable. */
function classifyMintFailure(error: unknown): GithubTokenCheckReason {
  if (error instanceof InstallationTokenError) {
    if (error.status === 401) return 'key_refused';
    if (error.status === 404) return 'installation_not_found';
    if (error.status === 403) return 'installation_suspended';
    if (error.status === 422) return 'token_request_refused';
  }
  return 'unreachable';
}

/**
 * Mint one installation token straight from the key, never through the shared token cache, and
 * discard it: the check needs only whether GitHub issued one.
 */
async function mintOnce(creds: AppCredentials): Promise<TokenCheck> {
  try {
    await installationToken(creds, AbortSignal.timeout(MINT_TIMEOUT_MS));
    return { ok: true };
  } catch (error) {
    const reason = classifyMintFailure(error);
    log.warn('github.unreachable', { scope: 'health', reason });
    return { ok: false, detail: reason };
  }
}

interface InstallationState {
  /** The settled verdict, when it settled, and when the mint that produced it started. */
  verdict?: { result: TokenCheck; at: number; startedAt: number };
  slot?: { promise: Promise<TokenCheck>; startedAt: number };
}

/**
 * Build the per-isolate live token check. Parallel callers share one in-flight mint, and a settled
 * mint's verdict answers every caller for the next minute, so the route mints at most once per
 * isolate per minute however often it is asked.
 *
 * Sharing an in-flight promise is safe here only because no caller waits on it unbounded. Under
 * workerd a request's subrequests are canceled once its response completes, which can leave the
 * shared mint's promise never settling. Each caller therefore races it against a timer created in
 * its request and reads `unreachable` when the timer wins; a slot at or past the timeout counts
 * as empty, so the next caller starts a fresh mint; and only the mint's settlement writes the
 * verdict or clears the slot, so a caller giving up never caches a guess. A mint that settles after
 * a newer one replaced it writes nothing, so a late refusal never overwrites a fresher verdict. Each
 * caller's timer runs a short grace past the mint's deadline, so the mint's classification wins
 * when it lands at that deadline. The starter hands the mint to `keepAlive` so a settled verdict
 * outlives the starter's response.
 */
export function createLiveTokenCheck(
  clock: CheckClock = realClock,
  keepAlive: (promise: Promise<unknown>) => void = waitUntil,
): (creds: AppCredentials) => Promise<TokenCheck> {
  const states = new Map<string, InstallationState>();
  return async function check(creds: AppCredentials): Promise<TokenCheck> {
    const key = `${creds.appId}/${creds.installationId}/${creds.repo}`;
    let state = states.get(key);
    if (!state) {
      state = {};
      states.set(key, state);
    }
    const now = clock.now();
    if (state.verdict && now - state.verdict.at < VERDICT_TTL_MS) return state.verdict.result;
    let slot = state.slot;
    if (!slot || now - slot.startedAt >= MINT_TIMEOUT_MS) {
      const owner = state;
      const started: NonNullable<InstallationState['slot']> = {
        promise: mintOnce(creds).then((result) => {
          const current = owner.slot === started;
          if (current || !owner.verdict || started.startedAt > owner.verdict.startedAt) {
            owner.verdict = { result, at: clock.now(), startedAt: started.startedAt };
          }
          if (current) owner.slot = undefined;
          return result;
        }),
        startedAt: now,
      };
      state.slot = started;
      keepAlive(started.promise);
      slot = started;
    }
    const timer = clock.timer(MINT_TIMEOUT_MS + CALLER_GRACE_MS);
    try {
      return await Promise.race([slot.promise, timer.fired.then(() => UNREACHABLE)]);
    } finally {
      timer.clear();
    }
  };
}

const liveTokenCheck = createLiveTokenCheck();

/** The last signing self-test this isolate ran, keyed on the App id and key it tested. */
let signingMemo: { appId: string; key: string; result: ReturnType<typeof signingSelfTest> } | undefined;

/**
 * The signing self-test, memoized per isolate on the App id and key string. The test is a pure
 * function of those two inputs, so a repeat anonymous `/healthz` does no RSA work after the first
 * call; a rotated key or App id runs the test afresh.
 */
function memoizedSigningSelfTest(appId: string, key: string): ReturnType<typeof signingSelfTest> {
  if (signingMemo?.appId !== appId || signingMemo.key !== key) {
    signingMemo = { appId, key, result: signingSelfTest(appId, key) };
  }
  return signingMemo.result;
}

/**
 * Run the signing self-test against the configured App id and the Worker's key secret. The self-test
 * is GitHub-specific, so it narrows the provider on `kind === 'github-app'` for the App id; a
 * non-GitHub backend reports the check as `not-applicable` and passing.
 *
 * A `?live=1` request from a signed-in owner also mints one installation token from the key and
 * reports whether GitHub issued it, so `ok` proves GitHub accepts the key rather than only that the
 * key signs. The mint runs only when there is a GitHub App, a key, and a passing signing check to
 * mint with; otherwise the payload leaves `githubAppToken` out, since a missing or unusable key is
 * the signing check's finding and not GitHub's. The plain call makes no network call.
 *
 * An owner is a `locals.cairnEditor` with the `owner` capability. Anyone else who sends `?live=1`
 * gets the plain call's answer, even while an owner's verdict is still held. `createAuthGuard` sets
 * that field at `/healthz` alone, so a route mounted at another address outside `/admin` gives
 * everyone the plain answer.
 *
 * A throw from the check itself logs `health.failed` with the error's message and rethrows, so the
 * anonymous route can answer its fixed 503 detail while the operator still sees what broke.
 *
 * The live mint skips the publishing path's token cache, logs a failure as `github.unreachable`
 * with `scope: 'health'`, and is bounded per isolate: parallel requests share one mint, whose
 * verdict answers every live request for the next 60 seconds, and each caller waits at most
 * 5.5 seconds (the mint's 5-second abort plus a 500 ms grace) before reading `unreachable`. The
 * bound is per isolate, not per site, and GitHub's secondary rate limits are shared with
 * publishing. Mount the route outside `/admin`, so the guard does not gate it.
 * @scaffold
 */
export async function loadHealth(event: CairnEvent, { runtime }: { runtime: CairnRuntime }): Promise<HealthData> {
  try {
    return await runHealthChecks(event, runtime);
  } catch (err) {
    log.error('health.failed', { error: err instanceof Error ? err.message : String(err) });
    throw err;
  }
}

/** The body of {@link loadHealth}: the signing check, then the live token check when asked for. */
async function runHealthChecks(event: CairnEvent, runtime: CairnRuntime): Promise<HealthData> {
  const key = env.GITHUB_APP_PRIVATE_KEY_B64;
  const provider = runtime.backend;
  let githubAppSigning: HealthData['checks']['githubAppSigning'];
  if (!isGithubApp(provider)) githubAppSigning = { ok: true, detail: 'not-applicable' };
  else if (!key) githubAppSigning = { ok: false, detail: 'GITHUB_APP_PRIVATE_KEY_B64 is not configured' };
  else githubAppSigning = { ...(await memoizedSigningSelfTest(provider.appId, key)) };
  const checks: HealthData['checks'] = { githubAppSigning };
  const ownerAsked =
    event.url.searchParams.get('live') === '1' && event.locals.cairnEditor?.capability === 'owner';
  if (ownerAsked && isGithubApp(provider) && key && githubAppSigning.ok) {
    checks.githubAppToken = await liveTokenCheck({
      appId: provider.appId,
      installationId: provider.installationId,
      repo: provider.repo,
      privateKeyB64: key,
    });
  }
  return { ok: githubAppSigning.ok && (checks.githubAppToken?.ok ?? true), checks };
}
