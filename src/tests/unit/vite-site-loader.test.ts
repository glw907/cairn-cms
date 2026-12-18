// The site loader `cairn doctor` reads a site through. Each case builds a throwaway site inside the
// worktree, so its Vite config resolves the root's installed Vite and SvelteKit, the copies a site
// installs. The Kit cases pin the one field the loader reads that Kit doesn't document: the setup
// plugin's `api.options`. The fixture configs stand in for cairnManifest() with a plugin that carries
// its options under the same registered symbol, so the config loads without the built package.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { CairnError } from '../../lib/diagnostics/error.js';
import { loadSite } from '../../lib/vite/site-loader.js';

const WORKTREE = process.cwd();
const made: string[] = [];

/** A plugin entry that carries cairnManifest()'s options the way the real plugin stashes them. */
const MANIFEST_PLUGIN = `{ name: 'cairn-manifest', [Symbol.for('cairn-cms.manifest-options')]: { configModule: '/cairn.config.js' } }`;

/** A throwaway site holding `files`, removed after the file's cases run. */
function tempSite(files: Record<string, string>): string {
  const dir = mkdtempSync(join(WORKTREE, '.cairn-vite-test-'));
  made.push(dir);
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'site', type: 'module', private: true }));
  for (const [path, text] of Object.entries(files)) writeFileSync(join(dir, path), text);
  return dir;
}

/** A site whose config runs the installed SvelteKit plugin with one trusted origin, and whose adapter declares media. */
function kitSite(): string {
  return tempSite({
    'vite.config.js': `import { sveltekit } from '@sveltejs/kit/vite';
export default { plugins: [sveltekit({ csrf: { trustedOrigins: ['https://forms.example'] } }), ${MANIFEST_PLUGIN}] };
`,
    'cairn.config.js': `export const cairn = { media: { bucketBinding: 'FIXTURE_BUCKET' } };\n`,
  });
}

afterAll(() => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true });
});

/** The condition id a rejected load raised, or the rejection itself when it isn't a CairnError. */
async function conditionOf(load: Promise<unknown>): Promise<unknown> {
  try {
    await load;
  } catch (err) {
    return err instanceof CairnError ? err.conditionId : err;
  }
  return 'resolved';
}

describe('loadSite', () => {
  it("reads trustedOrigins from the installed Kit's setup plugin", async () => {
    const site = await loadSite(kitSite());
    expect(site.kitOptions?.csrf).toEqual({ trustedOrigins: ['https://forms.example'] });
  });

  it("evaluates the adapter's media binding through the site's Vite", async () => {
    const dir = kitSite();
    const site = await loadSite(dir);
    expect(site.mediaBucketBinding).toBe('FIXTURE_BUCKET');
    expect(site.root).toBe(dir);
    expect(site.manifestOptions).toEqual({ configModule: '/cairn.config.js' });
  });

  it('returns no Kit options when the plugin has no api.options', async () => {
    const dir = tempSite({
      'vite.config.js': `export default { plugins: [{ name: 'vite-plugin-sveltekit-setup' }, ${MANIFEST_PLUGIN}] };\n`,
      'cairn.config.js': 'export const cairn = {};\n',
    });
    const site = await loadSite(dir);
    expect(site.kitOptions).toBeUndefined();
    expect(site.mediaBucketBinding).toBeUndefined();
  });

  it('raises config.vite-config-missing in a folder with no Vite config', async () => {
    expect(await conditionOf(loadSite(tempSite({})))).toBe('config.vite-config-missing');
  });

  it('raises config.manifest-plugin-missing when the config has no cairnManifest()', async () => {
    const dir = tempSite({ 'vite.config.js': 'export default { plugins: [] };\n' });
    expect(await conditionOf(loadSite(dir))).toBe('config.manifest-plugin-missing');
  });
});
