// What `virtual:site-config` serves in the engine's own tests. `vitest.config.ts` aliases the id here,
// so a test imports `stock/site.ts` without the Vite plugin. In a site the plugin serves the same
// names from `src/site/cairn.config.ts` and `cairn-site.json`.
import { testAdapter, testSiteConfig } from '../unit/_content-fixture.js';
import type { SiteRecord } from '../../lib/site/record.js';

export const cairn = testAdapter;
export const siteConfig = { ...testSiteConfig, description: 'A test site.' };

export const kind: SiteRecord['kind'] = 'blog';
export const features: SiteRecord['features'] = [];
export const theme = 'waymark';
export const themeOptions: SiteRecord['themeOptions'] = {};
export const aiPosture: SiteRecord['aiPosture'] = undefined;
export const scaffold: SiteRecord['scaffold'] = { engine: 'test' };
export const deploy: SiteRecord['deploy'] = {
  publicOrigin: 'https://site.test',
  emailFrom: 'cairn@site.test',
  github: { owner: 'acme', repo: 'site', branch: 'main', appId: '1', installationId: '2' },
};
