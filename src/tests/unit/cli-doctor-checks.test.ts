// The checks `cairn doctor` runs, each read apart from the runner: what it reads, and the state it
// settles on. The runner and the reports are `cli-doctor.test.ts`'s.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { csrfTrustedOrigins } from '../../lib/cli/doctor/csrf.js';
import { dependencyFloors } from '../../lib/cli/doctor/floors.js';
import { noReferrerBlanket } from '../../lib/cli/doctor/referrer.js';
import { siteConfig } from '../../lib/cli/doctor/site-config.js';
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

/** The site-config check's result over a folder holding `files`. */
const siteConfigIn = (files: Record<string, string>) => siteConfig.run({ dir: folder(files) });

describe('config.site-config', () => {
  it('passes a config the engine parses', async () => {
    expect(await siteConfigIn({ 'src/site/site.config.yaml': 'siteName: Example\n' })).toEqual({ state: 'pass', detail: 'src/site/site.config.yaml parses' });
  });

  it('fails on an invalid site.config.yaml', async () => {
    const noName = await siteConfigIn({ 'src/site/site.config.yaml': 'description: no name\n' });
    expect(noName.state).toBe('fail');
    expect(noName.detail).toBe('src/site/site.config.yaml: Site config needs a siteName');
    expect((await siteConfigIn({ 'src/site/site.config.yaml': 'siteName: [unclosed\n' })).state).toBe('fail');
    expect((await siteConfigIn({ 'src/site/site.config.yaml': 'siteName: Example\nthemeColor: red\n' })).detail).toContain('unrecognized key "themeColor"');
  });

  it('reports unknown when the file is missing', async () => {
    expect((await siteConfigIn({ 'package.json': '{}' })).state).toBe('unknown');
  });
});

/** An installed copy of the engine declaring `peers`, with each peer in `installed` at its version. */
function peersFolder(peers: Record<string, string>, installed: Record<string, string>, optional: string[] = []): string {
  const files: Record<string, string> = {
    'node_modules/@glw907/cairn-cms/package.json': JSON.stringify({
      name: '@glw907/cairn-cms',
      peerDependencies: peers,
      peerDependenciesMeta: Object.fromEntries(optional.map((name) => [name, { optional: true }])),
    }),
  };
  for (const [name, version] of Object.entries(installed)) files[`node_modules/${name}/package.json`] = JSON.stringify({ name, version });
  return folder(files);
}

describe('config.dependency-floors', () => {
  it('passes peers at or above their floors in the same major', async () => {
    const dir = peersFolder({ svelte: '^5.57.1', '@sveltejs/kit': '^3' }, { svelte: '5.60.0', '@sveltejs/kit': '3.4.1' });
    expect(await dependencyFloors.run({ dir })).toEqual({ state: 'pass', detail: 'svelte 5.60.0, @sveltejs/kit 3.4.1' });
  });

  it('fails a peer below its floor', async () => {
    const result = await dependencyFloors.run({ dir: peersFolder({ svelte: '^5.57.1' }, { svelte: '5.56.1' }) });
    expect(result).toEqual({ state: 'fail', detail: 'svelte 5.56.1 is below the floor of ^5.57.1' });
    expect((await dependencyFloors.run({ dir: peersFolder({ svelte: '^5' }, { svelte: '4.2.0' }) })).state).toBe('fail');
  });

  it('fails a peer outside its major', async () => {
    const result = await dependencyFloors.run({ dir: peersFolder({ svelte: '^5.57.1', zero: '^0.4.2' }, { svelte: '6.0.0', zero: '0.5.0' }) });
    expect(result.state).toBe('fail');
    expect(result.detail).toBe('svelte 6.0.0 is outside the major of ^5.57.1; zero 0.5.0 is outside the major of ^0.4.2');
  });

  it('skips a range that is not a caret', async () => {
    const result = await dependencyFloors.run({ dir: peersFolder({ sdk: '>=0.105.0 <2' }, { sdk: '0.1.0' }) });
    expect(result.state).toBe('skip');
  });

  it('skips a prerelease', async () => {
    const result = await dependencyFloors.run({ dir: peersFolder({ svelte: '^5.57.1' }, { svelte: '5.0.0-next.1' }) });
    expect(result.state).toBe('skip');
  });

  it('skips an optional peer', async () => {
    const dir = peersFolder({ svelte: '^5.57.1', daisyui: '^5' }, { svelte: '5.57.1' }, ['daisyui']);
    expect(await dependencyFloors.run({ dir })).toEqual({ state: 'pass', detail: 'svelte 5.57.1' });
  });

  it('reports unknown with no node_modules', async () => {
    const result = await dependencyFloors.run({ dir: folder({ 'package.json': '{}' }) });
    expect(result.state).toBe('unknown');
    expect(result.detail).toContain('node_modules');
  });
});
