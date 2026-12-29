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
import { buildInstallUrl, buildRepositoryUrl } from '../../dist/cli/setup/github/app.js';
import { startLocalServer } from '../../dist/cli/setup/github/server.js';
import { deriveNames } from '../../dist/cli/setup/names.js';

const WIDTHS = [390, 1440];

const NAMES = deriveNames('Field Notes');
const WEB_ORIGIN = 'https://github.com';
const repositoryUrl = buildRepositoryUrl(WEB_ORIGIN, NAMES.repository);

/** @type {Readonly<Record<string, import('../../dist/cli/setup/github/pages.js').LocalPage>>} */
const PAGES = {
  start: { kind: 'start', slug: NAMES.repository, repositoryUrl, appUrl: `${WEB_ORIGIN}/settings/apps/new`, manifest: '{}' },
  installed: { kind: 'installed' },
  'all-repositories': { kind: 'all-repositories', repository: NAMES.repository, repositoryUrl, installUrl: buildInstallUrl(WEB_ORIGIN, NAMES.app) },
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
        const capture = async (name, address, expected) => {
          const response = await page.goto(address);
          if (response?.status() !== expected) throw new Error(`${name} answered ${response?.status()}, not ${expected}.`);
          await page.screenshot({ path: join(folder, `${name}-${width}.png`), fullPage: true });
          console.log(`${name}-${width}`);
        };
        for (const [name, shown] of Object.entries(PAGES)) {
          server.show(shown);
          await capture(name, server.address, 200);
        }
        // The server refuses a visit without the page's key.
        await capture('wrong-state', server.origin, 400);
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
