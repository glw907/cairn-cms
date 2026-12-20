// cairn-cms: rot-proof cairn-media-seed's bucket resolution against the EMITTED dist, the same
// gap delivery-dist-spawn.test.ts closes for /delivery. media-seed.test.ts's own
// "packaged bin" describe block already spawns that bin for the flag-parsing and
// no-config paths; this file resolves a real R2 binding from a fixture site's
// cloudflare.config.ts, under plain Node outside the vitest transform, so a packaging regression
// in the bin's import of the engine's config reader surfaces as a non-zero spawn. It needs the dev
// package's dist/media-seed/bin.js and fails, not skips, when the package has not been built.
import { describe, it, expect } from 'vitest';
import { existsSync, mkdtempSync, writeFileSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const BIN = resolve(process.cwd(), 'packages/cairn-cms-dev/dist/media-seed/bin.js');

describe('packaged media-seed bin resolves a real R2 binding (needs packages/cairn-cms-dev/dist/media-seed/bin.js; run npm run package first)', () => {
  it('has been built', () => {
    expect(existsSync(BIN), 'missing; run "npm run package" first').toBe(true);
  });

  it('reads the sole R2 bucket from a fixture cloudflare.config.ts and seeds zero manifest entries', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cairn-media-seed-dist-spawn-'));
    try {
      writeFileSync(join(dir, 'package.json'), '{ "type": "module" }\n');
      writeFileSync(
        join(dir, 'cloudflare.config.ts'),
        "import { bindings, defineConfig } from 'cf/config';\n" +
          "export default defineConfig({ worker: { name: 'site', compatibilityDate: '2026-08-21', env: { MEDIA_BUCKET: bindings.r2({ name: 'site-media' }) } } });\n"
      );
      // The reader finds cf from the site's root, so the fixture links the repository's install.
      symlinkSync(resolve(process.cwd(), 'node_modules'), join(dir, 'node_modules'));
      mkdirSync(join(dir, 'src/content/.cairn'), { recursive: true });
      writeFileSync(join(dir, 'src/content/.cairn/media.json'), '{}');
      const out = spawnSync(process.execPath, [BIN, '--from', 'https://example.com'], {
        cwd: dir,
        env: { PATH: process.env.PATH },
        encoding: 'utf8',
      });
      expect(out.status).toBe(0);
      expect(out.stdout).toContain('0 synced, 0 failed, of 0 manifest entries');
      expect(out.stderr).toBe('');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
