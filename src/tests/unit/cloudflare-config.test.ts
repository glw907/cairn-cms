import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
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

afterEach(() => {
  for (const dir of scratch.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('readCloudflareConfig', () => {
  it("reads the showcase's bindings by name and kind", async () => {
    const config = await readCloudflareConfig(resolve(ROOT, 'examples/showcase'));
    expect(config.workerName).toBe('cairn-showcase');
    expect(config.compatibilityDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(config.bindings).toEqual(
      expect.arrayContaining([
        { binding: 'AUTH_DB', kind: 'd1', resource: 'cairn-showcase-auth' },
        { binding: 'APP_DB', kind: 'd1', resource: 'cairn-showcase-app' },
        { binding: 'MEDIA_BUCKET', kind: 'r2', resource: 'cairn-showcase-media' },
        { binding: 'EMAIL', kind: 'send-email' },
        { binding: 'GITHUB_APP_PRIVATE_KEY_B64', kind: 'secret' },
      ])
    );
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
    });
  });

  it('raises config.cloudflare-config-unreadable when the site has no cf installed', async () => {
    const dir = site("export default { worker: { name: 'w', compatibilityDate: '2026-08-21' } };\n", false);
    const err = await readCloudflareConfig(dir).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(CairnError);
    expect((err as CairnError).conditionId).toBe('config.cloudflare-config-unreadable');
    expect((err as CairnError).message).toMatch(/no cf installed/);
  });

  it('raises it for a config that fails to load', async () => {
    const dir = site("export default { worker: { name: 42 } };\n");
    const err = await readCloudflareConfig(dir).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(CairnError);
    expect((err as CairnError).conditionId).toBe('config.cloudflare-config-unreadable');
    expect((err as CairnError).message).toMatch(/failed to load/);
  });

  it('raises it for a config that declares no worker', async () => {
    const dir = site('export default {};\n');
    const err = await readCloudflareConfig(dir).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(CairnError);
    expect((err as CairnError).conditionId).toBe('config.cloudflare-config-unreadable');
    expect((err as CairnError).message).toMatch(/declares no worker with a name and a compatibilityDate/);
  });

  it("raises it when the site's package.json doesn't parse", async () => {
    const dir = site("export default { worker: { name: 'w', compatibilityDate: '2026-08-21' } };\n");
    writeFileSync(join(dir, 'package.json'), '{ "type": "module", ');
    const err = await readCloudflareConfig(dir).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(CairnError);
    expect((err as CairnError).conditionId).toBe('config.cloudflare-config-unreadable');
    expect((err as CairnError).message).toMatch(/cf can't be resolved from/);
  });
});
