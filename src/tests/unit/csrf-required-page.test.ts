import { describe, it, expect } from 'vitest';
import { refusalPage } from '../../lib/sveltekit/refusal-page.js';

describe('the CSRF refusal page', () => {
  it('renders a branded recovery page back to sign-in', () => {
    const html = refusalPage({ kind: 'csrf' });
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('href="/admin/login"');
    expect(html).toMatch(/sign-in|sign in/i);
    expect(html).not.toContain('<script');
    expect(html).not.toMatch(/<link[^>]+stylesheet/i);
  });
});
