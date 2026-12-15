// The viewer's interactive mode on Pennant: the control page lists the routes, the color pairs, and
// the widths, a color pick reaches the served page, and a theme pick writes the other theme's
// shells.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import path from 'node:path';
import { chromium } from 'playwright';
import { startInteractive } from './viewer/interactive.mjs';
import { repoRoot } from '../repo-root.mjs';

const REPO = repoRoot(import.meta.url);
const WAIT_MS = 180_000;

/** The permalinks the conformance set serves, from its committed manifest. */
function conformanceRoutes() {
  const index = JSON.parse(readFileSync(path.join(REPO, 'scripts/theme/conformance/src/content/.cairn/index.json'), 'utf8'));
  return index.entries.filter((e) => e.concept !== 'fragments').map((e) => e.permalink);
}

test('the control page lists the routes, values, and widths, and a color pick reaches the page', { timeout: 800_000 }, async () => {
  const viewer = await startInteractive({ root: REPO, theme: 'pennant' });
  const browser = await chromium.launch();
  try {
    const html = await (await fetch(viewer.controlUrl)).text();
    for (const route of conformanceRoutes()) assert.ok(html.includes(`>${route}</a>`), `the page list names ${route}`);
    for (const label of ['Fireweed and spruce', 'Navy and gold']) assert.ok(html.includes(`>${label}</button>`), `the color pair ${label} is offered`);
    for (const width of [320, 390, 768, 1440, 2560]) assert.ok(html.includes(`>${width}</a>`), `the width ${width} is offered`);

    const page = await browser.newPage({ colorScheme: 'light' });
    // Vite's dev server can refuse or stall a request while it settles, so a failed load reads as no value.
    const neutral = async () => {
      try {
        await page.goto(`${viewer.siteUrl}/`, { waitUntil: 'load', timeout: 60_000 });
        return await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-neutral').trim());
      } catch {
        return '';
      }
    };
    /** Read the neutral color until it equals the wanted value, or the wait runs out; returns the last read. */
    const neutralBecomes = async (/** @type {string} */ wanted) => {
      const deadline = Date.now() + WAIT_MS;
      let value = await neutral();
      while (value !== wanted && Date.now() < deadline) {
        await new Promise((done) => setTimeout(done, 500));
        value = await neutral();
      }
      return value;
    };
    assert.equal(await neutralBecomes('oklch(52% 0.21 357)'), 'oklch(52% 0.21 357)', 'the default color pair is served');

    // A color pick rewrites the options sheet, and the served page follows it.
    const option = await fetch(`${viewer.controlUrl}/api/option`, {
      method: 'POST',
      body: new URLSearchParams({ key: 'colors', value: 'navy', page: '/', width: '1440' }),
      redirect: 'manual',
    });
    assert.equal(option.status, 303, `the color pick answered ${option.status}: ${await option.text()}`);
    assert.equal(
      await neutralBecomes('oklch(30% 0.09 260)'),
      'oklch(30% 0.09 260)',
      `the served --color-neutral follows the color pick within ${WAIT_MS / 1000}s`,
    );

    // A theme pick writes the chosen theme's shells: the state names it and its site still answers.
    const pick = await fetch(`${viewer.controlUrl}/api/theme`, {
      method: 'POST',
      body: new URLSearchParams({ theme: 'waymark', page: '/', width: '1440' }),
      redirect: 'manual',
    });
    // A failed pick answers 500 with the handler's error as the body, which the message carries.
    assert.equal(pick.status, 303, `the pick answered ${pick.status}: ${await pick.text()}`);
    const state = await (await fetch(`${viewer.controlUrl}/api/state`)).json();
    assert.equal(state.theme.id, 'waymark');
    const home = await fetch(`${viewer.siteUrl}/`);
    assert.equal(home.status, 200, `the site answered ${home.status}: ${(await home.text()).slice(0, 2000)}`);
  } finally {
    await browser.close();
    viewer.stop();
  }
});
