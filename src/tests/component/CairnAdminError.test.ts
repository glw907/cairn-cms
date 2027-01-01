// The admin's error page: a refusal or an unknown address reads as the admin's page. A 403 and a 404
// carry fixed copy, a 403 that names a missing access rule shows that message, any other 4xx shows
// the thrown message, and a 5xx shows a fixed line.
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CairnAdminError from '../../lib/admin/CairnAdminError.svelte';
import { page as appPage } from './_app-state.js';

/** Render the page for a status and an error, the way SvelteKit sets them before the error page draws. */
function renderAt(status: number, message: string | null) {
  appPage.status = status;
  appPage.error = message === null ? null : { message };
  return render(CairnAdminError, {});
}

afterEach(() => {
  appPage.status = 200;
  appPage.error = null;
});

describe('CairnAdminError', () => {
  it('shows the role copy for a 403', async () => {
    const screen = await renderAt(403, 'Forbidden');
    await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent("You don't have access to this page.");
    await expect
      .element(screen.getByText("Your role doesn't include this page. Ask the site owner if you need access."))
      .toBeInTheDocument();
  });

  it('shows the No access rule message for a 403 that carries it', async () => {
    const message = "No access rule for /admin/unmapped. Add it to the adapter's access map.";
    const screen = await renderAt(403, message);
    await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent("You don't have access to this page.");
    await expect.element(screen.getByText(message)).toBeInTheDocument();
  });

  it('shows the missing-page copy for a 404', async () => {
    const screen = await renderAt(404, 'Not Found');
    await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent("This page doesn't exist.");
    await expect.element(screen.getByText('Check the address, or go back to the dashboard.')).toBeInTheDocument();
  });

  it('shows the thrown message for any other 4xx', async () => {
    const screen = await renderAt(409, 'Someone else saved this entry.');
    await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Something went wrong.');
    await expect.element(screen.getByText('Someone else saved this entry.')).toBeInTheDocument();
  });

  it('shows the fixed line for a 5xx, never the thrown message', async () => {
    for (const status of [500, 503]) {
      const screen = await renderAt(status, 'The GitHub App was refused.');
      await expect.element(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Something went wrong.');
      await expect.element(screen.getByText('Try again, or go back to the dashboard.')).toBeInTheDocument();
      expect(screen.container.textContent).not.toContain('The GitHub App was refused.');
      await screen.unmount();
    }
  });

  it('links back to the dashboard and marks its root for a reader of the page', async () => {
    const screen = await renderAt(404, 'Not Found');
    await expect.element(screen.getByRole('link', { name: 'Back to the dashboard' })).toHaveAttribute('href', '/admin');
    expect(screen.container.querySelectorAll('[data-cairn-admin-error]')).toHaveLength(1);
  });
});
