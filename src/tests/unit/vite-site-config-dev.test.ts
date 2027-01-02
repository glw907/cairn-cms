// On a site that installs the package, the dev server pre-bundles the engine for server rendering, so
// `stock/site.js` reaches the browser request as a hashed chunk in Vite's `deps_ssr` folder. These
// cases hold the import rule for `virtual:site-config` against that folder. `npm run test:site-dev`
// proves the same rule over a real install.
import { describe, it, expect } from 'vitest';
import { cairnManifest } from '../../lib/vite/internal.js';
import { fakeContext } from './_vite-plugin.js';

const CONFIG = { root: '/site', cacheDir: '/site/node_modules/.vite' };

/** Ask the plugin, resolved over `config`, whether `importer` may import the site config. */
function resolveFrom(importer: string, config = CONFIG): unknown {
  const plugin = cairnManifest({ configModule: '/src/site/cairn.config.ts' });
  (plugin.configResolved as (c: typeof CONFIG) => void)(config);
  return (plugin.resolveId as (this: unknown, id: string, importer: string) => unknown).call(
    fakeContext(),
    'virtual:site-config',
    importer,
  );
}

describe('virtual:site-config under vite dev on an installed site', () => {
  it('the pre-bundled copy of stock/site may import the site config', () => {
    expect(resolveFrom('/site/node_modules/.vite/deps_ssr/site-CnzA7Qm6.js')).toBe('\0virtual:site-config');
    expect(resolveFrom('/site/node_modules/.vite/deps_ssr/site-CnzA7Qm6.js?v=1a2b')).toBe('\0virtual:site-config');
    // A site may move Vite's cache.
    expect(resolveFrom('/cache/deps_ssr/site-CnzA7Qm6.js', { root: '/site', cacheDir: '/cache' })).toBe('\0virtual:site-config');
  });

  it('any other module is still refused', () => {
    for (const importer of [
      '/site/src/routes/+page.server.ts',
      '/site/node_modules/some-package/index.js',
      '/site/node_modules/.vite/deps/site-CnzA7Qm6.js',
      '/site/node_modules/.vite/deps_ssr_notes/site.js',
      '/site/src/.vite/deps_ssr/site-CnzA7Qm6.js',
    ]) {
      expect(() => resolveFrom(importer), importer).toThrow(
        `virtual:site-config: only stock/site.ts may import it, not ${importer}`,
      );
    }
  });
});
