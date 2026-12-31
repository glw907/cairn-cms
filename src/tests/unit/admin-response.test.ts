import { describe, it, expect } from 'vitest';
import { applySecurityHeaders, brandedAdminPage } from '../../lib/sveltekit/admin-response.js';

describe('admin-response helpers', () => {
  it('applies the baseline security headers, HSTS at max-age alone', () => {
    const headers = new Headers();
    applySecurityHeaders(headers);
    expect(headers.get('X-Frame-Options')).toBe('DENY');
    expect(headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(headers.get('Content-Security-Policy')).toBe("frame-ancestors 'none'; base-uri 'none'");
    expect(headers.get('Strict-Transport-Security')).toBe('max-age=63072000');
  });

  // Under Lax the cookie is re-set far less often (issueCsrfToken re-anchors Max-Age on a present
  // cookie rather than a fresh Set-Cookie), which removed an accidental Set-Cookie cache
  // suppressor on admin HTML that embeds the CSRF token and the editor's identity.
  it('marks the admin response private and never cached', () => {
    const headers = new Headers();
    applySecurityHeaders(headers);
    expect(headers.get('Cache-Control')).toBe('private, no-store');
  });

  it('tells crawlers not to index or follow an admin response', () => {
    const headers = new Headers();
    applySecurityHeaders(headers);
    expect(headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    expect(brandedAdminPage(400, 'x').headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  });

  it('omits Strict-Transport-Security entirely when asked, keeping the other headers', () => {
    const headers = new Headers();
    applySecurityHeaders(headers, { omitHsts: true });
    expect(headers.get('Strict-Transport-Security')).toBeNull();
    expect(headers.get('X-Frame-Options')).toBe('DENY');
    expect(headers.get('Referrer-Policy')).toBe('strict-origin');
  });

  it('builds a branded html response, private/no-store and hardened', () => {
    const res = brandedAdminPage(400, '<!doctype html><p>hi</p>');
    expect(res.status).toBe(400);
    expect(res.headers.get('content-type')).toMatch(/text\/html/);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
  });

  // RFC 6797 section 8.1 makes a received STS header REPLACE the cached policy, so a rejection page
  // sending max-age alone would unpin the subdomains a browser's cached policy covers. The CSRF
  // rejection is reachable by any cross-site POST with no session, so that would be a repeatable
  // downgrade any page on the web could trigger. Omitting writes nothing.
  it('sends no Strict-Transport-Security on a rejection page, so it cannot downgrade a pinned policy', () => {
    const res = brandedAdminPage(403, '<!doctype html><p>denied</p>');
    expect(res.headers.get('Strict-Transport-Security')).toBeNull();
  });
});
