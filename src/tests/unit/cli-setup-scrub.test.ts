import { generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createScrubber } from '../../lib/cli/setup/scrub.js';

// Its base64 holds `+`, `/`, and `=`, and its URL-encoded form holds `%`, so all four forms differ.
const SECRET = 'ghs_~~~???>>>/Zq7+Wm3 Lk9';

function scrubberFor(...secrets: string[]): (text: string) => string {
  const scrubber = createScrubber();
  for (const secret of secrets) scrubber.add(secret);
  return scrubber.scrub;
}

describe('createScrubber: takes the secrets it holds out of text', () => {
  it("leaves setup's own words about the app's private key", () => {
    const scrubber = createScrubber();
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    scrubber.add(privateKey.export({ type: 'pkcs1', format: 'pem' }).toString());
    const words = "A push would publish the app's private key";
    expect(scrubber.scrub(words)).toBe(words);
  });

  it('removes a secret, its base64, base64url, and URL-encoded forms', () => {
    const bytes = Buffer.from(SECRET);
    const forms = [SECRET, bytes.toString('base64'), bytes.toString('base64url'), encodeURIComponent(SECRET)];
    expect(new Set(forms).size).toBe(4);
    const scrub = scrubberFor(SECRET);
    for (const form of forms) expect(scrub(`before ${form} after`)).toBe('before [removed] after');
  });

  it('removes any run of eight or more characters of a secret', () => {
    const scrub = scrubberFor(SECRET);
    for (let size = 8; size <= SECRET.length; size++) {
      for (let at = 0; at + size <= SECRET.length; at++) {
        expect(scrub(`(${SECRET.slice(at, at + size)})`)).toBe('([removed])');
      }
    }
    expect(scrub(`(${SECRET.slice(0, 7)})`)).toBe(`(${SECRET.slice(0, 7)})`);
  });

  it('removes a secret from a longer value in base64, wherever it starts', () => {
    const scrub = scrubberFor(SECRET);
    for (const before of ['', 'a', 'ab', 'x-access-token:']) {
      for (const encoding of ['base64', 'base64url'] as const) {
        const left = scrub(Buffer.from(`${before}${SECRET}`).toString(encoding)).split('[removed]');
        expect(left).toHaveLength(2);
        // What stays at the end is at most the last character and the padding.
        expect(left[1].length).toBeLessThanOrEqual(3);
        expect(left[0].length).toBeLessThanOrEqual(Math.ceil((before.length * 4) / 3));
      }
    }
  });

  it('removes every secret it holds, and one shorter than eight characters only when whole', () => {
    const scrub = scrubberFor('first-secret', 'pin-42');
    expect(scrub('first-secret and pin-42, first-secret')).toBe('[removed] and [removed], [removed]');
    expect(scrub('pin-4')).toBe('pin-4');
  });

  it('leaves text that holds no secret unchanged', () => {
    const text = 'GitHub answered 404: Not Found\n  at https://api.github.com/app 日本 🎉';
    expect(createScrubber().scrub(text)).toBe(text);
    expect(scrubberFor(SECRET, '')(text)).toBe(text);
    expect(scrubberFor(SECRET)('')).toBe('');
  });
});
