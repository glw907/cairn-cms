// cairn-cms: the site's health endpoint. `healthz/+server.ts` re-exports `healthCheck` as `GET`. It
// sits outside `/admin`, so a site's auth guard never refuses it, and runs the engine's GitHub App
// signing self-test through the real PKCS#1 path.
import type { RequestHandler } from '@sveltejs/kit';
import { loadHealth } from '../sveltekit/health.js';
import { runtime } from './site.js';

const HEADERS = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };

/**
 * Answer `/healthz` with the health check as JSON: 200 when it passes and 503 when it fails, so a
 * deploy gate or an uptime monitor reads the status code alone.
 * @remarks
 * A site with no `GITHUB_APP_PRIVATE_KEY_B64` answers 503 with a detail string, as a local dev
 * server does. A crash inside the check answers 503 with a fixed detail, never the thrown message,
 * because the route is anonymous; `loadHealth` has already logged the message as `health.failed`.
 * Every answer carries `cache-control: no-store`, so no cache serves a stale verdict, and
 * `x-content-type-options: nosniff`, so no browser reads the JSON as another type. The route file
 * also sets `prerender = false`: a prerendered `/healthz` would bake a build-time verdict.
 * @beta
 */
export const healthCheck: RequestHandler = async (event) => {
  try {
    const health = await loadHealth(event, { runtime });
    return Response.json(health, { status: health.ok ? 200 : 503, headers: HEADERS });
  } catch {
    return Response.json(
      { ok: false, checks: { githubAppSigning: { ok: false, detail: 'health check failed' } } },
      { status: 503, headers: HEADERS },
    );
  }
};
