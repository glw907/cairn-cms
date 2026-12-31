// The SvelteKit handlers for the magic-link flow, consumed by a site's thin route shims.
// The factory takes the composed runtime, which carries the site name and email sender config. The
// link goes out through the Worker's `EMAIL` binding, so tests fake that binding.
import { error, isHttpError, isRedirect, redirect } from '@sveltejs/kit';
import { requireOrigin, requireDb } from './require-bindings.js';
import {
  generateToken,
  hashToken,
  TOKEN_TTL_MS,
  SESSION_TTL_MS,
  SEND_COOLDOWN_MS,
  buildSessionCookieName,
  buildCsrfCookieName,
  buildCookieName,
} from '../auth/crypto.js';
import {
  findEditor,
  issueToken,
  consumeToken,
  createSession,
  deleteSession,
  hasRecentToken,
  rebindToken,
} from '../auth/store.js';
import { sendEmail, emailSendFailure, errorCode } from '../mail/send.js';
import { buildMagicLinkMessage } from '../auth/magic-link.js';
import { issueCsrfToken, csrfSecure } from './csrf.js';
import { isSafeLogoutUrl } from './guard.js';
import { log } from '../log/emit.js';
import { resolveRateLimit, type RateLimitLike } from '../cloudflare/rate-limit.js';
import { env } from './workers-env.js';
import type { CairnRuntime } from '../site/types.js';
import type { CairnEvent } from './types.js';

/**
 * The config `createAuthRoutes` takes: the composed runtime and an optional sign-in rate limit.
 * @beta
 */
export interface AuthRoutesConfig {
  /** The composed runtime; its `siteName` and `email` are the identity the magic-link email carries. */
  runtime: CairnRuntime;
  /**
   * Resolves an optional Workers `RateLimit` binding off the Worker env, for the sign-in request
   * (`?/request`) only. It is keyed by the requester's `CF-Connecting-IP` address, so everyone
   * behind one shared address (an office, a campus, a carrier NAT) draws on one budget: set a
   * generous limit, well above what a full roster signing in at once would use. A limited request
   * answers `throttled`, the same answer as the send cooldown. Degrade-to-open: an unresolved
   * binding, a request with no `CF-Connecting-IP` header, or a limiter that fails lets the
   * request through. So does a resolver that throws. Both failures are logged as
   * `auth.rate_limit_failed`. A SvelteKit `redirect()` or `error()` that the resolver or the
   * limiter's own call throws reaches the response unchanged, as it does from a
   * `createSectionAction` handler. Read the binding by name, as in
   * `(env) => env.LOGIN_LIMITER as RateLimitLike | undefined`.
   */
  rateLimit?: (env: Readonly<Record<string, unknown>>) => RateLimitLike | undefined;
}

/**
 * The request-action result, discriminated on `outcome`. The neutral and send-ok paths return
 * the identical `{ outcome: 'sent' }`, so the common case never leaks allowlist
 * membership. `requestAction` awaits the send, so the outcome reflects it: `send-error` means the
 * email could not be sent, and `throttled` means either that the same address asked again inside
 * the send cooldown, a signal that does reveal membership, or that the site's sign-in rate limit
 * refused the request, which a non-editor can read too.
 * @beta
 */
export type LoginRequestOutcome =
  | { outcome: 'sent' }
  | { outcome: 'send-error' }
  | { outcome: 'throttled' };

/**
 * The magic-link login page's data: the site name, a resolved `?error` code, and the CSRF
 * token the login form's hidden field carries.
 */
export interface MagicLinkLoginData {
  siteName: string;
  error: string | null;
  csrf: string;
}

/**
 * The hand-off page's data under identity mode: the gate's label, the only thing the page needs
 * to render "This site signs in through &lt;label&gt;." No nonce, no CSRF token; the page carries
 * no form.
 */
interface IdentityLoginData {
  identity: { label: string };
}

/**
 * The login page's data (`loginLoad`): the magic-link shape, or, under identity mode, the
 * hand-off shape discriminated by the presence of `identity`.
 */
export type LoginData = MagicLinkLoginData | IdentityLoginData;

/**
 * The confirm page's data (`confirmLoad`): the token to re-submit, the site name, a resolved
 * `?error` code, and the CSRF token the confirm form's hidden field carries.
 */
export interface ConfirmData {
  token: string;
  siteName: string;
  error: string | null;
  csrf: string;
}

/**
 * The pending-login cookie's base name, `__Host-` prefixed like every other cairn cookie when the
 * request resolves Secure. It holds the nonce that binds an emailed magic link to the browser
 * that asked for it; `requestAction` mints it, `confirmAction` requires it back, and both confirm
 * and logout clear it.
 */
const LOGIN_PENDING_COOKIE_BASE = 'cairn_login_pending';

/**
 * The `?error=` code a confirm redirects with when the submitted token fails to confirm and this
 * browser carries no pending-login cookie, whatever the failure's cause (an empty token field is the exception and always redirects with `expired`): a token bound to another
 * browser's nonce, an expired, unknown, or already-used token all redirect with it when the cookie
 * is absent. A browser that carries a cookie gets `expired` on any failed confirm. The two codes
 * stay distinct on the wire, and the pages word them identically: one instruction fixes both.
 *
 * Exported so a component compares against this value rather than a duplicated string literal.
 * The wire format is the literal below, so a site rendering its login page may compare
 * `data.error` against it too.
 * @beta
 */
export const NO_PENDING_REQUEST_ERROR = 'no-pending-request';

/**
 * How long the pending-login cookie outlives the token it was minted alongside, as a multiple of
 * {@link TOKEN_TTL_MS}. The cookie holds an opaque nonce whose only meaning is the `nonce_hash`
 * on a live token row, and a row dies with its ten-minute TTL, so a cookie that outlives it
 * grants nothing. What the longer life buys is the ordinary case: an editor who clicks a link
 * after the token expired arrives WITH their cookie and takes the `expired` redirect rather than the
 * `no-pending-request` one a cookie-less arrival takes.
 */
const PENDING_COOKIE_TTL_MULTIPLE = 6;

/**
 * Reuse this browser's unexpired pending-login nonce or mint a fresh one, and (re)set the cookie
 * that carries it. Both the login load and the request action call it, so a browser holds a nonce
 * from the moment it renders the sign-in form, before it has POSTed anything: two concurrent
 * cookie-less POSTs can otherwise mint two nonces, and whichever `Set-Cookie` the browser keeps
 * last may not be the one the surviving token row is bound to.
 *
 * Reuse-unexpired-or-mint, never unconditional rotation: a browser never sends back an expired
 * cookie, so a value that arrives is live, and rotating it on a throttled resend would point the
 * browser at a nonce no live token is bound to, locking the editor out of the link already in
 * their inbox. The read and the write sit in one synchronous step with no await between them.
 */
function mintOrReusePendingNonce(event: CairnEvent): string {
  const secure = csrfSecure(event);
  const pendingCookie = buildCookieName(LOGIN_PENDING_COOKIE_BASE, secure);
  const nonce = event.cookies.get(pendingCookie) ?? generateToken();
  event.cookies.set(pendingCookie, nonce, {
    path: '/',
    httpOnly: true,
    secure,
    sameSite: 'lax',
    maxAge: Math.floor((TOKEN_TTL_MS * PENDING_COOKIE_TTL_MULTIPLE) / 1000),
  });
  return nonce;
}

/**
 * The loggable name of a thrown value: its `name` when that is a plain identifier (a letter, then
 * letters and digits, at most 40), else undefined. A message is never logged, since a failure may
 * echo a secret in any encoding (a limiter its key, a mail transport the sign-in link, base64 or
 * quoted-printable included) and no masking of the literal text catches every form. The
 * identifier rule keeps a name set to the secret from carrying it.
 */
function failureName(error: unknown): string | undefined {
  const name = (error as { name?: unknown } | null)?.name;
  return typeof name === 'string' && /^[A-Za-z][A-Za-z0-9]{0,39}$/.test(name) ? name : undefined;
}

/**
 * The loggable form of a limiter failure: the error's name and a fixed message. A thrown value
 * with no plain name logs as `non-error throw`. A SvelteKit `redirect()` or `error()` never
 * reaches here, since the caller rethrows it.
 */
function describeLimiterFailure(error: unknown): string {
  const name = failureName(error);
  return name ? `${name}: rate limit call failed` : 'non-error throw';
}

/**
 * Whether the site's sign-in rate limit refuses this request. Degrade-to-open throughout: no
 * resolver, no `CF-Connecting-IP` header, no binding, a throwing resolver, or a failed limiter
 * call answers false. A SvelteKit `redirect` or `error` that the resolver or the limiter call throws
 * is the site's own answer, so it reaches the response unchanged. An absent header skips the
 * limiter rather than keying on a fallback, so a missing address can never become one bucket every
 * such request shares. The address is bounded to 64 characters in the key, and neither record
 * carries it.
 */
async function signInRateLimited(
  event: CairnEvent,
  resolve: AuthRoutesConfig['rateLimit'],
): Promise<boolean> {
  if (!resolve) return false;
  const address = event.request.headers.get('cf-connecting-ip');
  if (!address) return false;
  let error: unknown;
  try {
    const result = await resolveRateLimit(resolve(env), `login:${address.slice(0, 64)}`);
    if (result.outcome === 'limited') {
      log.warn('auth.rate_limited', { scope: 'login' });
      return true;
    }
    if (result.outcome !== 'failed') return false;
    error = result.error;
  } catch (err) {
    error = err;
  }
  // resolveRateLimit imports no kit symbol, so it returns a redirect() or error() the limiter call
  // threw as an ordinary failure. This check covers that and a throw from the resolver.
  if (isRedirect(error) || isHttpError(error)) throw error;
  log.warn('auth.rate_limit_failed', { scope: 'login', error: describeLimiterFailure(error) });
  return false;
}

/**
 * The loggable code of a send failure, such as `E_SENDER_NOT_VERIFIED`, or undefined. It takes
 * `errorCode`'s answer only when that is a plain upper-case code, since a custom transport may put
 * free text in its `code` property. A code `errorCode` read from the error's text is kept only
 * where whitespace or punctuation bounds it there. The sign-in token is base64url, so an `E_` run
 * inside it always touches a `-`, a `=`, or more token, and never counts.
 */
function loggableSendCode(error: unknown): string | undefined {
  const code = errorCode(error);
  if (!code || !/^[A-Z][A-Z0-9_]{0,63}$/.test(code)) return undefined;
  if ((error as { code?: unknown } | null)?.code === code) return code;
  return new RegExp(`(?:^|[\\s:(])${code}(?=$|[\\s:).,;])`).test(String(error)) ? code : undefined;
}

/**
 * The loggable form of a send failure: the error's name, a fixed message, and its loggable code.
 * A binding's thrown error may embed the failed message and with it the magic link, so its
 * message is never logged.
 */
function describeSendFailure(error: unknown, code: string | undefined): string {
  return `${failureName(error) ?? 'non-error throw'}: sign-in email send failed${code ? ` (${code})` : ''}`;
}

/**
 * Build the magic-link auth surface: the login and confirm loads, plus the request, confirm,
 * and logout actions, the handlers a site's sign-in routes call directly or `createCairnAdmin`
 * composes into its dispatch. The guard serves exactly two public admin paths, `/admin/login`
 * and `/admin/auth/confirm`; every other path under `/admin/auth/` sits behind the session gate.
 * The link goes out through the Worker's `EMAIL` binding.
 */
export function createAuthRoutes(config: AuthRoutesConfig): AuthRoutes {
  /**
   * POST /admin/login?/request. Looks the email up in the allowlist; on a match, issues a token,
   * emails the confirmation link, and awaits the send so the status reflects its outcome. The
   * neutral and send-ok responses are identical, so the common case never leaks membership.
   *
   * Under identity mode this 404s, raised before `requireDb`, before `request.formData()`, and
   * before any cookie write: the organization's gate is the only sign-in surface, and this
   * action mints nothing.
   */
  async function requestAction(event: CairnEvent): Promise<LoginRequestOutcome> {
    if (event.locals.cairnIdentity) throw error(404, 'Not found');
    const origin = requireOrigin(env);
    const db = requireDb(env);
    const form = await event.request.formData();
    const email = String(form.get('email') ?? '').trim().toLowerCase();
    // `email` here is unvalidated request input logged before the allowlist check, so bound the
    // logged value to the RFC 5321 maximum to cap an abusive record's size. A real editor's address
    // fits well under this; only a junk payload is truncated.
    log.info('auth.link.requested', { email: email.slice(0, 320) });

    const now = Date.now();
    // The pending-login nonce, set BEFORE anything branches on whether this email is an editor,
    // so all five exits below (rate-limited, send-ok, the non-editor neutral answer, throttled,
    // and send-failed) carry one byte-identical Set-Cookie. A cookie emitted only on the editor path
    // would be a one-request allowlist oracle sitting in the response headers, which is exactly
    // the leak the neutral answer exists to close. Only the server-side binding rides token issue.
    // `loginLoad` already ran this for any browser that rendered the sign-in form, so the usual
    // case here is a reuse, not a mint.
    const nonce = mintOrReusePendingNonce(event);

    // The sign-in rate limit runs here, after the pending cookie and before anything reads the
    // allowlist, so a limited answer is byte-identical to a throttled one for an editor and a
    // non-editor alike. A limited editor exits before the rebind below, so a requester sharing
    // that address can pause the anti-lockout recovery for the limiter's window, an accepted cost.
    if (await signInRateLimited(event, config.rateLimit)) return { outcome: 'throttled' };

    const editor = email ? await findEditor(db, email) : null;
    // Non-editor: byte-identical to the editor send-ok path, so the response body never leaks
    // membership. Response timing still differs (the editor path awaits the send), the side-channel
    // the design accepts as strictly weaker than the explicit throttled signal below.
    if (!editor) return { outcome: 'sent' };

    // Per-email cooldown: an editor who requested within the window gets the throttled signal rather
    // than a second email. This reveals editor membership, the deliberate relaxed-non-leak posture.
    // The rate limit above answers the same `throttled`, which blurs that signal only a little,
    // since a non-editor reads it only once the limit trips.
    if (await hasRecentToken(db, email, now - SEND_COOLDOWN_MS)) {
      // Rebind the live token to THIS browser before answering, deliberately, with no new email
      // sent. Without it the same-browser binding is a lockout: an attacker POSTing this form
      // once a minute keeps the live row bound to their nonce, and this very cooldown then
      // throttles the editor's recovery re-request, so the editor can neither confirm the link
      // sitting in their inbox nor earn a new one. The intended semantics are last-requester-wins,
      // and they cost nothing an attacker did not already have: the email only ever goes to the
      // editor's address, so asking grants no token, and the editor recovers by simply asking
      // again.
      //
      // No new token, no send, and the cooldown window is untouched, so the response is
      // byte-identical to a throttled answer that rebound nothing. This is a server-side write
      // and a log record only; anything observable in the response would reintroduce an oracle
      // the neutral exits close. rebindToken's WHERE holds the expiry, unbound-row, and
      // same-nonce guards, and its outcome names only what that one statement knows.
      //
      // The record is what makes the lockout attempt visible: one is the ordinary recovery after
      // a request from a second browser, and a run of them for one address is someone else
      // requesting that address's links. It carries the email, like its sibling token events, and
      // never the nonce or its hash, which are the credential this whole binding turns on.
      const rebind = await rebindToken(db, email, await hashToken(nonce), now);
      if (rebind.outcome === 'rebound') log.info('auth.token.rebound', { email });
      return { outcome: 'throttled' };
    }

    const token = generateToken();
    await issueToken(db, email, await hashToken(token), now + TOKEN_TTL_MS, now, await hashToken(nonce));
    log.info('auth.token.minted', { email, expiresAt: now + TOKEN_TTL_MS });
    const link = `${origin}/admin/auth/confirm?token=${encodeURIComponent(token)}`;
    // The token row is the security-critical write the email depends on, so it is awaited first.
    // The send is now awaited too (no waitUntil backgrounding), so its outcome drives the response:
    // confirm the link went out before telling an editor to check their inbox. The cost is one
    // email-API round trip on the login POST, the right trade for a login flow.
    try {
      await sendEmail(env.EMAIL, buildMagicLinkMessage({ to: email, siteName: config.runtime.siteName, sender: config.runtime.email, link }));
    } catch (err) {
      // Map the binding failure to its registered condition (carried as a CairnError with the
      // original as cause), and log the greppable code plus the conditionId so the next onboarding
      // gap reads straight to its fix. The editor sees only a generic message, never this detail.
      const failure = emailSendFailure(err);
      const code = loggableSendCode(err);
      log.error('auth.link.send_failed', { email, error: describeSendFailure(err, code), code, conditionId: failure.conditionId });
      // A plain 200 with a status field, not fail(): the result stays one uniform union for the
      // page, and the failure is already observable through the error-level log record.
      return { outcome: 'send-error' };
    }
    return { outcome: 'sent' };
  }

  /**
   * GET /admin/login. Public. Carries the site name, an optional `?error`, and the CSRF token.
   *
   * It also leaves the pending-login nonce in this browser, the same reuse-or-mint the CSRF token
   * already gets, so the browser holds one before it POSTs anything. Two concurrent cookie-less
   * POSTs would otherwise each mint their nonce, and the browser keeps only one of the two
   * `Set-Cookie` values, which may not be the one the surviving token row is bound to.
   *
   * Under identity mode this returns the hand-off shape instead: no pending-login nonce minted,
   * no CSRF token issued, since the page carries no form for either to protect.
   */
  function loginLoad(event: CairnEvent): LoginData {
    if (event.locals.cairnIdentity) return { identity: { label: event.locals.cairnIdentity.label } };
    mintOrReusePendingNonce(event);
    return {
      siteName: config.runtime.siteName,
      error: event.url.searchParams.get('error'),
      csrf: issueCsrfToken(event),
    };
  }

  /**
   * GET /admin/auth/confirm. Renders the confirm page and consumes nothing; only the POST
   * verifies. Sets Referrer-Policy: strict-origin, which sends only the origin on a cross-origin
   * navigation, so the token in this URL's query string never reaches a referrer, and
   * issues the CSRF token so the confirm form can render the hidden field.
   *
   * Under identity mode this 404s, raised before any cookie write: there is no magic link to
   * confirm.
   */
  function confirmLoad(event: CairnEvent): ConfirmData {
    if (event.locals.cairnIdentity) throw error(404, 'Not found');
    event.setHeaders({ 'Referrer-Policy': 'strict-origin' });
    return {
      token: event.url.searchParams.get('token') ?? '',
      siteName: config.runtime.siteName,
      error: event.url.searchParams.get('error'),
      csrf: issueCsrfToken(event),
    };
  }

  /**
   * POST /admin/auth/confirm. Requires the pending-login cookie the request action left in this
   * browser, then hashes the submitted token and consumes it atomically against that nonce. A
   * valid token yields the email; the handler creates a session, sets the cookie, and redirects
   * to /admin. An invalid, replayed, or expired token redirects to the login page.
   *
   * The same-browser check lives inside the consuming `DELETE`'s predicate, so a link opened
   * in another browser (a mail scanner following the link, an attacker putting their link in
   * front of a victim) refuses without burning the token the requesting browser can still use:
   * the row is not deleted unless its `nonce_hash` matches.
   *
   * One residual the rebind leaves, stated narrowly rather than claimed away: someone who holds a
   * FORWARDED token can still make it work, by posting the request form for that address inside
   * the send cooldown, which rebinds the row to their browser (`rebindToken`). It takes both
   * the token and the form, and only inside the window; outside it, their request mints a new
   * token and destroys the forwarded one instead. Forwarding a link therefore remains a real way
   * to hand over an account, which is the thing to tell an editor, and the binding is what stops
   * the passive cases above.
   *
   * A browser carrying no pending cookie is NOT short-circuited before the consume. It passes
   * `null`, which is exactly what an unbound row (`nonce_hash IS NULL`, written before
   * migrations/0004_login_nonce.sql, by `create-cairn-site`'s bootstrap INSERT, or by a
   * hand-seeded recovery row) needs in order to stay confirmable; a bound row compares against
   * NULL in SQL, which is never true, so it is neither consumed nor confirmed and the handler
   * falls through to the no-pending-request redirect below. A present-but-wrong nonce is
   * indistinguishable from a stale link and reads as expired.
   *
   * Under identity mode this 404s, raised before `requireDb`, before `request.formData()`, and
   * before any cookie write: there is no magic link to consume.
   */
  async function confirmAction(event: CairnEvent): Promise<never> {
    if (event.locals.cairnIdentity) throw error(404, 'Not found');
    const db = requireDb(env);
    const form = await event.request.formData();
    const token = String(form.get('token') ?? '');
    if (!token) throw redirect(303, '/admin/login?error=expired');

    // One variable for the whole handler: this same `secure` names the pending cookie read and
    // deleted here, the session cookie set below, and the CSRF cookie rotated after it.
    const secure = csrfSecure(event);
    const pendingCookie = buildCookieName(LOGIN_PENDING_COOKIE_BASE, secure);
    const nonce = event.cookies.get(pendingCookie);

    const now = Date.now();
    const email = await consumeToken(db, await hashToken(token), now, nonce ? await hashToken(nonce) : null);
    // A failed confirm leaves the pending cookie alone. Deleting it here would turn one mistyped
    // or stale attempt into a lockout: the next click would refuse for the absent cookie instead,
    // and the editor would have to notice they must request the link again from this browser.
    //
    // Which code the redirect carries is decided here, after the consume, since only the consume's
    // predicate knows whether the row was bound. A cookie-less browser whose confirm failed gets
    // the distinct no-pending-request code, whatever the cause (a row bound to another browser,
    // an expired, unknown, or spent token); a browser that carries a cookie, including a
    // present-but-wrong nonce, gets expired. The login page words both the same.
    if (!email) {
      if (!nonce) {
        log.warn('auth.link.refused', { reason: 'no_pending_cookie' });
        throw redirect(303, `/admin/login?error=${NO_PENDING_REQUEST_ERROR}`);
      }
      throw redirect(303, '/admin/login?error=expired');
    }
    log.info('auth.token.confirmed', { email });

    // A re-login from a browser that still holds a session replaces that row rather than adding
    // a second one. The prior id is read here, after the consume returned an email, so a failed
    // confirm changes nothing, and under both cookie-name forms, as logoutAction reads it.
    const priorIds = [buildSessionCookieName(secure), buildSessionCookieName(!secure)]
      .map((name) => event.cookies.get(name))
      .filter((value): value is string => !!value);
    const id = generateToken();
    await createSession(db, id, email, now + SESSION_TTL_MS, now, priorIds);
    log.info('auth.session.created', { email });
    // The nonce has done its job; a spent pending cookie left in the browser would outlive the
    // token it was bound to. `secure` here is the same variable the pending cookie was read
    // under above, one csrfSecure call for the whole handler: the session cookie
    // used to derive `secure` from the bare `event.url.protocol`, independently of the CSRF
    // pair's PUBLIC_ORIGIN-aware derivation, which could resolve the cookies to different
    // `secure` values on one request. An https request always resolves Secure either way;
    // PUBLIC_ORIGIN can only raise a non-https request's answer, never lower it.
    event.cookies.delete(pendingCookie, { path: '/', secure });
    event.cookies.set(buildSessionCookieName(secure), id, {
      path: '/',
      httpOnly: true,
      // __Host- needs Secure unconditionally on https; local http dev drops the prefix and Secure.
      secure,
      sameSite: 'lax',
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
    });

    // Rotate the CSRF token now that the session exists, so a value fixed on this browser before
    // sign-in cannot carry into the authenticated session. Deleting first is what forces the mint:
    // issueCsrfToken reuses a present cookie by design.
    //
    // This is a deliberate exception to issueCsrfToken's never-rotate rule, which exists so a
    // second open admin tab's already-rendered form field keeps matching the cookie. At this
    // instant another open tab holds at most a sign-in form, which is meaningless once this
    // session is signed in, except when an already-signed-in browser re-authenticates through
    // /admin/auth/confirm (one of the two public admin paths): another tab there can hold a real authenticated
    // form whose field then mismatches the rotated cookie, taking one generic 403 (detail
    // mismatch, witness field) that a reload recovers from. Rotating at any later point would
    // break a real authenticated form outside that narrow case, and binding the token to
    // authentication epochs outweighs the self-healing edge, which is why this is the only place
    // it happens.
    event.cookies.delete(buildCsrfCookieName(secure), { path: '/', secure });
    issueCsrfToken(event);
    throw redirect(303, '/admin');
  }

  /**
   * POST /admin?/logout. Clears both cookies first, so a fault below still kills the
   *  browser-side credentials rather than leaving the session both server- and client-side valid
   *  (the cookie is the only thing a subsequent request can present); then best-effort deletes
   *  the session row. The CSRF cookie is deleted alongside the session cookie: a persistent
   *  double-submit token must not survive a sign-out.
   *
   *  Each delete carries the same `secure` flag its setter used, since SvelteKit's delete
   *  defaults `secure` on for every host but `localhost` itself, and a browser discards a Secure
   *  `Set-Cookie` sent over http, which would leave both cookies alive on an http dev host such as
   *  `127.0.0.1`.
   *
   *  Belt-and-braces: BOTH cookie-name forms delete for BOTH cookies
   *  (bare and `__Host-`, session and CSRF), each with its matching `secure`, not just the one
   *  `csrfSecure` derives for this request. A `PUBLIC_ORIGIN` change between login and logout
   *  changes which name this request's derivation produces, and the bare-derived-name-only
   *  delete would strand whichever form the browser actually holds from the earlier login. The
   *  session id to invalidate is read the same way: from the derived name first, the other form
   *  when that one is absent, so a stranded id is found too.
   *
   *  The `auth.session.destroyed` record names the email the deleted row carried, read back from
   *  the delete's `RETURNING`: this action reads the session cookie, never `locals.cairnEditor`,
   *  so the row is the only place the subject exists. It fires only when a row
   *  was actually destroyed AND was still live at the moment of deletion (its `expires_at` in the
   *  future); the delete itself stays unconditional either way, so an already-expired row is
   *  still removed, just not recorded as a sign-out.
   *
   *  A `deleteSession` fault is caught and logged here, never rethrown to `viewAction`'s generic
   *  `fail(500)`: this action posts to the bare `/admin`, whose load (`indexLoad`) always
   *  redirects away before ever rendering a component that reads `form`, so a `fail()` here would
   *  be silently discarded. The editor is already signed out either way, so the redirect to
   *  `/admin/login` stays unconditional; a lingering D1 row with no valid cookie presenting it is
   *  not reachable.
   *
   *  Under identity mode there is no cairn session to delete (the guard never creates one), so
   *  that step is skipped; every cookie delete above still runs (a stale cookie from a mode
   *  switch is still worth clearing), `requireDb` still guards the call, and the redirect target
   *  is the gate's `logoutUrl` rather than `/admin/login`, so signing out also ends the
   *  gate's session.
   */
  async function logoutAction(event: CairnEvent): Promise<never> {
    const db = requireDb(env);
    // One variable, one csrfSecure call: the session cookie used to derive
    // `secure` independently from the CSRF pair's derivation. `!secure` is this same value's
    // complement, not a second independent derivation.
    const secure = csrfSecure(event);
    const id =
      event.cookies.get(buildSessionCookieName(secure)) ?? event.cookies.get(buildSessionCookieName(!secure));
    event.cookies.delete(buildSessionCookieName(secure), { path: '/', secure });
    event.cookies.delete(buildSessionCookieName(!secure), { path: '/', secure: !secure });
    event.cookies.delete(buildCsrfCookieName(secure), { path: '/', secure });
    event.cookies.delete(buildCsrfCookieName(!secure), { path: '/', secure: !secure });
    // The pending-login nonce is a cairn-owned credential too, so a sign-out clears it. One
    // name form only, the form this request derives: a stranded nonce under the other form names a token
    // row that its ten-minute TTL has already swept, so nothing can confirm against it.
    event.cookies.delete(buildCookieName(LOGIN_PENDING_COOKIE_BASE, secure), { path: '/', secure });
    if (!event.locals.cairnIdentity && id) {
      try {
        // The record fires only when a row was actually destroyed and was still live, and names
        // the email that row carried: a cookie naming no row, or one naming an already-expired
        // row, destroys nothing worth recording, and a record for either would claim a sign-out
        // that never happened.
        const deleted = await deleteSession(db, id);
        if (deleted !== null && deleted.expiresAt > Date.now()) {
          log.info('auth.session.destroyed', { email: deleted.email });
        }
      } catch (err) {
        log.error('auth.session.destroy_failed', { error: String(err) });
      }
    }
    // The guard admits only a root-relative path or an https URL as logoutUrl, at construction,
    // but locals is request-scoped state any handle can write, and a handle sequenced after the
    // guard can overwrite it. So the value is re-checked here against the same rule, and a
    // failing one falls back to the login page. A root-relative target stays on this site; an
    // absolute one is allowed out to its origin and nowhere else.
    const configured = event.locals.cairnIdentity?.logoutUrl;
    const target = typeof configured === 'string' && isSafeLogoutUrl(configured) ? configured : '/admin/login';
    if (target.startsWith('/')) throw redirect(303, target);
    throw redirect(303, target, { external: [new URL(target).origin] });
  }

  return { loginLoad, requestAction, confirmLoad, confirmAction, logoutAction };
}

/**
 * What `createAuthRoutes` returns: the magic-link login, confirm, and logout handlers. The view
 * components post the named actions `request`, `confirm`, and `logout`; a `default` action never
 * receives a named post.
 */
export interface AuthRoutes {
  /** The `/admin/login` load; under identity mode it returns the hand-off shape and mints no nonce or CSRF token. */
  loginLoad: (event: CairnEvent) => LoginData;
  /** The `?/request` action on `/admin/login`: awaits the send and resolves a {@link LoginRequestOutcome}; 404s under identity mode. */
  requestAction: (event: CairnEvent) => Promise<LoginRequestOutcome>;
  /** The `/admin/auth/confirm` load: renders the confirm form and consumes nothing; 404s under identity mode. */
  confirmLoad: (event: CairnEvent) => ConfirmData;
  /** The `?/confirm` action: consumes the token, starts a session, and redirects to `/admin`; a failed confirm redirects to the login page with an `?error=` code; 404s under identity mode. */
  confirmAction: (event: CairnEvent) => Promise<never>;
  /** The `?/logout` action the shell posts on `/admin`: clears the cookies and any session row, then redirects to `/admin/login`, or to the identity gate's `logoutUrl`. */
  logoutAction: (event: CairnEvent) => Promise<never>;
}
