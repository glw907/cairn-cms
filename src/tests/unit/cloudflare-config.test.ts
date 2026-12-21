import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { readCloudflareConfig } from '../../lib/vite/cloudflare-config.js';
import { CairnError } from '../../lib/diagnostics/error.js';

const ROOT = process.cwd();

const scratch: string[] = [];

/** A site folder outside the repository holding `config` as its `cloudflare.config.ts`, with `cf` linked in when `withCf`. */
function site(config: string, withCf = true): string {
  const dir = mkdtempSync(join(tmpdir(), 'cloudflare-config-site-'));
  scratch.push(dir);
  writeFileSync(join(dir, 'package.json'), '{ "type": "module" }\n');
  writeFileSync(join(dir, 'cloudflare.config.ts'), config);
  if (withCf) symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
  return dir;
}

/** Assert that reading `dir` raises `config.cloudflare-config-unreadable` with a message matching `pattern`. */
async function expectUnreadable(dir: string, pattern: RegExp): Promise<void> {
  const err = await readCloudflareConfig(dir).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(CairnError);
  expect((err as CairnError).conditionId).toBe('config.cloudflare-config-unreadable');
  expect((err as CairnError).message).toMatch(pattern);
}

afterEach(() => {
  for (const dir of scratch.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('readCloudflareConfig', () => {
  it("reads the showcase's bindings by name and kind", async () => {
    // The showcase's config file, read from a scratch site linked to the root install: another test
    // file may be running `npm ci` in the showcase at the same moment.
    const dir = site(readFileSync(resolve(ROOT, 'examples/showcase/cloudflare.config.ts'), 'utf8'));
    const config = await readCloudflareConfig(dir);
    expect(config.workerName).toBe('cairn-showcase');
    expect(config.compatibilityDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(config.bindings).toEqual(
      expect.arrayContaining([
        { binding: 'PUBLIC_ORIGIN', kind: 'text', value: 'http://localhost:4173' },
        { binding: 'AUTH_DB', kind: 'd1', resource: 'cairn-showcase-auth', id: '00000000-0000-4000-8000-000000000000' },
        { binding: 'APP_DB', kind: 'd1', resource: 'cairn-showcase-app', id: '00000000-0000-4000-8000-000000000001' },
        { binding: 'MEDIA_BUCKET', kind: 'r2', resource: 'cairn-showcase-media' },
        { binding: 'EMAIL', kind: 'send-email' },
        { binding: 'GITHUB_APP_PRIVATE_KEY_B64', kind: 'secret' },
      ])
    );
    expect(config.observability).toBe(true);
  });

  it('reads a config written as a function', async () => {
    const dir = site(`import { bindings, defineConfig } from 'cf/config';
export default defineConfig(({ mode }) => ({
  worker: {
    name: 'fn-' + mode,
    compatibilityDate: '2026-08-21',
    env: { MEDIA_BUCKET: bindings.r2({ name: 'fn-media' }) },
  },
}));
`);
    expect(await readCloudflareConfig(dir)).toEqual({
      workerName: 'fn-production',
      compatibilityDate: '2026-08-21',
      bindings: [{ binding: 'MEDIA_BUCKET', kind: 'r2', resource: 'fn-media' }],
      observability: false,
    });
  });

  it('raises config.cloudflare-config-unreadable when the site has no cf installed', async () => {
    const dir = site("export default { worker: { name: 'w', compatibilityDate: '2026-08-21' } };\n", false);
    await expectUnreadable(dir, /no cf installed/);
  });

  it('raises it for a config that fails to load', async () => {
    const dir = site("export default { worker: { name: 42 } };\n");
    await expectUnreadable(dir, /failed to load/);
  });

  it('raises it for a config that declares no worker', async () => {
    const dir = site('export default {};\n');
    await expectUnreadable(dir, /declares no worker with a name and a compatibilityDate/);
  });

  it("raises it when the site's package.json doesn't parse", async () => {
    const dir = site("export default { worker: { name: 'w', compatibilityDate: '2026-08-21' } };\n");
    writeFileSync(join(dir, 'package.json'), '{ "type": "module", ');
    await expectUnreadable(dir, /cf can't be resolved from/);
  });
});
