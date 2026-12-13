import { test, expect, type Page } from '@playwright/test';
import { PENNANT_PORT } from '../playwright.config';

// Pennant's baselines: a copy of the showcase with Pennant laid into `src/theme/`, served by the
// config's third web server, at the five widths of the family bar (320, 390, 768, 1440, 2560) in
// both color schemes. Four surfaces stand in for the theme: the home page (the chrome), the
// reading-surface article (the richest content page), archive page two (a paged list), and an
// unmatched path (the 404). The copy holds the showcase's content, so a difference from the
// Waymark baselines in `site-visual.spec.ts` is the theme's alone.
const ORIGIN = `http://localhost:${PENNANT_PORT}`;
const VIEWPORT_WIDTHS = [320, 390, 768, 1440, 2560];
const COLOR_SCHEMES = ['light', 'dark'] as const;

// The article carries network-fetched images, and a late image swap keeps shifting the page
// between the screenshot's stability polls. Waiting for every image to finish decoding first
// removes that source of flake.
async function waitForImagesToLoad(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0),
  );
}

for (const colorScheme of COLOR_SCHEMES) {
  for (const width of VIEWPORT_WIDTHS) {
    test(`pennant home — ${colorScheme} — ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme });
      await page.goto(`${ORIGIN}/`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page).toHaveScreenshot(`pennant-home-${colorScheme}-${width}.png`, {
        fullPage: true,
      });
    });

    test(`pennant article — ${colorScheme} — ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme });
      await page.goto(`${ORIGIN}/posts/the-reading-surface`);
      await expect(
        page.getByRole('heading', { level: 1, name: 'The reading surface' }),
      ).toBeVisible();
      await waitForImagesToLoad(page);
      await expect(page).toHaveScreenshot(`pennant-article-${colorScheme}-${width}.png`, {
        fullPage: true,
        timeout: 20000,
      });
    });

    test(`pennant archive page 2 — ${colorScheme} — ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme });
      await page.goto(`${ORIGIN}/archive/2`);
      await expect(page.getByRole('heading', { level: 2, name: '2025' })).toBeVisible();
      await expect(page).toHaveScreenshot(`pennant-archive2-${colorScheme}-${width}.png`, {
        fullPage: true,
      });
    });

    test(`pennant error404 — ${colorScheme} — ${width}px`, async ({ page }) => {
      // An unmatched path renders the root error page with the theme's chrome and status 404.
      // That page is the surface under test, so the response status is left unchecked.
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme });
      await page.goto(`${ORIGIN}/this-surface-does-not-exist`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page).toHaveScreenshot(`pennant-error404-${colorScheme}-${width}.png`, {
        fullPage: true,
      });
    });
  }
}
