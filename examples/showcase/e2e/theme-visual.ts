// What the visual specs of the themes served from a copy share: `pennant-visual.spec.ts` and
// `survey-visual.spec.ts` capture the same surfaces at the same widths, so their baselines cover the
// same ground. Each copy holds the showcase's content, so a difference from the Waymark baselines in
// `site-visual.spec.ts` is the theme's alone.
import { expect, type Page } from '@playwright/test';

/** The five widths of the family bar. */
export const VIEWPORT_WIDTHS = [320, 390, 768, 1440, 2560];

/** The color schemes each surface is captured in. */
export const COLOR_SCHEMES = ['light', 'dark'] as const;

/** One page a theme's visual spec captures. */
export interface Surface {
  /** The test title's lead. */
  title: string;
  /** The baseline's name up to the color scheme. */
  stem: string;
  path: string;
  /** Waits until the page has settled enough to capture. */
  ready: (page: Page) => Promise<void>;
  /** The screenshot's time limit, where the default is too short. */
  timeout?: number;
}

// The article carries network-fetched images, and a late image swap keeps shifting the page
// between the screenshot's stability polls. Waiting for every image to finish decoding first
// removes that source of flake.
async function waitForImagesToLoad(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0),
  );
}

/**
 * The four surfaces that stand in for a theme: the home page (the chrome), the reading-surface
 * article (the richest content page), archive page two (a paged list), and an unmatched path (the
 * 404).
 */
export function themeSurfaces(theme: string): Surface[] {
  return [
    {
      title: `${theme} home`,
      stem: `${theme}-home`,
      path: '/',
      ready: (page) => expect(page.getByRole('heading', { level: 1 })).toBeVisible(),
    },
    {
      title: `${theme} article`,
      stem: `${theme}-article`,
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
      title: `${theme} archive page 2`,
      stem: `${theme}-archive2`,
      path: '/archive/2',
      ready: (page) => expect(page.getByRole('heading', { level: 2, name: '2025' })).toBeVisible(),
    },
    {
      // An unmatched path renders the root error page with the theme's chrome and status 404.
      // That page is the surface under test, so the response status is left unchecked.
      title: `${theme} error404`,
      stem: `${theme}-error404`,
      path: '/this-surface-does-not-exist',
      ready: (page) => expect(page.getByRole('heading', { level: 1 })).toBeVisible(),
    },
  ];
}
