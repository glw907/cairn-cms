// The two doctor checks that read a site's `cloudflare.config.ts`, each over a scratch site whose
// config starts as the one setup writes. Each site links the repository's `node_modules`, so cf's
// loader reads the config as it reads a made site's. The writer is spied on, so a test can show the
// check never called it.
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { observability } from '../../lib/cli/doctor/observability.js';
import { condition } from '../../lib/diagnostics/conditions.js';
import { runDoctor } from '../../lib/cli/doctor/run.js';
import { siteRecord } from '../../lib/cli/doctor/site-record.js';
import { cloudflareConfig } from '../../lib/scaffold/cloudflare.js';
import type { SiteRecord } from '../../lib/site/record.js';
import type { LoadedSite } from '../../lib/vite/site-loader.js';

vi.mock('../../lib/scaffold/cloudflare.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/scaffold/cloudflare.js')>();
  return { ...actual, cloudflareConfig: vi.fn(actual.cloudflareConfig) };
});

const ROOT = process.cwd();
const AUTH_ID = '11111111-1111-4111-8111-111111111111';

/** A config the loader refuses: its worker has no compatibility date. */
const UNREADABLE = "export default { worker: { name: 'w' } };\n";

const made: string[] = [];
afterAll(() => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true });
});
beforeEach(() => {
  vi.mocked(cloudflareConfig).mockClear();
});

/** The showcase's record, whose `deploy.publicOrigin` is `https://showcase.test`. */
const RECORD = JSON.parse(readFileSync(join(ROOT, 'examples/showcase/cairn-site.json'), 'utf8')) as SiteRecord;

/** The config setup writes for {@link RECORD}. */
const WRITTEN = cloudflareConfig(RECORD, {
  workerName: 'site',
  authDatabase: { name: 'site-auth', id: AUTH_ID },
  mediaBucket: 'site-media',
});

/** The migrate scripts setup writes, applying the package's migrations to the auth database. */
const SCRIPTS = {
  migrate: `cf d1 migrations apply ${AUTH_ID} --local --dir node_modules/@glw907/cairn-cms/migrations`,
  'migrate:remote': `cf d1 migrations apply ${AUTH_ID} --dir node_modules/@glw907/cairn-cms/migrations`,
};

interface SiteFiles {
  /** The text of `cairn-site.json`. */
  record?: string;
  /** The text of `cloudflare.config.ts`. */
  config?: string;
  /** The `scripts` of `package.json`. */
  scripts?: Record<string, string>;
}

/** A scratch site outside the repository, linked to its `node_modules`. */
function site({ record = JSON.stringify(RECORD), config = WRITTEN, scripts = SCRIPTS }: SiteFiles = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'cairn-doctor-cf-'));
  made.push(dir);
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ type: 'module', scripts }));
  writeFileSync(join(dir, 'cairn-site.json'), record);
  writeFileSync(join(dir, 'cloudflare.config.ts'), config);
  symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
  return dir;
}

/** A loaded site whose adapter names its media bucket `binding`. */
function loaded(binding: string | undefined = 'MEDIA_BUCKET'): LoadedSite {
  return { root: '/site', manifestOptions: { configModule: '/src/site/cairn.config.ts' }, kitOptions: {}, mediaBucketBinding: binding };
}

/** The written config with `from` replaced by `to`, which must occur in it. */
function edited(from: string, to: string): string {
  expect(WRITTEN).toContain(from);
  return WRITTEN.replace(from, to);
}

/** The site-record check's result over a site of `files`, whose adapter names `binding`. */
const recordCheck = (files: SiteFiles = {}, binding?: string) => siteRecord.run({ dir: site(files), site: loaded(binding) });

describe('config.site-record', () => {
  it('passes the config setup writes', async () => {
    const result = await recordCheck();
    expect(result).toEqual({
      state: 'pass',
      detail: 'cairn-site.json validates, and cloudflare.config.ts declares each binding cairn reads',
    });
  });

  it('passes a local PUBLIC_ORIGIN', async () => {
    const config = edited('bindings.text("https://showcase.test")', 'bindings.text("http://localhost:5173")');
    expect((await recordCheck({ config })).state).toBe('pass');
  });

  it('fails an address that differs from deploy.publicOrigin', async () => {
    const config = edited('bindings.text("https://showcase.test")', 'bindings.text("https://other.example")');
    expect(await recordCheck({ config })).toEqual({
      state: 'fail',
      detail: 'PUBLIC_ORIGIN in cloudflare.config.ts is https://other.example, but deploy.publicOrigin in cairn-site.json is https://showcase.test',
    });
  });

  it('passes a binding the record does not fix', async () => {
    const config = edited('      ASSETS:', `      APP_DB: bindings.d1({ name: "site-app", id: "${'22222222-2222-4222-8222-222222222222'}" }),\n      ASSETS:`);
    expect((await recordCheck({ config })).state).toBe('pass');
  });

  it('fails a missing AUTH_DB', async () => {
    const config = WRITTEN.replace(/^ {6}AUTH_DB:.*\n/m, '');
    expect(config).not.toContain('AUTH_DB');
    expect(await recordCheck({ config })).toEqual({ state: 'fail', detail: 'cloudflare.config.ts declares no AUTH_DB binding, which setup writes with kind d1' });
  });

  it('fails a missing ASSETS binding', async () => {
    const config = edited('      ASSETS: bindings.assets(),\n', '');
    expect(await recordCheck({ config })).toEqual({ state: 'fail', detail: 'cloudflare.config.ts declares no ASSETS binding, which setup writes with kind assets' });
  });

  it('fails EMAIL declared as a D1 binding', async () => {
    const config = edited('EMAIL: bindings.sendEmail({})', `EMAIL: bindings.d1({ name: "mail", id: "${'33333333-3333-4333-8333-333333333333'}" })`);
    expect(await recordCheck({ config })).toEqual({ state: 'fail', detail: 'cloudflare.config.ts declares EMAIL with kind d1, where setup writes kind send-email' });
  });

  it('passes a media binding renamed to IMAGES in both the adapter and cloudflare.config.ts', async () => {
    const config = edited('MEDIA_BUCKET:', 'IMAGES:');
    expect((await recordCheck({ config }, 'IMAGES')).state).toBe('pass');
  });

  it('fails when the adapter names IMAGES and cloudflare.config.ts declares only MEDIA_BUCKET', async () => {
    expect(await recordCheck({}, 'IMAGES')).toEqual({ state: 'fail', detail: 'cloudflare.config.ts declares no IMAGES binding, which setup writes with kind r2' });
  });

  it('fails a migrate script whose folder is outside the package', async () => {
    const scripts = { ...SCRIPTS, migrate: `cf d1 migrations apply ${AUTH_ID} --local --dir ../shared/migrations` };
    expect(await recordCheck({ scripts })).toEqual({ state: 'fail', detail: "the migrate script in package.json applies AUTH_DB's migrations from ../shared/migrations, which is outside the site" });
  });

  it('fails a record that breaks its schema without calling cloudflareConfig', async () => {
    const { deploy: _deploy, ...rest } = RECORD;
    expect(await recordCheck({ record: JSON.stringify(rest) })).toEqual({ state: 'fail', detail: "cairn-site.json: deploy must have required property 'deploy'" });
    expect(cloudflareConfig).not.toHaveBeenCalled();
  });

  it("throws when cloudflare.config.ts can't be read, which the runner reports as unknown", async () => {
    await expect(recordCheck({ config: UNREADABLE })).rejects.toThrow(/cloudflare\.config\.ts failed to load/);
  });
});

describe('config.observability', () => {
  it('passes the config setup writes', async () => {
    expect(await observability.run({ dir: site() })).toEqual({ state: 'pass', detail: 'observability.enabled is true in cloudflare.config.ts' });
  });

  it('fails when observability is off', async () => {
    const config = edited('observability: { enabled: true }', 'observability: { enabled: false }');
    expect(await observability.run({ dir: site({ config }) })).toEqual({
      state: 'fail',
      detail: 'observability.enabled is not true in cloudflare.config.ts',
    });
  });

  it("reports unknown when the config can't be read", async () => {
    const run = await runDoctor(site({ config: UNREADABLE }), [observability]);
    expect(run.settled[0].result.state).toBe('unknown');
    expect(run.settled[0].result.detail).toMatch(/^cairn: .*cloudflare\.config\.ts failed to load/);
    expect(run.settled[0].result.detail).not.toContain(condition('config.cloudflare-config-unreadable').remediation);
    expect(run.verdict).toBe('UNKNOWN');
  });
});
