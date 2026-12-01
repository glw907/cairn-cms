// cairn-cms: the compile-only hand-mount fixture for the content routes
// `createContentRoutesInternal` returns. It pins two things about every load and action a route
// mounts: that the member is PRESENT, and that it is ASSIGNABLE into the route slot a site would
// assign it into. Each load goes into kit's own `ServerLoad`, which constrains
// both the event parameter and the `OutputData` a load may return; each action goes into kit's own
// `Actions` record. That is the whole claim. This file declares no generated `$app/types`, so
// nothing here instantiates a route's real `RouteParams`, `ParentData`, or `RouteId`: it stands in
// for a generated `PageServerLoad` on the same grounds `env-genericity.test.ts:87-92` records,
// that with no generated app in this repo `RequestEvent['params']` already resolves to
// `Record<string, string>` and a generated app only ever narrows it to a subtype.
//
// Nothing below ever runs; `npm run check` is the gate that reads it, so a fixture proves its claim
// by compiling. Dropping one of these members from the factory's return reds this file.
//
// This file imports the source module, not the package barrel, so it proves the SOURCE type.
import { describe, it, expect } from 'vitest';
import { createContentRoutesInternal } from '../../lib/sveltekit/content-routes.js';
import type { AdminShellData } from '../../lib/sveltekit/content-routes-shell.js';
import type { CairnRuntime } from '../../lib/content/types.js';
import type { Actions, RequestEvent, ServerLoad, ServerLoadEvent } from '@sveltejs/kit';

// The one runtime test in this compile-only file. Vitest fails a `.test.ts` that declares no suite
// ("No test suite found in file"), so this block is what lets the fixtures below live in a file the
// test run also collects. It asserts only that the factory is present and callable; the
// assignability claims are the compile-only blocks after it.
describe('content-routes hand-mount compile fixtures', () => {
  it('exposes the content-routes factory', () => {
    expect(typeof createContentRoutesInternal).toBe('function');
  });
});

/** The object the content-routes factory returns. */
type InternalRoutes = ReturnType<typeof createContentRoutesInternal>;

/** A site's generated `RequestEvent`; kit's own type. */
type SiteRequestEvent = RequestEvent;

/** A generated `PageServerLoad`/`LayoutServerLoad` event. */
type SiteServerLoadEvent = ServerLoadEvent;

// Every load the factory returns, pinned into kit's own `ServerLoad`, which is what a site's
// `export const load = …` assigns into. `ServerLoad` constrains the return as well as the event: a
// load whose output stops being a `Record<string, any> | void` reds here, not just one whose event
// slot drifts. `shellLoad` carries its real payload on top, since the shell chrome type is what a
// custom `+layout.server.ts` mount consumes.
function typeOnlyNarrowLoadsMount(routes: InternalRoutes): void {
  routes.shellLoad satisfies ServerLoad;
  routes.shellLoad satisfies (event: SiteServerLoadEvent) => Promise<{ shell: AdminShellData }>;
  routes.helpLoad satisfies ServerLoad;
  routes.indexLoad satisfies ServerLoad;
  routes.listLoad satisfies ServerLoad;
  routes.mediaLibraryLoad satisfies ServerLoad;
  routes.settingsLoad satisfies ServerLoad;
  routes.vocabularyLoad satisfies ServerLoad;
  routes.editLoad satisfies ServerLoad;
  routes.historyLoad satisfies ServerLoad;
}
void typeOnlyNarrowLoadsMount;

// Every core action except `listDeleteAction`, wired into kit's own `Actions` record:
// the exact assignment a site writes as `export const actions = { … }`. The keys are the names the
// view components actually post to, so this doubles as the hand-mount vocabulary. `listDeleteAction`
// is absent here because it shares the one `delete` name: the engine serves a single `?/delete`
// (`ConceptList.svelte`, `DeleteDialog.svelte`, and the composer's own `delete` in
// `cairn-admin.ts`), routed to `deleteAction` from an entry route and to `listDeleteAction` from a
// list route. The list half is wired under that same name in the reference-example block below,
// which is what keeps `listDeleteAction` covered.
function typeOnlyNarrowActionsMount(routes: InternalRoutes): void {
  const actions: Actions = {
    create: routes.createAction,
    save: routes.saveAction,
    publish: routes.publishAction,
    publishAll: routes.publishAllAction,
    discard: routes.discardAction,
    delete: routes.deleteAction,
    rename: routes.renameAction,
    revert: routes.revertAction,
    mintPreview: routes.previewMintAction,
    revokePreview: routes.previewRevokeAction,
    upload: routes.uploadAction,
    settingsSave: routes.settingsSaveAction,
    vocabularySave: routes.vocabularySaveAction,
    dictionaryAdd: routes.dictionaryAddAction,
    tidy: routes.tidyAction,
  };
  void actions;
}
void typeOnlyNarrowActionsMount;

// The `[concept]/+page.server.ts` worked example: a concept list view mounted by hand off the
// content-routes factory, with `listDeleteAction` under the `delete` name the docs teach.
function typeOnlyReferenceExampleMounts(): void {
  const routes = createContentRoutesInternal({ runtime: {} as CairnRuntime });
  routes.listLoad satisfies ServerLoad;
  const actions: Actions = {
    create: routes.createAction,
    delete: routes.listDeleteAction,
    publishAll: routes.publishAllAction,
  };
  void actions;
}
void typeOnlyReferenceExampleMounts;

// The event slot every action reads, proved once against a site's own `RequestEvent`. Kit's
// `Actions` above already pins it, but this states the claim in the form a site hits first when it
// assigns a single action to a single route.
function typeOnlySingleActionMount(routes: InternalRoutes): void {
  routes.saveAction satisfies (event: SiteRequestEvent) => unknown;
}
void typeOnlySingleActionMount;
