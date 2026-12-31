// Takes `admin-editor.png`, the picture of the admin in the repository's README. GitHub can't render a
// live reproduction, so the README carries a screenshot. Take it again when the admin's look changes:
//
//   CAIRN_DEV_BACKEND=1 npm run dev --prefix examples/showcase     in one terminal
//   node docs/assets/admin-editor.mjs                             in another, from the repository root
//
// Pass the server's origin as an argument when it isn't http://localhost:5173.
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const POST = '/admin/posts/2025-05-31-new-boots-review';
const origin = process.argv[2] ?? 'http://localhost:5173';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
    reducedMotion: 'reduce',
  });
  await page.goto(origin + POST);
  await page.locator('.cm-content').waitFor();
  // A deployed site never shows the development notice, so the picture leaves it out.
  await page.getByText('Edits are held in memory.').evaluate((notice) => notice.closest('[role]').remove());
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: fileURLToPath(new URL('admin-editor.png', import.meta.url)) });
} finally {
  await browser.close();
}
