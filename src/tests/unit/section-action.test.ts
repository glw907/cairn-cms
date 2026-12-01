import { describe, it, expect, vi, afterEach } from 'vitest';
import { error, isActionFailure, isHttpError, isRedirect, redirect } from '@sveltejs/kit';
import {
  createSectionAction,
  type SectionActionConfig,
  type SectionActionContext,
  type SectionActionOptions,
} from '../../lib/sveltekit/section-action.js';
import { log } from '../../lib/log/index.js';
import type { AdminActionAuditRecord } from '../../lib/sveltekit/admin-action.js';
import type { CairnEvent, CookieJar, CookieSetOptions } from '../../lib/sveltekit/types.js';
import type { RateLimitLike } from '../../lib/cloudflare/rate-limit.js';
import type { AccessMap } from '../../lib/auth/access.js';
import type { Editor } from '../../lib/auth/types.js';
import type { Action, ActionFailure, RequestEvent } from '@sveltejs/kit';
import { setFakeEnv } from '../helpers/cloudflare-workers-fake.js';

afterEach(() => {
  vi.restoreAllMocks();
});

const owner: Editor = { email: 'owner@x.test', displayName: 'Owner', role: 'owner', capability: 'owner' };
const staff: Editor = { email: 'staff@x.test', displayName: 'Staff', role: 'editor', capability: 'editor' };

/** The synthetic Worker env a test installs in the fake; a fixed shape for a fixed factory. */
interface TestEnv {
  SECTION_DB?: FakeDb;
}

/** A distinguishable object identity, never a real binding, so a test can assert `ctx.db` is exactly this. */
interface FakeDb {
  marker: true;
}

const fakeDb: FakeDb = { marker: true };

function jar(initial: Record<string, string> = {}): CookieJar {
  const store = new Map(Object.entries(initial));
  return {
    get: (name) => store.get(name),
    set: (name: string, value: string, _opts: CookieSetOptions) => void store.set(name, value),
    delete: (name) => void store.delete(name),
  };
}

function makeEvent(opts: {
  cookie?: string;
  csrfField?: string;
  editor?: Editor | null;
  cairnAccess?: AccessMap;
  /** Installed as the fake Worker env when given, the bindings `resolveDb` reads. */
  env?: TestEnv;
  auditSink?: (record: AdminActionAuditRecord) => void;
  /** The concrete request path; defaults to the shared '/admin/team/events' fixture path. */
  pathname?: string;
  /** The route id kit reports; defaults to `pathname` (the static-route case, where they match). */
  routeId?: string | null;
}): CairnEvent {
  if (opts.env !== undefined) setFakeEnv({ ...opts.env });
  const body = new URLSearchParams();
  if (opts.csrfField !== undefined) body.set('csrf', opts.csrfField);
  const pathname = opts.pathname ?? '/admin/team/events';
  const request = new Request(`https://x.dev${pathname}`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  return {
    url: new URL(`https://x.dev${pathname}`),
    request,
    params: {},
    route: { id: opts.routeId === undefined ? pathname : opts.routeId },
    cookies: jar(opts.cookie !== undefined ? { '__Host-cairn_csrf': opts.cookie } : {}),
    locals: {
      cairnEditor: opts.editor === undefined ? owner : opts.editor,
      cairnAccess: opts.cairnAccess,
      cairnAuditSink: opts.auditSink,
    },
    setHeaders: () => {},
  };
}

const mappedTarget = '/admin/team/events';
const mappedAccess: AccessMap = { [mappedTarget]: ['editor'] };

/** A ready-to-admit event: a verified CSRF pair, an editor-capability session, and a mapped path. */
function readyEvent(overrides: Parameters<typeof makeEvent>[0] = {}): CairnEvent {
  return makeEvent({
    cookie: 'MATCH',
    csrfField: 'MATCH',
    editor: staff,
    cairnAccess: mappedAccess,
    env: { SECTION_DB: fakeDb },
    ...overrides,
  });
}

function auditsOf(sink: ReturnType<typeof vi.fn>): AdminActionAuditRecord[] {
  return sink.mock.calls.map((call) => call[0] as AdminActionAuditRecord);
}

/**
 * A handler whose `ctx.audit` call declares neither `action` nor `entity`, so its audit record
 * proves the default-seeding from the call site's own `SectionActionOptions` (previously this
 * declared both verbs a second time, diverging from `approveAction`'s `action: 'approve', entity:
 * 'event'` and masking the double-declaration the audit sweep found).
 */
function okHandler() {
  return vi.fn(async ({ ctx }: { ctx: SectionActionContext<FakeDb> }) => {
    ctx.audit({});
    return { ok: true, db: ctx.db };
  });
}

/** The everything-wired config: the section's binding off the Worker env, no rate limit. */
const boundDb: SectionActionConfig<TestEnv, FakeDb> = { resolveDb: (env) => env?.SECTION_DB };

/**
 * One wrapped action and the handler behind it, over the shared `approve`/`event` verbs, so each
 * test below passes only the config or option it is actually proving.
 */
function approveAction(
  config: SectionActionConfig<TestEnv, FakeDb> = boundDb,
  opts: Omit<SectionActionOptions, 'action' | 'entity'> = {},
) {
  const handler = okHandler();
  const action = createSectionAction<TestEnv, FakeDb>(config)(handler, {
    action: 'approve',
    entity: 'event',
    ...opts,
  });
  return { handler, action };
}

/** Narrow an action's result to the refusal a test expects, so the assertions read as one line each. */
function refusal(result: unknown): ActionFailure {
  if (!isActionFailure(result)) throw new Error('expected an ActionFailure, got a handler result');
  return result;
}

describe('createSectionAction: no rate limit configured', () => {
  it('runs the handler given a matching CSRF pair, a valid editor, and a mapped path', async () => {
    const { handler, action } = approveAction();
    const result = await action(readyEvent());
    expect(handler).toHaveBeenCalledOnce();
    expect(result).toEqual({ ok: true, db: fakeDb });
  });
});

describe('createSectionAction: rate limit degrade-to-open', () => {
  it('runs the handler when rateLimit.resolve returns undefined; the handler audits with no action/entity, which defaults from opts', async () => {
    const sink = vi.fn();
    const { handler, action } = approveAction({
      ...boundDb,
      rateLimit: { resolve: () => undefined, key: () => 'k' },
    });
    const result = await action(readyEvent({ auditSink: sink }));
    expect(handler).toHaveBeenCalledOnce();
    expect(result).toEqual({ ok: true, db: fakeDb });
    expect(auditsOf(sink)).toEqual([expect.objectContaining({ action: 'approve', entity: 'event' })]);
  });

  it('runs the handler when limit() throws, and logs rate_limit_failed, never rate_limit_absent', async () => {
    const warnSpy = vi.spyOn(log, 'warn').mockImplementation(() => {});
    const limiter: RateLimitLike = { limit: async () => Promise.reject(new Error('binding unreachable')) };
    const { handler, action } = approveAction({
      ...boundDb,
      rateLimit: { resolve: () => limiter, key: () => 'k' },
    });
    const result = await action(readyEvent());
    expect(handler).toHaveBeenCalledOnce();
    expect(result).toEqual({ ok: true, db: fakeDb });
    expect(warnSpy).toHaveBeenCalledWith(
      'admin.action.rate_limit_failed',
      expect.objectContaining({ error: 'binding unreachable' }),
    );
    expect(warnSpy).not.toHaveBeenCalledWith('admin.action.rate_limit_absent', expect.anything());
  });

  it('runs the handler when rateLimit.key throws, and logs rate_limit_failed, never rate_limit_absent', async () => {
    const warnSpy = vi.spyOn(log, 'warn').mockImplementation(() => {});
    const limiter: RateLimitLike = { limit: async () => ({ success: true }) };
    const throwingKey = () => {
      throw new Error('key derivation failed');
    };
    const { handler, action } = approveAction({
      ...boundDb,
      rateLimit: { resolve: () => limiter, key: throwingKey },
    });
    const result = await action(readyEvent());
    expect(handler).toHaveBeenCalledOnce();
    expect(result).toEqual({ ok: true, db: fakeDb });
    expect(warnSpy).toHaveBeenCalledWith(
      'admin.action.rate_limit_failed',
      expect.objectContaining({ error: 'key derivation failed' }),
    );
    expect(warnSpy).not.toHaveBeenCalledWith('admin.action.rate_limit_absent', expect.anything());
  });
});

describe('createSectionAction: rate limit enforcement', () => {
  it('returns 429 over the limit, never calls the handler, and audits nothing', async () => {
    const sink = vi.fn();
    const limiter: RateLimitLike = { limit: async () => ({ success: false }) };
    const { handler, action } = approveAction({
      ...boundDb,
      rateLimit: { resolve: () => limiter, key: () => 'k' },
    });
    const result = await action(readyEvent({ auditSink: sink }));
    expect(handler).not.toHaveBeenCalled();
    expect(refusal(result).status).toBe(429);
    expect(auditsOf(sink)).toEqual([]);
  });

  it('blocks on a truthy non-boolean success (a malformed limiter response), never a pass', async () => {
    const sink = vi.fn();
    // RateLimitLike is structural: a site-supplied limiter can resolve anything shaped like
    // { success: boolean } without actually being one. A truthy non-boolean must read as blocked,
    // the same as resolveRateLimit's own `result?.success === true` test.
    const limiter = { limit: async () => ({ success: 1 as unknown as boolean }) } as RateLimitLike;
    const { handler, action } = approveAction({
      ...boundDb,
      rateLimit: { resolve: () => limiter, key: () => 'k' },
    });
    const result = await action(readyEvent({ auditSink: sink }));
    expect(handler).not.toHaveBeenCalled();
    expect(refusal(result).status).toBe(429);
    expect(auditsOf(sink)).toEqual([]);
  });

  it('runs the handler under the limit, and calls rateLimit.key with the verified editor', async () => {
    const keyFn = vi.fn(() => 'k');
    const limiter: RateLimitLike = { limit: async () => ({ success: true }) };
    const { handler, action } = approveAction({
      ...boundDb,
      rateLimit: { resolve: () => limiter, key: keyFn },
    });
    await action(readyEvent());
    expect(handler).toHaveBeenCalledOnce();
    expect(keyFn).toHaveBeenCalledWith(expect.objectContaining({ editor: expect.objectContaining({ email: staff.email }) }));
  });
});

describe('createSectionAction: database not bound', () => {
  it('returns 500 with the shared unavailable message, audited, handler never called', async () => {
    const sink = vi.fn();
    const { handler, action } = approveAction({ resolveDb: () => undefined });
    const result = await action(readyEvent({ auditSink: sink }));
    expect(handler).not.toHaveBeenCalled();
    const failure = refusal(result);
    expect(failure.status).toBe(500);
    expect(failure.data).toEqual({ error: 'This section is not available. Let your site developer know.' });
    expect(auditsOf(sink)).toEqual([expect.objectContaining({ detail: 'rejected: database not bound' })]);
  });

  it('also refuses a resolveDb that returns null, the same as undefined', async () => {
    const sink = vi.fn();
    // A structural cast: resolveDb's declared return type is `Db | undefined`, but a site's own
    // resolver can return `null` (a nullable binding type), which is exactly what this guards.
    const { handler, action } = approveAction({ resolveDb: () => null as unknown as FakeDb | undefined });
    const result = await action(readyEvent({ auditSink: sink }));
    expect(handler).not.toHaveBeenCalled();
    const failure = refusal(result);
    expect(failure.status).toBe(500);
    expect(failure.data).toEqual({ error: 'This section is not available. Let your site developer know.' });
    expect(auditsOf(sink)).toEqual([expect.objectContaining({ detail: 'rejected: database not bound' })]);
  });
});

describe('createSectionAction: the resolveDb key', () => {
  it('runs the handler with no ctx.db and no db_not_bound refusal when the key is omitted', async () => {
    const sink = vi.fn();
    const errorSpy = vi.spyOn(log, 'error').mockImplementation(() => {});
    const seen: Record<string, unknown>[] = [];
    const action = createSectionAction({})(
      async ({ ctx }) => {
        seen.push(ctx);
        ctx.audit({});
        return { ok: true } as const;
      },
      { action: 'send', entity: 'mail' },
    );
    expect(await action(readyEvent({ auditSink: sink }))).toEqual({ ok: true });
    expect(seen).toHaveLength(1);
    expect('db' in seen[0]).toBe(false);
    expect(auditsOf(sink)).toEqual([expect.objectContaining({ action: 'send', entity: 'mail', actor: staff.email })]);
    expect(errorSpy).not.toHaveBeenCalledWith('admin.action.misconfigured', expect.anything());
  });

  it('still authorizes an omitted-key action: an empty map refuses the owner', async () => {
    const handler = vi.fn(async () => ({ ok: true }));
    const action = createSectionAction({})(handler, { action: 'send', entity: 'mail' });
    const result = await action(readyEvent({ editor: owner, cairnAccess: {} }));
    expect(isActionFailure(result) && result.status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
  });

  it('refuses with db_not_bound when the key is present and undefined', async () => {
    const sink = vi.fn();
    const errorSpy = vi.spyOn(log, 'error').mockImplementation(() => {});
    const handler = vi.fn(async () => ({ ok: true }));
    const action = createSectionAction({ resolveDb: undefined })(handler, { action: 'send', entity: 'mail' });
    const result = await action(readyEvent({ auditSink: sink }));
    expect(isActionFailure(result) && result.status).toBe(500);
    expect(handler).not.toHaveBeenCalled();
    expect(auditsOf(sink)).toEqual([expect.objectContaining({ detail: 'rejected: database not bound' })]);
    expect(errorSpy).toHaveBeenCalledWith(
      'admin.action.misconfigured',
      expect.objectContaining({ reason: 'db_not_bound' }),
    );
  });
});

describe('createSectionAction: access map not attached', () => {
  it('returns 500, audited, handler never called', async () => {
    const sink = vi.fn();
    const { handler, action } = approveAction();
    const result = await action(readyEvent({ cairnAccess: undefined, auditSink: sink }));
    expect(handler).not.toHaveBeenCalled();
    const failure = refusal(result);
    expect(failure.status).toBe(500);
    expect(failure.data).toEqual({ error: 'This section is not available. Let your site developer know.' });
    expect(auditsOf(sink)).toEqual([expect.objectContaining({ detail: 'rejected: access map not attached' })]);
  });
});

describe('createSectionAction: no access rule (fail-closed, owner included)', () => {
  it('an EMPTY map (the zero-config sentinel) refuses even an owner-capability session', async () => {
    const sink = vi.fn();
    const { handler, action } = approveAction();
    const result = await action(readyEvent({ editor: owner, cairnAccess: {}, auditSink: sink }));
    expect(handler).not.toHaveBeenCalled();
    expect(refusal(result).status).toBe(403);
    expect(auditsOf(sink)).toEqual([expect.objectContaining({ detail: 'rejected: no access rule' })]);
  });

  it('a map with no rule matching the pathname refuses an owner too, though canReach alone would admit', async () => {
    const sink = vi.fn();
    const unmatchedAccess: AccessMap = { '/admin/other': ['editor'] };
    const { handler, action } = approveAction();
    const result = await action(readyEvent({ editor: owner, cairnAccess: unmatchedAccess, auditSink: sink }));
    expect(handler).not.toHaveBeenCalled();
    expect(refusal(result).status).toBe(403);
    expect(auditsOf(sink)).toEqual([expect.objectContaining({ detail: 'rejected: no access rule' })]);
  });
});

describe('createSectionAction: role not admitted', () => {
  it('refuses with the shared default message, and again with deniedMessage overriding it', async () => {
    const roleGatedAccess: AccessMap = { [mappedTarget]: ['owner'] };

    const sink = vi.fn();
    const { handler, action } = approveAction();
    const result = await action(readyEvent({ editor: staff, cairnAccess: roleGatedAccess, auditSink: sink }));
    const failure = refusal(result);
    expect(failure.status).toBe(403);
    expect(failure.data).toEqual({ error: 'You do not have access to this action.' });
    expect(auditsOf(sink)).toEqual([expect.objectContaining({ detail: 'rejected: role not admitted' })]);

    const overridden = approveAction(boundDb, { deniedMessage: 'Not for you.' });
    const overriddenResult = await overridden.action(readyEvent({ editor: staff, cairnAccess: roleGatedAccess }));
    expect(refusal(overriddenResult).data).toEqual({ error: 'Not for you.' });

    expect(handler).not.toHaveBeenCalled();
    expect(overridden.handler).not.toHaveBeenCalled();
  });
});

describe('createSectionAction: the local 403 names the fix', () => {
  const backend = {} as NonNullable<CairnEvent['locals']['cairnBackend']>;
  const withBackend = (e: CairnEvent): CairnEvent => ({ ...e, locals: { ...e.locals, cairnBackend: backend } });
  const unmatchedAccess: AccessMap = { '/admin/other': ['editor'] };
  const roleGatedAccess: AccessMap = { [mappedTarget]: ['owner'] };
  const generic = { error: 'You do not have access to this action.' };
  const named = { error: `No access rule for ${mappedTarget}. Add it to the adapter's access map.` };

  it('is generic without cairnBackend, even for a missing rule', async () => {
    const { action } = approveAction();
    expect(refusal(await action(readyEvent({ cairnAccess: unmatchedAccess }))).data).toEqual(generic);
  });

  it('names the missing rule under cairnBackend, ahead of a custom deniedMessage', async () => {
    const { action } = approveAction();
    expect(refusal(await action(withBackend(readyEvent({ cairnAccess: unmatchedAccess })))).data).toEqual(named);
    const custom = approveAction(boundDb, { deniedMessage: 'Not for you.' });
    expect(refusal(await custom.action(withBackend(readyEvent({ cairnAccess: unmatchedAccess })))).data).toEqual(named);
  });

  it('keeps the generic text and the custom message for a role refusal under cairnBackend', async () => {
    const { action } = approveAction();
    expect(refusal(await action(withBackend(readyEvent({ cairnAccess: roleGatedAccess })))).data).toEqual(generic);
    const custom = approveAction(boundDb, { deniedMessage: 'Not for you.' });
    expect(refusal(await custom.action(withBackend(readyEvent({ cairnAccess: roleGatedAccess })))).data).toEqual({
      error: 'Not for you.',
    });
  });

  it('keeps the generic text for a shadowed rule under cairnBackend', async () => {
    const { action } = approveAction();
    const shadowed: AccessMap = { '/admin/team': ['editor'], '/admin/team/deeper': ['editor'] };
    const e = withBackend(readyEvent({ cairnAccess: shadowed, pathname: '/admin/team/x', routeId: '/admin/team/[x]' }));
    expect(refusal(await action(e)).data).toEqual(generic);
  });
});

describe('createSectionAction: rate limit catch rethrows control-flow shapes', () => {
  it('propagates a redirect() thrown from rateLimit.key, rather than degrading to open', async () => {
    const limiter: RateLimitLike = { limit: async () => ({ success: true }) };
    const throwingKey = () => {
      redirect(303, '/somewhere');
    };
    const { handler, action } = approveAction({
      ...boundDb,
      rateLimit: { resolve: () => limiter, key: throwingKey },
    });
    let thrown: unknown;
    try {
      await action(readyEvent());
    } catch (err) {
      thrown = err;
    }
    expect(isRedirect(thrown)).toBe(true);
    expect(handler).not.toHaveBeenCalled();
  });

  it('propagates an error() thrown from the limiter itself, rather than degrading to open', async () => {
    // resolveRateLimit captures a throwing limit() into its own 'failed' arm rather than letting
    // it propagate, so the rethrow for kit's own control-flow shapes has to happen here, at the
    // call site that knows about kit. A site whose limiter throws error(429) means a hard stop.
    const limiter: RateLimitLike = {
      limit: async () => {
        error(429, 'slow down');
      },
    };
    const { handler, action } = approveAction({
      ...boundDb,
      rateLimit: { resolve: () => limiter, key: () => 'k' },
    });
    let thrown: unknown;
    try {
      await action(readyEvent());
    } catch (err) {
      thrown = err;
    }
    expect(isHttpError(thrown)).toBe(true);
    expect(handler).not.toHaveBeenCalled();
  });

  it('still degrades to open, with the rate_limit_failed log, when the limiter throws a plain Error', async () => {
    const warnSpy = vi.spyOn(log, 'warn').mockImplementation(() => {});
    const limiter: RateLimitLike = {
      limit: async () => {
        throw new Error('binding unreachable');
      },
    };
    const { handler, action } = approveAction({
      ...boundDb,
      rateLimit: { resolve: () => limiter, key: () => 'k' },
    });
    const result = await action(readyEvent());
    expect(handler).toHaveBeenCalledOnce();
    expect(result).toEqual({ ok: true, db: fakeDb });
    expect(warnSpy).toHaveBeenCalledWith(
      'admin.action.rate_limit_failed',
      expect.objectContaining({ error: 'binding unreachable' }),
    );
  });
});

describe('createSectionAction: opts.target overrides the default route.id-derived target (the catch-all defense)', () => {
  it('refuses when the map admits the pathname but not the declared target', async () => {
    const { handler, action } = approveAction(boundDb, { target: '/admin/team/other' });
    const result = await action(readyEvent({ cairnAccess: mappedAccess })); // mappedAccess admits pathname, not the target
    expect(refusal(result).status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
  });

  it('admits when the map admits the declared target but not the pathname', async () => {
    const targetOnlyAccess: AccessMap = { '/admin/team/other': ['editor'] };
    const { handler, action } = approveAction(boundDb, { target: '/admin/team/other' });
    const result = await action(readyEvent({ cairnAccess: targetOnlyAccess })); // admits the target, not the pathname
    expect(handler).toHaveBeenCalledOnce();
    expect(result).toEqual({ ok: true, db: fakeDb });
  });
});

describe('createSectionAction: target defaults to event.route.id, never the concrete pathname (R9)', () => {
  it('a parameterized route: an access map keyed on the bracket-form route id admits', async () => {
    const bracketAccess: AccessMap = { '/admin/team/events/[id]': ['editor'] };
    const { handler, action } = approveAction(boundDb);
    const result = await action(
      readyEvent({
        cairnAccess: bracketAccess,
        routeId: '/admin/team/events/[id]',
        pathname: '/admin/team/events/hello-world',
      }),
    );
    expect(handler).toHaveBeenCalledOnce();
    expect(result).toEqual({ ok: true, db: fakeDb });
  });

  it('a parameterized route: an access map keyed on the concrete pathname does not match', async () => {
    const concreteAccess: AccessMap = { '/admin/team/events/hello-world': ['editor'] };
    const { handler, action } = approveAction(boundDb);
    const result = await action(
      readyEvent({
        cairnAccess: concreteAccess,
        routeId: '/admin/team/events/[id]',
        pathname: '/admin/team/events/hello-world',
      }),
    );
    expect(refusal(result).status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
  });

  it('a route group in the route id authorizes against the URL-shaped access-map key', async () => {
    // A SvelteKit route group is organizational: `/admin/(app)/team/events` serves the URL
    // `/admin/team/events`, which is the shape an access map is keyed by.
    const urlShapedAccess: AccessMap = { '/admin/team/events': ['editor'] };
    const { handler, action } = approveAction(boundDb);
    const result = await action(
      readyEvent({
        cairnAccess: urlShapedAccess,
        routeId: '/admin/(app)/team/events',
        pathname: '/admin/team/events',
      }),
    );
    expect(handler).toHaveBeenCalledOnce();
    expect(result).toEqual({ ok: true, db: fakeDb });
  });

  it('strips every route group in a multi-group route id, not just the first', async () => {
    const urlShapedAccess: AccessMap = { '/admin/team/events/[id]': ['editor'] };
    const { handler, action } = approveAction(boundDb);
    const result = await action(
      readyEvent({
        cairnAccess: urlShapedAccess,
        routeId: '/admin/(app)/team/(section)/events/[id]',
        pathname: '/admin/team/events/hello-world',
      }),
    );
    expect(handler).toHaveBeenCalledOnce();
    expect(result).toEqual({ ok: true, db: fakeDb });
  });

  it('leaves an explicit opts.target untouched, group segments included', async () => {
    // Only the derived default is normalized: a caller who declares a target owns its exact string.
    const literalAccess: AccessMap = { '/admin/(app)/team/events': ['editor'] };
    const { handler, action } = approveAction(boundDb, { target: '/admin/(app)/team/events' });
    const result = await action(readyEvent({ cairnAccess: literalAccess, routeId: '/admin/other' }));
    expect(handler).toHaveBeenCalledOnce();
    expect(result).toEqual({ ok: true, db: fakeDb });
  });

  it('a route id of nothing but groups fails closed rather than collapsing to an empty target', async () => {
    const rootAccess: AccessMap = { '/': ['editor'], '': ['editor'] };
    const { handler, action } = approveAction(boundDb);
    const result = await action(readyEvent({ cairnAccess: rootAccess, routeId: '/(app)' }));
    expect(refusal(result).status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
  });

  it('a null route.id (the unreachable unmatched-request case) fails closed, never falling back to the pathname', async () => {
    // Even a map keyed on the exact pathname must not admit: a null route id must never fall
    // back to url.pathname, the attacker-chosen value this derivation removes.
    const pathnameKeyedAccess: AccessMap = { '/admin/team/events': ['editor'] };
    const { handler, action } = approveAction(boundDb);
    const result = await action(readyEvent({ cairnAccess: pathnameKeyedAccess, routeId: null }));
    expect(refusal(result).status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
  });
});

describe('createSectionAction: ownerOnly stacks on the map check', () => {
  it('refuses an editor-capability session a permissive map admits, with the shared default message', async () => {
    const sink = vi.fn();
    const { handler, action } = approveAction(boundDb, { ownerOnly: true });
    const result = await action(readyEvent({ auditSink: sink })); // staff editor, mappedAccess admits 'editor'
    expect(handler).not.toHaveBeenCalled();
    const failure = refusal(result);
    expect(failure.status).toBe(403);
    expect(failure.data).toEqual({ error: 'You do not have access to this action.' });
    expect(auditsOf(sink)).toEqual([expect.objectContaining({ detail: 'rejected: not owner' })]);
  });
});

describe('createSectionAction: a none-capability session', () => {
  const noneStaff: Editor = { email: 'none@x.test', displayName: 'None', role: 'staff', capability: 'none' };

  it('is admitted on a mapped href that names its role', async () => {
    const { handler, action } = approveAction();
    const result = await action(readyEvent({ editor: noneStaff, cairnAccess: { [mappedTarget]: ['staff'] } }));
    expect(handler).toHaveBeenCalledOnce();
    expect(isActionFailure(result)).toBe(false);
  });

  it('is refused on the editors screen id even with a rule naming its role', async () => {
    const { handler, action } = approveAction(boundDb, { target: 'editors' });
    const result = await action(readyEvent({ editor: noneStaff, cairnAccess: { editors: ['staff'] } }));
    expect(handler).not.toHaveBeenCalled();
    expect(refusal(result).status).toBe(403);
  });
});

describe('createSectionAction: the auth.access.refused reason', () => {
  /** The `reason` the one refusal records, read off the log spy. */
  async function reasonOf(opts: Parameters<typeof readyEvent>[0], actionOpts: { ownerOnly?: boolean } = {}): Promise<unknown> {
    const warnSpy = vi.spyOn(log, 'warn').mockImplementation(() => {});
    const { action } = approveAction(boundDb, actionOpts);
    refusal(await action(readyEvent(opts)));
    const refused = warnSpy.mock.calls.filter((c) => c[0] === 'auth.access.refused');
    expect(refused).toHaveLength(1);
    return (refused[0][1] as { reason?: string }).reason;
  }

  const rows: Array<{ name: string; opts: Parameters<typeof readyEvent>[0]; reason: string }> = [
    { name: 'no rule for the target', opts: { cairnAccess: { '/admin/other': ['editor'] } }, reason: 'no_rule' },
    {
      name: 'a dynamic route a deeper key shadows',
      opts: {
        pathname: '/admin/team/events/7',
        routeId: '/admin/team/[id]',
        cairnAccess: { '/admin/team': ['editor'], '/admin/team/events/archive': ['editor'] },
      },
      reason: 'shadowed',
    },
    { name: 'a role the rule does not list', opts: { cairnAccess: { [mappedTarget]: ['owner'] } }, reason: 'role' },
  ];

  it.each(rows)('reports $reason for $name', async ({ opts, reason }) => {
    expect(await reasonOf(opts)).toBe(reason);
  });

  it('reports role for ownerOnly against an admitted non-owner session', async () => {
    expect(await reasonOf({}, { ownerOnly: true })).toBe('role');
  });
});

describe('createSectionAction: check ordering', () => {
  it('an over-limit binding AND an unbound db: the 429 wins', async () => {
    const limiter: RateLimitLike = { limit: async () => ({ success: false }) };
    const { handler, action } = approveAction({
      resolveDb: () => undefined,
      rateLimit: { resolve: () => limiter, key: () => 'k' },
    });
    const result = await action(readyEvent());
    expect(refusal(result).status).toBe(429);
    expect(handler).not.toHaveBeenCalled();
  });

  it('an unbound db AND a session the map refuses: the 403 wins, audited as a denial not a config fault', async () => {
    const sink = vi.fn();
    const unmatchedAccess: AccessMap = { '/admin/other': ['editor'] };
    const { handler, action } = approveAction({ resolveDb: () => undefined });
    const result = await action(readyEvent({ cairnAccess: unmatchedAccess, auditSink: sink }));
    expect(handler).not.toHaveBeenCalled();
    expect(refusal(result).status).toBe(403);
    expect(auditsOf(sink)).toEqual([expect.objectContaining({ detail: 'rejected: no access rule' })]);
  });
});

describe('createSectionAction: happy path', () => {
  it('hands the handler the exact db object, returns its value, and audits exactly once with the defaulted verbs', async () => {
    const sink = vi.fn();
    const wrap = createSectionAction<TestEnv, FakeDb>(boundDb);
    const handler = vi.fn(async ({ ctx }: { ctx: SectionActionContext<FakeDb> }) => {
      expect(ctx.db).toBe(fakeDb);
      ctx.audit({ entityId: '1' }); // action/entity default from opts below
      return { approved: true };
    });
    const action = wrap(handler, { action: 'approve', entity: 'event' });
    const result = await action(readyEvent({ auditSink: sink }));
    expect(result).toEqual({ approved: true });
    expect(auditsOf(sink)).toEqual([expect.objectContaining({ action: 'approve', entity: 'event', entityId: '1' })]);
  });

  it('a handler may still override one verb, for a call that touches more than one entity', async () => {
    const sink = vi.fn();
    const wrap = createSectionAction<TestEnv, FakeDb>(boundDb);
    const handler = vi.fn(async ({ ctx }: { ctx: SectionActionContext<FakeDb> }) => {
      // action stays the opts default ('approve'); entity is overridden to name the second row.
      ctx.audit({ entity: 'invitation', entityId: '2' });
      return { approved: true };
    });
    const action = wrap(handler, { action: 'approve', entity: 'event' });
    const result = await action(readyEvent({ auditSink: sink }));
    expect(result).toEqual({ approved: true });
    expect(auditsOf(sink)).toEqual([
      expect.objectContaining({ action: 'approve', entity: 'invitation', entityId: '2' }),
    ]);
  });
});

// Step 5: a compile-only type test (review note N1: the runtime fakes above cannot prove route
// assignability, and check:snippets rewrites `./$types` imports to `any`). This block never runs;
// it exists so `npm run check` proves an action built over a site's own Env assigns into a site's
// generated route Actions, with no cast anywhere in this block.
type SiteEnv = { SECTION_DB: { marker: true } };

function typeOnlyRouteActionsAssignability(): void {
  const sectionAction = createSectionAction<SiteEnv, SiteEnv['SECTION_DB']>({
    resolveDb: (env: SiteEnv | undefined) => env?.SECTION_DB,
  });
  const approve = sectionAction(async ({ ctx }) => {
    return { id: ctx.db.marker };
  }, { action: 'approve', entity: 'event' });

  // Kit's bare `Action` defaults its RouteId param to `string | null` (the fully-ambient,
  // no-generated-types case); a real `+page.server.ts` never actually types its `actions` export
  // against that default, since `./$types`'s own `Actions` always narrows RouteId to that route's
  // non-null literal id. The explicit RouteId argument here matches that reality rather than the
  // unreachable fully-ambient case (`CairnEvent['route']['id']` stays `string | null`, matching
  // kit's own ambient default, so this narrower literal still assigns in with no cast).
  // OutputData keeps kit's own `Record<string, any> | void` default (env-genericity.test.ts's
  // `SiteActionReturn` explains why `any`, not `unknown`, is the faithful match: an interface
  // return with no index signature, like `ActionFailure`, is not structurally assignable to
  // `Record<string, unknown>`).
  approve satisfies Action<Record<string, string>, Record<string, any> | void, string>;

  // The direct assignability check against a real generated route's Actions record, matching how
  // a site's own `export const actions: Actions = { approve }` assigns this factory's output.
  const actions = { approve } satisfies Record<string, (event: RequestEvent) => unknown>;
  void actions;
}
void typeOnlyRouteActionsAssignability;
