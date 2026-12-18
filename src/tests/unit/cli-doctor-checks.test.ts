// The checks `cairn doctor` runs, each read apart from the runner: what it reads, and the state it
// settles on. The runner and the reports are `cli-doctor.test.ts`'s.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { csrfTrustedOrigins } from '../../lib/cli/doctor/csrf.js';
import { noReferrerBlanket } from '../../lib/cli/doctor/referrer.js';
import type { LoadedSite } from '../../lib/vite/site-loader.js';

const made: string[] = [];
afterAll(() => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true });
});

/** A throwaway folder holding `files`, each at its relative path. */
function folder(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'cairn-doctor-check-'));
  made.push(dir);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

/** A loaded site whose Kit options are `kitOptions`. */
function loaded(kitOptions: LoadedSite['kitOptions']): LoadedSite {
  return { root: '/site', manifestOptions: { configModule: '/src/site/cairn.config.ts' }, kitOptions, mediaBucketBinding: undefined };
}

/** The csrf check's result over a site whose Kit resolved `trustedOrigins`. */
const csrfWith = (trustedOrigins: unknown[]) => csrfTrustedOrigins.run({ dir: '/site', site: loaded({ csrf: { trustedOrigins } }) });

describe('config.csrf-trusted-origins', () => {
  it('reports unknown with a reason when the loader returns no Kit options', async () => {
    const result = await csrfTrustedOrigins.run({ dir: '/site', site: loaded(undefined) });
    expect(result.state).toBe('unknown');
    expect(result.detail).toBe("the installed SvelteKit doesn't expose its resolved options, so csrf.trustedOrigins couldn't be read");
  });

  it('fails on a * entry', async () => {
    const result = await csrfWith(['https://example.com', '*']);
    expect(result.state).toBe('fail');
    expect(result.detail).toBe('csrf.trustedOrigins holds "*", which turns the check off on every route');
  });

  it('fails on a null entry', async () => {
    const result = await csrfWith(['null']);
    expect(result.state).toBe('fail');
    expect(result.detail).toBe('csrf.trustedOrigins holds "null", which admits a POST from any opaque origin, such as a sandboxed iframe');
  });

  it('passes an empty list, and passes listed origins with a note on a plain-http public one', async () => {
    expect((await csrfWith([])).state).toBe('pass');
    const result = await csrfWith(['https://pay.example.com', 'http://example.org', 'http://localhost:5173']);
    expect(result.state).toBe('pass');
    expect(result.detail).toContain(' http://example.org uses plain http');
    expect(result.detail).not.toContain('http://localhost:5173 uses plain http');
  });
});

/** The referrer check's result over a folder holding `files`. */
const referrerIn = (files: Record<string, string>) => noReferrerBlanket.run({ dir: folder(files) });

describe('config.no-referrer-blanket', () => {
  it('fails on an unscoped no-referrer header in the hook', async () => {
    const hook = `export const handle = async ({ event, resolve }) => {
  const response = await resolve(event);
  response.headers.set('Referrer-Policy', 'no-referrer');
  return response;
};
`;
    const result = await referrerIn({ 'src/hooks.server.ts': hook });
    expect(result.state).toBe('fail');
    expect(result.detail).toBe('src/hooks.server.ts sets no-referrer on every route, so a same-origin form POST arrives with a null Origin');
  });

  it('fails on a /* block in _headers', async () => {
    const result = await referrerIn({ _headers: '/admin/*\n  X-Frame-Options: DENY\n\n/*\n  # the default\n  Referrer-Policy: same-origin, no-referrer\n' });
    expect(result.state).toBe('fail');
    expect(result.detail).toMatch(/^_headers sets no-referrer on every route/);
    for (const blanket of ['/*\n  X-Frame-Options: DENY\n\n  Referrer-Policy: no-referrer\n', '/*\nReferrer-Policy: no-referrer\n', 'https://example.com/*\n  Referrer-Policy: no-referrer\n']) {
      expect((await referrerIn({ _headers: blanket })).state).toBe('fail');
    }
  });

  it('passes the one-line hook shell', async () => {
    const result = await referrerIn({ 'src/hooks.server.ts': "export { handle } from '@glw907/cairn-cms/stock/hooks';\n" });
    expect(result).toEqual({ state: 'pass', detail: 'checked src/hooks.server.ts' });
  });

  it('passes no-referrer inside a comment or a string', async () => {
    const hook = `// response.headers.set('Referrer-Policy', 'no-referrer');
/* headers.set("Referrer-Policy", "no-referrer") */
const note = "never send Referrer-Policy: no-referrer, it breaks forms";
const url = 'https://example.com/a//b';
export { handle } from '@glw907/cairn-cms/stock/hooks';
`;
    expect((await referrerIn({ 'src/hooks.server.ts': hook, _headers: '/*\n  X-Frame-Options: DENY\n  # Referrer-Policy: no-referrer\n' })).state).toBe('pass');
  });

  it('passes a policy scoped by pathname', async () => {
    const hook = `export const handle = async ({ event, resolve }) => {
  const response = await resolve(event);
  if (event.url.pathname.startsWith('/pay/')) {
    response.headers.set('Referrer-Policy', 'no-referrer');
  }
  return response;
};
`;
    expect((await referrerIn({ 'src/hooks.server.ts': hook, _headers: '/pay/*\n  Referrer-Policy: no-referrer\n' })).state).toBe('pass');
  });

  it('skips a site with neither a hook nor a _headers file', async () => {
    expect((await referrerIn({ 'package.json': '{}' })).state).toBe('skip');
  });
});
