// stock/concept-entry.ts reads the site through stock/site.ts, which `vitest.config.ts` aliases to the
// fixture in `src/tests/helpers/site-config.ts`. The engine's fixture has no content and no custom
// kind, so this test proves the wiring; `public-routes.test.ts` proves the loader on a custom kind.
import { describe, expect, it } from 'vitest';
import { conceptEntryLoad } from '../../lib/stock/concept-entry.js';

describe('stock/concept-entry', () => {
  it('reads the routing of a kind from the site stock/site.ts reads', async () => {
    await expect(conceptEntryLoad('pages', { url: new URL('https://site.test/about') })).rejects.toThrow(
      'cairn: conceptEntryLoad("pages") names a concept whose routing is not "custom".',
    );
  });
});
