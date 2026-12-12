// The showcase's admin error fixture, which `admin/error-fixture/+page.server.ts` re-exports. A
// made site has no such route.
//
// The dev backend always mints an owner session, so a role refusal is unreachable in the e2e; this
// load throws the 403 the admin error page must render. `?case=no-rule` instead calls requireAccess for a target no rule matches, the one refusal the
// dev backend does reach, and its 403 names the missing rule.
import { error, type ServerLoadEvent } from '@sveltejs/kit';
import { requireAccess } from '@glw907/cairn-cms/sveltekit';

/** Throw the fixture's 403, or with `?case=no-rule` the refusal for a target no rule matches. */
export function errorFixtureLoad(event: ServerLoadEvent): never {
  if (event.url.searchParams.get('case') === 'no-rule') {
    requireAccess(event, '/admin/no-such-rule-target');
  }
  error(403, 'forbidden fixture');
}
