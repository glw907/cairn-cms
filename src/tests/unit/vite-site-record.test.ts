// The cairnManifest plugin checks a site's `cairn-site.json` against the record's schema when a build
// starts, and serves `virtual:site-config` to `stock/site.ts` alone. The build-start cases call the
// real plugin's hooks with a fake Rollup context, the weight vite-site-facts.test.ts uses. The
// virtual module's source is written to disk and imported, so its exports are read as a bundler
// would read them.
import { describe, it, expect, afterAll } from 'vitest';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildManifestFromVite, cairnManifest, writeSiteFacts } from '../../lib/vite/internal.js';
import { validateSiteRecord } from '../../lib/site/record.js';

const WORKTREE = process.cwd();
const VITE_ARM = resolve(WORKTREE, 'src/lib/vite/index.ts');
const OPTS = { configModule: '/src/lib/cairn.config.ts' };

const VALID = {
  kind: 'blog',
  features: [],
  themeOptions: {},
  scaffold: { engine: '0.99.0' },
  deploy: {
    publicOrigin: 'https://example.test',
    emailFrom: 'cms@example.test',
    github: { owner: 'acme', repo: 'site', branch: 'main', appId: '1', installationId: '2' },
  },
};

const ADAPTER = `import { defineAdapter, fields, parseSiteConfig } from '@glw907/cairn-cms';
export const cairn = defineAdapter({
  rendering: { render: ({ body }) => Promise.resolve(body) },
  email: { from: 'cms@test.example' },
  content: {
    posts: { dir: 'src/content/posts', fields: { title: fields.text({ label: 'Title', required: true }) } },
    pages: { dir: 'src/content/pages', fields: { title: fields.text({ label: 'Title', required: true }) } },
  },
});
export const siteConfig = parseSiteConfig('siteName: Test\\n');
`;

const made: string[] = [];
afterAll(() => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true });
});

/** A throwaway site under the worktree, so its config module resolves the engine. */
function tempDir(): string {
  const dir = mkdtempSync(join(WORKTREE, '.cairn-site-record-test-'));
  made.push(dir);
  return dir;
}

function write(dir: string, rel: string, content: string): void {
  const path = join(dir, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

/** A site whose manifest and site facts are current, so buildStart's later checks pass. */
async function currentSite(): Promise<string> {
  const dir = tempDir();
  write(dir, 'vite.config.ts', `import { cairnManifest } from ${JSON.stringify(VITE_ARM)};\nexport default { plugins: [cairnManifest(${JSON.stringify(OPTS)})] };\n`);
  write(dir, 'src/lib/cairn.config.ts', ADAPTER);
  const { manifest } = await buildManifestFromVite(OPTS, dir);
  write(dir, 'src/content/.cairn/index.json', manifest);
  await writeSiteFacts(dir);
  return dir;
}

/** A fake Rollup plugin context: warnings recorded, an error thrown as Rollup's own `never` does. */
function fakeContext(): { warn: (m: unknown) => void; error: (m: unknown) => never; addWatchFile: (f: string) => void; warnings: string[]; watched: string[] } {
  const warnings: string[] = [];
  const watched: string[] = [];
  const text = (m: unknown): string => (typeof m === 'string' ? m : String((m as { message?: string }).message ?? m));
  return {
    warnings,
    watched,
    warn: (m) => {
      warnings.push(text(m));
    },
    error: (m) => {
      throw new Error(text(m));
    },
    addWatchFile: (f) => {
      watched.push(f);
    },
  };
}

type Hook = (this: unknown, ...args: unknown[]) => unknown;

/** The plugin with its root set the way Vite's configResolved sets it. */
function pluginAt(root: string, opts = OPTS): Record<'buildStart' | 'resolveId' | 'load', Hook> {
  const plugin = cairnManifest(opts);
  (plugin.configResolved as (c: { root: string }) => void)({ root });
  return plugin as unknown as Record<'buildStart' | 'resolveId' | 'load', Hook>;
}

const RESOLVED = '\0virtual:site-config';

describe('cairnManifest buildStart, the site record', () => {
  it('fails the build with one line when cairn-site.json breaks its rules', async () => {
    const dir = tempDir();
    const { kind: _gone, ...broken } = VALID;
    write(dir, 'cairn-site.json', JSON.stringify(broken));
    const err = await Promise.resolve(pluginAt(dir).buildStart.call(fakeContext())).catch((e: Error) => e);
    expect((err as Error).message).toBe("cairn-site.json: kind must have required property 'kind'");
    expect((err as Error).message).not.toContain('\n');
  });

  it('passes a valid record', async () => {
    const dir = await currentSite();
    write(dir, 'cairn-site.json', JSON.stringify(VALID));
    const ctx = fakeContext();
    await expect(Promise.resolve(pluginAt(dir).buildStart.call(ctx))).resolves.toBeUndefined();
    expect(ctx.warnings).toEqual([]);
  }, 30000);

  it('skips the check when the site has no record', async () => {
    const dir = await currentSite();
    const ctx = fakeContext();
    await expect(Promise.resolve(pluginAt(dir).buildStart.call(ctx))).resolves.toBeUndefined();
    expect(ctx.warnings).toEqual([]);
  }, 30000);
});

describe('validateSiteRecord: the deploy patterns', () => {
  const withDeploy = (patch: Record<string, string>) =>
    JSON.stringify({ ...VALID, deploy: { ...VALID.deploy, ...patch } });

  it('refuses a publicOrigin that is not an https origin', () => {
    for (const origin of ['http://example.test', 'https://example.test/blog', 'example.test', 'https://example.test?x=1']) {
      expect(validateSiteRecord(withDeploy({ publicOrigin: origin }))).toBe(
        'cairn-site.json: deploy.publicOrigin must match pattern "^https://[^/?#]+$"',
      );
    }
    expect(validateSiteRecord(withDeploy({ publicOrigin: 'https://example.test:8443' }))).toBeUndefined();
  });

  it('refuses an emailFrom that is not an address', () => {
    for (const from of ['cms', 'cms@', '@example.test', 'c ms@example.test']) {
      expect(validateSiteRecord(withDeploy({ emailFrom: from }))).toMatch(/^cairn-site\.json: deploy\.emailFrom must match pattern /);
    }
  });
});

describe('cairnManifest, virtual:site-config', () => {
  it('serves virtual:site-config to stock/site', () => {
    const resolveId = pluginAt(tempDir()).resolveId;
    for (const importer of [
      '/site/node_modules/@glw907/cairn-cms/src/lib/stock/site.ts',
      '/site/node_modules/@glw907/cairn-cms/dist/stock/site.js',
      'C:\\site\\node_modules\\@glw907\\cairn-cms\\dist\\stock\\site.js',
      '/site/src/lib/stock/site.ts?v=1a2b',
    ]) {
      expect(resolveId.call(fakeContext(), 'virtual:site-config', importer)).toBe(RESOLVED);
    }
  });

  it('refuses virtual:site-config to any other importer', () => {
    const resolveId = pluginAt(tempDir()).resolveId;
    const importer = '/site/src/routes/+page.server.ts';
    expect(() => resolveId.call(fakeContext(), 'virtual:site-config', importer)).toThrow(
      `virtual:site-config: only stock/site.ts may import it, not ${importer}`,
    );
    for (const other of ['/site/src/lib/stock/site-helpers.ts', '/site/src/lib/mystock/site.ts', undefined]) {
      expect(() => resolveId.call(fakeContext(), 'virtual:site-config', other)).toThrow(/^virtual:site-config: only stock\/site\.ts/);
    }
  });

  it('fails with one line when the site has no record', () => {
    const dir = tempDir();
    expect(() => pluginAt(dir).load.call(fakeContext(), RESOLVED)).toThrow(`virtual:site-config: no cairn-site.json at ${dir}`);
  });

  it('exports the record keys by name', async () => {
    const dir = tempDir();
    write(dir, 'cairn-site.json', JSON.stringify(VALID));
    write(dir, 'cairn.config.mjs', "export const cairn = { name: 'adapter' };\nexport const siteConfig = { siteName: 'Test' };\n");
    const ctx = fakeContext();
    const source = pluginAt(dir, { configModule: join(dir, 'cairn.config.mjs') }).load.call(ctx, RESOLVED) as string;
    write(dir, 'site-config.mjs', source);
    const mod = (await import(pathToFileURL(join(dir, 'site-config.mjs')).href)) as Record<string, unknown>;
    expect(Object.keys(mod).sort()).toEqual(
      ['aiPosture', 'cairn', 'deploy', 'features', 'kind', 'scaffold', 'siteConfig', 'themeOptions'],
    );
    expect(mod.deploy).toEqual(VALID.deploy);
    expect(mod.kind).toBe('blog');
    expect(mod.aiPosture).toBeUndefined();
    expect(mod.cairn).toEqual({ name: 'adapter' });
    expect(mod.siteConfig).toEqual({ siteName: 'Test' });
    expect(ctx.watched).toEqual([join(dir, 'cairn-site.json')]);
  });

  it('refuses a record that breaks its rules with its first problem', () => {
    const dir = tempDir();
    write(dir, 'cairn-site.json', JSON.stringify({ ...VALID, colour: 'red' }));
    expect(() => pluginAt(dir).load.call(fakeContext(), RESOLVED)).toThrow(
      'cairn-site.json: colour must NOT have additional properties',
    );
  });
});

describe('the shipped schema', () => {
  it('accepts the showcase record', () => {
    expect(validateSiteRecord(readFileSync(join(WORKTREE, 'examples/showcase/cairn-site.json'), 'utf8'))).toBeUndefined();
  });
});
