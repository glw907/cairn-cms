// cairn-cms: setup's one HTTP client. Setup holds credentials for several hosts, so a client is bound to
// one origin and a request can't leave it: a path that resolves to another origin is refused, and a
// redirect comes back as a status and is never followed. No error carries a raw one as its `cause`,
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
 *  the run's signal, and `setup.step-failed` when the path leads to another origin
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
  return reason.message || (reason as NodeJS.ErrnoException).code || reason.name;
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
    const url = URL.canParse(path, home) ? new URL(path, home) : undefined;
    if (url?.origin !== home.origin) {
      throw new CairnError('setup.step-failed', {
        message: scrub(`Setup stopped a request to ${url?.origin ?? "an address it can't read"}. The request may only go to ${home.origin}`),
      });
    }
    const limit = AbortSignal.timeout(LIMIT_MS);
    try {
      const response = await fetch(url, {
        method,
        headers: { ...(body !== undefined && { 'content-type': 'application/json' }), ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: 'manual',
        signal: signal ? AbortSignal.any([limit, signal]) : limit,
      });
      return { status: response.status, json: parseBody(await response.text()) };
    } catch (err) {
      throw new CairnError('setup.provider-unreachable', {
        message: scrub(`Setup got no answer from ${home.host} (${describeFailure(err)})`),
      });
    }
  };
}
