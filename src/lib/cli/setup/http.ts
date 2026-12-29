// cairn-cms: setup's one HTTP client. Setup holds credentials for several hosts, so a client is bound to
// one origin and a request can't leave it: a path that resolves to another origin is refused, and a
// redirect comes back as a status and is never followed. Nor does it send while the shell turns Node's
// certificate check off, since any host could then answer as the provider (record 0039). No error carries a raw one as its `cause`,
// because fetch quotes a bad header's value in its message and a stack print shows the cause.
import { CairnError } from '../../diagnostics/error.js';

/** How long a request may take, its body included. */
const LIMIT_MS = 15_000;

/** What a client is made with. */
export interface ClientOptions {
  /** Takes the run's secrets out of an error's message. */
  readonly scrub: (text: string) => string;
  /** The run's signal, which stops a request that is waiting. */
  readonly signal?: AbortSignal;
}

/** What a request sends besides its method and path. */
export interface RequestOptions {
  readonly headers?: Readonly<Record<string, string>>;
  /** A value to send as JSON. */
  readonly body?: unknown;
}

/** What a provider answered. */
export interface ProviderResponse {
  readonly status: number;
  /** The parsed body, or `undefined` when it isn't JSON. It's untrusted: check its shape before use. */
  readonly json: unknown;
}

/**
 * Sends one request to the client's origin. Every status is a result, not a throw.
 * @param method - the HTTP method
 * @param path - the path and query, from the origin's root
 * @param options - the headers and the body
 * @returns the status and the parsed body
 * @throws CairnError `setup.provider-unreachable` when no whole answer came within 15 seconds or before
 *  the run's signal, and `setup.step-failed` when the path leads to another origin or the shell has
 *  turned Node's certificate check off
 */
export type ProviderRequest = (method: string, path: string, options?: RequestOptions) => Promise<ProviderResponse>;

/** Parses a body, or returns `undefined` for one that isn't JSON, such as a proxy's error page. */
function parseBody(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Says why fetch failed. Its own message is often only "fetch failed", with the reason in its cause. */
function describeFailure(err: unknown): string {
  const reason = err instanceof Error && err.cause instanceof Error ? err.cause : err;
  if (!(reason instanceof Error)) return String(reason);
  // When a host has several addresses, the failure has a code and no message.
  return reason.message.trim() || (reason as NodeJS.ErrnoException).code || reason.name;
}

/**
 * Makes the client for one provider.
 * @param origin - the only origin the client calls, such as `https://api.github.com`
 * @param options - the scrubber's function and the run's signal
 */
export function createClient(origin: string, options: ClientOptions): ProviderRequest {
  const { scrub, signal } = options;
  const home = new URL(origin);
  return async (method, path, { headers, body } = {}) => {
    const url = URL.parse(path, home);
    if (url?.origin !== home.origin) {
      // The address stays out of the message: parsing lowercases a host, which hides a secret from `scrub`.
      throw new CairnError('setup.step-failed', {
        message: `This cairn release has a fault. Setup didn't send a request, because its address isn't on ${home.origin}`,
      });
    }
    if (home.protocol === 'https:' && process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') {
      throw new CairnError('setup.step-failed', {
        message: `Setup can't connect to ${home.host} safely. The environment variable NODE_TLS_REJECT_UNAUTHORIZED is set to 0, which turns off the check that the server is really ${home.host}. Remove the variable from your terminal session and from any profile that sets it`,
      });
    }
    const limit = AbortSignal.timeout(LIMIT_MS);
    try {
      const response = await fetch(url, {
        method,
        headers: { ...(body !== undefined && { 'content-type': 'application/json' }), ...headers },
        body: JSON.stringify(body),
        redirect: 'manual',
        signal: signal ? AbortSignal.any([limit, signal]) : limit,
      });
      return { status: response.status, json: parseBody(await response.text()) };
    } catch (err) {
      const why = limit.aborted ? 'it took longer than 15 seconds' : describeFailure(err);
      throw new CairnError('setup.provider-unreachable', {
        message: scrub(`Setup didn't get a full answer from ${home.host} (${why})`),
      });
    }
  };
}
