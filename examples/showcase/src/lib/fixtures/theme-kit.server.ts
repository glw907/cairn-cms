// The showcase's theme-kit fixture screen, which `admin/theme-kit/+page.server.ts` re-exports. A
// made site has no such route. The screen carries no data, so `requireAccess` is its whole server
// contract, the same seam a site's custom admin screen reaches for (`#lib/signups.server.ts`).
import type { ServerLoadEvent } from '@sveltejs/kit';
import { requireAccess } from '@glw907/cairn-cms/sveltekit';

/** Refuse a session the site's access map doesn't admit to the screen. */
export function themeKitLoad(event: ServerLoadEvent): void {
  requireAccess(event);
}
