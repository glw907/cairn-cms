import { describe, it, expect } from 'vitest';
import { buildCsrfCookieName, generateToken } from '../../lib/auth/crypto.js';

describe('CSRF crypto primitives', () => {
  it('prefixes the cookie name with __Host- only when secure', () => {
    expect(buildCsrfCookieName(true)).toBe('__Host-cairn_csrf');
    expect(buildCsrfCookieName(false)).toBe('cairn_csrf');
  });

  it('generates a url-safe 256-bit token that differs each call', () => {
    const token = generateToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(token.length).toBeGreaterThanOrEqual(43); // 32 bytes base64url, unpadded
    expect(generateToken()).not.toBe(token);
  });
});
