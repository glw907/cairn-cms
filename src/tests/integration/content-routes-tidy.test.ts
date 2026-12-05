// Task 11: the tidy Worker action, the first remote model call in the library and the highest blast
// radius on the server side (untrusted content, the API key). These tests drive tidyAction directly
// through createContentRoutesInternal against the workerd pool, with the Anthropic client INJECTED so no
// network call ever happens and no real key is needed. The injection seam is the `tidyClient` option:
// a factory the action calls with the resolved key, returning the narrow engine-owned TidyClient
// whose `tidy` method the test stubs. The default factory (unset here) builds the real SDK client.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createGithubApp } from '../../lib/index.js';
import { createContentRoutesInternal, type TidyClient } from '../../lib/sveltekit/content-routes.js';
import { isKeyKnownUnhealthy, markKeyUnhealthy, resetKeyHealthForTest } from '../../lib/sveltekit/tidy-key-health.js';
import { supportsEffort } from '../../lib/sveltekit/content-routes-tidy.js';
import { createContentRoutesContext } from '../../lib/sveltekit/content-routes-context.js';
import { log } from '../../lib/log/emit.js';
import type { CairnRuntime } from '../../lib/site/types.js';
import type { CairnEvent, CookieJar } from '../../lib/sveltekit/types.js';
import type { Editor } from '../../lib/auth/types.js';
import { withTestEnv } from '../helpers/with-test-env.js';

/**
 * Run a call that should hit the 30s tidy deadline, on a fake clock: wait until the hanging
 *  client has been called (so the deadline timer is armed), check the call is still pending a
 *  millisecond short of 30s, then advance onto the deadline.
 */
async function pastTidyDeadline<T>(run: () => Promise<T>, client: TidyClient['tidy']): Promise<T> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    let settled = false;
    const pending = run().finally(() => {
      settled = true;
    });
    // vi.waitFor would advance the fake clock on each check, so flush pending work at time zero.
    for (let i = 0; i < 1000 && !(vi.mocked(client).mock.calls.length > 0); i++) await vi.advanceTimersByTimeAsync(0);
    expect(vi.mocked(client).mock.calls.length > 0).toBe(true);
    await vi.advanceTimersByTimeAsync(29_999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    return await pending;
  } finally {
    vi.useRealTimers();
  }
}

afterEach(() => resetKeyHealthForTest());

const editor: Editor = { email: 'a@b.test', displayName: 'A Tester', role: 'owner', capability: 'owner' };
const CSRF = 'csrf-token-value-0123456789abcdef';

/** A minimal runtime with tidy enabled. Only the tidy config and backend the action reads are
 *  load-bearing; the rest satisfy the CairnRuntime contract. */
function runtime(overrides: Partial<CairnRuntime> = {}): CairnRuntime {
  return {
    siteName: 'Test Site',
    email: { from: 'noreply@test', replyTo: 'noreply@test' },
    concepts: [],
    backend: createGithubApp({ owner: 'o', repo: 'r', branch: 'main', appId: '1', installationId: '2' }),
    manifestPath: 'src/content/.cairn/manifest.json',
    mediaManifestPath: 'src/content/.cairn/media.json',
    media: { enabled: false },
    tidy: { enabled: true, model: 'claude-sonnet-5', conventions: {} },
    ...overrides,
  } as CairnRuntime;
}

/** A fake cookie jar returning the csrf cookie under the https `__Host-` name. */
function cookieJar(csrf: string | undefined): CookieJar {
  return {
    get: (name) => (name === '__Host-cairn_csrf' ? csrf : undefined),
    set: () => {},
    delete: () => {},
  };
}

interface TidyOpts {
  text?: string;
  scope?: string;
  csrf?: string | undefined;
  cookieCsrf?: string | undefined;
  hasEditor?: boolean;
  rawBody?: string;
  /** The route params; defaults to the edit view's `{ concept, id }`. */
  params?: Record<string, string>;
  /** The signed-in session; defaults to the owner. */
  who?: Editor;
}

/** Build the CairnEvent for a tidy POST: the JSON `{ text, scope }` rides the raw `text/plain` body,
 *  the CSRF token in the X-Cairn-CSRF header. */
function tidyEvent(opts: TidyOpts = {}): CairnEvent {
  const headers = new Headers();
  headers.set('content-type', 'text/plain');
  if ('csrf' in opts ? opts.csrf !== undefined : true) headers.set('x-cairn-csrf', opts.csrf ?? CSRF);
  const body = opts.rawBody ?? JSON.stringify({ text: opts.text ?? 'teh cat', scope: opts.scope ?? 'document' });
  const url = new URL('https://site.example/admin/posts/my-entry');
  return {
    url,
    params: opts.params ?? { concept: 'posts', id: 'my-entry' },
    route: { id: '/admin/[concept]/[id]' },
    request: new Request(url, { method: 'POST', body, headers }),
    locals: { cairnEditor: opts.hasEditor === false ? null : (opts.who ?? editor) },
    cookies: cookieJar(opts.cookieCsrf === undefined ? CSRF : opts.cookieCsrf),
    setHeaders: () => {},
  };
}

/** The Worker env every tidy request here runs under: the Anthropic key present. */
const WITH_KEY = { ANTHROPIC_API_KEY: 'sk-test-key' };

/** Run the tidy action on `event` with `bindings` layered over the Worker env. */
function runTidy(
  routes: ReturnType<typeof createContentRoutesInternal>,
  event: CairnEvent,
  bindings: Record<string, unknown> = WITH_KEY,
): ReturnType<ReturnType<typeof createContentRoutesInternal>['tidyAction']> {
  return withTestEnv(bindings, () => routes.tidyAction(event));
}

/** A fake TidyClient whose `tidy` method runs the supplied stub. The action calls the injected
 *  factory with the resolved key; the factory returns this, so `tidy()` never touches the network. */
function fakeAnthropic(tidy: TidyClient['tidy']): (opts: { apiKey: string }) => TidyClient {
  return () => ({ tidy });
}

/** A fake TidyClient that mirrors the real service's own rejection: an effort tier on a model
 *  without effort tiers is a 400 `invalid_request_error`, never silently accepted. Wired to
 *  `supportsEffort` (the same predicate the action itself must consult) so this proves the wiring,
 *  not just the predicate: an action that forgets to guard the call site sends `effort` for every
 *  model and this fake throws for `claude-haiku-4-5` exactly as the real API would. */
function strictAnthropic(create: (text: string) => string): (opts: { apiKey: string }) => TidyClient {
  return () => ({
    tidy: async (request) => {
      if (request.effort && !supportsEffort(request.model)) {
        throw Object.assign(new Error(`output_config.effort: is not supported for model '${request.model}'`), {
          status: 400,
        });
      }
      return cannedResult(create(request.text));
    },
  });
}

/** A canned successful tidy result: a corrected text, no refusal, and a token record. */
function cannedResult(corrected: string) {
  return { corrected, refused: false, tokens: { input: 12, output: 8 } };
}

/** Read a fail (fail returns { status, data }) or a success object off the action result. */
type TidyResult = { status?: number; data?: { error?: string } } & {
  corrected?: string;
  model?: string;
  tokens?: { input: number; output: number };
};

describe('tidy action: the remote model-call boundary (Task 11)', () => {
  it('returns { corrected, model, tokens } on a stubbed success and commits nothing', async () => {
    const tidy = vi.fn<TidyClient['tidy']>(async () => cannedResult('the cat'));
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidy) });
    const res = (await runTidy(routes, tidyEvent({ text: 'teh cat' }))) as TidyResult;

    expect(res.corrected).toBe('the cat');
    expect(res.model).toBe('claude-sonnet-5');
    expect(res.tokens).toEqual({ input: 12, output: 8 });
    expect(tidy).toHaveBeenCalledTimes(1);
    // The user text rides as the request's own text, never interpolated into the system prompt.
    const call = tidy.mock.calls[0]![0];
    expect(call.text).toBe('teh cat');
    expect(call.system).not.toContain('teh cat');
    // A short proofread runs at the low effort tier: no extended reasoning.
    expect(call.effort).toBe('low');
  });

  it('sends no effort tier to a model without effort tiers (claude-haiku-4-5) and still succeeds', async () => {
    const routes = createContentRoutesInternal({
      runtime: runtime({ tidy: { enabled: true, model: 'claude-haiku-4-5', conventions: {} } }),
      tidyClient: strictAnthropic(() => 'the cat'),
    });
    const res = (await runTidy(routes, tidyEvent({ text: 'teh cat' }))) as TidyResult;

    // The strict fake would throw a 400 here if the action sent an effort tier anyway, so a clean
    // result proves the call site is actually guarded, not just the predicate in isolation.
    expect(res.corrected).toBe('the cat');
    expect(res.status).toBeUndefined();
  });

  it('sends effort: "low" to a model with effort tiers (claude-sonnet-5)', async () => {
    const tidy = vi.fn<TidyClient['tidy']>(async () => cannedResult('the cat'));
    const routes = createContentRoutesInternal({
      runtime: runtime({ tidy: { enabled: true, model: 'claude-sonnet-5', conventions: {} } }),
      tidyClient: fakeAnthropic(tidy),
    });
    await runTidy(routes, tidyEvent({ text: 'teh cat' }));

    expect(tidy.mock.calls[0]![0].effort).toBe('low');
  });

  it('refuses fail(403) on a bad CSRF header, before the session read and any model call', async () => {
    const tidyFn = vi.fn(async () => cannedResult('x'));
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    const res = (await runTidy(routes, tidyEvent({ csrf: 'wrong' }))) as TidyResult;

    expect(res.status).toBe(403);
    expect(tidyFn).not.toHaveBeenCalled();
  });

  it('throws (loud jar) rather than fail(403) when an untyped caller passes no cookie jar at all (Task 6)', async () => {
    const tidyFn = vi.fn(async () => cannedResult('x'));
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    const event = tidyEvent() as unknown as { cookies: unknown };
    event.cookies = undefined;
    await expect(routes.tidyAction(event as never)).rejects.toThrow(/cookie jar/i); // idioms-allow: as-never  simulates an untyped caller passing no cookie jar
    expect(tidyFn).not.toHaveBeenCalled();
  });

  it('answers 404 when the route carries no concept param, for an editor the map denies, with no model call', async () => {
    const tidyFn = vi.fn(async () => cannedResult('x'));
    const denied: Editor = { email: 'w@b.test', displayName: 'W', role: 'webmaster', capability: 'editor' };
    const routes = createContentRoutesInternal({
      runtime: runtime({ roles: { owner: 'owner', webmaster: 'editor', publisher: 'editor' }, access: { media: ['publisher'] } }),
      tidyClient: fakeAnthropic(tidyFn),
    });
    await expect(runTidy(routes, tidyEvent({ params: {}, who: denied }))).rejects.toMatchObject({ status: 404 });
    expect(tidyFn).not.toHaveBeenCalled();
  });

  it('surfaces a missing session as the guard redirect (no model call)', async () => {
    const tidyFn = vi.fn(async () => cannedResult('x'));
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    // requireSession throws a redirect; the action does not catch it (the manual-redirect 303 the
    // client reads as status-0). Assert it throws and the model was never called.
    await expect(runTidy(routes, tidyEvent({ hasEditor: false }))).rejects.toMatchObject({ status: 303 });
    expect(tidyFn).not.toHaveBeenCalled();
  });

  it('refuses fail(503) when tidy is disabled, before any model call', async () => {
    const tidyFn = vi.fn(async () => cannedResult('x'));
    const routes = createContentRoutesInternal({ runtime: runtime({ tidy: { enabled: false } }), tidyClient: fakeAnthropic(tidyFn) });
    const res = (await runTidy(routes, tidyEvent())) as TidyResult;

    expect(res.status).toBe(503);
    expect(tidyFn).not.toHaveBeenCalled();
  });

  it('refuses fail(503) when the API key is missing, before any model call', async () => {
    const tidyFn = vi.fn(async () => cannedResult('x'));
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    const res = (await runTidy(routes, tidyEvent(), { ANTHROPIC_API_KEY: undefined })) as TidyResult;

    expect(res.status).toBe(503);
    expect(tidyFn).not.toHaveBeenCalled();
  });

  it('refuses fail(413) when the text is too large, before the model call', async () => {
    const tidyFn = vi.fn(async () => cannedResult('x'));
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    const huge = 'a '.repeat(20000); // well past the cap
    const res = (await runTidy(routes, tidyEvent({ text: huge }))) as TidyResult;

    expect(res.status).toBe(413);
    expect(tidyFn).not.toHaveBeenCalled();
  });

  it('maps a deadline overrun (the abort) to the retryable fail(502)', async () => {
    // The tidy() signature is tidy(request, options): the abort signal rides the SECOND argument,
    // never the request itself. Honor it the way the real SDK surfaces a request timeout: reject
    // with an AbortError when it fires. The action's own deadline is what aborts here.
    let sawSignal: AbortSignal | undefined;
    const tidyFn = vi.fn((_request: unknown, options?: { signal?: AbortSignal }) => {
      sawSignal = options?.signal;
      return new Promise((_resolve, reject) => {
        options?.signal?.addEventListener('abort', () => {
          const err = new Error('Request was aborted.');
          err.name = 'AbortError';
          reject(err);
        });
      });
    }) as unknown as TidyClient['tidy'];
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    // Fake the clock so the test does not wait the real 30s deadline.
    const res = (await pastTidyDeadline(() => runTidy(routes, tidyEvent()), tidyFn)) as TidyResult;

    // The action reached the call with a real signal in the options argument, and the deadline mapped
    // the abort to the retryable failure rather than hanging.
    expect(sawSignal).toBeInstanceOf(AbortSignal);
    expect(res.status).toBe(502);
  });

  it('maps a stubbed API error to fail(502)', async () => {
    const tidyFn = vi.fn(async () => {
      throw new Error('overloaded');
    }) as unknown as TidyClient['tidy'];
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    const res = (await runTidy(routes, tidyEvent())) as TidyResult;

    expect(res.status).toBe(502);
  });

  it('maps a model refusal to fail(422)', async () => {
    const tidyFn = vi.fn<TidyClient['tidy']>(async () => ({
      corrected: '',
      refused: true,
      tokens: { input: 5, output: 0 },
    }));
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    const res = (await runTidy(routes, tidyEvent())) as TidyResult;

    expect(res.status).toBe(422);
  });

  it('refuses fail(400) on a malformed body, before the model call', async () => {
    const tidyFn = vi.fn(async () => cannedResult('x'));
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    const res = (await runTidy(routes, tidyEvent({ rawBody: 'not json' }))) as TidyResult;

    expect(res.status).toBe(400);
    expect(tidyFn).not.toHaveBeenCalled();
  });
});

describe('tidy action: error voice (save-500-honest-errors, Task 4)', () => {
  it('maps a 401 to the calm non-retry fail(503) and logs reason auth', async () => {
    const tidyFn = vi.fn(async () => {
      throw Object.assign(new Error('invalid x-api-key'), { status: 401 });
    }) as unknown as TidyClient['tidy'];
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    const warn = vi.spyOn(log, 'warn');
    const res = (await runTidy(routes, tidyEvent())) as TidyResult;

    expect(res.status).toBe(503);
    expect(res.data?.error).toBe(
      "Tidy isn't available right now. Your site's AI access needs attention; let your site developer know.",
    );
    expect(res.data?.error).not.toMatch(/try again/i);
    expect(warn).toHaveBeenCalledWith('tidy.failed', expect.objectContaining({ reason: 'auth' }));
  });

  it('maps a 403 the same way as a 401 (both are auth failures)', async () => {
    const tidyFn = vi.fn(async () => {
      throw Object.assign(new Error('forbidden'), { status: 403 });
    }) as unknown as TidyClient['tidy'];
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    const res = (await runTidy(routes, tidyEvent())) as TidyResult;

    expect(res.status).toBe(503);
  });

  it('a deadline overrun logs reason timeout (retryable)', async () => {
    const tidyFn = vi.fn((_request: unknown, options?: { signal?: AbortSignal }) => {
      return new Promise((_resolve, reject) => {
        options?.signal?.addEventListener('abort', () => {
          const err = new Error('Request was aborted.');
          err.name = 'AbortError';
          reject(err);
        });
      });
    }) as unknown as TidyClient['tidy'];
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    const warn = vi.spyOn(log, 'warn');
    const res = (await pastTidyDeadline(() => runTidy(routes, tidyEvent()), tidyFn)) as TidyResult;

    expect(res.status).toBe(502);
    expect(warn).toHaveBeenCalledWith('tidy.failed', expect.objectContaining({ reason: 'timeout' }));
  });

  it('maps a 400 invalid_request_error to a non-retryable message naming the model setting', async () => {
    const tidyFn = vi.fn(async () => {
      throw Object.assign(new Error("output_config.effort: is not supported for model 'claude-haiku-4-5'"), { status: 400 });
    }) as unknown as TidyClient['tidy'];
    const routes = createContentRoutesInternal({
      runtime: runtime({ tidy: { enabled: true, model: 'claude-haiku-4-5', conventions: {} } }),
      tidyClient: fakeAnthropic(tidyFn),
    });
    const warn = vi.spyOn(log, 'warn');
    const res = (await runTidy(routes, tidyEvent())) as TidyResult;

    expect(res.status).toBe(503);
    expect(res.data?.error).toContain('claude-haiku-4-5');
    expect(res.data?.error).not.toMatch(/try again/i);
    expect(warn).toHaveBeenCalledWith('tidy.failed', expect.objectContaining({ reason: 'invalid_request' }));
    // Not a key problem: the key-health cache stays untouched.
    expect(isKeyKnownUnhealthy()).toBe(false);
  });

  it('a plain model error logs reason model (retryable)', async () => {
    const tidyFn = vi.fn(async () => {
      throw new Error('overloaded');
    }) as unknown as TidyClient['tidy'];
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    const warn = vi.spyOn(log, 'warn');
    const res = (await runTidy(routes, tidyEvent())) as TidyResult;

    expect(res.status).toBe(502);
    expect(warn).toHaveBeenCalledWith('tidy.failed', expect.objectContaining({ reason: 'model' }));
  });
});

describe('tidy action: the optional @anthropic-ai/sdk peer (cleanup pass, Task 3)', () => {
  // The SDK is an OPTIONAL peer: a site that never tidies never installs it. The default client
  // therefore reaches it through a dynamic import at call time, and an absent install must land as
  // an actionable refusal rather than a module-resolution crash. `vi.doMock` (not the hoisted
  // `vi.mock`) is what models absence here: it registers for the NEXT import of the specifier, which
  // is exactly the runtime import the default factory performs, and it leaves the rest of this file
  // running against the real registry.
  //
  // The mock is load-bearing, not decoration: the SDK is a devDependency of this repo and imports
  // cleanly under the workerd pool, so without it these specs reach the real client and fail on a
  // network error (fail(502)) instead of the refusal below.
  function sdkAbsent(): void {
    vi.doMock('@anthropic-ai/sdk', () => {
      throw new Error("Cannot find package '@anthropic-ai/sdk'");
    });
  }

  afterEach(() => {
    vi.doUnmock('@anthropic-ai/sdk');
    vi.resetModules();
  });

  it('refuses fail(503) naming the package and the install command when the SDK is absent', async () => {
    sdkAbsent();
    // No injected client, so the action resolves the default factory: the path a real site takes.
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const warn = vi.spyOn(log, 'warn');
    const res = (await runTidy(routes, tidyEvent())) as TidyResult;

    expect(res.status).toBe(503);
    expect(res.data?.error).toContain('@anthropic-ai/sdk');
    expect(res.data?.error).toContain('npm install @anthropic-ai/sdk');
    // Not the retryable voice: reinstalling is the fix, and "Try again." would be a false promise.
    expect(res.data?.error).not.toMatch(/try again/i);
    expect(warn).toHaveBeenCalledWith('tidy.failed', expect.objectContaining({ reason: 'sdk_missing' }));
  });

  it('never marks the key unhealthy when the SDK is absent (the key was never tried)', async () => {
    sdkAbsent();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    await runTidy(routes, tidyEvent());

    expect(isKeyKnownUnhealthy()).toBe(false);
  });

  it('names tidy.sdk-missing when the SDK is not installed', async () => {
    sdkAbsent();
    const client = createContentRoutesContext({ runtime: runtime() }).anthropicClient({ apiKey: 'sk-test' });
    await expect(client.tidy({ model: 'claude-sonnet-5-5', system: 's', text: 't' })).rejects.toMatchObject({
      conditionId: 'tidy.sdk-missing',
      detail: '@anthropic-ai/sdk is not installed.',
    });
  });

  it('an injected client still succeeds unchanged with the SDK absent', async () => {
    sdkAbsent();
    const tidyFn = vi.fn<TidyClient['tidy']>(async () => cannedResult('the cat'));
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    const res = (await runTidy(routes, tidyEvent({ text: 'teh cat' }))) as TidyResult;

    expect(res.corrected).toBe('the cat');
    expect(tidyFn).toHaveBeenCalledTimes(1);
  });
});

describe('tidy action: a reply cut off at the output cap', () => {
  afterEach(() => {
    vi.doUnmock('@anthropic-ai/sdk');
    vi.resetModules();
  });

  it('refuses fail(413) with the too-long copy, logs truncated, clears the unhealthy mark, and returns no corrected text', async () => {
    // The default client's wire shape: a capped reply carries a text block (a thinking block may
    // precede it) and a usage record, with stop_reason max_tokens.
    const create = vi.fn(async () => ({
      model: 'claude-sonnet-5-5',
      stop_reason: 'max_tokens',
      content: [
        { type: 'thinking', thinking: 'weighing the edits' },
        { type: 'text', text: 'A partial documen' },
      ],
      usage: { input_tokens: 4000, output_tokens: 16000 },
    }));
    vi.doMock('@anthropic-ai/sdk', () => ({ default: class { messages = { create }; } }));
    markKeyUnhealthy();
    expect(isKeyKnownUnhealthy()).toBe(true);
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const warn = vi.spyOn(log, 'warn');
    const res = (await runTidy(routes, tidyEvent())) as TidyResult;

    expect(create).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(413);
    expect(res.data?.error).toBe('This is too long to tidy at once. Select a passage and tidy that instead.');
    expect(res).not.toHaveProperty('corrected');
    expect(warn).toHaveBeenCalledWith('tidy.failed', expect.objectContaining({ reason: 'truncated' }));
    expect(isKeyKnownUnhealthy()).toBe(false);
  });

  it('names tidy.reply-truncated at the output cap', async () => {
    const create = vi.fn(async () => ({
      model: 'claude-sonnet-5-5',
      stop_reason: 'max_tokens',
      content: [{ type: 'text', text: 'A partial documen' }],
      usage: { input_tokens: 4000, output_tokens: 16000 },
    }));
    vi.doMock('@anthropic-ai/sdk', () => ({ default: class { messages = { create }; } }));
    const client = createContentRoutesContext({ runtime: runtime() }).anthropicClient({ apiKey: 'sk-test' });
    await expect(client.tidy({ model: 'claude-sonnet-5-5', system: 's', text: 't' })).rejects.toMatchObject({
      conditionId: 'tidy.reply-truncated',
      detail: 'The tidy reply hit the output cap.',
    });
  });
});

describe('tidy action: key health cache (save-500-honest-errors, Task 5)', () => {
  it('marks the key unhealthy on a 401', async () => {
    const tidyFn = vi.fn(async () => {
      throw Object.assign(new Error('invalid x-api-key'), { status: 401 });
    }) as unknown as TidyClient['tidy'];
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    await runTidy(routes, tidyEvent());
    expect(isKeyKnownUnhealthy()).toBe(true);
  });

  it('marks the key unhealthy on a 403 too', async () => {
    const tidyFn = vi.fn(async () => {
      throw Object.assign(new Error('forbidden'), { status: 403 });
    }) as unknown as TidyClient['tidy'];
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    await runTidy(routes, tidyEvent());
    expect(isKeyKnownUnhealthy()).toBe(true);
  });

  it('never marks the key unhealthy on a retryable failure (timeout or plain model error)', async () => {
    const tidyFn = vi.fn(async () => {
      throw new Error('overloaded');
    }) as unknown as TidyClient['tidy'];
    const routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(tidyFn) });
    await runTidy(routes, tidyEvent());
    expect(isKeyKnownUnhealthy()).toBe(false);
  });

  it('a successful call clears a prior unhealthy mark', async () => {
    const failingFn = vi.fn(async () => {
      throw Object.assign(new Error('invalid x-api-key'), { status: 401 });
    }) as unknown as TidyClient['tidy'];
    let routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(failingFn) });
    await runTidy(routes, tidyEvent());
    expect(isKeyKnownUnhealthy()).toBe(true);

    const succeedingFn = vi.fn(async () => cannedResult('fixed'));
    routes = createContentRoutesInternal({ runtime: runtime(), tidyClient: fakeAnthropic(succeedingFn) });
    await runTidy(routes, tidyEvent());
    expect(isKeyKnownUnhealthy()).toBe(false);
  });
});
