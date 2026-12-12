// cairn-cms: the site's media delivery route. `media/[...path]/+server.ts` re-exports `mediaFile`
// as `GET`. It streams content-addressed bytes from the R2 bucket the adapter names, sits outside
// `/admin`, and sets its own security headers.
import type { RequestHandler } from '@sveltejs/kit';
import { createMediaRoute } from '../sveltekit/media-route.js';
import { runtime } from './site.js';

/**
 * Serve one media file by its content hash from the adapter's bucket, or answer 404.
 * @beta
 */
export const mediaFile: RequestHandler = createMediaRoute({ runtime });
