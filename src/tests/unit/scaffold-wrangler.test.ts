import { describe, expect, it } from 'vitest';
import { wranglerConfig, type WranglerResources } from '../../lib/scaffold/wrangler.js';
import type { SiteRecord } from '../../lib/site/record.js';

const resources: WranglerResources = {
  workerName: 'made-site',
  authDatabase: { name: 'made-site-auth', id: '11111111-2222-3333-4444-555555555555' },
  mediaBucket: 'made-site-media',
};

function recordWith(publicOrigin: string): Pick<SiteRecord, 'deploy'> {
  return {
    deploy: {
      publicOrigin,
      emailFrom: 'cms@made.test',
      github: { owner: 'o', repo: 'r', branch: 'main', appId: '1', installationId: '2' },
    },
  };
}

describe('wranglerConfig: a made site first wrangler.jsonc', () => {
  it('writes an address holding a quote and a backslash as a JSON string', () => {
    const address = 'https://a"b\\c.test';
    const parsed = JSON.parse(wranglerConfig(recordWith(address), resources));
    expect(parsed.vars.PUBLIC_ORIGIN).toBe(address);
  });

  it('throws for a record with no deploy block', () => {
    expect(() => wranglerConfig({} as Pick<SiteRecord, 'deploy'>, resources)).toThrow(/^cairn: /);
  });

  it('round-trips the address, AUTH_DB with migrations_dir, MEDIA_BUCKET, send_email EMAIL, ASSETS, upload_source_maps, compatibility date, Worker name, and resource ids', () => {
    const parsed = JSON.parse(wranglerConfig(recordWith('https://made.test'), resources));
    expect(parsed.vars.PUBLIC_ORIGIN).toBe('https://made.test');
    expect(parsed.name).toBe('made-site');
    expect(parsed.compatibility_date).toBe('2026-08-21');
    expect(parsed.observability).toEqual({ enabled: true });
    expect(parsed.upload_source_maps).toBe(true);
    expect(parsed.send_email).toEqual([{ name: 'EMAIL' }]);
    expect(parsed.assets).toEqual({ binding: 'ASSETS', not_found_handling: 'none' });
    expect(parsed.d1_databases).toEqual([
      {
        binding: 'AUTH_DB',
        database_name: 'made-site-auth',
        database_id: '11111111-2222-3333-4444-555555555555',
        migrations_dir: 'node_modules/@glw907/cairn-cms/migrations',
      },
    ]);
    expect(parsed.r2_buckets).toEqual([{ binding: 'MEDIA_BUCKET', bucket_name: 'made-site-media' }]);
  });
});
