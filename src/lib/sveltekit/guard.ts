// The /admin guard, plus the per-load owner/session gates. A site's hooks.server.ts sets
// `export const handle = createAuthGuard({ runtime })`. Events are typed structurally, so the engine
// stays free of a site's App.* ambient types.
import { redirect, error } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { resolveSession, findEditor } from '../auth/store.js';
import { buildSessionCookieName } from '../auth/crypto.js';
import { isUnsafeFormRequest, csrfHeaderVerdict, csrfTokenVerdict, csrfSecure } from './csrf.js';
import { applySecurityHeaders } from './admin-response.js';
import { renderConditionResponse, REASON_CONDITION, IDENTITY_UNKNOWN_CONDITION } from './condition-response.js';
import { log } from '../log/emit.js';
import { localNoRuleMessage } from '../dev-flag.js';
import { env } from './workers-env.js';
import { isBuilding } from './building.js';
import { resolveCapability, DEFAULT_ROLES } from '../auth/roles.js';
import { canReach, hasAccessRule, resolveNoRuleReason, buildRouteTarget } from '../auth/access.js';
import {
  CAIRN_DEV_BACKEND_FLAG,
  CAIRN_DEV_BACKEND_MESSAGE,
  isDevBackendFlagSet,
  isLocalHost,
} from '../dev-flag.js';
import type { RolesDeclaration } from '../auth/roles.js';
import type { AccessMap } from '../auth/access.js';
import type { AccessRefusedReason } from '../log/events.js';
import type { CairnRuntime } from '../site/types.js';
import type { Editor } from '../auth/types.js';
import type { CairnEvent, CookieJar, HandleInput } from './types.js';
import { CairnError } from '../diagnostics/error.js';

/**
 * The login page and the magic-link confirm page are the only public admin paths; everything else
 * under /admin, `/admin/auth/*` included, is gated.
 */
export function isPublicAdminPath(pathname: string): boolean {
  return pathname === '/admin/login' || pathname === '/admin/auth/confirm';
}

function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

/**
 * Whether this is the health check's live call, the one request outside `/admin` that names its
 * editor. False during a build, where SvelteKit makes any read of `url.searchParams` throw and a
 * crawled link to `/healthz` would fail the build.
 */
async function isLiveHealthRequest(url: URL): Promise<boolean> {
  if (url.pathname !== '/healthz' || (await isBuilding())) return false;
  return url.searchParams.get('live') === '1';
}

/** Who the guard proved is asking, or why it could prove nobody. */
type EditorResolution =
  | { ok: true; editor: Editor }
  | { ok: false; refusal: 'session' }
  | { ok: false; refusal: 'identity'; detail: string; error?: string }
  | { ok: false; refusal: 'unrostered'; email: string };

/**
 * Configuration for `createAuthGuard`: the composed runtime, plus the guard's response and
 * identity options.
 * @scaffold
 */
export interface AuthGuardConfig {
  /**
   * The runtime `composeRuntime` returned for the site's adapter. The guard reads two members off
   *  it: `roles`, the declared role vocabulary (see `defineRoles`), and `access`, the declared
   *  access map (see `defineAccess`), so the one declaration on the adapter reaches every reader.
   *  Required with no default, so a guard cannot be built without the site's vocabulary and map.
   *
   * With no `roles` declared, the guard resolves every session against the implicit owner/editor
   *  pair. With no `access` declared, it attaches an empty map to `locals.cairnAccess`; the
   *  engine's screens, gated through {@link requireEngineAccess}'s `canReach` check, then stay
   *  open to any editor-capability session, so a zero-config site sees no behavior change there. A
   *  {@link requireAccess} call on a site's route reads the opposite way: with no rule for its
   *  target it refuses every session, owner included, since that helper's contract is a route that
   *  opted in but found nothing.
   */
  runtime: Pick<CairnRuntime, 'roles' | 'access'>;
  /**
   * Replace magic-link session resolution with the site's identity gate (Cloudflare Access
   * or any other reverse proxy that authenticates the request before it reaches this Worker).
   * Omitted, the guard resolves the session cookie exactly as today.
   */
  identity?: IdentityResolver;
}

/**
 * A site's identity gate, replacing the guard's session-cookie resolution. `resolve` proves
 * who is making the request, or says why it could not; `logoutUrl` and `label` back the hand-off
 * page.
 * @beta
 */
export interface IdentityResolver {
  /**
   * Prove who is making this request, or say why it could not be proven. The guard calls it on every
   * guarded admin path, and on `/healthz?live=1`, where a refusal or a throw names nobody and the
   * request goes on. A gate that covers only `/admin` never sees that second request, so verify a
   * signed credential here and never trust a plain header, which any visitor can send.
   */
  resolve(event: CairnEvent): Promise<ResolvedIdentity | IdentityFailure>;
  /**
   * Where the shell's logout sends the editor: a root-relative path or an `https:` URL,
   * validated at {@link createAuthGuard}'s construction. The gate owns the session; cairn only
   * redirects.
   */
  logoutUrl: string;
  /** The gate's name for the hand-off page (default "your organization's sign-in"). */
  label?: string;
}

/**
 * A request the site's identity gate has already authenticated.
 * @beta
 */
export interface ResolvedIdentity {
  ok: true;
  /** Normalized (trim, lowercase) by the guard before the roster lookup and the log record. */
  email: string;
  /**
   * Advisory only: the roster row's `displayName` wins, and this is used only when the roster
   * row's is empty, capped at 120 characters. It reaches the commit author, so it is never
   * trusted over the roster.
   */
  displayName?: string;
}

/**
 * A request the site's identity gate could not authenticate.
 * @beta
 */
export interface IdentityFailure {
  ok: false;
  /**
   * For the log only, never rendered: `'missing'`, `'invalid'`, `'audience'`, `'issuer'`,
   * `'expired'`, `'no_email'`, `'keys'`, or a site's word; every reason is snake_case.
   */
  reason: string;
}

// A refusal reason that locks out the whole roster (a misconfigured gate), not just this one
// request, so it logs at error rather than warn.
const IDENTITY_OPERATOR_FAULT_REASONS = new Set(['audience', 'issuer', 'keys', 'error']);

// The cap, in characters, on the resolver's advisory displayName, matching MAX_DISPLAY_NAME in
// content-routes-media-shared.ts: the value reaches the git commit author, so it is bounded the
// same way any other author-controlled display string is.
const MAX_ADVISORY_DISPLAY_NAME = 120;

const LOGOUT_URL_PATTERN = /^\/(?![\\/])/;
// The forbidden set is deliberately every control character (0x00-0x1f, 0x7f), a backslash, and
// any whitespace.
const LOGOUT_URL_FORBIDDEN = /[\\\x00-\x1f\x7f\s]/;

/**
 * Validate `identity.logoutUrl` at construction (the OWASP unvalidated-redirects rule): a
 * root-relative path with no backslash, control character, or whitespace, or an absolute URL
 * whose parsed protocol is exactly `https:`. A root-relative candidate is checked again after
 * percent-decoding, since `/%2f%2fevil.example` decodes to the protocol-relative
 * `//evil.example` a browser would treat as an absolute redirect. Anything else throws rather
 * than admitting an open redirect at request time.
 */
function validateLogoutUrl(logoutUrl: string): void {
  if (isSafeLogoutUrl(logoutUrl)) return;
  throw new CairnError('config.declaration-invalid', {
    message: `cairn: identity.logoutUrl is not a safe redirect target: ${JSON.stringify(logoutUrl)}`,
  });
}

/**
 * The predicate {@link validateLogoutUrl} throws on, split out so every rejection is one `false`.
 * Exported for the logout redirect, which re-checks the value it reads off request locals.
 */
export function isSafeLogoutUrl(logoutUrl: string): boolean {
  if (LOGOUT_URL_FORBIDDEN.test(logoutUrl)) return false;
  if (LOGOUT_URL_PATTERN.test(logoutUrl)) {
    try {
      return LOGOUT_URL_PATTERN.test(decodeURIComponent(logoutUrl));
    } catch {
      return false;
    }
  }
  try {
    return new URL(logoutUrl).protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * The SvelteKit `Handle` that guards `/admin/**` and hardens admin responses.
 *
 * Wire it in `hooks.server.ts`. A site that has a hook sequences the guard last, so the site
 * hook sees every request and the guard owns admin gating. Past that first refusal, a path outside
 * `/admin` passes through untouched, so a public route's headers stay the site's. The one exception
 * is `/healthz?live=1`, where the guard sets `locals.cairnEditor` to the signed-in editor, or
 * deletes it when nobody is signed in or the lookup fails. It never refuses, logs, or sets a
 * header there, and `loadHealth` runs its live check only for an owner.
 *
 * It refuses before any route's load or action runs, in this order:
 *
 * 1. `CAIRN_DEV_BACKEND` set on the Worker env: a plain-text 503 on every path, admin or not,
 *    logged as `guard.refused` with `reason: 'dev_backend_in_prod'`, so a build that leaked its
 *    dev fixture fails loud rather than serving it. Skipped while the build prerenders.
 * 2. An admin request over http to a non-local host: a branded HTTPS help page (`reason: 'https'`).
 * 3. No `AUTH_DB` binding: a branded bindings-missing page on every admin path, the two public
 *    paths included (`reason: 'bindings'`).
 * 4. An unsafe admin request with a form content type, or with no `Content-Type` at all, that
 *    carries no valid double-submit token: a branded 403 (`reason: 'csrf'`). A sent `X-Cairn-CSRF`
 *    header decides outright, matching or not; only with no header sent does the guard read the
 *    `csrf` form field, from a body clone. A JSON POST is not screened here, so this check does not
 *    cover a hand-rolled JSON endpoint under `/admin`; such an endpoint verifies the token itself.
 *    SvelteKit's origin check refuses a form POST with a foreign `Origin` before any handle runs,
 *    so the guard adds no separate Origin check.
 * 5. Every admin path but `/admin/login` and `/admin/auth/confirm` needs a session: with no valid
 *    session cookie it throws `redirect(303, '/admin/login')`. With `identity` set, the resolver
 *    replaces the cookie, and a refusal, a throw, or an email with no roster row renders a branded
 *    refusal page instead.
 *
 * A resolved session lands on `locals.cairnEditor` with its capability resolved once, and
 * `locals.cairnAccess` gets `runtime.access`, or an empty map when the adapter declares none. A
 * role absent from the vocabulary still authenticates, at `none` capability, and logs
 * `auth.role.unknown`. Under identity mode `locals.cairnIdentity` is set on every admin path;
 * otherwise a value an earlier handle wrote there is deleted. A value an earlier handle wrote to
 * `locals.cairnEditor` is deleted on `/admin/login` and `/admin/auth/confirm`, which resolve no
 * session. The resolved response then gets the admin security headers,
 * `Strict-Transport-Security` included; the refusal pages and the login redirect carry no
 * `Strict-Transport-Security`.
 * @throws Error at construction when `identity.logoutUrl` is neither a safe root-relative path nor
 *  an absolute `https:` URL.
 * @remarks
 * Annotated `: Handle`, kit's type, under the interop carve-out
 * (`convention-interop-carve-out`): a host-ecosystem return type satisfies the engine's
 * contract-first-returns rule on its own, since the host ecosystem's convention wins over
 * cairn's `*Routes` grammar on a `Handle`-shaped return.
 * @scaffold
 */
// WATCH: the rebuilt cairn command's auth.role-wiring check is expected to match this call
// shape of createAuthGuard, so reshaping it needs that check updated in the same change.
export function createAuthGuard(config: AuthGuardConfig): Handle {
  const { runtime, identity } = config;
  const vocabulary: RolesDeclaration = runtime.roles ?? DEFAULT_ROLES;
  const access: AccessMap | undefined = runtime.access;
  // Validated once, at construction, not per request: an invalid logoutUrl is a site
  // misconfiguration, and failing fast here beats admitting an open redirect at request time.
  // The published snapshot below is what every admin path reads; identity.logoutUrl is never
  // re-read per request.
  if (identity) validateLogoutUrl(identity.logoutUrl);
  // Frozen so a downstream handler cannot mutate the published snapshot: a plain write would
  // otherwise silently poison it for every later request the same isolate serves, since the
  // guard closes over one instance for its whole lifetime rather than rebuilding it per request.
  const identitySnapshot = identity
    ? Object.freeze({ label: identity.label ?? "your organization's sign-in", logoutUrl: identity.logoutUrl })
    : undefined;
  /**
   * Prove who is making this request, through the identity gate or the session cookie, with the
   * capability resolved. It neither logs nor answers, so an admin path can refuse on the result
   * and the live health request can ignore it. A throw from the database passes through.
   */
  async function resolveEditor(event: CairnEvent): Promise<EditorResolution> {
    if (!identity) {
      const id = event.cookies.get(buildSessionCookieName(csrfSecure(event)));
      const row = id ? await resolveSession(env.AUTH_DB, id, Date.now()) : null;
      if (!row) return { ok: false, refusal: 'session' };
      return { ok: true, editor: { ...row, capability: resolveCapability(vocabulary, row.role) } };
    }
    // Identity mode replaces the session cookie entirely: the site's gate proves who is asking. A
    // throw from the gate is an operator fault, never a 500, so it refuses like any other failure.
    let resolved: ResolvedIdentity | IdentityFailure;
    try {
      resolved = await identity.resolve(event);
    } catch (err) {
      const message = (err instanceof Error ? err.message : String(err)).slice(0, 300);
      return { ok: false, refusal: 'identity', detail: 'error', error: message };
    }
    if (!resolved.ok) {
      // Coerced rather than trusted verbatim: IdentityFailure declares reason a string, but a
      // resolver outside the type system (plain JS, a mistyped ambient) can hand back null or
      // undefined, which would otherwise reach the log record and the Set lookup untyped.
      return { ok: false, refusal: 'identity', detail: String(resolved.reason ?? 'invalid') };
    }
    if (typeof resolved.email !== 'string' || resolved.email.trim() === '') {
      return { ok: false, refusal: 'identity', detail: 'invalid' };
    }
    // Normalized again inside findEditor, the store's invariant; normalizing here too keeps the
    // log record and the unrostered page showing what the lookup actually matched against.
    const email = resolved.email.trim().toLowerCase();
    const row = await findEditor(env.AUTH_DB, email);
    if (!row) return { ok: false, refusal: 'unrostered', email };
    // The roster row's displayName wins; the resolver's is advisory only, used solely when the
    // roster row's is empty, since it reaches the commit author and is never trusted over the
    // roster.
    const advisoryDisplayName = resolved.displayName?.trim().slice(0, MAX_ADVISORY_DISPLAY_NAME);
    return {
      ok: true,
      editor: {
        email: row.email,
        displayName: row.displayName || advisoryDisplayName || row.email,
        role: row.role,
        capability: resolveCapability(vocabulary, row.role),
      },
    };
  }

  /**
   * Set or clear `locals.cairnEditor` for the live health request. That request is public, so this
   * never refuses or logs.
   */
  async function nameEditor(event: CairnEvent): Promise<void> {
    let editor: Editor | undefined;
    try {
      const resolved = await resolveEditor(event);
      if (resolved.ok) editor = resolved.editor;
    } catch {
      // Nobody is named. A missing AUTH_DB binding lands here too.
    }
    if (editor) event.locals.cairnEditor = editor;
    else delete event.locals.cairnEditor;
  }

  return async function handle({ event, resolve }: HandleInput): Promise<Response> {
    const { pathname } = event.url;

    // Fail closed if the dev-backend flag is set in a deployed runtime. A Cloudflare Worker var
    // lands on the Worker env, the only source read. A correct production build already eliminated
    // the dev backend (the consumer gates it on a build-time define named at each call site), so a
    // set flag signals a polluted environment; refuse loudly. While the build prerenders there is
    // no Worker env (every read throws), and a prerendered page is static output no deployed
    // Worker serves through this handle, so the read waits for a real request.
    // This refusal is flag-set-alone, with no locality check, since the guard mounts only in a
    // production build (the dev branch replaces it entirely rather than running alongside it), so
    // there is no legitimate live-flag case for this handler to admit.
    if (!(await isBuilding()) && isDevBackendFlagSet(env[CAIRN_DEV_BACKEND_FLAG])) {
      // A preview path carries its token, which no log record holds.
      const logged = pathname.startsWith('/preview/') ? '/preview/*' : pathname;
      log.error('guard.refused', { reason: 'dev_backend_in_prod', path: logged });
      return new Response(CAIRN_DEV_BACKEND_MESSAGE, { status: 503 });
    }

    // Non-admin paths: nothing to guard. The live health check still has to know whether an owner
    // is asking, and only the guard knows how this site signs people in. SvelteKit checks a form
    // POST's Origin before any handle runs, on every route, so this guard adds no Origin check.
    if (!isAdminPath(pathname)) {
      if (await isLiveHealthRequest(event.url)) await nameEditor(event);
      return resolve(event);
    }

    // A deployed admin request over http never works: the magic-link form POST would meet
    // SvelteKit's origin check, which runs before any handle, and get an opaque 403. The help page
    // covers the GET an editor on a deployed-over-http site sees; the POST would meet that 403
    // first. This covers the public login/auth paths too, since that is where the form is served.
    // Local http (`vite dev`, `vite preview`) is exempt. `isLocalHost` here is UX only: it decides
    // whether to show the help page, never whether to grant access. The session gate below runs
    // regardless; do not repurpose this into an auth check.
    if (event.url.protocol === 'http:' && !isLocalHost(event.url.hostname)) {
      log.warn('guard.refused', { reason: 'https', path: pathname });
      return renderConditionResponse('edge.https-not-forced', { url: event.url });
    }

    // No auth store binding means no admin path can work: the gated views cannot resolve a
    // session, and a login or confirm POST would die in its action with a raw 500. That is an
    // operator fault, not a sign-in problem, so name the condition on every admin path, the
    // public ones included, instead of rendering a login form that can never succeed.
    if (!env.AUTH_DB) {
      log.error('guard.refused', {
        reason: 'bindings',
        conditionId: REASON_CONDITION.bindings,
        path: pathname,
      });
      return renderConditionResponse(REASON_CONDITION.bindings);
    }

    // Published on every admin path under identity mode, the public login and auth paths
    // included, since the magic-link handlers live only on those public paths and detect
    // identity mode by this field alone. The value is the snapshot validated at construction;
    // the guard is the only writer. identity.resolve itself is called only for a guarded
    // path or the live health request, never here.
    //
    // With no identity configured the field is cleared instead: locals is request-scoped state
    // a handle sequenced before the guard can write, and the magic-link handlers read this field
    // to pick their mode, so a value the guard did not set must not reach them.
    if (identitySnapshot) {
      event.locals.cairnIdentity = identitySnapshot;
    } else {
      delete event.locals.cairnIdentity;
    }

    // Admin: every unsafe form POST carries a valid double-submit token, else the branded
    // 403 before the route runs. This covers the public login/auth posts too. The header witness
    // decides outright when it was SENT at all, matching or not: a valid X-Cairn-CSRF header clears
    // the request without cloning the body, which is how the raw-body media upload (a text/plain
    // POST) passes CSRF, and a header that was sent but wrong (a stale value on a raw-body endpoint)
    // rejects on its verdict rather than falling through to the field path, whose "no csrf field"
    // failure would misreport the real cause. A custom header cannot be set cross-origin without a
    // CORS preflight, so it is as strong a token witness as the form field. Only with NO header sent
    // at all does the form-field path run and clone the body to read the token, the unchanged path
    // for every ordinary admin form post.
    if (isUnsafeFormRequest(event.request)) {
      const headerSent = event.request.headers.get('x-cairn-csrf') !== null;
      const verdict = headerSent
        ? csrfHeaderVerdict(event)
        : await csrfTokenVerdict(event);
      if (!verdict.ok) {
        // Presence-only: whether the session cookie was sent, never its value or a resolved
        // identity. This check runs before session resolution (below), so no editor is known yet.
        // The name derives through csrfSecure, the same call the CSRF pair uses: a
        // coherence change here, since an http, non-local admin request never reaches this
        // point at all (the https-help-page check above already refused it).
        const hasSession = event.cookies.get(buildSessionCookieName(csrfSecure(event))) !== undefined;
        log.warn('guard.refused', {
          reason: 'csrf',
          path: pathname,
          detail: verdict.detail,
          witness: headerSent ? 'header' : 'field',
          hasSession,
        });
        return renderConditionResponse('auth.csrf-token-invalid');
      }
    }

    if (!isPublicAdminPath(pathname)) {
      const resolved = await resolveEditor(event);
      if (!resolved.ok) {
        if (resolved.refusal === 'session') throw redirect(303, '/admin/login');
        if (resolved.refusal === 'unrostered') {
          // Capped at 320 characters, the same bound auth.link.requested applies, since this email
          // reaches both the log record and the rendered page.
          const rendered = resolved.email.slice(0, 320);
          log.warn('auth.identity.unknown', { email: rendered, path: pathname });
          return renderConditionResponse(IDENTITY_UNKNOWN_CONDITION, { email: rendered, label: identitySnapshot?.label });
        }
        // Every identity refusal serves the same branded page under the same log event; only the
        // level, the detail word, and (on a thrown resolve) the error text differ.
        const level = IDENTITY_OPERATOR_FAULT_REASONS.has(resolved.detail) ? 'error' : 'warn';
        log[level]('guard.refused', {
          reason: 'identity',
          path: pathname,
          conditionId: REASON_CONDITION.identity,
          detail: resolved.detail,
          ...(resolved.error === undefined ? {} : { error: resolved.error }),
        });
        return renderConditionResponse(REASON_CONDITION.identity, { label: identitySnapshot?.label });
      }
      const { editor } = resolved;
      // A role absent from the vocabulary (a pruned config, a hand-edited row) still authenticates
      // at none capability; only the log names it, so a stale config never locks the person out of
      // sign-in.
      if (!Object.hasOwn(vocabulary, editor.role)) {
        log.warn('auth.role.unknown', { email: editor.email, role: editor.role });
      }
      event.locals.cairnEditor = editor;
      // access ?? {}, not access: canReach and hasAccessRule agree on undefined and {} in every
      // branch (both fail closed on an unmapped target the same way), so this is behavior-
      // identical for a zero-config site. It buys section-action.ts a real signal: an absent
      // locals.cairnAccess then only ever means a route outside every hook's coverage, since the
      // guard and the dev backend's handle both attach a map on every admin path they cover.
      event.locals.cairnAccess = access ?? {};
    } else {
      // A public admin path resolves no session, so a value here came from a handle sequenced before
      // the guard. Clearing it keeps the action failure log from naming an editor nobody verified.
      delete event.locals.cairnEditor;
    }
    const response = await resolve(event);
    applySecurityHeaders(response.headers);
    return response;
  };
}

/**
 * Fail loudly (throw) rather than fall back to a soft `fail(403)` when an untyped caller passes
 * no cookie jar at all. `CairnEvent.cookies` is already typed `CookieJar` (non-nullable), so this
 * only fires for a caller outside the type system; narrows the return to a definite `CookieJar`
 * so the caller's CSRF check needs no further guard (`convention-auth-loud-postures`). The
 * exported CSRF helpers keep their strict, non-nullable `cookies: CookieJar` parameter type
 * deliberately: widening it to accept `undefined` would trade this compile-time contract for a
 * runtime throw, the inverse of the platform convention. The thrown message names only the jar,
 * never a cookie value.
 */
export function requireCookieJar(event: { cookies: CookieJar }): CookieJar {
  // WATCH: this branch is unreachable from any well-typed caller, since `cookies` is declared
  // non-nullable, so it is untested by construction. It goes live the moment CookieJar (or this
  // parameter) widens to admit null or undefined, and the consequence is worth remembering
  // before that happens: a direct caller of the CSRF helpers gets a raw 500 here rather than the
  // 403 the guard's path produces.
  if (!event.cookies) throw new Error('cairn: no cookie jar on this event');
  return event.cookies;
}

/**
 * For a protected load/action: the session the guard already resolved, or a login redirect.
 *  Takes {@link CairnEvent}, so every engine load/action and a site's real event satisfy it.
 *  Authentication only: it throws `redirect(303, '/admin/login')` only when no session was
 *  resolved at all, so a `none`-capability session passes. Call {@link requireOwner} or
 *  {@link requireAccess} to authorize.
 * @public
 */
export function requireSession(event: CairnEvent): Editor {
  const editor = event.locals.cairnEditor;
  if (!editor) throw redirect(303, '/admin/login');
  return editor;
}

/**
 * For the management surface: a signed-in owner, or 403 for anyone else.
 *  Throws `error(403)` for any session whose capability is not owner, and the same login redirect
 *  as {@link requireSession} when no session was resolved.
 * @public
 */
export function requireOwner(event: CairnEvent): Editor {
  const editor = requireSession(event);
  if (editor.capability !== 'owner') throw error(403, 'Owner access required');
  return editor;
}

/**
 * For the engine's content and admin-mutation surfaces: a signed-in owner or editor, or 403
 * for a none-capability session. The none contract: a none session still
 * authenticates and carries a populated `locals.cairnEditor`, so it passes through the
 * `CairnAdminShell` custom-route seam untouched; only the engine's content and roster loads
 * and actions call this and refuse it.
 */
export function requireEditor(event: CairnEvent): Editor {
  const editor = requireSession(event);
  if (editor.capability === 'none') throw error(403, 'Editor access required');
  return editor;
}

/**
 * For one of the engine's content or admin-mutation surfaces, beside its existing
 * `requireEditor` call: refuse with 403 when the site's declared access map denies this session's
 * role for `target` (a concept id or one of the fixed engine screens `validateAccessComposition`
 * enforces). A target absent from the map, or no map at all, always admits (`canReach`'s
 * zero-config floor), so a site that declares nothing sees no behavior change. Every denial emits
 * `auth.access.refused` with the editor's email, role, `target`, and `reason: 'role'`, the same
 * shape `requireAccess` emits. Unlike `requireAccess`, an unmapped target is never a fail-closed
 * misconfiguration here: an engine screen's route is always a legitimate destination, mapped or
 * not.
 *
 * Posture: permissive, mirroring `canReach`'s unmapped-target default; an engine screen's
 * mutations (save, publish, upload, and the rest) stay reachable to any editor-capability session
 * until a site names that screen in its map.
 */
export function requireEngineAccess(access: AccessMap | undefined, editor: Editor, target: string): void {
  if (canReach(access, editor, target)) return;
  const reason: AccessRefusedReason = 'role';
  log.warn('auth.access.refused', { email: editor.email, role: editor.role, target, reason });
  throw error(403, 'Access denied');
}

/**
 * For a site's custom route, the one-line authorization story: the session the guard already
 * resolved, checked against the site's declared access map (attached to `locals.cairnAccess`
 * alongside `editor`), or a 403. `target` defaults to `event.route.id`, never
 * `event.url.pathname`: on a catch-all route the request path is attacker-chosen while the route
 * id is not (the same reasoning `createSectionAction`'s `SectionActionOptions.target` follows, so
 * a route's load and its POST action agree on what they are checking). The derived default
 * drops route-group segments (`/admin/(app)/roster` reads as `/admin/roster`), so a map stays
 * keyed by URL shape, and resolves a parameterized route id verbatim (`/admin/posts/[id]`), so a
 * map keyed by its prefix still matches; a declared `target` is used exactly as given, never
 * normalized. So the common call is still `const editor = requireAccess(event);`. Every denial,
 * mapped or unmatched, emits `auth.access.refused` with the editor's email, role, the resolved
 * (normalized) target, and a `reason`: `'no_rule'` when the map has none for it, `'shadowed'` when
 * a dynamic segment hides the rule behind a deeper key, `'role'` for every other refusal.
 *
 * The unmatched case (the map has no rule at all for `target`) 403s every session, owner
 * included: this helper's contract is "this route opted into the map and the map has no opinion
 * on it," a misconfiguration made loud rather than an access decision, so `canReach`'s owner
 * bypass does not apply here. A route that wants the zero-config any-editor behavior should not
 * call this helper for that path. A null `event.route.id` (an unmatched request; a dispatched
 * load or action never actually sees one) falls back to a fixed constant that matches no
 * access-map key, never to the request path, so it fails closed the same way. A route with a
 * dynamic or rest parameter (`[id]`, `[...rest]`) also 403s every session, owner included, when
 * the map holds a key deeper than the parameter: the deeper key's literal text can never equal
 * the parameter's, so it can never be reached, and admitting through the shallower key instead
 * would silently make the deeper rule dead code (see `resolveHrefMatch`, `auth/access.ts`). A site
 * relying on such a route must declare `target` explicitly, the same warning
 * `SectionActionOptions.target` carries for its POST half.
 *
 * A `none`-capability session is admitted only when the matched rule names its role explicitly
 * (see `canReach`). A route every editor may reach takes a map rule naming their roles:
 * {@link requireSession} only authenticates, so it would admit a `none` session too.
 * @public
 */
export function requireAccess(event: CairnEvent, target?: string): Editor {
  const editor = requireSession(event);
  const resolvedTarget = target ?? buildRouteTarget(event.route.id);
  const access = event.locals.cairnAccess;
  const ruled = hasAccessRule(access, resolvedTarget);
  if (!ruled || !canReach(access, editor, resolvedTarget)) {
    const reason: AccessRefusedReason = ruled ? 'role' : resolveNoRuleReason(access, resolvedTarget);
    log.warn('auth.access.refused', { email: editor.email, role: editor.role, target: resolvedTarget, reason });
    throw error(403, localNoRuleMessage(reason, resolvedTarget, event.locals.cairnBackend) ?? 'Access denied');
  }
  return editor;
}
