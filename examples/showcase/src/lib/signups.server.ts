// The showcase's sign-up demo, which `admin/signups/+page.server.ts` re-exports. It stays the
// showcase's own: a made site has no `signups` table.
//
// Archetype: the custom admin screen over the site's table.
// Atoms: requireAccess, createSectionAction, createLogger.
// Recipe: the cairn-building-admin-screens skill's custom-screen reference.
//
// A developer's custom admin screen, proving the extension seam. Its route is a concrete route
// under /admin (so it wins over the catch-all), inherits the guard-populated locals.cairnEditor, renders
// inside the shared CairnAdminShell from the parent layout, and reads and writes its APP_DB
// binding (the engine never touches it). requireAccess on the load and the section action's
// access check on each form action resolve against the same site access map, so a denied POST's
// page render exposes nothing the load would already have refused; the ownerOnly nav flag is
// cosmetic only.
import type { Actions, ServerLoadEvent } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { createSectionAction, requireAccess } from '@glw907/cairn-cms/sveltekit';
import { error, fail } from '@sveltejs/kit';
import type { D1Database } from '@cloudflare/workers-types';
import { log } from '#lib/log.js';

/** A signup row, the developer's table shape, read from APP_DB. */
interface SignupRow {
  id: number;
  name: string;
  email: string;
}

// A deployed Worker always carries APP_DB (cloudflare.config.ts binds it); its absence is a
// deployment misconfiguration, not a request-shaped failure, so it logs with the engine's
// area.subject.verb_phrase grammar (section-action.ts's admin.action.misconfigured) and fails
// closed with a generic 500 rather than leaking binding detail to the client. The load resolves
// the binding this way because createSectionAction wraps form actions only; requireAccess and
// requireOwner are the documented gates for a load.
function requireAppDb(): D1Database {
  const db: D1Database | undefined = env.APP_DB;
  if (!db) {
    log.error('admin.signups.misconfigured', { reason: 'db_not_bound' });
    error(500, 'This screen is not configured.');
  }
  return db;
}

/** List the signups, newest first, for a session the site's access map admits. */
export async function signupsLoad(event: ServerLoadEvent): Promise<{ signups: SignupRow[] }> {
  requireAccess(event);
  const db = requireAppDb();
  const { results } = await db
    .prepare('SELECT id, name, email FROM signups ORDER BY id DESC')
    .all<SignupRow>();
  return { signups: results };
}

// This screen's job is to teach the documented path, so it copies the wrapper rather than the
// minimum that compiles: createSectionAction (@glw907/cairn-cms/sveltekit) is what a site's
// admin section reaches for, and a developer copying this route should carry it across. It
// composes the editor, CSRF and audit contract onto every action and resolves the section's
// binding, so no action re-implements a gate the engine already owns.
//
// It is fail-closed on every call: the site's access
// declaration (the adapter's `access` member in src/site/cairn.config.ts) must carry a rule
// admitting the session for this route, or the action refuses with a 403 it never explains to the
// browser, and a route no hook attached the map to refuses with a 500. ownerOnly stacks on top of that map check for the destructive
// action, never in place of it.
const sectionAction = createSectionAction<Env, D1Database>({
  resolveDb: (workerEnv: Env | undefined) => workerEnv?.APP_DB,
});

/** Add a signup, or remove one as an owner, each through the section action's checks. */
export const signupsActions = {
  create: sectionAction(
    async ({ form, ctx }) => {
      const name = String(form.get('name') ?? '').trim();
      const email = String(form.get('email') ?? '').trim();
      // A rejected request mutated nothing, so it owes no audit record.
      if (!name || !email) return fail(400, { error: 'missing' });
      await ctx.db
        .prepare('INSERT INTO signups (name, email) VALUES (?, ?)')
        .bind(name, email)
        .run();
      ctx.audit({ detail: email });
      return { created: true };
    },
    { action: 'create', entity: 'signup' },
  ),
  remove: sectionAction(
    async ({ form, ctx }) => {
      const id = Number(form.get('id'));
      await ctx.db.prepare('DELETE FROM signups WHERE id = ?').bind(id).run();
      ctx.audit({ entityId: id });
      return { removed: true };
    },
    // The destructive action keeps the owner gate the map check alone would not supply: every
    // role the map admits may add a signup, only an owner may remove one.
    { action: 'remove', entity: 'signup', ownerOnly: true },
  ),
} satisfies Actions;
