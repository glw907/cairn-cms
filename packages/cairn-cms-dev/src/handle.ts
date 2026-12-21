// The blessed dev-backend SvelteKit Handle factory. It installs the in-memory GitHub/D1/R2 doubles
// and mints an owner session, the local-dev substitute for the GitHub App commit pipeline and the
// magic-link auth loop. The engine's stock request hook activates it behind the three-layer fence
// (a build-time flag named at each call site, the devDependency boundary, and the engine prod
// tripwire; see this package's README for why a shared exported constant does not hold layer one);
// the fence, not this factory, owns the dev+flag gate, so calling devBackendHandle always installs.
// It refuses every non-local host with a 503. With the flag in the Worker env that refusal is the
// engine guard's tripwire, which the handle would otherwise displace.
//
// Two risk tiers ride here. The owner-session bypass is an authentication breach if it reaches a
// deployed runtime; the GitHub/R2/D1 doubles only degrade to "saves do not persist." The bypass is
// why the fence exists; never relax it by analogy to the harmless mock.
import type { Handle } from '@sveltejs/kit/hooks';
import { env, withEnv } from 'cloudflare:workers';
import type { Backend, CairnRuntime } from '@glw907/cairn-cms';
import { createLogger, type CairnLogEvent } from '@glw907/cairn-cms/log';
import {
  CAIRN_DEV_BACKEND_FLAG,
  CAIRN_DEV_BACKEND_MESSAGE,
  CAIRN_DEV_BACKEND_NON_LOCAL_MESSAGE,
  isDevBackendFlagSet,
  isLocalHost,
} from '@glw907/cairn-cms/internal';
import {
  createDevBackend,
  seedEmptySite,
  seedMediaLibrary,
  seedVocabulary,
  seedFragments,
  seedPreviewTwin,
  SEED_MEDIA_KEYS,
} from './fake-github.js';
import { createRepositoryBackend } from './repository-backend.js';
import { createFakeAuthDb } from './fake-auth-db.js';
import { createFakeAppDb } from './fake-app-db.js';
import { createFakeR2 } from './fake-r2.js';

// The non-local refusal below picks its message and reason by this name. An engine that named no
// flag would make it read `env[undefined]` and log a deployed leak as a network request, so the
// handle refuses to load instead. The name is read as `unknown` because the type comes from the
// engine this package was built against, not the one installed beside it.
const flagName: unknown = CAIRN_DEV_BACKEND_FLAG;
if (typeof flagName !== 'string' || flagName === '') {
  throw new Error(
    'cairn: this engine names no dev-backend flag, so the dev backend cannot refuse a deployed host. ' +
      'Install a matching @glw907/cairn-cms and @glw907/cairn-cms-dev pair.',
  );
}

const log = createLogger<CairnLogEvent>();

/** True under Cloudflare's workerd runtime, where the working tree has no filesystem to read. */
function underWorkerd(): boolean {
  return typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';
}

/** Options for the dev-backend handle. */
export interface DevBackendConfig {
  /**
   * Where the dev admin's content comes from. `'repository'` (the default) serves the site's
   * working tree: each branch is an in-memory overlay over the files on disk, so the admin lists
   * the developer's real entries and an edit lives only until the dev server stops; nothing is
   * written to disk. It needs a filesystem, so it throws under `vite preview`'s workerd. `'fixtures'`
   * serves the package's seeded in-memory repo (sample posts, media, fragments, and a vocabulary)
   * and runs anywhere, which is what a site's end-to-end suite and a `vite preview` session use.
   * `'empty'` serves the same in-memory repo holding only a `site.config.yaml` with a `siteName`,
   * so every concept lists nothing: the first-run state, which also runs under workerd.
   */
  content?: 'repository' | 'fixtures' | 'empty';
  /**
   * The runtime `composeRuntime` returned for the site's adapter, the same one the production
   * guard takes. Its `access` is attached to `event.locals.cairnAccess` on every /admin request
   * this handle mints an editor for, and `{}` when the adapter declares none, exactly as the
   * engine guard does, so the access helpers behave the same under either hook branch. Its `roles`
   * resolves no capability here: this handle mints the literal owner capability rather than
   * reading a role declaration, so the vocabulary changes no authorization decision.
   */
  runtime: Pick<CairnRuntime, 'roles' | 'access'>;
}

/**
 * Build the dev-backend `Handle`. On call it installs the fake GitHub double, seeds the Media
 * Library fixtures, and creates one fake AUTH_DB and one fake MEDIA_BUCKET for the process lifetime
 * (so editors added through /admin/editors and assets uploaded through /admin persist across
 * requests in the dev session). The returned handle runs /admin, /media, and /preview requests
 * inside `withEnv` with the binding doubles layered over the Worker env, and mints an owner editor
 * on /admin, leaving every other path untouched. It does nothing while the build prerenders, when
 * no Worker env exists to layer over. A request whose URL names a non-local host gets a 503 on every
 * path and a `guard.refused` record. With `CAIRN_DEV_BACKEND` set on the Worker env, the message and the
 * `dev_backend_in_prod` reason are the engine guard's for the same condition. Without it, as under
 * `vite dev --host`, the message names the fix and the reason is `dev_backend_non_local`.
 * @param config - {@link DevBackendConfig}; `runtime` carries the site's access map, attached to
 * `locals.cairnAccess` beside the minted editor, and `content` picks the working tree, the seeded
 * fixtures, or an empty site.
 * @returns a SvelteKit `Handle` that installs the dev backend per request path.
 * @throws when `content` is `'repository'` (the default) under workerd, naming `CAIRN_DEV_CONTENT` and `content: 'fixtures'`.
 */
export function devBackendHandle(config: DevBackendConfig): Handle {
  const content = config.content ?? 'repository';
  if (content !== 'repository' && content !== 'fixtures' && content !== 'empty') {
    throw new Error(
      `cairn: unknown content mode ${JSON.stringify(content)}. Use 'repository' | 'fixtures' | 'empty'.`,
    );
  }
  if (content === 'repository' && underWorkerd()) {
    throw new Error(
      "cairn: the dev backend's default content mode reads the working tree, which workerd cannot. " +
        'Under vite preview, declare CAIRN_DEV_CONTENT as a secret in an e2e build (VITE_CAIRN_E2E=1) alone, ' +
        'set to fixtures (or empty), for the stock request hook, ' +
        "or pass content: 'fixtures' to devBackendHandle in a hook of your own.",
    );
  }

  // Every seed runs only in fixtures mode, so no fixture reaches a real site's admin: the seeded
  // media, fragments, vocabulary, and preview twin would otherwise shadow the developer's
  // manifest, media.json, and site config in Settings, Tags, the nav editor, and the Library.
  if (content === 'fixtures') {
    // Seed the Media Library fixtures into the in-memory repo so /admin/media has a realistic set.
    seedMediaLibrary();

    // Seed two published fragments (a committed body plus a manifest row each) so /admin/fragments
    // lists a real set and the include picker on every other concept's edit screen has candidates.
    // Runs after the media seed because it appends rows to the manifest that seed writes.
    seedFragments();

    // Seed the tag-vocabulary fixtures (a committed site config, in-use tags, an unlisted seed
    // candidate) so /admin/vocabulary renders populated rather than empty. Runs after the media
    // seed because it patches `tags:` onto the manifest that seed writes.
    seedVocabulary();

    // Seed the preview twin-render fixture (spec part 3, "Public preview for a non-editor"): the one
    // entry this in-memory repo shares byte-for-byte with the real on-disk corpus, so an admin draft
    // against it and its prerendered public page are comparable. Runs after the media seed for the
    // same reason seedFragments and seedVocabulary do.
    seedPreviewTwin();
  }
  if (content === 'empty') seedEmptySite();

  // One dev Backend, built at handle-build time so every request shares the same store (a commit on
  // one request is visible on the next). Fixtures mode shares the module-level in-memory repo, so
  // the recorder route sees its commits; repository mode keeps its overlay in its closure.
  const backend = content === 'repository' ? createRepositoryBackend(process.cwd()) : createDevBackend();

  // One instance each for the server's lifetime, like the in-memory repo, so editors added through
  // /admin/editors and an asset uploaded through /admin persist across requests.
  const fakeAuthDb = createFakeAuthDb();
  const fakeAppDb = createFakeAppDb();
  const fakeR2 = createFakeR2();

  // Seed the R2 bytes for the Media Library fixtures, so each seeded asset's thumbnail resolves
  // through /media and the orphan delete removes a real object.
  if (content === 'fixtures') for (const key of SEED_MEDIA_KEYS) fakeR2.seedObject(key);

  return async ({ event, resolve }) => {
    // While the build prerenders, every Worker env read and every withEnv call throws, and a
    // prerendered page is static output this handle never serves again; pass it straight through.
    if (await isBuilding()) return resolve(event);
    const path = event.url.pathname;
    // This handle replaces the engine guard, so the guard's dev-backend tripwire never runs
    // while it is mounted, and the owner-session bypass answers only a request addressed to a
    // local host. The hostname is read on its own: on Cloudflare the URL's host is the routed one,
    // and PUBLIC_ORIGIN cannot witness here, since a scaffolded site's `cloudflare.config.ts` names
    // its deployed origin while `npm run dev` runs on localhost. Off Cloudflare the client writes the
    // Host header, so the rule stops a browser on another machine and not a client that forges
    // `Host: localhost`. The flag only picks the record. In the Worker env it most likely means a
    // build that folded the dev backend in (VITE_CAIRN_E2E=1, say) deployed with the flag set,
    // though a local `vite preview` that declares the flag as a secret, reached from another
    // machine, reads the same. Absent there, the flag came from the shell under `vite dev`, so
    // another machine reached a dev server started with `--host`.
    if (!isLocalHost(event.url.hostname)) {
      const flag = (env as unknown as Record<string, unknown>)[CAIRN_DEV_BACKEND_FLAG];
      // A preview path carries its token, which no log record holds.
      const logged = path.startsWith('/preview/') ? '/preview/*' : path;
      if (isDevBackendFlagSet(flag)) {
        log.error('guard.refused', { reason: 'dev_backend_in_prod', path: logged });
        return new Response(CAIRN_DEV_BACKEND_MESSAGE, { status: 503 });
      }
      log.error('guard.refused', { reason: 'dev_backend_non_local', path: logged });
      return new Response(CAIRN_DEV_BACKEND_NON_LOCAL_MESSAGE, { status: 503 });
    }
    const isAdmin = path === '/admin' || path.startsWith('/admin/');
    const isMedia = path === '/media' || path.startsWith('/media/');
    // /preview/[token] is the one non-admin route the engine reaches AUTH_DB and cairnBackend
    // from (loadPreview, spec part 3): it needs the SAME fakeAuthDb instance previewMintAction
    // wrote its row into (both admin and preview must share this one process-lifetime store, or
    // a minted token would never resolve) and the same in-memory repo, but never the owner
    // session bypass below, which is admin-only.
    const isPreview = path === '/preview' || path.startsWith('/preview/');
    if (!isAdmin && !isMedia && !isPreview) return resolve(event);

    // The dev Backend rides event.locals.cairnBackend, the per-request channel the engine
    // resolves (locals.cairnBackend ?? runtime.backend.connect(env)). It replaces the retired
    // global-fetch patch: the engine's reads and commits hit the in-memory repo through this
    // object.
    (event.locals as { cairnBackend?: Backend }).cairnBackend = backend;

    if (isAdmin) {
      // Editor shape: { email, displayName, role, capability }, the engine's Editor type
      // (src/lib/auth/types.ts). The dev backend always mints an owner session, so capability is
      // the literal 'owner' rather than a resolveCapability() call against a declared vocabulary.
      event.locals.cairnEditor = {
        email: 'editor@showcase.test',
        displayName: 'Demo Editor',
        role: 'owner',
        capability: 'owner',
      };
      // Mirrors the guard, which sets locals.cairnAccess immediately after minting
      // locals.cairnEditor on a guarded admin path, and defaults an absent declaration to {} the
      // same way, so a site's route gates and section actions read the same declaration under
      // either hook branch.
      event.locals.cairnAccess = config.runtime.access ?? {};
    }
    // The binding doubles ride the Worker env the way the Cloudflare adapter would supply the real
    // ones, through withEnv, so the engine's reads and a site's `cloudflare:workers` reads see
    // them alike for the rest of this request. AUTH_DB serves /admin and /preview (loadPreview's
    // binding read); MEDIA_BUCKET serves the upload action under /admin and the delivery route
    // under /media. ANTHROPIC_API_KEY is a dummy presence flag: the tidy action refuses before
    // building a client when it is absent, so the value is set even though the fake client
    // (fake-anthropic.ts) never reads it. APP_DB is the developer-binding example: a custom admin
    // screen reads and writes its D1 binding the engine never touches, so this handle supplies
    // a fake for it the same way it does AUTH_DB. Both AUTH_DB and APP_DB stay admin-only
    // otherwise: /preview needs only AUTH_DB, never the tidy stub or the developer's binding.
    //
    // The current env is spread first, so every var (PUBLIC_ORIGIN among them) and every binding
    // an outer handle already layered survives, and the doubles win on a name collision. A handle
    // sequenced after this one layers its withEnv over this set the same way.
    const doubles = {
      ...(isAdmin || isPreview ? { AUTH_DB: fakeAuthDb } : {}),
      ...(isAdmin ? { APP_DB: fakeAppDb, ANTHROPIC_API_KEY: 'sk-showcase-stub' } : {}),
      MEDIA_BUCKET: fakeR2,
    };
    // workers-types declares withEnv's return as unknown; it returns the callback's value.
    return withEnv({ ...env, ...doubles }, () => resolve(event)) as ReturnType<typeof resolve>;
  };
}

// WATCH: a copy of the engine's isBuilding (src/lib/sveltekit/building.ts), which no public
// subpath exports. Change the two together.
/**
 * Read SvelteKit's `building` flag. The import is dynamic and wrapped in `try`/`catch`, the same
 * form the engine uses, so a bundler with no SvelteKit plugin degrades to `false` rather than
 * failing on the virtual module.
 */
async function isBuilding(): Promise<boolean> {
  try {
    const { building } = await import('$app/env');
    return building;
  } catch {
    return false;
  }
}
