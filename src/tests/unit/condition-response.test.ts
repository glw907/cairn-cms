import { describe, it, expect } from 'vitest';
import { renderConditionResponse, REASON_CONDITION } from '../../lib/sveltekit/condition-response.js';
import { condition } from '../../lib/diagnostics/conditions.js';

describe('renderConditionResponse', () => {
  it('renders the branded HTTPS page over https for the https condition', async () => {
    const res = renderConditionResponse('edge.https-not-forced', { url: new URL('http://test.dev/admin') });
    expect(res.status).toBe(400);
    expect(res.headers.get('content-type')).toMatch(/text\/html/);
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    const body = await res.text();
    expect(body).toContain('Always Use HTTPS');
    expect(body).toContain('https://test.dev/admin');
  });

  it('leaves the sign-in token out of the HTTPS link', async () => {
    const token = 'sEcReT-t0ken_value123';
    const res = renderConditionResponse('edge.https-not-forced', {
      url: new URL(`http://test.dev/admin/auth/confirm?token=${token}`),
    });
    const body = await res.text();
    expect(body).not.toContain(token);
    expect(body).toContain('https://test.dev/admin/auth/confirm');
  });

  it('keeps the path and other parameters in the HTTPS link', async () => {
    const res = renderConditionResponse('edge.https-not-forced', {
      url: new URL('http://test.dev/admin/auth/confirm?next=%2Fadmin%2Fposts&token=abc123&view=list'),
    });
    const body = await res.text();
    const href = /href="(https:[^"]+)"/.exec(body)?.[1]?.replaceAll('&amp;', '&');
    expect(href).toBeDefined();
    const link = new URL(href!);
    expect(link.protocol).toBe('https:');
    expect(link.pathname).toBe('/admin/auth/confirm');
    expect(link.searchParams.get('next')).toBe('/admin/posts');
    expect(link.searchParams.get('view')).toBe('list');
    expect(link.searchParams.has('token')).toBe(false);
  });

  it('renders the branded CSRF recovery page for the token condition', async () => {
    const res = renderConditionResponse('auth.csrf-token-invalid');
    expect(res.status).toBe(403);
    expect(res.headers.get('content-type')).toMatch(/text\/html/);
    expect(await res.text()).toContain('Back to sign-in');
  });

  it('has no renderer for a condition only the doctor raises', () => {
    expect(() => renderConditionResponse('config.csrf-trusted-origins-wildcard')).toThrow(
      /no runtime renderer/,
    );
  });

  it('renders the branded operator-fault page for the bindings condition', async () => {
    const res = renderConditionResponse('config.bindings-missing');
    expect(res.status).toBe(500);
    expect(res.headers.get('content-type')).toMatch(/text\/html/);
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    const body = await res.text();
    expect(body).toContain(condition('config.bindings-missing').title);
    expect(body).toContain('AUTH_DB');
  });

  it('throws for an id with no renderer', () => {
    expect(() => renderConditionResponse('nope.not-real')).toThrow();
  });

  it('maps every guard reason to a registered condition', () => {
    for (const id of Object.values(REASON_CONDITION)) {
      expect(condition(id).id).toBe(id);
    }
  });
});
