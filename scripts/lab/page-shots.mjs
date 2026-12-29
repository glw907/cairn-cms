// cairn-cms: captures the pages setup serves on this computer during the GitHub steps, on sample data. It
// starts setup's own local server, so what a browser shows here is what the owner's browser gets. It needs a
// built engine (`npm run package`) and Playwright's Chromium.
//
//   node scripts/lab/page-shots.mjs <folder>
//
// Each capture is `<page>-<width>.png`, the whole page in the light scheme.

import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { startLocalServer } from '../../dist/cli/setup/github/server.js';

const WIDTHS = [390, 1440];

const GITHUB = {
  repository: 'field-notes',
  repositoryUrl: 'https://github.com/new?name=field-notes',
  installUrl: 'https://github.com/apps/cairn-field-notes/installations/new',
};

/**
 * Each page as the server is told to show it. The one page with nothing to show is the reply to a visit
 * without the page's key.
 *
 * @type {Readonly<Record<string, import('../../dist/cli/setup/github/pages.js').LocalPage | undefined>>}
 */
const PAGES = {
  start: { kind: 'start', slug: GITHUB.repository, repositoryUrl: GITHUB.repositoryUrl, appUrl: 'https://github.com/settings/apps/new', manifest: '{}' },
  installed: { kind: 'installed' },
  'all-repositories': { kind: 'all-repositories', ...GITHUB },
  'wrong-state': undefined,
};

async function main() {
  const [folder] = process.argv.slice(2);
  if (folder === undefined) {
    console.error('Name the folder for the captures.');
    process.exitCode = 2;
    return;
  }
  await mkdir(folder, { recursive: true });
  const server = await startLocalServer({ siteName: 'Field Notes', scrub: (text) => text });
  try {
    const browser = await chromium.launch();
    try {
      for (const width of WIDTHS) {
        const page = await browser.newPage({ viewport: { width, height: 800 }, colorScheme: 'light' });
        for (const [name, shown] of Object.entries(PAGES)) {
          server.show(shown ?? { kind: 'installed' });
          const response = await page.goto(shown === undefined ? server.origin : server.address);
          const expected = shown === undefined ? 400 : 200;
          if (response?.status() !== expected) throw new Error(`${name} answered ${response?.status()}, not ${expected}.`);
          await page.screenshot({ path: join(folder, `${name}-${width}.png`), fullPage: true });
          console.log(`${name}-${width}`);
        }
        await page.close();
      }
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
}

await main();
