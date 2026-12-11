// The showcase's section-refusals fixture screen, which `admin/section-refusals/+page.server.ts`
// re-exports. A made site has no such route.
//
// A fixture screen for the refusal copy createSectionAction returns: one action per refusal, each
// built from its own factory so the refusal comes from the factory's config, not shared state.
// The e2e dev handle replaces the real guard, so the `forged` action proves createSectionAction's
// own CSRF check, which the page deliberately never satisfies.
import type { Actions, ServerLoadEvent } from '@sveltejs/kit';
import { createSectionAction, requireAccess } from '@glw907/cairn-cms/sveltekit';

/** Refuse a session the site's access map doesn't admit to the screen. */
export function sectionRefusalsLoad(event: ServerLoadEvent): void {
  requireAccess(event);
}

// A stand-in binding: the handlers never query it, they only need resolveDb to answer non-null.
const stubDb: object = {};
const opts = { action: 'probe', entity: 'refusal' };

const bound = createSectionAction<Env, object>({ resolveDb: () => stubDb });
const unbound = createSectionAction<Env, object>({ resolveDb: () => undefined });
const omitted = createSectionAction({});
const limited = createSectionAction<Env, object>({
  resolveDb: () => stubDb,
  rateLimit: {
    resolve: () => ({ limit: async () => ({ success: false }) }),
    key: (ctx) => ctx.editor.email,
  },
});

const ok = async () => ({ ok: true });

/** One form action per refusal `createSectionAction` can return, plus an allowed control. */
export const sectionRefusalsActions = {
  allowed: bound(async ({ ctx }) => {
    ctx.audit({ detail: 'control' });
    return { ok: true };
  }, opts),
  unbound: unbound(ok, opts),
  // The resolveDb key is absent, so this section has no binding to refuse over.
  omitted: omitted(async ({ ctx }) => {
    ctx.audit({ detail: 'no binding' });
    return { ok: true };
  }, opts),
  // Outside the route on purpose: hasAccessRule matches by prefix, so a path under
  // /admin/section-refusals would inherit this route's rule.
  unmapped: bound(ok, { ...opts, target: '/admin/no-such-rule' }),
  limited: limited(ok, opts),
  forged: bound(ok, opts),
} satisfies Actions;
