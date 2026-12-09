// cairn-cms: the one module through which the admin's scripts reach the server. It holds the admin's
// only `fetch` and the only place that writes the CSRF header, so a scripted request (a preview, a
// bulk apply, a scan, an upload) can't forget the token. A component reads the token getter once
// with `useCsrfToken()` during its init, since a Svelte context is readable only then, and passes it
// to `postAdminAction` or `sendAdminRequest`, which call it at send time.
import { getContext } from 'svelte';
import { deserialize } from '$app/forms';
import { CSRF_CONTEXT_KEY } from './csrf-context.js';

/** The CSRF token getter the admin layout provides, or `undefined` outside an admin layout. */
export type CsrfToken = (() => string | undefined) | undefined;

/**
 * A request's options, with its headers as a plain record so the CSRF header can be added beside
 * the caller's own.
 */
export type AdminRequestInit = Omit<RequestInit, 'headers'> & { headers?: Record<string, string> };

/**
 * The outcome of `postAdminAction`: a typed success payload, or a fail-closed miss carrying
 * whatever data a parsed failure response supplied (`undefined` for a network throw) plus
 * `sessionExpired` when the miss was specifically the guard's expired-session redirect. Most
 * callers fold `sessionExpired` into their generic failure branch; a caller that shows a distinct
 * "sign in again" message reads it.
 */
export type ActionOutcome<T> =
  | { ok: true; data: T }
  | { ok: false; data?: unknown; sessionExpired?: boolean };

/**
 * Read the admin layout's CSRF token getter. Call it once, as a top-level statement of a
 * component's script, because `getContext` works only during a component's init.
 */
export function useCsrfToken(): CsrfToken {
  return getContext<CsrfToken>(CSRF_CONTEXT_KEY);
}

const CSRF_HEADER = 'X-Cairn-CSRF';

/** Stands in for the page where there is none, so only a URL that names no origin of its own passes. */
const NO_PAGE = new URL('http://cairn.invalid/');

/**
 * Whether `url` names the page's own origin. It resolves against the document's base URL, the base
 * `fetch` uses, so a `<base>` element can't send a checked URL elsewhere. A URL that doesn't parse
 * counts as another origin.
 */
function isSameOrigin(url: string): boolean {
  const page = typeof location === 'undefined' ? NO_PAGE : location;
  const base = typeof document === 'undefined' ? page.href : document.baseURI;
  try {
    return new URL(url, base).origin === page.origin;
  } catch {
    return false;
  }
}

/**
 * Send `init` to `url` with the CSRF header added beside the caller's headers, and return the raw
 * response. The token sent is always the getter's: a CSRF header the caller passes, in any letter
 * case, is replaced. The getter is called at send time. A token rotated since the component's init
 * is the one sent. A missing getter sends an empty token, which the guard refuses. A URL whose
 * origin, resolved against the document's base URL as `fetch` resolves it, differs from the page's
 * rejects and sends nothing, so the token never leaves the site. With no page, as in a test, only a relative URL is sent. A network
 * failure rejects, as `fetch` does.
 */
export function sendAdminRequest(csrf: CsrfToken, url: string, init: AdminRequestInit): Promise<Response> {
  if (!isSameOrigin(url)) {
    return Promise.reject(new TypeError(`cairn: refused an admin request to another origin: ${url}`));
  }
  const headers = Object.fromEntries(
    Object.entries(init.headers ?? {}).filter(([name]) => name.toLowerCase() !== CSRF_HEADER.toLowerCase()),
  );
  headers[CSRF_HEADER] = csrf?.() ?? '';
  return fetch(url, { ...init, headers });
}

/**
 * Send `init` to `url` through `sendAdminRequest` and parse the response as a SvelteKit
 * `ActionResult` envelope via `deserialize`. A network throw, a refused origin, and a non-success
 * envelope all resolve to `{ ok: false }` (the fail-closed branch), so the caller's default-failure
 * object handles them alike; a success envelope with falsy `data` also resolves fail-closed, matching
 * the action-result contract (a success always carries data here). A caller that posts with
 * `redirect: 'manual'` sees the guard's expired-session 303 as an opaque, status-0 response with no
 * parseable body; that case resolves to `{ ok: false, sessionExpired: true }` before the parse is
 * attempted.
 */
export async function postAdminAction<T>(csrf: CsrfToken, url: string, init: AdminRequestInit): Promise<ActionOutcome<T>> {
  let result: { type: string; data?: unknown };
  try {
    const res = await sendAdminRequest(csrf, url, init);
    if (res.type === 'opaqueredirect' || res.status === 0) {
      return { ok: false, sessionExpired: true };
    }
    result = deserialize(await res.text()) as { type: string; data?: unknown };
  } catch {
    return { ok: false };
  }
  if (result.type === 'success' && result.data) {
    return { ok: true, data: result.data as T };
  }
  return { ok: false, data: result.data };
}
