import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { wranglerConfig } from '../../lib/scaffold/wrangler.js';
import type { SiteRecord } from '../../lib/site/record.js';

const ROOT = process.cwd();

describe('wranglerConfig: the file wrangler reads', () => {
  it('is a config the root wrangler types accepts, naming each binding', () => {
    const record = JSON.parse(readFileSync(join(ROOT, 'examples/showcase/cairn-site.json'), 'utf8')) as SiteRecord;
    const dir = mkdtempSync(join(tmpdir(), 'wrangler-config-'));
    try {
      const config = join(dir, 'wrangler.jsonc');
      writeFileSync(
        config,
        wranglerConfig(record, {
          workerName: 'made-site',
          authDatabase: { name: 'made-site-auth', id: '11111111-2222-3333-4444-555555555555' },
          mediaBucket: 'made-site-media',
        }),
      );
      execFileSync(process.execPath, [resolve(ROOT, 'node_modules/wrangler/bin/wrangler.js'), 'types', '--config', config, join(dir, 'env.d.ts')], {
        stdio: 'pipe',
      });
      const types = readFileSync(join(dir, 'env.d.ts'), 'utf8');
      for (const name of ['AUTH_DB', 'MEDIA_BUCKET', 'EMAIL', 'ASSETS']) expect(types).toContain(name);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);
});
