// stock/site.ts reads the site once, through `virtual:site-config`, which `vitest.config.ts` aliases to
// `src/tests/helpers/site-config.ts` here.
import { describe, expect, it } from 'vitest';
import { runtime, site, siteMeta } from '../../lib/stock/site.js';

describe('stock/site', () => {
  it('composes the runtime from the site config', () => {
    expect(runtime.siteName).toBe('Test');
    expect(runtime.concepts.map((concept) => concept.id)).toEqual(expect.arrayContaining(['posts', 'pages']));
  });

  it('reads the metadata from the site config and the record', () => {
    expect(siteMeta).toEqual({ title: 'Test', description: 'A test site.', origin: 'https://site.test' });
  });

  it('builds the content resolver over the site content root, empty in the engine', () => {
    expect(site.paths()).toEqual([]);
  });
});
