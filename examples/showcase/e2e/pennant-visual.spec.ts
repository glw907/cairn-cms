import { test, expect } from '@playwright/test';
import { PENNANT_ORIGIN } from '../playwright.config';
import { COLOR_SCHEMES, VIEWPORT_WIDTHS, themeSurfaces } from './theme-visual';

// Pennant's baselines: a copy of the showcase whose record names Pennant, served by the
// config's third web server, at each width and in both color schemes.
for (const colorScheme of COLOR_SCHEMES) {
  for (const width of VIEWPORT_WIDTHS) {
    for (const surface of themeSurfaces('pennant')) {
      test(`${surface.title} — ${colorScheme} — ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ colorScheme });
        await page.goto(`${PENNANT_ORIGIN}${surface.path}`);
        await surface.ready(page);
        await expect(page).toHaveScreenshot(`${surface.stem}-${colorScheme}-${width}.png`, {
          fullPage: true,
          timeout: surface.timeout,
        });
      });
    }
  }
}
