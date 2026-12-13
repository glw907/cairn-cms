import { test, expect, type Page } from '@playwright/test';
import { PENNANT_ORIGIN } from '../playwright.config';

// Pennant's baselines: a copy of the showcase with Pennant laid into `src/theme/`, served by the
// config's third web server, at the five widths of the family bar (320, 390, 768, 1440, 2560) in
// both color schemes. Four surfaces stand in for the theme: the home page (the chrome), the
// reading-surface article (the richest content page), archive page two (a paged list), and an
// unmatched path (the 404). The copy holds the showcase's content, so a difference from the
// Waymark baselines in `site-visual.spec.ts` is the theme's alone.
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

interface Surface {
  /** The test title's lead. */
  title: string;
  /** The baseline's name between `pennant-` and the color scheme. */
  stem: string;
  path: string;
  /** Waits until the page has settled enough to capture. */
  ready: (page: Page) => Promise<void>;
  /** The screenshot's time limit, where the default is too short. */
  timeout?: number;
}

const SURFACES: Surface[] = [
  {
    title: 'pennant home',
    stem: 'home',
    path: '/',
    ready: (page) => expect(page.getByRole('heading', { level: 1 })).toBeVisible(),
  },
  {
    title: 'pennant article',
    stem: 'article',
    path: '/posts/the-reading-surface',
    ready: async (page) => {
      await expect(
        page.getByRole('heading', { level: 1, name: 'The reading surface' }),
      ).toBeVisible();
      await waitForImagesToLoad(page);
    },
    timeout: 20000,
  },
  {
    title: 'pennant archive page 2',
    stem: 'archive2',
    path: '/archive/2',
    ready: (page) => expect(page.getByRole('heading', { level: 2, name: '2025' })).toBeVisible(),
  },
  {
    // An unmatched path renders the root error page with the theme's chrome and status 404.
    // That page is the surface under test, so the response status is left unchecked.
    title: 'pennant error404',
    stem: 'error404',
    path: '/this-surface-does-not-exist',
    ready: (page) => expect(page.getByRole('heading', { level: 1 })).toBeVisible(),
  },
];

for (const colorScheme of COLOR_SCHEMES) {
  for (const width of VIEWPORT_WIDTHS) {
    for (const surface of SURFACES) {
      test(`${surface.title} — ${colorScheme} — ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ colorScheme });
        await page.goto(`${PENNANT_ORIGIN}${surface.path}`);
        await surface.ready(page);
        await expect(page).toHaveScreenshot(`pennant-${surface.stem}-${colorScheme}-${width}.png`, {
          fullPage: true,
          timeout: surface.timeout,
        });
      });
    }
  }
}
