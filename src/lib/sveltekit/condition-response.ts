// The runtime renderer leg of the diagnostics model: map a condition to the Response the guard
// serves. Re-homes the three rejection responses guard.ts built inline, keyed by condition id, so
// the guard's reason, the registered condition, and the served page stay in step.
import { brandedAdminPage } from './admin-response.js';
import { refusalPage } from './refusal-page.js';
import { escapeHtml } from '../escape.js';
import { renderStaticAdminPage } from './static-admin-page.js';
import { condition, type CairnCondition } from '../diagnostics/conditions.js';

/** The guard.refused reasons, each mapped to its registered condition id. */
export const REASON_CONDITION = {
  https: 'edge.https-not-forced',
  csrf: 'auth.csrf-token-invalid',
  bindings: 'config.bindings-missing',
  identity: 'auth.identity-unresolved',
} as const;

/**
 * The unrostered-identity condition id, spelled once here so the guard's second identity-branch
 * switch case and this renderer never drift onto different strings. It carries no `guard.refused`
 * reason: an unrostered but resolved identity refuses through its path, not the reason table
 * above.
 */
export const IDENTITY_UNKNOWN_CONDITION = 'auth.identity-unknown' as const;

/**
 * A branded page for an operator fault, built straight from the registered condition's fields so
 * the served copy, cairn doctor's report, and the readiness checklist say the same thing.
 */
function conditionFaultPage(cond: CairnCondition): string {
  const inner = `
  <span class="eyebrow">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
    Site setup required
  </span>
  <h1>${escapeHtml(cond.title)}</h1>
  <p>${escapeHtml(cond.why)}</p>

  <div class="fix">
    <h2>If you run this site</h2>
    <p>${escapeHtml(cond.remediation)}</p>
  </div>`;
  return renderStaticAdminPage({ title: `${cond.title} · Cairn`, innerHtml: inner });
}

/** Render the Response the guard serves for a rejection, by its condition id. */
export function renderConditionResponse(
  id: string,
  ctx: { url?: URL; email?: string; label?: string } = {},
): Response {
  // Assert the id is registered before rendering, keeping the renderer in 1:1 with the registry.
  condition(id);
  switch (id) {
    case REASON_CONDITION.https: {
      const httpsUrl = new URL(ctx.url!);
      httpsUrl.protocol = 'https:';
      // The page echoes this link, so a plain-http confirm link would put its sign-in token in
      // the page. Without the token the confirm page sends the editor back to sign in. The `has`
      // check keeps a token-free query byte for byte, since `delete` re-serializes it regardless.
      if (httpsUrl.searchParams.has('token')) httpsUrl.searchParams.delete('token');
      return brandedAdminPage(400, refusalPage({ kind: 'https', httpsUrl: httpsUrl.toString() }));
    }
    case REASON_CONDITION.csrf:
      return brandedAdminPage(403, refusalPage({ kind: 'csrf' }));
    case REASON_CONDITION.bindings:
      // An operator fault, not a request fault: the Worker deployed without its bindings.
      return brandedAdminPage(500, conditionFaultPage(condition(id)));
    case REASON_CONDITION.identity:
      return brandedAdminPage(403, refusalPage({ kind: 'identity-unresolved', label: ctx.label }));
    case IDENTITY_UNKNOWN_CONDITION:
      return brandedAdminPage(403, refusalPage({ kind: 'identity-unknown', email: ctx.email ?? '', label: ctx.label }));
    default:
      throw new Error(`cairn: no runtime renderer for condition: ${id}`);
  }
}
