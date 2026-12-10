// stock/concept-entry.ts reads the site through stock/site.ts, which `vitest.config.ts` aliases to the
// fixture in `src/tests/helpers/site-config.ts`. The engine's fixture has no content and no custom
// kind, so these tests prove the wiring; `public-routes.test.ts` proves the loader on a custom kind.
import { describe, expect, it } from 'vitest';
import { conceptEntryLoad } from '../../lib/stock/concept-entry.js';
import { publicRoutesConfig } from '../../lib/stock/public-routes.js';
import { site, siteMeta } from '../../lib/stock/site.js';

describe('stock/concept-entry', () => {
  it('reads the routing of a kind from the site stock/site.ts reads', async () => {
    await expect(conceptEntryLoad('pages', { url: new URL('https://site.test/about') })).rejects.toThrow(
      'cairn: conceptEntryLoad("pages") names a concept whose routing is not "custom".',
    );
  });

  it('renders with the public routes config built from the site', () => {
    expect(publicRoutesConfig.site).toBe(site);
    expect(publicRoutesConfig.origin).toBe(siteMeta.origin);
    expect(publicRoutesConfig.feeds).toEqual({ rss: 'https://site.test/feed.xml', json: 'https://site.test/feed.json' });
  });
});
