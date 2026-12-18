import { test, expect, type Page } from '@playwright/test';
import { awaitClickHandler, clickWhenHydrated } from './editor-helpers.js';
import type { Locator } from '@playwright/test';
import { stringify } from 'devalue';
import { openCreateDialog } from './editor-helpers.js';

// The five-viewport responsive bar (320, 390, 768, 1440, 2560), in both color schemes. Signups
// (the consumer's custom admin screen, the in-repo proof that a developer's route built on
// the packaged admin toolkit, `@glw907/cairn-cms/admin-toolkit`, meets the family's responsive
// standard the same way the engine's admin screens do) was the first surface swept across
// this bar; the six motion surfaces below reuse the same array rather than declaring another.
const WIDTH_BAR = [320, 390, 768, 1440, 2560];

// The SSR theme is selected by the `cairn-admin-theme` COOKIE, not by emulateMedia: the server reads the
// cookie to pick `cairn-admin` vs `cairn-admin-dark` before it renders, while emulateMedia only aligns the
// client-side media-query CSS (prefers-color-scheme) so the painted page matches the SSR choice. The cookie
// origin is derived from the test's `baseURL` fixture so a future preview-port change cannot desync the
// cookie origin from the navigation origin.

// The per-phase visual baseline. A sweep phase that intentionally shifts a surface updates the
// committed snapshot in the same commit; that update is the reviewed record of intended drift.
test('admin office shell — light', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/admin/posts');
  await expect(page).toHaveScreenshot('admin-office-light.png', { fullPage: true });
});

test('admin office shell — dark', async ({ page, context, baseURL }) => {
  await context.addCookies([
    { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
  ]);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/admin/posts');
  await expect(page).toHaveScreenshot('admin-office-dark.png', { fullPage: true });
});

// The vocabulary screen, the idiomatic-re-expression pilot. The Step-1 dev seed populates it (the
// listed tags, the in-use counts, the guarded delete, the unlisted seed section), so the baseline
// is the reviewed record of the populated screen, not a blank state.
test('admin vocabulary screen — light', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/admin/vocabulary');
  await expect(page).toHaveScreenshot('vocabulary-light.png', { fullPage: true });
});

test('admin vocabulary screen — dark', async ({ page, context, baseURL }) => {
  await context.addCookies([
    { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
  ]);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/admin/vocabulary');
  await expect(page).toHaveScreenshot('vocabulary-dark.png', { fullPage: true });
});

// The auth surfaces, swept in Phase 2 (office chrome). Both are public (isPublicAdminPath) and render
// unconditionally in the showcase: the dev backend mints locals.cairnEditor directly, so the seeded session is
// inert for these pathname-gated routes and there is no redirect to defend against. The login form is the
// unauthenticated entry; the confirm page renders its static "Almost there" state for any token (a GET
// consumes nothing, only the POST verifies), so the token reaches only a hidden input and the screenshot
// is deterministic. The role assertion settles the DOM before the screenshot.
test('admin login page — light', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/admin/login');
  await expect(page.getByRole('button', { name: 'Send sign-in link' })).toBeVisible();
  await expect(page).toHaveScreenshot('auth-login-light.png', { fullPage: true });
});

test('admin login page — dark', async ({ page, context, baseURL }) => {
  await context.addCookies([
    { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
  ]);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/admin/login');
  await expect(page.getByRole('button', { name: 'Send sign-in link' })).toBeVisible();
  await expect(page).toHaveScreenshot('auth-login-dark.png', { fullPage: true });
});

test('admin confirm page — light', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/admin/auth/confirm?token=preview-token');
  await expect(page.getByRole('button', { name: 'Confirm sign-in' })).toBeVisible();
  await expect(page).toHaveScreenshot('auth-confirm-light.png', { fullPage: true });
});

test('admin confirm page — dark', async ({ page, context, baseURL }) => {
  await context.addCookies([
    { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
  ]);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/admin/auth/confirm?token=preview-token');
  await expect(page.getByRole('button', { name: 'Confirm sign-in' })).toBeVisible();
  await expect(page).toHaveScreenshot('auth-confirm-dark.png', { fullPage: true });
});

// The editors page (ManageEditors), swept in Phase 3 (forms). The dev backend seeds the session owner
// plus one editor, so the table renders real rows; the heading settles the DOM before the screenshot.
test('admin editors page — light', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/admin/editors');
  await expect(page.getByRole('heading', { level: 1, name: 'Editors' })).toBeVisible();
  await expect(page).toHaveScreenshot('admin-editors-light.png', { fullPage: true });
});

test('admin editors page — dark', async ({ page, context, baseURL }) => {
  await context.addCookies([
    { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
  ]);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/admin/editors');
  await expect(page.getByRole('heading', { level: 1, name: 'Editors' })).toBeVisible();
  await expect(page).toHaveScreenshot('admin-editors-dark.png', { fullPage: true });
});

// The edit page (desk chrome), swept in Phase 4. The subject is the chrome (the topbar desk cluster, the
// Write/Preview tabs, the format toolbar, the footer environment strip), so the live CodeMirror content is
// masked (it is the walled editor theme, not the swept surface). The Write tab settles the DOM; do not focus
// any chrome element (a focus ring would pollute the captured chrome). The editor mounts unfocused, so no
// caret paints; the mask guards the seeded body text.
// The Write tab is server-rendered and CodeMirror's `.cm-content` mounts only after hydration, so each
// capture also waits for it; captured before it, the page shows the plain textarea.
test('admin edit page — light', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/admin/posts/2026-06-hello');
  await expect(page.getByRole('tab', { name: 'Write' })).toBeVisible();
  await expect(page.locator('.cm-content')).toBeVisible();
  await expect(page).toHaveScreenshot('admin-edit-page-light.png', {
    fullPage: true,
    mask: [page.locator('.cm-content')],
  });
});

test('admin edit page — dark', async ({ page, context, baseURL }) => {
  await context.addCookies([
    { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
  ]);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/admin/posts/2026-06-hello');
  await expect(page.getByRole('tab', { name: 'Write' })).toBeVisible();
  await expect(page.locator('.cm-content')).toBeVisible();
  await expect(page).toHaveScreenshot('admin-edit-page-dark.png', {
    fullPage: true,
    mask: [page.locator('.cm-content')],
  });
});

// The desk rider's width matrix: the edit page persists its sidebar at xl (1280px+) and
// recedes it behind the toggle through the lg-xl tablet band. 1440 sits above the persist
// breakpoint (the sidebar is a visible fixed-position column); 768 sits below it (the sidebar is
// gone, only the toggle remains), the same pair the family's responsive standard already reaches
// for at the office route (admin-shell-sidebar.spec.ts) and the site pages (site-visual.spec.ts).
test('admin edit page — 1440 (sidebar present)', async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/admin/posts/2026-06-hello');
  await expect(page.getByRole('tab', { name: 'Write' })).toBeVisible();
  await expect(page.locator('.drawer-side')).toBeVisible();
  await expect(page.locator('.cm-content')).toBeVisible();
  await expect(page).toHaveScreenshot('admin-edit-page-1440.png', {
    fullPage: true,
    mask: [page.locator('.cm-content')],
  });
});

test('admin edit page — 768 (receded)', async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/admin/posts/2026-06-hello');
  await expect(page.getByRole('tab', { name: 'Write' })).toBeVisible();
  await expect(page.locator('.drawer-side')).toBeHidden();
  await expect(page.locator('.cm-content')).toBeVisible();
  await expect(page).toHaveScreenshot('admin-edit-page-768.png', {
    fullPage: true,
    mask: [page.locator('.cm-content')],
  });
});

// The media library browse view (CairnMediaLibrary grid/triage), swept in Phase 5. The dev backend seeds
// media assets, so the grid renders real tiles; the triage radiogroup settles the DOM before the screenshot.
test('admin media library — light', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/admin/media');
  await expect(page.getByRole('radiogroup', { name: 'Filter assets' })).toBeVisible();
  await expect(page).toHaveScreenshot('admin-media-light.png', { fullPage: true });
});

test('admin media library — dark', async ({ page, context, baseURL }) => {
  await context.addCookies([
    { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
  ]);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/admin/media');
  await expect(page.getByRole('radiogroup', { name: 'Filter assets' })).toBeVisible();
  await expect(page).toHaveScreenshot('admin-media-dark.png', { fullPage: true });
});

// The media library slide-over detail panel (CairnMediaLibrary), swept in Phase 6. The panel is the
// non-modal labelled `region` that opens when an asset is selected, so the static browse baseline never
// reaches it; this pair is the reference for the swept slide-over/dialog surface. The triage radiogroup
// settles the grid, clicking the first `option` tile opens the panel, and the `region` (named "… details")
// settles the DOM before the screenshot.
test('admin media detail panel — light', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/admin/media');
  await expect(page.getByRole('radiogroup', { name: 'Filter assets' })).toBeVisible();
  await clickWhenHydrated(page.getByRole('option').first());
  await expect(page.getByRole('region', { name: /details$/ })).toBeVisible();
  await expect(page).toHaveScreenshot('admin-media-detail-light.png', { fullPage: true });
});

test('admin media detail panel — dark', async ({ page, context, baseURL }) => {
  await context.addCookies([
    { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
  ]);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/admin/media');
  await expect(page.getByRole('radiogroup', { name: 'Filter assets' })).toBeVisible();
  await clickWhenHydrated(page.getByRole('option').first());
  await expect(page.getByRole('region', { name: /details$/ })).toBeVisible();
  await expect(page).toHaveScreenshot('admin-media-detail-dark.png', { fullPage: true });
});

for (const width of WIDTH_BAR) {
  test(`admin signups — light — ${width}px`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/admin/signups');
    await expect(page.getByRole('heading', { level: 1, name: 'Signups' })).toBeVisible();
    await expect(page).toHaveScreenshot(`admin-signups-light-${width}.png`, { fullPage: true });
  });

  test(`admin signups — dark — ${width}px`, async ({ page, context, baseURL }) => {
    await context.addCookies([
      { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
    ]);
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/admin/signups');
    await expect(page.getByRole('heading', { level: 1, name: 'Signups' })).toBeVisible();
    await expect(page).toHaveScreenshot(`admin-signups-dark-${width}.png`, { fullPage: true });
  });
}

// The six motion surfaces below, across the same WIDTH_BAR in both themes: the states the pass's
// migrated declarations and new behaviors actually paint, rather than the resting screens above.
// Every state check below runs before the screenshot, so a surface that failed to open still
// fails loudly instead of shipping a baseline of the wrong screen.

// The edit page in zen: Ctrl+Shift+. toggles it at every width (the footer toggle itself is
// hidden on a narrow viewport, so the keyboard chord is the one route that reaches every width in
// this bar). The page settles on the entry heading rather than the Write tab (the plain edit page
// pair's settle signal): below sm the tab folds into the toolbar's overflow menu, so it is
// never a tab role at every width this bar sweeps. The floating "Exit zen" chip is zen's
// settle signal. The heading is server-rendered, so it shows before the page hydrates, while the
// chord's keydown listener attaches only on the client, and a press in that gap is dropped.
// CodeMirror mounts `.cm-content` client-side after hydration, so the press waits on it, the same
// readiness signal golden-path.spec.ts waits on before its keyboard input. Entering zen from
// the keyboard moves focus into the mounted editor, which paints its keyboard focus hairline; the
// test checks that focus landed there, then blurs the editor so the capture shows zen's layout
// unfocused, the same no-focus convention the plain edit page pair above follows. Unmasked, unlike
// the plain edit page pair above: zen drops the band entirely, so the manuscript's bounding
// box grows to meet the fixed zen chip at a narrow width (a mask paints its locator's bounding box
// onto the final image regardless of stacking order, which would paint over the chip too); the
// dev seed's static "The original body." is what a mask would have hidden, not live input.
for (const width of WIDTH_BAR) {
  test(`admin edit page zen — light — ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/admin/posts/2026-06-hello');
    await expect(page.getByRole('heading', { level: 1, name: 'Hello' })).toBeVisible();
    await expect(page.locator('.cm-content')).toBeVisible();
    await page.keyboard.press('ControlOrMeta+Shift+.');
    await expect(page.getByRole('button', { name: /Exit zen/ })).toBeVisible();
    await expect(page.locator('.cm-content')).toBeFocused();
    await page.locator('.cm-content').blur();
    await expect(page).toHaveScreenshot(`admin-edit-zen-light-${width}.png`, { fullPage: true });
  });

  test(`admin edit page zen — dark — ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await context.addCookies([
      { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
    ]);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/admin/posts/2026-06-hello');
    await expect(page.getByRole('heading', { level: 1, name: 'Hello' })).toBeVisible();
    await expect(page.locator('.cm-content')).toBeVisible();
    await page.keyboard.press('ControlOrMeta+Shift+.');
    await expect(page.getByRole('button', { name: /Exit zen/ })).toBeVisible();
    await expect(page.locator('.cm-content')).toBeFocused();
    await page.locator('.cm-content').blur();
    await expect(page).toHaveScreenshot(`admin-edit-zen-dark-${width}.png`, { fullPage: true });
  });
}

// The drawer open as an overlay: the office shell's "Open menu" button, below each route's
// persist breakpoint, flips the checkbox that makes the nav an APG modal dialog over the
// document. Above the persist breakpoint the toggle is hidden (the persistent sidebar already
// stands in for it), so the click is conditional on the trigger's visibility rather than
// forcing a state the shell does not offer at that width. The run-to-run variance this
// `maxDiffPixels` was widened for had one cause, daisyUI leaving the open panel compositor-
// promoted, and `cairn-admin.css` now closes it (the drawer `will-change` rule, guarded by
// computed style in admin-shell-sidebar.spec.ts). The local allowance stays for now rather than
// dropping to the suite floor: re-costing it moves every baseline this block owns, which is filed
// with the regen-preset decision in ROADMAP.md's Next tier.
for (const width of WIDTH_BAR) {
  test(`admin drawer overlay — light — ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/admin/posts');
    const opener = page.getByRole('button', { name: 'Open menu' });
    if (await opener.isVisible()) {
      await clickWhenHydrated(opener);
      await expect(page.getByRole('dialog', { name: 'Site content' })).toBeVisible();
    }
    await expect(page).toHaveScreenshot(`admin-drawer-overlay-light-${width}.png`, {
      fullPage: true,
      maxDiffPixels: 1000,
    });
  });

  test(`admin drawer overlay — dark — ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await context.addCookies([
      { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
    ]);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/admin/posts');
    const opener = page.getByRole('button', { name: 'Open menu' });
    if (await opener.isVisible()) {
      await clickWhenHydrated(opener);
      await expect(page.getByRole('dialog', { name: 'Site content' })).toBeVisible();
    }
    await expect(page).toHaveScreenshot(`admin-drawer-overlay-dark-${width}.png`, {
      fullPage: true,
      maxDiffPixels: 1000,
    });
  });
}

// The persistent sidebar: the office shell's resting nav at whatever state the width's
// breakpoint puts it in, distinct from the overlay pair above only in that this one never clicks
// the toggle. `.drawer-side`'s presence in the DOM is unconditional; only its responsive CSS
// decides whether it reads as the fixed column or the off-canvas overlay this width bar sweeps.
for (const width of WIDTH_BAR) {
  test(`admin sidebar persistent — light — ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/admin/posts');
    await expect(page.locator('.drawer-side')).toBeAttached();
    await expect(page).toHaveScreenshot(`admin-sidebar-persistent-light-${width}.png`, {
      fullPage: true,
    });
  });

  test(`admin sidebar persistent — dark — ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await context.addCookies([
      { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
    ]);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/admin/posts');
    await expect(page.locator('.drawer-side')).toBeAttached();
    await expect(page).toHaveScreenshot(`admin-sidebar-persistent-dark-${width}.png`, {
      fullPage: true,
    });
  });
}

// A dialog open: DeleteDialog, the smallest instance, opened from the edit page's More
// actions popover. Its role="alertdialog" is the settle signal. Unmasked, unlike the plain edit
// page pair above: the modal-box sits centered over the same screen region the CodeMirror content
// occupies, so masking `.cm-content` here would paint over the dialog itself (a mask paints its
// locator's bounding box onto the final image regardless of stacking order); the sliver of
// manuscript the dialog leaves visible is the dev seed's static "The original body.", not live
// input, so nothing here is exposed that a mask exists to guard.
for (const width of WIDTH_BAR) {
  test(`admin delete dialog — light — ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/admin/posts/2026-06-hello');
    await page.getByRole('button', { name: 'More actions' }).click();
    await clickWhenHydrated(page.getByRole('button', { name: 'Delete', exact: true }));
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expect(page).toHaveScreenshot(`admin-delete-dialog-light-${width}.png`, {
      fullPage: true,
    });
  });

  test(`admin delete dialog — dark — ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await context.addCookies([
      { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
    ]);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/admin/posts/2026-06-hello');
    await page.getByRole('button', { name: 'More actions' }).click();
    await clickWhenHydrated(page.getByRole('button', { name: 'Delete', exact: true }));
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expect(page).toHaveScreenshot(`admin-delete-dialog-dark-${width}.png`, {
      fullPage: true,
    });
  });
}

// The command palette open: the office shell's quick jump-to, opened from its band trigger
// (visible at every width in this bar, unlike the desk band's trigger which folds away below
// sm). The dialog's aria-label is the settle signal.
for (const width of WIDTH_BAR) {
  test(`admin command palette — light — ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/admin/posts');
    await clickWhenHydrated(page.getByRole('button', { name: /Search or jump to/ }));
    await expect(page.getByRole('dialog', { name: 'Commands' })).toBeVisible();
    await expect(page).toHaveScreenshot(`admin-command-palette-light-${width}.png`, {
      fullPage: true,
    });
  });

  test(`admin command palette — dark — ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await context.addCookies([
      { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
    ]);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/admin/posts');
    await clickWhenHydrated(page.getByRole('button', { name: /Search or jump to/ }));
    await expect(page.getByRole('dialog', { name: 'Commands' })).toBeVisible();
    await expect(page).toHaveScreenshot(`admin-command-palette-dark-${width}.png`, {
      fullPage: true,
    });
  });
}

// The media library with a selection: the grid's per-tile checkbox opens the sticky
// "Selection actions" bar, distinct from the detail slide-over pair above, which opens by
// clicking the tile itself rather than its checkbox.
for (const width of WIDTH_BAR) {
  test(`admin media selected — light — ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/admin/media');
    await expect(page.getByRole('radiogroup', { name: 'Filter assets' })).toBeVisible();
    const pick = page.getByRole('option').first().locator('input[type="checkbox"]');
    await awaitClickHandler(pick);
    await pick.check();
    await expect(page.getByRole('region', { name: 'Selection actions' })).toBeVisible();
    await expect(page).toHaveScreenshot(`admin-media-selected-light-${width}.png`, {
      fullPage: true,
    });
  });

  test(`admin media selected — dark — ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    await context.addCookies([
      { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
    ]);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/admin/media');
    await expect(page.getByRole('radiogroup', { name: 'Filter assets' })).toBeVisible();
    const pick = page.getByRole('option').first().locator('input[type="checkbox"]');
    await awaitClickHandler(pick);
    await pick.check();
    await expect(page.getByRole('region', { name: 'Selection actions' })).toBeVisible();
    await expect(page).toHaveScreenshot(`admin-media-selected-dark-${width}.png`, {
      fullPage: true,
    });
  });
}

// The zen toggle's frame offset, the pass's only real proof that the persistent-frame margin
// actually animates rather than merely carrying the right CSS on paper. The animating test seeks
// the paused transition rather than sampling; only the reduced-motion test uses this helper, which
// reads `.drawer-content`'s computed margin-left over the toggle window at a fixed cadence and
// counts the distinct values seen, not any particular frame interval. Neither test screenshots:
// a resting frame either side of the toggle proves nothing about the travel between them.
async function sampleDrawerMarginLeft(page: import('@playwright/test').Page, windowMs: number) {
  const drawerContent = page.locator('.drawer-content');
  const samples = new Set<string>();
  const deadline = Date.now() + windowMs;
  while (Date.now() < deadline) {
    samples.add(await drawerContent.evaluate((el) => getComputedStyle(el).marginLeft));
    await page.waitForTimeout(20);
  }
  return samples;
}

test('admin edit page zen toggle — the frame offset animates through more than two margin-left values', async ({
  page,
  context,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/admin/posts/2026-06-hello');
  const zenToggle = page.getByRole('button', { name: 'Zen' });
  await expect(zenToggle).toBeVisible();

  // Wall-clock sampling depends on how many frames a loaded runner paints inside a fixed window.
  // The readiness signal is the transition itself: `transitionrun` fires when the browser starts
  // the margin-left transition, and the handler pauses it at time zero so the check below seeks the
  // timeline instead of racing it. `data-cairn-frame-ready` is the shell's marker that a toggle now
  // transitions rather than snaps, so the toggle waits for it.
  const drawerContent = page.locator('.drawer-content');
  await expect(drawerContent).toHaveAttribute('data-cairn-frame-ready', 'true');
  await drawerContent.evaluate((el) => {
    el.addEventListener('transitionrun', (event) => {
      if ((event as TransitionEvent).propertyName !== 'margin-left') return;
      const transition = el
        .getAnimations()
        .find((a) => a instanceof CSSTransition && a.transitionProperty === 'margin-left');
      if (!transition) return;
      transition.pause();
      transition.currentTime = 0;
      (window as unknown as { __zenTransition?: Animation }).__zenTransition = transition;
    });
  });
  await zenToggle.click();
  await page.waitForFunction(
    () => (window as unknown as { __zenTransition?: Animation }).__zenTransition,
  );

  // Seek the paused transition to its start, midpoint, and end and read the computed margin at
  // each: an interpolating transition lands strictly between the two resting values.
  const margins = await drawerContent.evaluate((el) => {
    const transition = (window as unknown as { __zenTransition: Animation }).__zenTransition;
    const duration = Number(transition.effect!.getComputedTiming().duration);
    const read = (at: number) => {
      transition.currentTime = at;
      return parseFloat(getComputedStyle(el).marginLeft);
    };
    return { duration, start: read(0), mid: read(duration / 2), end: read(duration) };
  });
  expect(margins.duration).toBeGreaterThan(0);
  expect(margins.start).not.toBe(margins.end);
  expect(margins.mid).toBeGreaterThan(Math.min(margins.start, margins.end));
  expect(margins.mid).toBeLessThan(Math.max(margins.start, margins.end));
});

test('admin edit page zen toggle — reduced motion samples at most two margin-left values', async ({
  page,
  context,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('/admin/posts/2026-06-hello');
  const zenToggle = page.getByRole('button', { name: 'Zen' });
  await expect(zenToggle).toBeVisible();
  await zenToggle.click();
  const samples = await sampleDrawerMarginLeft(page, 400);
  expect(samples.size).toBeLessThanOrEqual(2);
});

// The G1 fixture screen (theme-kit.spec.ts), captured at 1440 and 390 only: it is a CSS proof
// screen, not a real page in the responsive bar's swept surface, so it skips 320/768/2560.
// New baselines; expected missing until the settle step regenerates them on CI.
for (const width of [1440, 390]) {
  test(`admin theme kit — light — ${width}px`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/admin/theme-kit');
    await expect(page.getByRole('heading', { level: 1, name: 'Theme kit' })).toBeVisible();
    await expect(page).toHaveScreenshot(`admin-theme-kit-light-${width}.png`, { fullPage: true });
  });

  test(`admin theme kit — dark — ${width}px`, async ({ page, context, baseURL }) => {
    await context.addCookies([
      { name: 'cairn-admin-theme', value: 'cairn-admin-dark', url: baseURL! },
    ]);
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/admin/theme-kit');
    await expect(page.getByRole('heading', { level: 1, name: 'Theme kit' })).toBeVisible();
    await expect(page).toHaveScreenshot(`admin-theme-kit-dark-${width}.png`, { fullPage: true });
  });
}

// The eight resting screens at the narrowest and widest bar, in both themes. Each test reuses its
// screen's own steps above and asserts the heading, so a broken harness cannot record the wrong
// screen. `image` is the baseline name a screenshot of this test takes; `mask` is the selector that
// screenshot hides (the live editor content, as the edit page pair above does).
const EIGHT_SCREENS: {
  screen: string;
  path: string;
  heading: string | RegExp;
  mask?: string;
  open?: (page: Page) => Promise<void>;
}[] = [
  { screen: 'office', path: '/admin/posts', heading: 'Posts' },
  { screen: 'tags', path: '/admin/vocabulary', heading: 'Tags' },
  { screen: 'sign-in', path: '/admin/login', heading: /^Sign in to/ },
  { screen: 'confirm', path: '/admin/auth/confirm?token=preview-token', heading: 'Almost there' },
  { screen: 'editors', path: '/admin/editors', heading: 'Editors' },
  {
    screen: 'edit-page',
    path: '/admin/posts/2026-06-hello',
    heading: 'Hello',
    mask: '.cm-content',
    // The heading is server-rendered; CodeMirror mounts after hydration, as the edit page tests above note.
    open: async (page) => {
      await expect(page.locator('.cm-content')).toBeVisible();
    },
  },
  { screen: 'media', path: '/admin/media', heading: 'Media library' },
  {
    screen: 'media-detail',
    path: '/admin/media',
    heading: 'Media library',
    open: async (page) => {
      await clickWhenHydrated(page.getByRole('option').first());
      await expect(page.getByRole('region', { name: /details$/ })).toBeVisible();
    },
  },
];
const THEMES = [
  { theme: 'light', cookie: 'cairn-admin' },
  { theme: 'dark', cookie: 'cairn-admin-dark' },
] as const;
for (const { screen, path, heading, mask, open } of EIGHT_SCREENS) {
  for (const { theme, cookie } of THEMES) {
    for (const width of [320, 2560]) {
      const image = `admin-${screen}-${theme}-${width}.png`;
      test(`${image} holds`, async ({ page, context, baseURL }) => {
        await context.addCookies([{ name: 'cairn-admin-theme', value: cookie, url: baseURL! }]);
        await page.emulateMedia({ colorScheme: theme });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
        await open?.(page);
        await expect(page).toHaveScreenshot(image, {
          fullPage: true,
          ...(mask ? { mask: [page.locator(mask)] } : {}),
        });
      });
    }
  }
}

// Below sm the editors table stacks Email and Role under the name, so the row's Actions stay in view.
test('editors table fits at 320', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/admin/editors');
  await expect(page.getByRole('heading', { level: 1, name: 'Editors' })).toBeVisible();
  const wrap = page.locator('.toolkit-admin-table-wrap');
  const sizes = await wrap.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
  expect(sizes.scroll).toBe(sizes.client);
  const row = page.locator('tbody tr').first();
  for (const target of [
    row.locator('.badge:visible'),
    row.getByRole('button', { name: /^Remove/ }),
  ]) {
    const box = await target.first().boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(320);
  }
});

// The segmented filter scrolls inside its box below sm; a scroll shadow on the group's background
// marks each edge that has more to scroll.
test('publish filter shows its cue at 320', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! }]);
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/admin/posts');
  await expect(page.getByRole('heading', { level: 1, name: 'Posts' })).toBeVisible();
  const group = page.getByRole('radiogroup', { name: 'Filter by publish state' });
  const cue = (el: Element) => {
    const style = getComputedStyle(el);
    return { attachment: style.backgroundAttachment, image: style.backgroundImage };
  };
  // Two covers ride with the content and two shadows hold to the scrollport's edges.
  expect((await group.evaluate(cue)).attachment).toBe('local, local, scroll, scroll');

  await awaitClickHandler(group.getByRole('radio').first());
  await group.locator('[aria-checked="true"]').focus();
  await page.keyboard.press('End');
  await expect(group.getByRole('radio').last()).toBeFocused();
  // At the scroll end the cover hides the shadow there, so the last option shows whole, flush
  // with the group's right edge.
  const edges = await group.evaluate((el) => ({
    lastRight: el.querySelector('[role="radio"]:last-of-type')!.getBoundingClientRect().right,
    groupRight: el.getBoundingClientRect().right,
    scrollLeft: el.scrollLeft,
    maxScroll: el.scrollWidth - el.clientWidth,
  }));
  expect(edges.maxScroll).toBeGreaterThan(0);
  expect(edges.scrollLeft).toBeGreaterThanOrEqual(edges.maxScroll - 1);
  expect(edges.lastRight).toBeLessThanOrEqual(edges.groupRight + 0.5);

  await page.setViewportSize({ width: 768, height: 900 });
  expect((await group.evaluate(cue)).image).toBe('none');
});

// The second webServer entry (playwright.config.ts) serves the same build with no content, two
// ports above the default. The port is read here because test.use needs it at describe time.
const EMPTY_PORT = Number(process.env.E2E_PORT ?? '4173') + 2;

test.describe('empty first-run server', () => {
  test.use({ baseURL: `http://localhost:${EMPTY_PORT}` });

  test('the posts list reads as a first run', async ({ page }) => {
    await page.goto('/admin/posts');
    await expect(page.getByRole('heading', { level: 1, name: 'Posts' })).toBeVisible();
    await expect(page.getByText('No posts yet')).toBeVisible();
  });

  // The zero state of each screen at the narrowest and widest bar, light. Each test asserts the
  // zero-state text first so a broken harness cannot record a populated screen.
  const ZERO_SCREENS = [
    { screen: 'posts', path: '/admin/posts', text: 'No posts yet' },
    { screen: 'tags', path: '/admin/vocabulary', text: 'No tags yet' },
    { screen: 'nav', path: '/admin/nav/primary', text: 'No menu items yet' },
    { screen: 'media', path: '/admin/media', text: 'No media yet' },
    { screen: 'help', path: '/admin/help', text: 'Your first steps' },
  ];
  for (const { screen, path, text } of ZERO_SCREENS) {
    for (const width of [320, 2560]) {
      test(`admin-zero-${screen}-${width}`, async ({ page, context, baseURL }) => {
        await context.addCookies([
          { name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL! },
        ]);
        await page.emulateMedia({ colorScheme: 'light' });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
        if (screen === 'help') {
          // The design's own evidence: DaisyUI's Steps rules must not reach the start list.
          const list = page.locator('ol.start-steps');
          await expect(list).toBeVisible();
          expect(await list.evaluate((el) => getComputedStyle(el).gridAutoFlow)).not.toBe('column');
          const contents = await list
            .locator('li.start-step')
            .evaluateAll((els) => els.map((el) => getComputedStyle(el, '::after').content));
          expect(contents.length).toBeGreaterThan(0);
          for (const content of contents) expect(content).toBe('none');
          // In the narrow column the lead holds one short line, never a 20rem-tall block.
          const lead = await page.locator('.start-lead').boundingBox();
          expect(lead!.height).toBeLessThan(80);
        }
        await expect(page).toHaveScreenshot(`admin-zero-${screen}-${width}.png`, {
          fullPage: true,
        });
      });
    }
  }
});

// The edit screen's states that the resting baselines above never reach: the open overflow menu,
// the open details panel, the action bar below sm, and the banners. Each shot frames the region's
// own element, never the page, so work elsewhere on the screen leaves it alone, and each holds
// zero differing pixels. The light theme only.
const EXACT = { maxDiffPixels: 0 };
const EDIT_ENTRY = '/admin/posts/2026-06-hello';

/** Open an entry in the light theme at a width, and wait for the editor to mount. */
async function openEdit(page: Page, baseURL: string, width: number, path = EDIT_ENTRY) {
  await page
    .context()
    .addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL }]);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width, height: 900 });
  await page.goto(path);
  // CodeMirror mounts after hydration, so the form's enhanced submit is attached by now.
  await expect(page.locator('.cm-content')).toBeVisible();
}

/** Park the pointer off every framed region, so no hover state reaches a shot. */
async function parkPointer(page: Page) {
  await page.mouse.move(0, 0);
}

/** Open the band's overflow menu and return it. */
async function openOverflow(page: Page) {
  await page.getByRole('button', { name: 'More actions' }).click();
  const menu = page.locator('#cairn-edit-actions-menu');
  await expect(menu).toBeVisible();
  return menu;
}

/**
 * Submit the edit form and answer the save with a forged result, the way edit-save-failure.spec.ts
 * does: a failure envelope carries `data`, and null aborts the request as a network failure.
 */
async function submitAnswered(page: Page, data: Record<string, unknown> | null) {
  await page.route(
    (url) => url.search.startsWith('?/save'),
    (route) =>
      data === null
        ? route.abort('connectionreset')
        : route.fulfill({
            status: 409,
            contentType: 'application/json',
            body: JSON.stringify({ type: 'failure', status: 409, data: stringify(data) }),
          }),
  );
  await page.evaluate(() =>
    (document.getElementById('cairn-edit-form') as HTMLFormElement).requestSubmit(),
  );
}

for (const width of [1440, 390]) {
  test(`admin-edit-overflow-${width} holds`, async ({ page, baseURL }) => {
    await openEdit(page, baseURL!, width);
    const menu = await openOverflow(page);
    await parkPointer(page);
    await expect(menu).toHaveScreenshot(`admin-edit-overflow-${width}.png`, EXACT);
  });

  test(`admin-edit-details-${width} holds`, async ({ page, baseURL }) => {
    await openEdit(page, baseURL!, width);
    // Below sm the standalone Details button folds into the overflow menu.
    if (width < 640) {
      const menu = await openOverflow(page);
      await clickWhenHydrated(menu.getByRole('button', { name: 'Details' }));
    } else {
      await clickWhenHydrated(page.getByRole('button', { name: 'Details', exact: true }));
    }
    const panel = page.getByRole('region', { name: 'Entry details' });
    await expect(panel).toBeVisible();
    await expect(page.getByRole('button', { name: 'Close details' })).toBeFocused();
    await parkPointer(page);
    await expect(panel).toHaveScreenshot(`admin-edit-details-${width}.png`, EXACT);
  });
}

test('admin-edit-actionbar-390 holds', async ({ page, baseURL }) => {
  await openEdit(page, baseURL!, 390);
  const bar = page.getByTestId('cairn-edit-actionbar');
  await expect(bar.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
  await parkPointer(page);
  await expect(bar).toHaveScreenshot('admin-edit-actionbar-390.png', EXACT);
});

// Each banner at 1440. A banner the seed data reaches loads it: the post-save flags ride the
// address, and the seed's 2026-06-first-empty entry holds a media image with no alt text. The
// rest answer a save with a forged result, since each banner reads only the result's data. The
// delete refusal is reached the same way: the delete dialog posts a full page, which a forged
// answer can't turn back into this screen, and the banner reads the same `inboundLinks` field.
const BANNERS: {
  banner: string;
  path?: string;
  /** The forged save answer: failure data, null for a network failure, or absent for no save. */
  answer?: Record<string, unknown> | null;
  frame: (page: Page) => Locator;
}[] = [
  {
    banner: 'flash',
    path: `${EDIT_ENTRY}?saved=1`,
    frame: (page) => page.locator('.cairn-feedback'),
  },
  {
    banner: 'failure',
    answer: null,
    frame: (page) => page.locator('.alert-warning', { hasText: 'Your text is still here' }),
  },
  {
    banner: 'form-error',
    answer: { error: 'That address is already taken. Choose another and save again.' },
    frame: (page) => page.locator('#cairn-edit-error'),
  },
  {
    banner: 'delete-refused',
    answer: {
      error: 'This post is linked from other entries.',
      inboundKind: 'link',
      inboundLinks: [
        { concept: 'posts', id: '2026-02-20-second', title: 'The second post' },
        { concept: 'pages', id: 'about', title: 'About' },
      ],
    },
    frame: (page) => page.locator('.alert-error', { hasText: 'could not be deleted' }),
  },
  {
    banner: 'broken-links',
    answer: {
      error: 'This entry links to entries that do not exist.',
      brokenLinks: ['cairn:posts/2025-13-gone', 'cairn:pages/old-map'],
    },
    frame: (page) => page.locator('.alert-error', { hasText: "don't exist" }),
  },
  {
    banner: 'advisory',
    path: '/admin/posts/2026-06-first-empty',
    frame: (page) => page.locator('[role="status"] .alert-warning'),
  },
  {
    banner: 'draft-warning',
    path: `${EDIT_ENTRY}?saved=1&drafts=${encodeURIComponent('cairn:posts/2026-02-20-second')}`,
    frame: (page) => page.locator('.alert-warning', { hasText: "visitors can't reach yet" }),
  },
  {
    banner: 'reference-warning',
    path: `${EDIT_ENTRY}?saved=1&refs=${encodeURIComponent('pages/about')}`,
    frame: (page) => page.locator('.alert-warning', { hasText: 'not yet published' }),
  },
];
for (const { banner, path, answer, frame } of BANNERS) {
  test(`admin-edit-banner-${banner} holds`, async ({ page, baseURL }) => {
    await openEdit(page, baseURL!, 1440, path);
    if (answer !== undefined) await submitAnswered(page, answer);
    const region = frame(page);
    await expect(region).toHaveCount(1);
    await expect(region).toBeVisible();
    await parkPointer(page);
    await expect(region).toHaveScreenshot(`admin-edit-banner-${banner}.png`, EXACT);
  });
}

// Each dialog the edit screen opens, framed by its open `modal-box` at 1440 in the light theme.
// The tidy states answer the tidy request with a forged or stalled response, as the banners above
// answer a save. The seed's copyedit entry is the one tidy.spec.ts reviews, the first-empty entry
// holds a media image for the figure control, and the draft gallery is pending, so its overflow
// menu offers the discard.
const COPYEDIT_ENTRY = '/admin/posts/2026-06-copyedit';

/** Run tidy with its request answered by a forged result, or left unanswered when null. */
async function runTidyAnswered(page: Page, result: { type: string; data: unknown } | null) {
  const status = result?.type === 'success' ? 200 : 400;
  await page.route(
    (url) => url.search.startsWith('?/tidy'),
    async (route) => {
      // Left pending on purpose, so the working dialog stays open for the shot.
      if (result === null) return;
      await route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify({ type: result.type, status, data: stringify(result.data) }),
      });
    },
  );
  await clickWhenHydrated(page.getByRole('button', { name: 'Tidy', exact: true }));
}

const DIALOGS: {
  dialog: string;
  path?: string;
  /** The open dialog's accessible name, checked before the shot so a wrong dialog fails loudly. */
  name: string;
  open: (page: Page) => Promise<void>;
}[] = [
  {
    dialog: 'shortcuts',
    name: 'Keyboard shortcuts',
    open: (page) => page.keyboard.press('ControlOrMeta+/'),
  },
  {
    dialog: 'markdown-help',
    name: 'Markdown help',
    open: async (page) => {
      // The sheet is taller than 900px, and daisyUI caps a modal box at the viewport's height, so
      // a taller viewport keeps its last rows in the box instead of scrolled out of the shot.
      await page.setViewportSize({ width: 1440, height: 1400 });
      await clickWhenHydrated(page.getByRole('button', { name: 'Markdown help' }));
    },
  },
  {
    dialog: 'web-link',
    name: 'Add a web link',
    open: (page) => clickWhenHydrated(page.getByRole('button', { name: 'Web link (Ctrl+K)' })),
  },
  {
    dialog: 'rename',
    name: "Change this post's address",
    open: async (page) => {
      await clickWhenHydrated(page.getByRole('button', { name: 'Details', exact: true }));
      await expect(page.getByRole('region', { name: 'Entry details' })).toBeVisible();
      await clickWhenHydrated(page.getByRole('button', { name: 'Change address' }));
    },
  },
  {
    dialog: 'link-picker',
    name: 'Link to a page',
    open: (page) => clickWhenHydrated(page.getByRole('button', { name: 'Link to page' })),
  },
  {
    dialog: 'figure',
    path: '/admin/posts/2026-06-first-empty',
    name: 'Wrap in a figure',
    open: async (page) => {
      await page.locator('.cm-cairn-media-chip').first().click();
      const wrap = page.getByRole('button', { name: 'Wrap the image at the cursor in a figure' });
      await expect(wrap).toBeVisible();
      await wrap.click();
    },
  },
  {
    dialog: 'tidy-working',
    path: COPYEDIT_ENTRY,
    name: 'Tidying your text',
    open: (page) => runTidyAnswered(page, null),
  },
  {
    dialog: 'tidy-noop',
    path: COPYEDIT_ENTRY,
    name: 'Nothing to fix',
    open: (page) => runTidyAnswered(page, { type: 'success', data: { corrected: '' } }),
  },
  {
    dialog: 'tidy-message',
    path: COPYEDIT_ENTRY,
    name: 'Tidy could not run',
    open: (page) =>
      runTidyAnswered(page, {
        type: 'failure',
        data: { error: 'Tidy is busy right now. Try again in a minute.' },
      }),
  },
  {
    dialog: 'tidy-review',
    path: COPYEDIT_ENTRY,
    name: 'Review tidy',
    open: async (page) => {
      await clickWhenHydrated(page.getByRole('button', { name: 'Tidy', exact: true }));
      await expect(page.getByTestId('tidy-review')).toContainText('2 changes', {
        timeout: 15_000,
      });
    },
  },
  {
    dialog: 'discard',
    path: '/admin/posts/2026-05-draft-gallery',
    name: 'Discard the unpublished changes?',
    open: async (page) => {
      await openOverflow(page);
      await page.getByRole('button', { name: 'Discard changes' }).click();
    },
  },
  {
    dialog: 'component-insert',
    name: 'Insert a block',
    open: (page) => clickWhenHydrated(page.getByRole('button', { name: 'Insert block' })),
  },
];
for (const { dialog, path, name, open } of DIALOGS) {
  test(`admin-dialog-${dialog} holds`, async ({ page, baseURL }) => {
    await openEdit(page, baseURL!, 1440, path);
    await open(page);
    await expect(page.getByRole('dialog', { name, exact: true })).toBeVisible();
    const box = page.locator('dialog[open] .modal-box');
    await expect(box).toHaveCount(1);
    // A box that scrolls would leave part of the dialog out of its shot.
    expect(await box.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
    await parkPointer(page);
    // daisyUI's spinner turns inside an SVG mask image that no style can pause, so it is masked.
    const mask = [box.locator('.loading')];
    await expect(box).toHaveScreenshot(`admin-dialog-${dialog}.png`, { ...EXACT, mask });
  });
}

// The dialogs the rest of the admin opens, framed the same way: the media library's six, the hero
// field's picker, the shell's publish-all confirm, and the list's create dialog. Each test only
// opens its dialog and commits nothing, so the seed's media and pending entries stay as the earlier
// baselines read them. First light carries a default alt and two placements, Mountain pass is in
// use by the hello post, and Pass C unused is in use nowhere.
const FIRST_LIGHT = 'First light';
const MOUNTAIN_PASS = 'Mountain pass';
const PASS_C_UNUSED = 'Pass C unused';

// A decodable 8x8 PNG for the upload dialog's preview, the media-library spec's upload fixture.
const DIALOG_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAHElEQVR4nGMQ6Vnw/1mF3H9cNAM+SRDNMCxMAADWK5dBjSjqrgAAAABJRU5ErkJggg==',
  'base64',
);

/** Open an admin route in the light theme at 1440. */
async function openAdmin(page: Page, baseURL: string, path: string) {
  await page
    .context()
    .addCookies([{ name: 'cairn-admin-theme', value: 'cairn-admin', url: baseURL }]);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(path);
}

/** Open the media library, and wait for its grid. */
async function openLibrary(page: Page, baseURL: string) {
  await openAdmin(page, baseURL, '/admin/media');
  await expect(page.getByRole('listbox', { name: 'Media library' })).toBeVisible();
}

/** Open an asset's detail panel from the library grid, and return the panel. */
async function openAssetPanel(page: Page, name: string) {
  const grid = page.getByRole('listbox', { name: 'Media library' });
  // The tile's option holds the click handler, and its name opens with the display name.
  await clickWhenHydrated(grid.getByRole('option', { name: `${name}.` }));
  const panel = page.getByRole('region', { name: `${name} details` });
  await expect(panel).toBeVisible();
  return panel;
}

const MORE_DIALOGS: {
  dialog: string;
  /** The open dialog's role and accessible name, checked before the shot. */
  role: 'dialog' | 'alertdialog';
  name: string | RegExp;
  open: (page: Page, baseURL: string) => Promise<void>;
}[] = [
  {
    dialog: 'alt-fill',
    role: 'dialog',
    name: /^Fill alt on 1 placement/,
    open: async (page, baseURL) => {
      await openLibrary(page, baseURL);
      const panel = await openAssetPanel(page, FIRST_LIGHT);
      await panel.getByRole('button', { name: 'Apply default alt to entries' }).click();
      await expect(page.getByTestId('cairn-alt-dialog')).toContainText('Light on the early track');
    },
  },
  {
    dialog: 'bulk-delete',
    role: 'alertdialog',
    name: /^Delete 2 selected images/,
    open: async (page, baseURL) => {
      await openLibrary(page, baseURL);
      const grid = page.getByRole('listbox', { name: 'Media library' });
      for (const name of [PASS_C_UNUSED, MOUNTAIN_PASS]) {
        const pick = grid.getByRole('option', { name }).locator('input[type="checkbox"]');
        await awaitClickHandler(pick);
        await pick.check();
      }
      const bar = page.getByRole('region', { name: 'Selection actions' });
      await bar.getByRole('button', { name: /^Delete 2/ }).click();
      await expect(page.getByTestId('cairn-bulk-dialog')).toContainText(
        'will be skipped, still in use',
      );
    },
  },
  {
    dialog: 'orphan',
    role: 'dialog',
    name: 'Orphaned files and broken references',
    open: async (page, baseURL) => {
      await openLibrary(page, baseURL);
      await clickWhenHydrated(page.getByRole('button', { name: 'Find orphaned files' }));
      await expect(page.getByTestId('cairn-broken-refs')).toBeVisible();
    },
  },
  {
    dialog: 'replace',
    role: 'alertdialog',
    name: `Replace ${FIRST_LIGHT}`,
    open: async (page, baseURL) => {
      await openLibrary(page, baseURL);
      const panel = await openAssetPanel(page, FIRST_LIGHT);
      await panel.getByRole('button', { name: 'Replace image' }).click();
    },
  },
  {
    dialog: 'upload',
    role: 'dialog',
    name: 'Upload image',
    open: async (page, baseURL) => {
      await openLibrary(page, baseURL);
      // The file input's onchange attaches in the hydration step that gives the header Upload
      // button its onclick, and only the onclick is visible to the probe, so wait on the button.
      await awaitClickHandler(page.getByRole('button', { name: 'Upload', exact: true }));
      // Choosing the file opens the capture dialog; nothing uploads until its submit.
      await page
        .locator('input[type="file"][aria-label="Upload image"]')
        .setInputFiles({ name: 'teal-checker.png', mimeType: 'image/png', buffer: DIALOG_PNG });
    },
  },
  {
    dialog: 'media-delete',
    role: 'alertdialog',
    name: `Delete ${MOUNTAIN_PASS}?`,
    open: async (page, baseURL) => {
      await openLibrary(page, baseURL);
      const panel = await openAssetPanel(page, MOUNTAIN_PASS);
      await panel.getByRole('button', { name: 'Delete' }).click();
      await expect(page.getByRole('alertdialog').getByText('These would break')).toBeVisible();
    },
  },
  {
    dialog: 'hero-picker',
    role: 'dialog',
    name: 'Add hero image',
    open: async (page, baseURL) => {
      await openEdit(page, baseURL, 1440, COPYEDIT_ENTRY);
      await clickWhenHydrated(page.getByRole('button', { name: 'Details', exact: true }));
      const details = page.getByRole('region', { name: 'Entry details' });
      await expect(details).toBeVisible();
      await details.getByRole('button', { name: 'Add hero image' }).click();
    },
  },
  {
    dialog: 'publish-all',
    role: 'dialog',
    name: 'Publish the whole site?',
    open: async (page, baseURL) => {
      await openAdmin(page, baseURL, '/admin/posts');
      await clickWhenHydrated(page.getByRole('button', { name: /^Publish all \(/ }));
    },
  },
  {
    dialog: 'create',
    role: 'dialog',
    name: 'New post',
    open: async (page, baseURL) => {
      // The date field defaults to today, so the page's clock is fixed before it loads.
      await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
      await openAdmin(page, baseURL, '/admin/posts');
      await openCreateDialog(page);
    },
  },
];
for (const { dialog, role, name, open } of MORE_DIALOGS) {
  test(`admin-dialog-${dialog} holds`, async ({ page, baseURL }) => {
    await open(page, baseURL!);
    await expect(page.getByRole(role, { name })).toBeVisible();
    const box = page.locator('dialog[open] .modal-box');
    await expect(box).toHaveCount(1);
    // A box that scrolls would leave part of the dialog out of its shot.
    expect(await box.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
    // A picture still loading would paint as an empty frame.
    await expect
      .poll(() => box.evaluate((el) => [...el.querySelectorAll('img')].every((i) => i.complete)))
      .toBe(true);
    await parkPointer(page);
    const mask = [box.locator('.loading')];
    await expect(box).toHaveScreenshot(`admin-dialog-${dialog}.png`, { ...EXACT, mask });
  });
}
