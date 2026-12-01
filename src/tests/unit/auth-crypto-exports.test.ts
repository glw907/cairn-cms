import { describe, it, expect } from 'vitest';
import * as authCrypto from '../../lib/auth-crypto/index.js';

// generateCsrfToken and generateSessionId were byte-identical to generateToken under a second
// name. The engine now calls generateToken for both, and the barrel must not bring either back.
const DEMOTED = ['generateCsrfToken', 'generateSessionId'];

describe('auth-crypto exports', () => {
  it('exposes exactly the four crypto primitives', () => {
    const names = Object.keys(authCrypto).sort();
    expect(names).toEqual(['buildCookieName', 'compareTokens', 'generateToken', 'hashToken']);
  });

  it('omits the demoted generator aliases', () => {
    for (const name of DEMOTED) {
      expect(name in authCrypto).toBe(false);
    }
  });

  it('generateToken returns a url-safe 256-bit token', () => {
    expect(authCrypto.generateToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('hashToken returns a lowercase hex SHA-256 digest', async () => {
    expect(await authCrypto.hashToken('anything')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('buildCookieName applies the __Host- prefix when secure', () => {
    expect(authCrypto.buildCookieName('x', true)).toBe('__Host-x');
  });
});
