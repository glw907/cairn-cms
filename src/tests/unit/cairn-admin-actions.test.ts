import { describe, it, expect, vi, afterEach } from 'vitest';
import { makeGithubBackend } from '../../lib/github/backend.js';
import { createGithubApp } from '../../lib/index.js';
import { GithubDouble } from './_github-double.js';
import { createCairnAdmin, createCairnAdminInternal } from '../../lib/sveltekit/cairn-admin.js';
import type { TidyClient } from '../../lib/sveltekit/content-routes.js';
import type { CairnRuntime } from '../../lib/site/types.js';
import type { Backend } from '../../lib/github/backend.js';
import { defineFieldset } from '../../lib/content/fieldset.js';
import { expectRedirect as expectRedirectAssertion } from '../_redirect-assertions.js';
import { log } from '../../lib/log/emit.js';
import { hashToken } from '../../lib/auth/crypto.js';
import { testEvent } from '../helpers/test-event.js';
import { setFakeEnv } from '../helpers/cloudflare-workers-fake.js';
import type { EmailSender } from '../../lib/mail/send.js';
import { routingRule } from '../helpers/routing.js';
const REPO = { owner: 'o', repo: 'r', branch: 'main', appId: '1', installationId: '2' };

function runtime(): CairnRuntime {
  const ok = () => ({ ok: true as const, data: {} });
  return {
    siteName: 'Test Site',
    siteConfigPath: 'src/lib/site.config.yaml',
    navMenus: [],
    concepts: [
      { id: 'posts', label: 'Posts', singular: 'Posts', dir: 'src/content/posts', routing: routingRule({ dated: true }), permalink: '/posts/:slug', datePrefix: 'day', fields: [], schema: defineFieldset({}), summaryFields: [], validate: ok },
      { id: 'pages', label: 'Pages', singular: 'Pages', dir: 'src/content/pages', routing: routingRule(), permalink: '/:slug', datePrefix: 'day', fields: [], schema: defineFieldset({}), summaryFields: [], validate: ok },
    ],
    backend: createGithubApp({ owner: 'o', repo: 'r', branch: 'main', appId: '1', installationId: '2' }),
    email: { from: 'cms@test' },
    manifestPath: 'src/content/.cairn/index.json',
    mediaManifestPath: 'src/content/.cairn/media.json',
    dictionaryPath: 'src/content/.cairn/dictionary.txt',
    media: { enabled: false },
    vocabulary: [],
  };
}

// The dev double rides event.locals.cairnBackend; createCairnAdmin no longer takes a backend dep.
const backend = makeGithubBackend(REPO, async () => 'tok');
const deps = {};

/** A scriptable D1 stand-in: `first()` answers from the substring-keyed map, `run()` and
 *  `batch()` resolve and record, so the auth and editor store calls execute for real. */
function fakeD1(firstResults: Record<string, unknown> = {}) {
  const calls: { sql: string; args: unknown[] }[] = [];
  const db = {
    prepare(sql: string) {
      const stmt = {
        sql,
        args: [] as unknown[],
        bind(...args: unknown[]) {
          stmt.args = args;
          return stmt;
        },
        async first() {
          calls.push({ sql, args: stmt.args });
          const key = Object.keys(firstResults).find((k) => sql.includes(k));
          return key ? firstResults[key] : null;
        },
        async run() {
          calls.push({ sql, args: stmt.args });
          return { meta: { changes: 1 } };
        },
        async all() {
          calls.push({ sql, args: stmt.args });
          return { results: [] };
        },
      };
      return stmt;
    },
    async batch(stmts: { sql: string; args: unknown[] }[]) {
      for (const s of stmts) calls.push({ sql: s.sql, args: s.args });
      return [];
    },
  };
  return { db, calls };
}

/** Build the catch-all POST event an action receives. Cookie writes are recorded for the
 *  auth assertions; the form rides a real Request body so formData() reads it. */
function actionEvent(
  pathname: string,
  opts: {
    form?: Record<string, string>;
    editor?: { email: string; displayName: string; role: 'owner' | 'editor'; capability: 'owner' | 'editor' } | null;
    env?: Record<string, unknown>;
    cookies?: Record<string, string>;
    headers?: Record<string, string>;
  } = {},
) {
  const cookieSets: { name: string; value: string }[] = [];
  const cookieDeletes: string[] = [];
  // The Worker env the action runs under; the event itself carries none.
  setFakeEnv({ GITHUB_APP_PRIVATE_KEY_B64: 'x', ...opts.env });
  const event = testEvent({
    url: `https://t.example${pathname}`,
    route: '/admin/[...path]',
    body: new URLSearchParams(opts.form ?? {}),
    headers: opts.headers,
    locals: {
      cairnEditor:
        opts.editor === undefined
          ? { email: 'ed@t', displayName: 'Ed Editor', role: 'editor' as const, capability: 'editor' as const }
          : opts.editor,
      cairnBackend: backend,
    },
    cookies: {
      get: (name: string) => opts.cookies?.[name],
      set: (name: string, value: string) => cookieSets.push({ name, value }),
      delete: (name: string) => cookieDeletes.push(name),
    },
  });
  return { ...event, _cookieSets: cookieSets, _cookieDeletes: cookieDeletes };
}

/** Assert `promise` throws a 303 redirect to `location`, via the shared isRedirect-guarded helper. */
async function expectRedirect(promise: Promise<unknown>, location: string) {
  const result = await expectRedirectAssertion(() => promise);
  expect(result).toEqual({ status: 303, location });
}

afterEach(() => vi.restoreAllMocks());

describe('path validation', () => {
  it('404s save posted to a list path', async () => {
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    await expect(admin.actions.save(actionEvent('/admin/posts'))).rejects.toMatchObject({ status: 404 });
  });

  it('404s create posted to an edit path', async () => {
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    await expect(admin.actions.create(actionEvent('/admin/posts/2026-05-01-hi'))).rejects.toMatchObject({ status: 404 });
  });

  it('404s publishAll posted to the login path', async () => {
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    await expect(admin.actions.publishAll(actionEvent('/admin/login'))).rejects.toMatchObject({ status: 404 });
  });

  it('404s request posted to a non-login path', async () => {
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    await expect(admin.actions.request(actionEvent('/admin/posts'))).rejects.toMatchObject({ status: 404 });
  });

  it('404s logout posted to a path the parser refuses', async () => {
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    await expect(admin.actions.logout(actionEvent('/admin/bogus'))).rejects.toMatchObject({ status: 404 });
  });

  // The Help screen is an authed non-desk route, so the topbar's Publish-site button (publishAll)
  // and the sidebar's Sign-out form (logout) both render and post to /admin/help. Neither may 404
  // from the view gate, which means 'help' must sit in both the authedViews and anyView allow-lists.
  it('publishAll posted from the help path does not 404 (it reaches the action and redirects)', async () => {
    const gh = new GithubDouble({
      main: {},
      'cairn/posts/2026-05-01-hi': { 'src/content/posts/2026-05-01-hi.md': '---\ntitle: Hi\ndate: 2026-05-01\n---\nbody' },
    });
    gh.install();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/help', { editor: { email: 'own@t', displayName: 'Own', role: 'owner', capability: 'owner' } });
    await expectRedirect(admin.actions.publishAll(event), '/admin/posts?publishedAll=1');
  });

  it('logout posted from the help path does not 404 (it reaches the action and redirects)', async () => {
    const { db } = fakeD1();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/help', {
      env: { AUTH_DB: db },
      cookies: { '__Host-cairn_session': 'sid' },
    });
    await expectRedirect(admin.actions.logout(event), '/admin/login');
  });
});

describe('auth actions', () => {
  it('request delegates on the login view and answers neutrally for an unknown email', async () => {
    const { db } = fakeD1();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/login', {
      editor: null,
      form: { email: 'who@t' },
      env: { PUBLIC_ORIGIN: 'https://t.example', AUTH_DB: db },
    });
    await expect(admin.actions.request(event)).resolves.toEqual({ outcome: 'sent' });
  });

  it('request reaches the auth rate limit through createCairnAdmin, resolved off the Worker env', async () => {
    const { db } = fakeD1();
    const keys: string[] = [];
    const limiter = { limit: async ({ key }: { key: string }) => (keys.push(key), { success: false }) };
    const admin = createCairnAdmin({
      runtime: runtime(),
      auth: { rateLimit: (env) => env.LOGIN_LIMITER as typeof limiter | undefined },
    });
    const event = actionEvent('/admin/login', {
      editor: null,
      form: { email: 'who@t' },
      env: { PUBLIC_ORIGIN: 'https://t.example', AUTH_DB: db, LOGIN_LIMITER: limiter },
      headers: { 'cf-connecting-ip': '198.51.100.4' },
    });
    await expect(admin.actions.request(event)).resolves.toEqual({ outcome: 'throttled' });
    expect(keys).toEqual(['login:198.51.100.4']);
  });

  it('the mail carries the runtime site name, email sender, and reply-to', async () => {
    const { db } = fakeD1({ 'FROM editor WHERE': { email: 'ed@t', display_name: 'Ed Editor', role: 'editor' } });
    const sent: { from: string; replyTo?: string; subject: string }[] = [];
    const rt = { ...runtime(), siteName: 'Renamed Site', email: { from: 'cms@test', replyTo: 'help@test' } };
    const admin = createCairnAdmin({ runtime: rt });
    const EMAIL: EmailSender = {
      send: async (message) => {
        sent.push({ from: message.from, replyTo: message.replyTo, subject: message.subject });
      },
    };
    const event = actionEvent('/admin/login', {
      editor: null,
      form: { email: 'ed@t' },
      env: { PUBLIC_ORIGIN: 'https://t.example', AUTH_DB: db, EMAIL },
    });
    await expect(admin.actions.request(event)).resolves.toEqual({ outcome: 'sent' });
    expect(sent).toEqual([{ from: 'cms@test', replyTo: 'help@test', subject: 'Sign in to Renamed Site' }]);
  });

  it('confirm delegates on the confirm view: consumes the token, sets the session cookie, redirects', async () => {
    const { db } = fakeD1({ 'DELETE FROM magic_token': { email: 'ed@t' } });
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/auth/confirm', {
      editor: null,
      form: { token: 'tok' },
      env: { AUTH_DB: db },
      // The confirm refuses outright without the pending-login nonce the request action left in
      // this browser (auth-confirm.test.ts owns that binding's own cases).
      cookies: { '__Host-cairn_login_pending': 'a-pending-login-nonce' },
    });
    await expectRedirect(admin.actions.confirm(event), '/admin');
    // The second set is the CSRF rotation a successful login performs; see auth-confirm.test.ts.
    expect(event._cookieSets).toEqual([
      expect.objectContaining({ name: '__Host-cairn_session' }),
      expect.objectContaining({ name: '__Host-cairn_csrf' }),
    ]);
  });

  it('logout works from any parsed view: clears the session cookie and redirects to login', async () => {
    const { db, calls } = fakeD1();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/posts', {
      env: { AUTH_DB: db },
      cookies: { '__Host-cairn_session': 'sid' },
    });
    await expectRedirect(admin.actions.logout(event), '/admin/login');
    // The store matches the cookie's digest, never the raw id.
    const digest = await hashToken('sid');
    expect(calls.some((c) => c.sql.includes('DELETE FROM session') && c.args[0] === digest)).toBe(true);
    // The CSRF cookie is deleted alongside the session cookie, so a persistent double-submit
    // token cannot survive sign-out. Both cookie-name forms delete for both cookies (Task 6,
    // belt-and-braces N1), so a PUBLIC_ORIGIN change between login and logout cannot strand a
    // browser cookie under the name the current derivation no longer produces.
    expect(event._cookieDeletes).toEqual([
      '__Host-cairn_session',
      'cairn_session',
      '__Host-cairn_csrf',
      'cairn_csrf',
      '__Host-cairn_login_pending',
    ]);
  });
});

describe('content actions', () => {
  const raw = '---\ntitle: Hi\ndate: 2026-05-01\n---\nbody';

  it('create delegates on the list view with the concept synthesized from the URL', async () => {
    new GithubDouble({ main: {} }).install();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/posts', { form: { title: 'Hello', slug: 'hello', date: '2026-06-11' } });
    await expectRedirect(admin.actions.create(event), '/admin/posts/2026-06-11-hello?new=1&date=2026-06-11&title=Hello');
  });

  it('save delegates on the edit view: commits to the pending branch and redirects saved', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/posts/2026-05-01-hi', { form: { title: 'Hi', body: 'body' } });
    await expectRedirect(admin.actions.save(event), '/admin/posts/2026-05-01-hi?saved=1');
    expect(gh.read('cairn/posts/2026-05-01-hi', 'src/content/posts/2026-05-01-hi.md')).toContain('body');
    expect(gh.read('main', 'src/content/posts/2026-05-01-hi.md')).toBeNull();
  });

  it('publish delegates on the edit view: lands the entry on main and redirects published', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/posts/2026-05-01-hi', { form: { title: 'Hi', body: 'body' } });
    await expectRedirect(admin.actions.publish(event), '/admin/posts/2026-05-01-hi?published=1');
    expect(gh.read('main', 'src/content/posts/2026-05-01-hi.md')).toContain('body');
    expect(gh.branches.has('cairn/posts/2026-05-01-hi')).toBe(false);
  });

  it('discard delegates on the edit view: drops the branch and redirects discarded', async () => {
    const gh = new GithubDouble({
      main: { 'src/content/posts/2026-05-01-hi.md': raw },
      'cairn/posts/2026-05-01-hi': { 'src/content/posts/2026-05-01-hi.md': raw + ' edited' },
    });
    gh.install();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/posts/2026-05-01-hi');
    await expectRedirect(admin.actions.discard(event), '/admin/posts/2026-05-01-hi?discarded=1');
    expect(gh.branches.has('cairn/posts/2026-05-01-hi')).toBe(false);
  });

  it('rename delegates on the edit view: moves the file and redirects to the new id', async () => {
    const gh = new GithubDouble({ main: { 'src/content/posts/2026-05-01-hi.md': raw } });
    gh.install();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/posts/2026-05-01-hi', { form: { slug: 'bye' } });
    await expectRedirect(admin.actions.rename(event), '/admin/posts/2026-05-01-bye?renamed=1');
    expect(gh.read('main', 'src/content/posts/2026-05-01-bye.md')).toContain('title: Hi');
    expect(gh.read('main', 'src/content/posts/2026-05-01-hi.md')).toBeNull();
  });

  it('delete on the edit view takes the id from the path', async () => {
    const gh = new GithubDouble({ main: { 'src/content/posts/2026-05-01-hi.md': raw } });
    gh.install();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/posts/2026-05-01-hi');
    await expectRedirect(admin.actions.delete(event), '/admin/posts');
    expect(gh.read('main', 'src/content/posts/2026-05-01-hi.md')).toBeNull();
  });

  it('delete on the list view takes the id from the form body', async () => {
    const gh = new GithubDouble({ main: { 'src/content/posts/2026-05-01-hi.md': raw } });
    gh.install();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/posts', { form: { id: '2026-05-01-hi' } });
    await expectRedirect(admin.actions.delete(event), '/admin/posts');
    expect(gh.read('main', 'src/content/posts/2026-05-01-hi.md')).toBeNull();
  });

  it('publishAll delegates from any authed view, here the editors page', async () => {
    const gh = new GithubDouble({
      main: {},
      'cairn/posts/2026-05-01-hi': { 'src/content/posts/2026-05-01-hi.md': raw },
    });
    gh.install();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/editors', { editor: { email: 'own@t', displayName: 'Own', role: 'owner', capability: 'owner' } });
    await expectRedirect(admin.actions.publishAll(event), '/admin/posts?publishedAll=1');
    expect(gh.read('main', 'src/content/posts/2026-05-01-hi.md')).toBe(raw);
  });

  // createCairnAdmin must forward
  // `tidyClient` to the content routes so the tidy action calls the injected client, not the real
  // SDK. The tidy action reads the CSRF header, the ANTHROPIC_API_KEY from the Worker env, and
  // `runtime.tidy.enabled`, so a forwarded factory that is invoked proves the dep crossed the
  // composition boundary.
  it('forwards tidyClient to the tidy action', async () => {
    const tidyFn = vi.fn(async () => ({
      corrected: 'the trail',
      refused: false,
      tokens: { input: 3, output: 3 },
    }));
    const anthropic = vi.fn(() => ({ tidy: tidyFn }));
    const tidyRuntime = { ...runtime(), tidy: { enabled: true, model: 'claude-test', conventions: {} } } as CairnRuntime;
    const admin = createCairnAdmin({ runtime: tidyRuntime, ...deps, tidyClient: anthropic });

    // A CSRF-valid raw POST: the token rides the X-Cairn-CSRF header and the __Host-cairn_csrf cookie.
    const csrf = 'csrf-token-value-0123456789abcdef';
    setFakeEnv({ ANTHROPIC_API_KEY: 'sk-test-key' });
    const event = testEvent({
      url: 'https://t.example/admin/posts/2026-05-01-hi',
      route: '/admin/[...path]',
      body: JSON.stringify({ text: 'teh trail', scope: 'document' }),
      headers: { 'content-type': 'text/plain', 'x-cairn-csrf': csrf },
      locals: { cairnEditor: { email: 'ed@t', displayName: 'Ed Editor', role: 'editor', capability: 'editor' } },
      cookies: {
        get: (name: string) => (name === '__Host-cairn_csrf' ? csrf : undefined),
        set: () => {},
        delete: () => {},
      },
    });

    const res = (await admin.actions.tidy(event)) as { corrected?: string };
    expect(anthropic).toHaveBeenCalledTimes(1);
    expect(tidyFn).toHaveBeenCalledTimes(1);
    expect(res.corrected).toBe('the trail');
  });

  it('bounds the tidy action by its deadline, mapping an overrun to fail(502)', async () => {
    let sawSignal: AbortSignal | undefined;
    const tidyFn = vi.fn((_request: unknown, options?: { signal?: AbortSignal }) => {
      sawSignal = options?.signal;
      return new Promise((_resolve, reject) => {
        options?.signal?.addEventListener('abort', () => {
          const err = new Error('Request was aborted.');
          err.name = 'AbortError';
          reject(err);
        });
      });
    }) as unknown as TidyClient['tidy'];
    const anthropic = vi.fn(() => ({ tidy: tidyFn })) as unknown as (opts: {
      apiKey: string;
    }) => TidyClient;
    const tidyRuntime = { ...runtime(), tidy: { enabled: true, model: 'claude-test', conventions: {} } } as CairnRuntime;
    const admin = createCairnAdmin({ runtime: tidyRuntime, ...deps, tidyClient: anthropic });

    const csrf = 'csrf-token-value-0123456789abcdef';
    setFakeEnv({ ANTHROPIC_API_KEY: 'sk-test-key' });
    const event = testEvent({
      url: 'https://t.example/admin/posts/2026-05-01-hi',
      route: '/admin/[...path]',
      body: JSON.stringify({ text: 'teh trail', scope: 'document' }),
      headers: { 'content-type': 'text/plain', 'x-cairn-csrf': csrf },
      locals: { cairnEditor: { email: 'ed@t', displayName: 'Ed Editor', role: 'editor', capability: 'editor' } },
      cookies: {
        get: (name: string) => (name === '__Host-cairn_csrf' ? csrf : undefined),
        set: () => {},
        delete: () => {},
      },
    });

    // Fake the clock so the test does not wait the real 30s deadline: wait until the client holds
    // its signal (the deadline timer is armed), confirm it is unaborted at 29.999s, then advance
    // onto the 30s deadline.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let res: { status?: number };
    try {
      const pending = admin.actions.tidy(event) as Promise<{ status?: number }>;
      // vi.waitFor would advance the fake clock on each check, so flush pending work at time zero.
      for (let i = 0; i < 1000 && !(sawSignal instanceof AbortSignal); i++) await vi.advanceTimersByTimeAsync(0);
      expect(sawSignal instanceof AbortSignal).toBe(true);
      await vi.advanceTimersByTimeAsync(29_999);
      expect(sawSignal?.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      res = await pending;
    } finally {
      vi.useRealTimers();
    }
    expect(res.status).toBe(502);
  });
});

describe('media view load', () => {
  it('returns the media library data (chrome rides the shell load, not this view load)', async () => {
    new GithubDouble({ main: {} }).install();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/media');
    const data = (await admin.load({ ...event, setHeaders: () => {} })) as {
      view: string;
      page: { assets: unknown[]; usage: Record<string, unknown>; error: string | null };
    };
    expect(data.view).toBe('media');
    expect('layout' in data).toBe(false);
    expect(Array.isArray(data.page.assets)).toBe(true);
    expect(data.page.usage).toEqual({});
  });

  it('lets publishAll post from the media view', async () => {
    const gh = new GithubDouble({
      main: {},
      'cairn/posts/2026-05-01-hi': { 'src/content/posts/2026-05-01-hi.md': '---\ntitle: Hi\ndate: 2026-05-01\n---\nbody' },
    });
    gh.install();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/media');
    await expectRedirect(admin.actions.publishAll(event), '/admin/posts?publishedAll=1');
  });
});

// CairnAdminRoutes (Task 2, contract-first returns) narrows admin.actions to drop the ten
// media-janitorial actions; these five reach the media view only, so the block reaches them
// through createCairnAdminInternal, the wide internal shape the single-mount composer itself
// drives.
describe('media replace and alt actions (composer wiring)', () => {
  const mediaActions = ['mediaUpload', 'mediaReplacePreview', 'mediaReplace', 'mediaAltPreview', 'mediaAltPropagate'] as const;

  for (const name of mediaActions) {
    it(`404s ${name} posted outside the media view`, async () => {
      const admin = createCairnAdminInternal({ runtime: runtime(), ...deps });
      await expect(admin.actions[name](actionEvent('/admin/posts'))).rejects.toMatchObject({ status: 404 });
    });
  }

  it('types mediaLibraryUpload on the public CairnAdminRoutes with no cast', async () => {
    new GithubDouble({ main: {} }).install();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    await expect(admin.actions.mediaLibraryUpload(actionEvent('/admin/posts'))).rejects.toMatchObject({ status: 404 });
  });

  it('mediaUpload on the media view reaches uploadAction (refused 503 when media is off)', async () => {
    new GithubDouble({ main: {} }).install();
    const admin = createCairnAdminInternal({ runtime: runtime(), ...deps });
    const result = await admin.actions.mediaUpload(actionEvent('/admin/media'));
    expect(result).toMatchObject({ status: 503 });
  });

  it('mediaReplace on the media view reaches the apply (400 on a missing hash)', async () => {
    new GithubDouble({ main: {} }).install();
    const admin = createCairnAdminInternal({ runtime: runtime(), ...deps });
    await expect(admin.actions.mediaReplace(actionEvent('/admin/media'))).rejects.toMatchObject({ status: 400 });
  });

  it('mediaReplacePreview on the media view reaches the preview (403 without the CSRF header)', async () => {
    new GithubDouble({ main: {} }).install();
    const admin = createCairnAdminInternal({ runtime: runtime(), ...deps });
    const result = await admin.actions.mediaReplacePreview(actionEvent('/admin/media'));
    expect(result).toMatchObject({ status: 403 });
  });

  it('mediaAltPropagate on the media view reaches the apply (400 on a missing hash)', async () => {
    new GithubDouble({ main: {} }).install();
    const admin = createCairnAdminInternal({ runtime: runtime(), ...deps });
    await expect(admin.actions.mediaAltPropagate(actionEvent('/admin/media'))).rejects.toMatchObject({ status: 400 });
  });
});

describe('dictionaryAdd action (composer wiring)', () => {
  it('404s dictionaryAdd posted outside the edit view', async () => {
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    await expect(admin.actions.dictionaryAdd(actionEvent('/admin/posts'))).rejects.toMatchObject({ status: 404 });
  });

  it('reaches the content action on the edit view (403 without the CSRF header)', async () => {
    new GithubDouble({ main: {} }).install();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    // The composer's actionEvent posts no X-Cairn-CSRF header, so the content action refuses with a
    // 403 csrf envelope: proof the route parsed the edit view and reached dictionaryAdd.
    const result = await admin.actions.dictionaryAdd(actionEvent('/admin/posts/2026-05-01-hi'));
    expect(result).toMatchObject({ status: 403 });
  });
});

describe('media bulk-delete, orphan-scan, and purge actions (composer wiring)', () => {
  const newMediaActions = ['mediaBulkDelete', 'mediaOrphanScan', 'mediaOrphanPurge'] as const;

  for (const name of newMediaActions) {
    it(`404s ${name} posted outside the media view`, async () => {
      const admin = createCairnAdminInternal({ runtime: runtime(), ...deps });
      await expect(admin.actions[name](actionEvent('/admin/posts'))).rejects.toMatchObject({ status: 404 });
    });
  }

  it('mediaBulkDelete on the media view reaches the content action (refused 503 when media is off)', async () => {
    new GithubDouble({ main: {} }).install();
    const admin = createCairnAdminInternal({ runtime: runtime(), ...deps });
    const result = await admin.actions.mediaBulkDelete(actionEvent('/admin/media'));
    expect(result).toMatchObject({ status: 503 });
  });

  it('mediaOrphanScan on the media view reaches the content action (refused 503 when media is off)', async () => {
    new GithubDouble({ main: {} }).install();
    const admin = createCairnAdminInternal({ runtime: runtime(), ...deps });
    const result = await admin.actions.mediaOrphanScan(actionEvent('/admin/media'));
    expect(result).toMatchObject({ status: 503 });
  });

  it('mediaOrphanPurge on the media view reaches mediaOrphanPurgeAction (refused 503 when media is off)', async () => {
    new GithubDouble({ main: {} }).install();
    const admin = createCairnAdminInternal({ runtime: runtime(), ...deps });
    const result = await admin.actions.mediaOrphanPurge(actionEvent('/admin/media'));
    expect(result).toMatchObject({ status: 503 });
  });
});

describe('save on the nav view', () => {
  const menus = [
    { menuName: 'primary', label: 'Primary nav', maxDepth: 2 },
    { menuName: 'actions', label: 'Action links', maxDepth: 1 },
  ];
  const owner = { email: 'own@t', displayName: 'Own', role: 'owner' as const, capability: 'owner' as const };

  it('delegates to navSaveAction for the menu in the path and redirects to that menu', async () => {
    // navSaveAction is a head-guarded atomic commit, so the stateful double seeds main with the YAML and
    // answers the ref read, the head-guarded commit sequence, and the write.
    const gh = new GithubDouble({ main: { 'src/lib/site.config.yaml': 'siteName: S\nmenus:\n  primary: []\n  actions: []\n' } });
    gh.install();
    const rt = runtime();
    rt.navMenus = menus;
    const admin = createCairnAdmin({ runtime: rt, ...deps });
    const form = { tree: JSON.stringify([{ label: 'Home', url: '/' }]) };
    await expectRedirect(admin.actions.save(actionEvent('/admin/nav/primary', { form })), '/admin/nav/primary?saved=1');
    await expectRedirect(admin.actions.save(actionEvent('/admin/nav/actions', { form, editor: owner })), '/admin/nav/actions?saved=1');
  });

  it('lets an owner save under the same owners-only access map', async () => {
    new GithubDouble({ main: { 'src/lib/site.config.yaml': 'siteName: S\nmenus:\n  actions: []\n' } }).install();
    const rt = runtime();
    rt.navMenus = menus;
    rt.access = { nav: ['owner'] };
    const admin = createCairnAdmin({ runtime: rt, ...deps });
    const event = actionEvent('/admin/nav/actions', { form: { tree: '[]' }, editor: owner });
    await expectRedirect(admin.actions.save(event), '/admin/nav/actions?saved=1');
  });

  it('403s an editor when the access map names nav for owners only', async () => {
    const rt = runtime();
    rt.navMenus = menus;
    rt.access = { nav: ['owner'] };
    const admin = createCairnAdmin({ runtime: rt, ...deps });
    const event = actionEvent('/admin/nav/actions', { form: { tree: '[]' } });
    await expect(admin.actions.save(event)).rejects.toMatchObject({ status: 403 });
  });

  it('403s an editor saving primary under the same owners-only access map', async () => {
    const rt = runtime();
    rt.navMenus = menus;
    rt.access = { nav: ['owner'] };
    const admin = createCairnAdmin({ runtime: rt, ...deps });
    const event = actionEvent('/admin/nav/primary', { form: { tree: '[]' } });
    await expect(admin.actions.save(event)).rejects.toMatchObject({ status: 403 });
  });

  it('404s when the runtime configures no navMenus', async () => {
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/nav/primary', { form: { tree: '[]' } });
    await expect(admin.actions.save(event)).rejects.toMatchObject({ status: 404 });
  });
});

describe('editor actions', () => {
  const owner = { email: 'own@t', displayName: 'Own', role: 'owner' as const, capability: 'owner' as const };

  it('editorAdd delegates on the editors view and inserts the row', async () => {
    const { db, calls } = fakeD1();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/editors', {
      editor: owner,
      form: { email: 'new@x.dev', name: 'New', role: 'editor' },
      env: { AUTH_DB: db },
    });
    await expect(admin.actions.editorAdd(event)).resolves.toEqual({ ok: true });
    expect(calls.some((c) => c.sql.includes('INSERT INTO editor') && c.args[0] === 'new@x.dev')).toBe(true);
  });

  it('editorAdd on an AUTH_DB still carrying the role CHECK logs admin.action.failed with the condition id', async () => {
    // The insert fails the way an unmigrated D1 answers a custom role; the store names the
    // condition, and the chokepoint's record carries that id beside the message.
    const { db } = fakeD1();
    const failing = {
      ...db,
      prepare(sql: string) {
        const stmt = db.prepare(sql);
        if (!sql.includes('INSERT INTO editor')) return stmt;
        return { ...stmt, bind: () => ({ run: () => Promise.reject(new Error("D1_ERROR: CHECK constraint failed: role IN ('owner', 'editor')")) }) };
      },
    };
    const roles = { owner: 'owner' as const, editor: 'editor' as const, reviewer: 'editor' as const };
    const admin = createCairnAdmin({ runtime: { ...runtime(), roles }, ...deps });
    const event = actionEvent('/admin/editors', {
      editor: owner,
      form: { email: 'new@x.dev', name: 'New', role: 'reviewer' },
      env: { AUTH_DB: failing },
    });
    const errorSpy = vi.spyOn(log, 'error').mockImplementation(() => {});
    const result = (await admin.actions.editorAdd(event)) as { status?: number };
    expect(result.status).toBe(500);
    expect(errorSpy).toHaveBeenCalledWith(
      'admin.action.failed',
      expect.objectContaining({ action: 'editorAdd', conditionId: 'auth.store-roles-unmigrated' }),
    );
  });

  it('editorRemove delegates on the editors view and deletes the row', async () => {
    const { db, calls } = fakeD1({ 'FROM editor': { email: 'gone@t', display_name: 'Gone', role: 'editor' } });
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/editors', { editor: owner, form: { email: 'gone@t' }, env: { AUTH_DB: db } });
    await expect(admin.actions.editorRemove(event)).resolves.toEqual({ ok: true });
    expect(calls.some((c) => c.sql.includes('DELETE FROM editor') && c.args[0] === 'gone@t')).toBe(true);
  });

  it('editorSetRole delegates on the editors view and updates the role', async () => {
    const { db, calls } = fakeD1({ 'FROM editor': { email: 'up@t', display_name: 'Up', role: 'editor' } });
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/editors', { editor: owner, form: { email: 'up@t', role: 'owner' }, env: { AUTH_DB: db } });
    await expect(admin.actions.editorSetRole(event)).resolves.toEqual({ ok: true });
    expect(calls.some((c) => c.sql.includes('UPDATE editor SET role') && c.args[0] === 'owner' && c.args[1] === 'up@t')).toBe(true);
  });
});

describe('settings view', () => {
  /** A runtime with tidy enabled, so the settings save reaches the commit gate rather than the
   *  tidy-off 404. The nav menu carries the config path the save reads and commits. */
  function tidyRuntime(): CairnRuntime {
    return {
      ...runtime(),
      navMenus: [{ menuName: 'primary', label: 'Nav', maxDepth: 2 }],
      tidy: { enabled: true, model: 'claude-sonnet-5' },
    };
  }

  it('404s settingsSave posted outside the settings view (the viewAction gate)', async () => {
    const admin = createCairnAdmin({ runtime: tidyRuntime(), ...deps });
    await expect(admin.actions.settingsSave(actionEvent('/admin/posts'))).rejects.toMatchObject({ status: 404 });
  });

  it('settingsSave on the settings view reaches settingsSaveAction (commits the conventions, redirects saved)', async () => {
    // settingsSaveAction is a head-guarded atomic commit, so the stateful double seeds main with the YAML
    // and answers the ref read, the head-guarded commit sequence, and the write.
    new GithubDouble({ main: { 'src/lib/site.config.yaml': 'siteName: S\ntidy:\n  enabled: true\n' } }).install();
    const admin = createCairnAdmin({ runtime: tidyRuntime(), ...deps });
    const event = actionEvent('/admin/settings', { form: { conventions: '{"fixes":true,"oxfordComma":"always"}' } });
    await expectRedirect(admin.actions.settingsSave(event), '/admin/settings?saved=1');
  });

  it('settingsSave 404s when tidy is off, proving it reached settingsSaveAction (the server half of the gate)', async () => {
    // The default runtime has no tidy block, so the action 404s before any read.
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = actionEvent('/admin/settings', { form: { conventions: '{"fixes":true}' } });
    await expect(admin.actions.settingsSave(event)).rejects.toMatchObject({ status: 404 });
  });

  it('serves the settings view load: the read-only developer facts', async () => {
    new GithubDouble({ main: {} }).install();
    // The settings load now actively probes the key (save-500-honest-errors, Task 5), so a fake
    // client stands in for the real SDK; models.list resolving proves the probe reads 'valid'.
    const anthropic = vi.fn(() => ({
      tidy: async () => { throw new Error('unused'); },
      models: { list: async () => ({ data: [] }) },
    }));
    const admin = createCairnAdmin({ runtime: tidyRuntime(), ...deps, tidyClient: anthropic });
    const event = actionEvent('/admin/settings', { env: { ANTHROPIC_API_KEY: 'sk-test' } });
    const data = (await admin.load({ ...event, setHeaders: () => {} })) as {
      view: string;
      page: { enabled: boolean; tidyEnabled: boolean; keyConfigured: boolean; keyStatus: string; modelLabel: string };
    };
    expect(data.view).toBe('settings');
    expect(data.page.enabled).toBe(true);
    expect(data.page.keyConfigured).toBe(true);
    expect(data.page.keyStatus).toBe('valid');
    expect(data.page.modelLabel).toBe('Claude Sonnet 5');
  });
});

/** A Backend whose every method throws, standing in for an unanticipated failure (a GitHub
 *  outage, a bug) deep inside an action's own call chain: exactly the class the ecxc save 500
 *  proved reachable. */
/** Throws on every call, except it lets a save's prior read of the entry file find nothing. */
function throwingAfterPriorRead(): Backend {
  return { ...throwingBackend(), branchHead: async () => null, readFile: async (path) => (path.endsWith('2026-05-01-hi.md') ? null : throwingBackend().readFile(path, 'main')) };
}

function throwingBackend(message = 'boom: github unreachable'): Backend {
  const boom = (): never => {
    throw new Error(message);
  };
  return {
    defaultBranch: 'main',
    readFile: async () => boom(),
    readEntries: async () => boom(),
    branchHead: async () => boom(),
    listBranches: async () => boom(),
    listCommits: async () => boom(),
    commit: async () => boom(),
    createBranch: async () => boom(),
    deleteBranch: async () => boom(),
  };
}

const CALM_COPY =
  'Something went wrong and your changes were not saved. Your writing is still here. Try again, and if it keeps failing, let your site developer know.';

describe('unexpected admin action failures (admin.action.failed, no raw 500)', () => {
  it('a throwing create action on the list view returns fail(500) with the calm copy and logs admin.action.failed', async () => {
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const base = actionEvent('/admin/pages', { form: { title: 'Trailhead', slug: 'trailhead' } });
    const event = { ...base, locals: { ...base.locals, cairnBackend: throwingBackend() } };
    const errorSpy = vi.spyOn(log, 'error').mockImplementation(() => {});
    const result = (await admin.actions.create(event)) as { status?: number; data?: { error?: string } };
    expect(result.status).toBe(500);
    expect(result.data?.error).toBe(CALM_COPY);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith('admin.action.failed', {
      action: 'create',
      concept: 'pages',
      editor: 'ed@t',
      error: 'boom: github unreachable',
    });
  });

  it('a throwing save action on the edit view logs the concept, id, and editor, and returns fail(500) with the calm copy', async () => {
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const base = actionEvent('/admin/posts/2026-05-01-hi', { form: { title: 'Hi', body: 'body', new: '1' } });
    const event = { ...base, locals: { ...base.locals, cairnBackend: throwingAfterPriorRead() } };
    const errorSpy = vi.spyOn(log, 'error').mockImplementation(() => {});
    const result = (await admin.actions.save(event)) as { status?: number; data?: { error?: string } };
    expect(result.status).toBe(500);
    expect(result.data?.error).toBe(CALM_COPY);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith('admin.action.failed', {
      action: 'save',
      concept: 'posts',
      id: '2026-05-01-hi',
      editor: 'ed@t',
      error: 'boom: github unreachable',
    });
  });

  it('a throwing save on a brand-new entry (new=1) still returns fail(500) in place, so there is no bounce to strand the draft behind', async () => {
    // Before this pass the wrapper's fallback was a redirect that had to reconstruct the posted
    // new=1 flag to avoid stranding the draft behind editLoad's unsaved-entry 404. Now the
    // failure never navigates at all, so the flag has nothing to preserve; posting new=1 changes
    // nothing about the fail(500) response.
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const base = actionEvent('/admin/posts/2026-05-01-hi', { form: { title: 'Hi', body: 'body', new: '1' } });
    const event = { ...base, locals: { ...base.locals, cairnBackend: throwingAfterPriorRead() } };
    const result = (await admin.actions.save(event)) as { status?: number; data?: { error?: string } };
    expect(result.status).toBe(500);
    expect(result.data?.error).toBe(CALM_COPY);
  });

  it('a throwing script-posted action (dictionaryAdd) returns fail(500) with the calm copy and still logs admin.action.failed (save-500-hardening)', async () => {
    // dictionaryAddAction rethrows any non-conflict commit error, so a throwingBackend reaches
    // viewAction's catch exactly like the save/create cases above. Every action's unexpected
    // failure now answers fail(500) in place; a script-posted client (fetch with
    // `redirect: 'manual'`) needs this most, since a redirect here would read as an opaque,
    // status-0 response the client folds into a false "your session expired" message.
    const csrf = 'csrf-token-value-0123456789abcdef';
    const base = testEvent({
      url: 'https://t.example/admin/posts/2026-05-01-hi',
      route: '/admin/[...path]',
      body: JSON.stringify({ word: 'trailhead' }),
      headers: { 'content-type': 'text/plain', 'x-cairn-csrf': csrf },
      locals: { cairnEditor: { email: 'ed@t', displayName: 'Ed Editor', role: 'editor', capability: 'editor' } },
      cookies: {
        get: (name: string) => (name === '__Host-cairn_csrf' ? csrf : undefined),
        set: () => {},
        delete: () => {},
      },
    });
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const event = { ...base, locals: { ...base.locals, cairnBackend: throwingBackend() } };
    const errorSpy = vi.spyOn(log, 'error').mockImplementation(() => {});
    const result = (await admin.actions.dictionaryAdd(event)) as {
      status?: number;
      data?: { error?: string };
    };
    expect(result.status).toBe(500);
    expect(result.data?.error).toBe(CALM_COPY);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith('admin.action.failed', {
      action: 'dictionaryAdd',
      concept: 'posts',
      id: '2026-05-01-hi',
      editor: 'ed@t',
      error: 'boom: github unreachable',
    });
  });

  it('a throwing tidy action returns fail(500) with the calm copy (save-500-hardening)', async () => {
    // Force a genuine throw deep inside tidyAction, past its own try/catch: a conventions block
    // whose read throws is a stand-in for the class of bug the wrapper exists to catch. tidy's client
    // posts with `redirect: 'manual'`, so the wrapper's fallback matters most here: a redirect would
    // read as an opaque, status-0 response and show a false "your session expired" message, which is
    // exactly what fail(500) avoids.
    const csrf = 'csrf-token-value-0123456789abcdef';
    const tidyRuntime = {
      ...runtime(),
      tidy: {
        enabled: true,
        model: 'claude-test',
        get conventions(): undefined {
          throw new Error('unexpected tidy failure');
        },
      },
    } as CairnRuntime;
    const admin = createCairnAdmin({ runtime: tidyRuntime, ...deps });
    setFakeEnv({ ANTHROPIC_API_KEY: 'sk-test-key' });
    const event = testEvent({
      url: 'https://t.example/admin/posts/2026-05-01-hi',
      route: '/admin/[...path]',
      body: JSON.stringify({ text: 'teh trail', scope: 'document' }),
      headers: { 'content-type': 'text/plain', 'x-cairn-csrf': csrf },
      locals: { cairnEditor: { email: 'ed@t', displayName: 'Ed Editor', role: 'editor', capability: 'editor' } },
      cookies: {
        get: (name: string) => (name === '__Host-cairn_csrf' ? csrf : undefined),
        set: () => {},
        delete: () => {},
      },
    });
    const errorSpy = vi.spyOn(log, 'error').mockImplementation(() => {});
    const result = (await admin.actions.tidy(event)) as { status?: number; data?: { error?: string } };
    expect(result.status).toBe(500);
    expect(result.data?.error).toBe(CALM_COPY);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith(
      'admin.action.failed',
      expect.objectContaining({ action: 'tidy', concept: 'posts', id: '2026-05-01-hi', editor: 'ed@t' }),
    );
  });

  it('a redirect thrown by an action (its own deliberate navigation, not a caught unexpected failure) still propagates untouched, with no log', async () => {
    // Every validated content-action refusal now answers in place with fail() (R10), so the
    // remaining example of an action's own deliberate throw-redirect is a success navigation
    // (discard, here) rather than a validation bounce; the wrapper must still let it straight
    // through, unlogged, exactly as it does a validation refusal's redirect.
    const gh = new GithubDouble({
      main: { 'src/content/posts/2026-05-01-hi.md': '---\ntitle: Hi\ndate: 2026-05-01\n---\nbody' },
      'cairn/posts/2026-05-01-hi': { 'src/content/posts/2026-05-01-hi.md': '---\ntitle: Hi\ndate: 2026-05-01\n---\nbody edited' },
    });
    gh.install();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const errorSpy = vi.spyOn(log, 'error').mockImplementation(() => {});
    const event = actionEvent('/admin/posts/2026-05-01-hi');
    const result = await expectRedirectAssertion(() => admin.actions.discard(event));
    expect(result).toEqual({ status: 303, location: '/admin/posts/2026-05-01-hi?discarded=1' });
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('a throwing discard action returns fail(500) with the calm copy rather than throwing (discard was declared Promise<never>)', async () => {
    // discardAction's own declared return stayed Promise<never>: every one of its paths is a
    // deliberate throw. The facade widened just this call site so the wrapper's unexpected-failure
    // fail(500) can still reach the editor instead of the type lying about what the action can hand
    // back.
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const base = actionEvent('/admin/posts/2026-05-01-hi');
    const event = { ...base, locals: { ...base.locals, cairnBackend: throwingBackend() } };
    const errorSpy = vi.spyOn(log, 'error').mockImplementation(() => {});
    const result = (await admin.actions.discard(event)) as { status?: number; data?: { error?: string } };
    expect(result.status).toBe(500);
    expect(result.data?.error).toBe(CALM_COPY);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith('admin.action.failed', {
      action: 'discard',
      concept: 'posts',
      id: '2026-05-01-hi',
      editor: 'ed@t',
      error: 'boom: github unreachable',
    });
  });

  it('an HttpError thrown by an action (its own deliberate 404) still propagates untouched, with no log', async () => {
    // No navMenus configured, so the nav branch of save's delegate throws error(404) itself.
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const errorSpy = vi.spyOn(log, 'error').mockImplementation(() => {});
    const event = actionEvent('/admin/nav/primary', { form: { tree: '[]' } });
    await expect(admin.actions.save(event)).rejects.toMatchObject({ status: 404 });
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('a fail() return (a validated refusal) passes through unchanged, with no log', async () => {
    new GithubDouble({ main: {} }).install();
    const admin = createCairnAdmin({ runtime: runtime(), ...deps });
    const errorSpy = vi.spyOn(log, 'error').mockImplementation(() => {});
    const result = await admin.actions.mediaUpload(actionEvent('/admin/media'));
    expect(result).toMatchObject({ status: 503 });
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
