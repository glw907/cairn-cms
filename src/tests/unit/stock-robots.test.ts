// stock/robots.ts reads the origin and the AI-crawler stance from `stock/site.ts`. The tests swap
// the stance and keep the fixture origin.
import { describe, expect, it, vi } from 'vitest';
import { buildRobotsResponse } from '../../lib/delivery/responses.js';

const SITE_ORIGIN = 'https://site.test';
const posture = vi.hoisted(() => ({ value: undefined as 'decline' | 'invite' | undefined }));

vi.mock('../../lib/stock/site.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/stock/site.js')>();
  // A getter, since the factory runs once per file and each test sets its own stance.
  return {
    ...actual,
    get aiPosture() {
      return posture.value;
    },
  };
});

async function robotsBody(): Promise<string> {
  const { robotsTxt } = await import('../../lib/stock/robots.js');
  return robotsTxt().text();
}

describe('stock robots.txt', () => {
  it('stays byte-identical to the no-posture output when the adapter declares no aiPosture', async () => {
    posture.value = undefined;
    expect(await robotsBody()).toBe(
      await buildRobotsResponse({ sitemapUrl: SITE_ORIGIN + '/sitemap.xml', disallow: ['/admin'] }).text(),
    );
  });

  it('passes a declared aiPosture through to buildRobotsResponse', async () => {
    posture.value = 'decline';
    expect(await robotsBody()).toBe(
      await buildRobotsResponse({
        sitemapUrl: SITE_ORIGIN + '/sitemap.xml',
        disallow: ['/admin'],
        posture: 'decline',
      }).text(),
    );
  });
});
