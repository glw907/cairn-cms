import { describe, it, expect } from 'vitest';
import { createAuthRoutes } from '../../lib/sveltekit/auth-routes.js';
import type { MagicLinkLoginData } from '../../lib/sveltekit/auth-routes.js';
import { makeRecordingCookies } from './_auth-harness.js';
import { buildCsrfCookieName } from '../../lib/auth/crypto.js';
import type { CookieJar } from '../../lib/sveltekit/types.js';
import { testEvent } from '../helpers/test-event.js';
import { withTestEnv } from '../helpers/with-test-env.js';
import { runtime } from '../unit/_content-harness.js';

const routes = createAuthRoutes({ runtime: runtime() });

function loadEvent(url: string, cookies: CookieJar) {
  return testEvent({ url, cookies });
}

describe('auth loads issue a CSRF token', () => {
  it('loginLoad sets a __Host- csrf cookie and returns its value', () => {
    const cookies = makeRecordingCookies();
    // No locals.cairnIdentity on this event, so loginLoad's runtime result is always the
    // magic-link variant; the cast reflects that, not a widening of the declared return type.
    const data = routes.loginLoad(loadEvent('https://test.dev/admin/login', cookies)) as MagicLinkLoginData;
    expect(data.csrf).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(cookies.sets.find((s) => s.name === buildCsrfCookieName(true))?.value).toBe(data.csrf);
  });

  it('confirmLoad returns both the magic-link token and the csrf token', () => {
    const cookies = makeRecordingCookies();
    const data = routes.confirmLoad(loadEvent('https://test.dev/admin/auth/confirm?token=ml', cookies));
    expect(data.token).toBe('ml');
    expect(data.csrf).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('with no PUBLIC_ORIGIN configured, falls back to the request protocol', () => {
    const cookies = makeRecordingCookies();
    withTestEnv({ PUBLIC_ORIGIN: undefined }, () => routes.loginLoad(loadEvent('https://test.dev/admin/login', cookies)));
    expect(cookies.sets.find((s) => s.name === buildCsrfCookieName(true))).toBeDefined();
  });

  it('a configured PUBLIC_ORIGIN wins over the request protocol on a non-local host', () => {
    const cookies = makeRecordingCookies();
    withTestEnv({ PUBLIC_ORIGIN: 'https://test.dev' }, () =>
      routes.loginLoad(loadEvent('http://test.dev/admin/login', cookies)),
    );
    expect(cookies.sets.find((s) => s.name === buildCsrfCookieName(true))).toBeDefined();
  });
});
