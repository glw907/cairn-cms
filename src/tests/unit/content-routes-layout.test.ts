import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { makeGithubBackend } from '../../lib/github/backend.js';
import { GithubDouble } from './_github-double.js';
import { formatManifest } from '../../lib/content/manifest.js';
import { createContentRoutesInternal } from '../../lib/sveltekit/content-routes.js';
import { runtime as baseRuntime, postsConcept, REPO, backend, contentEvent } from './_content-harness.js';
import { testEvent } from '../helpers/test-event.js';
import { defineRoles } from '../../lib/auth/roles.js';
import { defineAccess } from '../../lib/auth/access.js';
import type { AccessMap } from '../../lib/auth/access.js';
import type { CairnRuntime } from '../../lib/content/types.js';
import type { Editor } from '../../lib/auth/types.js';
import type { Backend } from '../../lib/github/backend.js';
import {
  resolveNavLayout,
  type NavLayout,
  type ResolvedLayoutNode,
} from '../../lib/sveltekit/admin-nav.js';

function runtime(): CairnRuntime {
  return baseRuntime({
    siteName: 'Test Site',
    concepts: [
      postsConcept(),
      {
        id: 'pages', label: 'Pages', singular: 'Pages', dir: 'src/content/pages',
        routing: { routable: true, dated: false },
        permalink: '/:slug', datePrefix: 'day', fields: [], schema: postsConcept().schema, summaryFields: [],
        validate: () => ({ ok: true as const, data: {} }),
      },
    ],
  });
}

/** custom role vocabulary: an staff lands on its own declared home, at none capability. */
const SITE_ROLES = defineRoles({
  owner: 'owner',
  'manager': 'editor',
  staff: { capability: 'none' as const, home: '/admin/staff' },
});

/** The same posts/pages runtime, but declaring SITE_ROLES instead of the implicit default. */
function runtimeWithRoles(): CairnRuntime {
  return { ...runtime(), roles: SITE_ROLES };
}

/** A two-role vocabulary, `pages` mapped away from `publisher`, for the access-map filters over
 *  shellLoad's pendingEntries and concepts (mirrors publishAllAction's own canReach filter). */
const ACCESS_ROLES = defineRoles({ owner: 'owner', webmaster: 'editor', publisher: 'editor' });
const ACCESS_MAP = defineAccess(ACCESS_ROLES, { pages: ['webmaster'] } as unknown as AccessMap);

/** The same posts/pages runtime, but declaring ACCESS_ROLES and ACCESS_MAP instead of the
 *  implicit default. */
function runtimeWithAccess(): CairnRuntime {
  return { ...runtime(), roles: ACCESS_ROLES, access: ACCESS_MAP };
}

function event(pathname: string, role: 'owner' | 'editor' | null, eventBackend: Backend = backend) {
  return contentEvent({
    url: `https://test.example${pathname}`,
    editor: role === null ? null : { email: 'e@test', displayName: 'Ed', role, capability: role },
    eventBackend,
    env: {},
    cookies: { get: () => undefined, set: () => {}, delete: () => {} },
  });
}

/**
 * Build the structural event a route factory reads for an editor carrying a role outside the
 *  `'owner' | 'editor'` harness literal (a custom vocabulary's own name), the same inline shape the
 *  none-contract shellLoad test above already uses.
 */
function customRoleEvent(
  pathname: string,
  role: string,
  capability: 'owner' | 'editor' | 'none',
  eventBackend: Backend = backend,
) {
  return {
    url: new URL(`https://test.example${pathname}`),
    params: {},
    route: { id: '/admin/[...path]' },
    request: new Request(`https://test.example${pathname}`),
    locals: {
      cairnEditor: { email: 'inst@test', displayName: 'Inst', role, capability },
      cairnBackend: eventBackend,
    },
    cookies: { get: () => undefined, set: () => {}, delete: () => {} },
    setHeaders: () => {},
  };
}

afterEach(() => vi.restoreAllMocks());

/** Every engine `screen` id present anywhere in a resolved nav (a section's children recursed). */
function screenIds(nodes: ResolvedLayoutNode[]): string[] {
  const out: string[] = [];
  for (const node of nodes) {
    if ('children' in node) out.push(...screenIds(node.children));
    else if ('screen' in node) out.push(node.screen);
  }
  return out;
}

/** The resolved engine door for one screen id, wherever it sits in the tree; undefined if absent. */
function findScreen(nodes: ResolvedLayoutNode[], screen: string): { label: string; href: string } | undefined {
  for (const node of nodes) {
    if ('children' in node) {
      const found = findScreen(node.children, screen);
      if (found) return found;
    } else if ('screen' in node && node.screen === screen) {
      return node;
    }
  }
  return undefined;
}

// A sync-throwing backend for a shellLoad test that never installs a GitHub double. The
// shell's `pendingEntries` probe (content-routes-shell.ts) is intentionally fire-and-forget, so a
// test that resolves it against the real `backend` (a real fetch, a fake token) leaves that
// fetch running past the test's own return; on a loaded CI worker the eventual 401 and its
// `console.warn` land after the test file's teardown and can crash the run with a pending
// onUserConsoleLog RPC despite every assertion having passed. Settling the probe on the same
// microtask (a sync token-mint throw, never a real round-trip) and awaiting it removes the
// straggling promise.
const quickFailBackend = () =>
  makeGithubBackend(REPO, async () => {
    throw new Error('GITHUB_APP_PRIVATE_KEY_B64 is not configured');
  });

describe('shellLoad', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('returns nav concepts, the user, the active path, and owner capability for an authed path', async () => {
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const { shell } = await routes.shellLoad(event('/admin/posts', 'owner', quickFailBackend()));
    if (shell.public) throw new Error('expected authed shell');
    expect(shell.siteName).toBe('Test Site');
    expect(shell.user).toEqual({ displayName: 'Ed', email: 'e@test', role: 'owner', capability: 'owner' });
    expect(shell.concepts).toEqual([
      { id: 'posts', label: 'Posts' },
      { id: 'pages', label: 'Pages' },
    ]);
    expect(shell.pathname).toBe('/admin/posts');
    // The flat default arrangement: loose top-level nodes (the concepts, then the engine screens;
    // no `nav` door since no navMenu is configured), Help left unreferenced into fallback.
    expect(shell.nav.items).toEqual([
      { screen: 'posts', label: 'Posts', href: '/admin/posts', dated: true },
      { screen: 'pages', label: 'Pages', href: '/admin/pages', dated: false },
      { screen: 'media', label: 'Library', href: '/admin/media' },
      { screen: 'vocabulary', label: 'Tags', href: '/admin/vocabulary' },
      { screen: 'settings', label: 'Settings', href: '/admin/settings' },
      { screen: 'editors', label: 'Editors', href: '/admin/editors' },
    ]);
    expect(shell.nav.fallback).toEqual([{ screen: 'help', label: 'Help', href: '/admin/help' }]);
    await shell.pendingEntries;
  });

  it('issues a CSRF token in the shell data', async () => {
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const { shell } = await routes.shellLoad(event('/admin/posts', 'owner', quickFailBackend()));
    if (shell.public) throw new Error('expected authed shell');
    expect(shell.csrf.length).toBeGreaterThan(0);
    expect(shell.csrf).toMatch(/^[A-Za-z0-9_-]+$/);
    await shell.pendingEntries;
  });

  it('throws rather than silently minting an empty token when an untyped caller omits cookies (the removed empty-token fallback that used to render every admin form permanently 403)', async () => {
    const routes = createContentRoutesInternal({ runtime: runtime() });
    // CairnEvent.cookies is required, so no compliant caller can hit this; an untyped caller
    // that skips it must fail loudly instead of the old ternary's silent `csrf: ''`.
    const noCookiesEvent = {
      url: new URL('https://test.example/admin/posts'),
      params: {},
      route: { id: '/admin/[...path]' },
      request: new Request('https://test.example/admin/posts'),
      locals: {
        cairnEditor: { email: 'e@test', displayName: 'Ed', role: 'owner', capability: 'owner' },
        cairnBackend: quickFailBackend(),
      },
        setHeaders: () => {},
    };
    await expect(routes.shellLoad(noCookiesEvent as never)).rejects.toThrow(); // idioms-allow: as-never  simulates an untyped caller that omits the required cookies field
  });

  it('denies the manage-editors capability to an editor', async () => {
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const { shell } = await routes.shellLoad(event('/admin/pages', 'editor', quickFailBackend()));
    if (shell.public) throw new Error('expected authed shell');
    expect(screenIds(shell.nav.items)).not.toContain('editors');
    await shell.pendingEntries;
  });

  it('admits a none-capability session (the none contract): the shell stays reachable so a shell-mounted custom route is admitted, unlike the engine content and roster surfaces', async () => {
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const noneEvent = testEvent({
      url: 'https://test.example/admin/posts',
      locals: {
        cairnEditor: { email: 'inst@test', displayName: 'Inst', role: 'staff', capability: 'none' },
        cairnBackend: quickFailBackend(),
      },
    });
    const { shell } = await routes.shellLoad(noneEvent);
    if (shell.public) throw new Error('expected authed shell');
    expect(shell.user.email).toBe('inst@test');
    // A none-capability session carries no engine concept nav (every route it links to refuses a
    // none session with 403) and no engine door anywhere in the resolved tree, items or fallback.
    expect(shell.concepts).toEqual([]);
    expect(screenIds(shell.nav.items)).toEqual([]);
    expect(screenIds(shell.nav.fallback)).toEqual([]);
    // Pinned so the shell payload carries the capability the CairnAdminShell component gates its
    // engine nav items on.
    expect(shell.user.capability).toBe('none');
    await shell.pendingEntries;
  });

  it('resolves pendingEntries to [] for a none-capability session and never calls the backend', async () => {
    // A none-capability session sees no publish surface (the topbar's "Publish all (N)" action is
    // dead for it), so the count is not theirs to read: shellLoad must skip the backend listing
    // entirely rather than streaming a real pending count into that dead button. A backend whose
    // listBranches throws proves the skip: if shellLoad called it, the promise would degrade to
    // null (the existing github.unreachable fail-safe), not resolve to [].
    const listBranches = vi.fn(() => {
      throw new Error('listBranches should not be called for a none-capability session');
    });
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const noneEvent = testEvent({
      url: 'https://test.example/admin/posts',
      locals: {
        cairnEditor: { email: 'inst@test', displayName: 'Inst', role: 'staff', capability: 'none' },
        // A none-capability session must never reach the backend at all (the assertion below), so
        // a listBranches-only stub is enough; the full Backend contract is unexercised.
        cairnBackend: { listBranches } as unknown as Backend,
      },
    });
    const { shell } = await routes.shellLoad(noneEvent);
    if (shell.public) throw new Error('expected authed shell');
    expect(await shell.pendingEntries).toEqual([]);
    expect(listBranches).not.toHaveBeenCalled();
  });

  it('grants manage-editors capability to an owner-capability role that is not literally named owner', async () => {
    const rt = runtimeWithRoles();
    const routes = createContentRoutesInternal({ runtime: rt });
    const { shell } = await routes.shellLoad(
      customRoleEvent('/admin/posts', 'manager', 'owner', quickFailBackend()),
    );
    if (shell.public) throw new Error('expected authed shell');
    expect(screenIds(shell.nav.items)).toContain('editors');
    expect(shell.concepts).not.toEqual([]);
    await shell.pendingEntries;
  });

  it('exposes the nav label when a navMenu is configured', async () => {
    const rt = runtime();
    rt.navMenus = [{ menuName: 'primary', label: 'Primary nav', maxDepth: 2 }];
    const { shell } = await createContentRoutesInternal({ runtime: rt }).shellLoad(event('/admin/nav', 'editor', quickFailBackend()));
    if (shell.public) throw new Error('expected authed shell');
    expect(findScreen(shell.nav.items, 'nav')?.label).toBe('Primary nav');
    await shell.pendingEntries;
  });

  it('returns a bare public payload for a login path and never resolves the backend', async () => {
    const spy = vi.spyOn(backend, 'listBranches');
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const { shell } = await routes.shellLoad(event('/admin/login', null));
    expect(shell.public).toBe(true);
    if (!shell.public) throw new Error('expected public shell');
    expect(shell.siteName).toBe('Test Site');
    // No theme cookie: the light default, same as an authed request.
    expect(shell.theme).toBe('cairn-admin');
    // The login page pays no GitHub round-trip.
    await Promise.resolve();
    expect(spy).not.toHaveBeenCalled();
  });

  it('reads the theme cookie on a public path too, since it carries no auth', async () => {
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const { shell } = await routes.shellLoad(
      contentEvent({
        url: 'https://test.example/admin/login',
        editor: null,
        eventBackend: backend,
        env: {},
        cookies: { get: (name) => (name === 'cairn-admin-theme' ? 'cairn-admin-dark' : undefined), set: () => {}, delete: () => {} },
      }),
    );
    expect(shell.public).toBe(true);
    if (!shell.public) throw new Error('expected public shell');
    expect(shell.theme).toBe('cairn-admin-dark');
  });

  it('streams the pending entries parsed from the cairn refs (not awaited up front)', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.createBranch('cairn/posts/2026-05-hello', 'main');
    gh.createBranch('cairn/pages/about', 'main');
    gh.createBranch('cairn/oops', 'main'); // malformed: no entry id, dropped by the parser
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const { shell } = await routes.shellLoad(event('/admin/posts', 'owner'));
    if (shell.public) throw new Error('expected authed shell');
    // pendingEntries is a streamed promise, resolved here for the assertion.
    expect(typeof shell.pendingEntries.then).toBe('function');
    expect(await shell.pendingEntries).toEqual([
      { concept: 'pages', id: 'about', title: 'about' },
      { concept: 'posts', id: '2026-05-hello', title: '2026-05-hello' },
    ]);
  });

  it('titles a pending entry from the manifest, falls back to its id for a never-published one, and reads the manifest once', async () => {
    const gh = new GithubDouble({
      main: {
        'src/content/.cairn/index.json': formatManifest({
          version: 1,
          entries: [
            { concept: 'posts', id: '2026-05-hello', permalink: '/posts/hello', title: 'Hello, world', date: '2026-05-01', draft: false, links: [] },
          ],
        }),
      },
    });
    gh.createBranch('cairn/posts/2026-05-hello', 'main');
    gh.createBranch('cairn/pages/about', 'main'); // never published: no manifest row
    gh.createBranch('cairn/posts/2026-05-other', 'main'); // never published, same concept
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const { shell } = await routes.shellLoad(event('/admin/posts', 'owner'));
    if (shell.public) throw new Error('expected authed shell');
    expect(await shell.pendingEntries).toEqual([
      { concept: 'pages', id: 'about', title: 'about' },
      { concept: 'posts', id: '2026-05-hello', title: 'Hello, world' },
      { concept: 'posts', id: '2026-05-other', title: '2026-05-other' },
    ]);
    expect(gh.calls.filter((c) => c.url.includes('index.json'))).toHaveLength(1);
  });

  it('keeps the pending rows with their ids when only the manifest read fails', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const gh = new GithubDouble({ main: {} });
    gh.createBranch('cairn/posts/2026-05-hello', 'main');
    gh.install();
    const double = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url.includes('index.json')) return new Response('{"message":"boom"}', { status: 500 });
      return double(input, init);
    });
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const { shell } = await routes.shellLoad(event('/admin/posts', 'owner'));
    if (shell.public) throw new Error('expected authed shell');
    expect(await shell.pendingEntries).toEqual([{ concept: 'posts', id: '2026-05-hello', title: '2026-05-hello' }]);
    const records = warnSpy.mock.calls
      .map((c) => c[0] as { event?: string; scope?: string })
      .filter((r) => r.event === 'github.unreachable');
    expect(records).toHaveLength(1);
    expect(records[0].scope).toBe('shell');
  });

  it('reads no manifest when nothing is pending', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const { shell } = await routes.shellLoad(event('/admin/posts', 'owner'));
    if (shell.public) throw new Error('expected authed shell');
    expect(await shell.pendingEntries).toEqual([]);
    expect(gh.calls.filter((c) => c.url.includes('index.json'))).toHaveLength(0);
  });

  it('filters refs with an invalid id or an unconfigured concept out of pendingEntries', async () => {
    const gh = new GithubDouble({ main: {} });
    gh.createBranch('cairn/posts/2026-05-hello', 'main');
    gh.createBranch('cairn/widgets/x', 'main'); // concept this site does not configure
    gh.createBranch('cairn/posts/a%2fb', 'main'); // percent-escaped id fails the slug rule
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const { shell } = await routes.shellLoad(event('/admin/posts', 'owner'));
    if (shell.public) throw new Error('expected authed shell');
    expect(await shell.pendingEntries).toEqual([{ concept: 'posts', id: '2026-05-hello', title: '2026-05-hello' }]);
  });

  it('degrades pendingEntries to null and logs github.unreachable when the token mint throws', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const failingBackend = makeGithubBackend(REPO, async () => {
      // The real missing-secret failure from appCredentials; the message names the env var
      // and never carries PEM material, which the redaction assertion below pins.
      throw new Error('GITHUB_APP_PRIVATE_KEY_B64 is not configured');
    });
    const { shell } = await routes.shellLoad(event('/admin/posts', 'owner', failingBackend));
    if (shell.public) throw new Error('expected authed shell');
    expect(shell.siteName).toBe('Test Site');
    expect(shell.user.email).toBe('e@test');
    expect(shell.concepts).toHaveLength(2);
    // A sync token-mint throw becomes a caught rejection that degrades to null.
    expect(await shell.pendingEntries).toBeNull();

    const records = warnSpy.mock.calls
      .map((c) => c[0] as { event?: string; scope?: string; error?: string })
      .filter((r) => r.event === 'github.unreachable');
    expect(records).toHaveLength(1);
    expect(records[0].scope).toBe('shell');
    expect(records[0].error).toContain('GITHUB_APP_PRIVATE_KEY_B64 is not configured');
    expect(records[0].error).not.toContain('BEGIN');
    expect(records[0].error).not.toContain('PRIVATE KEY');
  });
});

/** A declared navLayout mixing concepts, engine screens, a flat site entry, and a site section,
 *  for the navFilter tests below. */
const NAV_LAYOUT_WITH_SECTION: NavLayout = [
  { screen: 'posts' },
  { screen: 'pages' },
  { label: 'Standalone', icon: 'wrench', href: '/admin/tools' },
  { screen: 'media' },
  { screen: 'vocabulary' },
  { screen: 'settings' },
  { screen: 'editors' },
  {
    label: 'Team',
    children: [
      { label: 'Members', icon: 'users', href: '/admin/team/members' },
      { label: 'Events', icon: 'calendar', href: '/admin/team/events' },
    ],
  },
];

// Carries the same `routing.dated` values as runtime()'s real concepts (postsConcept() is dated,
// the inline pages fixture is not), so expectedNav's directly-computed baseline agrees with
// shellLoad's actual resolved dated field rather than drifting to false for both.
const NAV_WITH_SECTION_CONCEPTS = [
  { id: 'posts', label: 'Posts', routing: { dated: true } },
  { id: 'pages', label: 'Pages', routing: { dated: false } },
];

/** The arrangement resolveNavLayout produces for NAV_LAYOUT_WITH_SECTION at one capability: the
 *  flat 'Standalone' entry rides as its own loose top-level node beside the concepts and engine
 *  screens, and the 'Team' section rides alongside them as its own top-level node. Every navFilter
 *  test below compares shellLoad's real output against this directly-computed baseline, so the
 *  wiring assertion never has to hand-trace the resolver's own shape. */
function expectedNav(capability: 'owner' | 'editor' | 'none') {
  return resolveNavLayout({
    layout: NAV_LAYOUT_WITH_SECTION,
    concepts: NAV_WITH_SECTION_CONCEPTS,
    navMenus: [],
    editor: { email: 'inst@test', displayName: 'Inst', role: capability, capability } as Editor,
  });
}

describe('shellLoad: navFilter', () => {
  // These tests never install a GitHub double, so the shell's fire-and-forget pendingEntries
  // probe would hit the network and settle (logging github.unreachable) after the test ends; see
  // the module-scoped quickFailBackend above. Each test silences the expected warn and awaits
  // the settled probe before returning.
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('leaves nav.items at exactly the resolved arrangement when no navFilter is configured', async () => {
    const rt = runtime();
    rt.navLayout = NAV_LAYOUT_WITH_SECTION;
    const routes = createContentRoutesInternal({ runtime: rt });
    const { shell } = await routes.shellLoad(event('/admin/posts', 'editor', quickFailBackend()));
    if (shell.public) throw new Error('expected authed shell');
    expect(shell.nav).toEqual(expectedNav('editor'));
    await shell.pendingEntries;
  });

  it('hides a whole section from the payload when navFilter drops it', async () => {
    const rt = runtime();
    rt.navLayout = NAV_LAYOUT_WITH_SECTION;
    const routes = createContentRoutesInternal({
      runtime: rt,
      navFilter: (items) => items.filter((item) => item.label !== 'Team'),
    });
    const { shell } = await routes.shellLoad(event('/admin/posts', 'editor', quickFailBackend()));
    if (shell.public) throw new Error('expected authed shell');
    const expected = expectedNav('editor');
    expect(shell.nav).toEqual({
      ...expected,
      items: expected.items.filter((item) => item.label !== 'Team'),
    });
    await shell.pendingEntries;
  });

  it('awaits an async navFilter and uses its resolved result', async () => {
    const rt = runtime();
    rt.navLayout = NAV_LAYOUT_WITH_SECTION;
    const routes = createContentRoutesInternal({
      runtime: rt,
      navFilter: async (items) => {
        await Promise.resolve();
        return items.filter((item) => item.label === 'Standalone');
      },
    });
    const { shell } = await routes.shellLoad(event('/admin/posts', 'editor', quickFailBackend()));
    if (shell.public) throw new Error('expected authed shell');
    const expected = expectedNav('editor');
    expect(shell.nav).toEqual({
      ...expected,
      items: expected.items.filter((item) => item.label === 'Standalone'),
    });
    await shell.pendingEntries;
  });

  it('hands navFilter the whole arranged top-level items, engine nodes included, plus the signed-in editor', async () => {
    const rt = runtime();
    rt.navLayout = NAV_LAYOUT_WITH_SECTION;
    let received: unknown;
    let receivedEditor: unknown;
    const routes = createContentRoutesInternal({
      runtime: rt,
      navFilter: (items, ctx) => {
        received = items;
        receivedEditor = ctx.editor;
        return items;
      },
    });
    const { shell } = await routes.shellLoad(event('/admin/posts', 'owner', quickFailBackend()));
    // Exact equality proves navFilter saw the whole resolved arrangement: the loose concept and
    // engine nodes, the loose Standalone entry, plus the Team section.
    expect(received).toEqual(expectedNav('owner').items);
    expect(receivedEditor).toEqual({ displayName: 'Ed', email: 'e@test', role: 'owner', capability: 'owner' });
    if (!shell.public) await shell.pendingEntries;
  });

  it('yields an empty nav.items, fallback and the rest of the payload intact, when navFilter returns []', async () => {
    const rt = runtime();
    rt.navLayout = NAV_LAYOUT_WITH_SECTION;
    const routes = createContentRoutesInternal({ runtime: rt, navFilter: () => [] });
    const { shell } = await routes.shellLoad(event('/admin/posts', 'owner', quickFailBackend()));
    if (shell.public) throw new Error('expected authed shell');
    expect(shell.nav.items).toEqual([]);
    // fallback never passes through navFilter: it is engine-only and already gated.
    expect(shell.nav.fallback).toEqual(expectedNav('owner').fallback);
    expect(shell.siteName).toBe('Test Site');
    expect(shell.user).toEqual({ displayName: 'Ed', email: 'e@test', role: 'owner', capability: 'owner' });
    await shell.pendingEntries;
  });
});

// Task (admin access/attention fix batch): shellLoad's own pendingEntries and concepts must
// derive from the same runtime.access authority publishAllAction's batch filter already reads, so
// a restricted role never receives an id or a nav concept it is denied.
describe('shellLoad: the access map filters pendingEntries and concepts', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("filters pendingEntries by canReach, mirroring publishAllAction's own filter", async () => {
    const gh = new GithubDouble({ main: {} });
    gh.createBranch('cairn/posts/2026-05-hello', 'main');
    gh.createBranch('cairn/pages/about', 'main');
    gh.install();
    const routes = createContentRoutesInternal({ runtime: runtimeWithAccess() });

    // 'pages' is mapped away from publisher (webmaster-only), so the restricted role's pending
    // list excludes its draft while keeping its own reachable concept's draft.
    const publisher = await routes.shellLoad(customRoleEvent('/admin/posts', 'publisher', 'editor'));
    if (publisher.shell.public) throw new Error('expected authed shell');
    expect(await publisher.shell.pendingEntries).toEqual([{ concept: 'posts', id: '2026-05-hello', title: '2026-05-hello' }]);

    // Owner capability bypasses the map entirely, so it still sees every pending draft.
    const owner = await routes.shellLoad(customRoleEvent('/admin/posts', 'owner', 'owner'));
    if (owner.shell.public) throw new Error('expected authed shell');
    expect(await owner.shell.pendingEntries).toEqual([
      { concept: 'pages', id: 'about', title: 'about' },
      { concept: 'posts', id: '2026-05-hello', title: '2026-05-hello' },
    ]);
  });

  it('narrows the concepts array to what canReach admits, unchanged for owner and for a site with no access map', async () => {
    const routes = createContentRoutesInternal({ runtime: runtimeWithAccess() });

    const publisher = await routes.shellLoad(
      customRoleEvent('/admin/posts', 'publisher', 'editor', quickFailBackend()),
    );
    if (publisher.shell.public) throw new Error('expected authed shell');
    expect(publisher.shell.concepts).toEqual([{ id: 'posts', label: 'Posts' }]);
    await publisher.shell.pendingEntries;

    const owner = await routes.shellLoad(
      customRoleEvent('/admin/posts', 'owner', 'owner', quickFailBackend()),
    );
    if (owner.shell.public) throw new Error('expected authed shell');
    expect(owner.shell.concepts).toEqual([
      { id: 'posts', label: 'Posts' },
      { id: 'pages', label: 'Pages' },
    ]);
    await owner.shell.pendingEntries;

    // Zero-config: a site declaring no access map keeps today's unfiltered behavior.
    const unmapped = createContentRoutesInternal({ runtime: runtime() });
    const { shell } = await unmapped.shellLoad(event('/admin/posts', 'editor', quickFailBackend()));
    if (shell.public) throw new Error('expected authed shell');
    expect(shell.concepts).toEqual([
      { id: 'posts', label: 'Posts' },
      { id: 'pages', label: 'Pages' },
    ]);
    await shell.pendingEntries;
  });
});

describe('indexLoad', () => {
  it('redirects /admin to the first concept', () => {
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const e = event('/admin', 'owner');
    expect(() => routes.indexLoad(e)).toThrow();
    try {
      routes.indexLoad(e);
    } catch (err) {
      expect((err as { status: number; location: string }).status).toBe(307);
      expect((err as { location: string }).location).toBe('/admin/posts');
    }
  });

  it('relays a known ?error= code through to the first concept, rather than dropping it', () => {
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const e = event('/admin?error=publish_conflict', 'owner');
    try {
      routes.indexLoad(e);
      throw new Error('expected a redirect');
    } catch (err) {
      expect((err as { status: number; location: string }).status).toBe(307);
      expect((err as { location: string }).location).toBe('/admin/posts?error=publish_conflict');
    }
  });

  it('drops a crafted ?error= carrying free text or an unrecognized code, rather than relaying it', () => {
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const e = event('/admin?error=Something%20went%20wrong', 'owner');
    try {
      routes.indexLoad(e);
      throw new Error('expected a redirect');
    } catch (err) {
      expect((err as { status: number; location: string }).status).toBe(307);
      expect((err as { location: string }).location).toBe('/admin/posts');
    }
  });

  it('lands an editor-capability role on the first concept, unchanged by the role-aware landing', () => {
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const e = event('/admin', 'editor');
    try {
      routes.indexLoad(e);
      throw new Error('expected a redirect');
    } catch (err) {
      expect((err as { status: number; location: string }).status).toBe(307);
      expect((err as { location: string }).location).toBe('/admin/posts');
    }
  });

  it('redirects a role with a declared home there, with a 303, over the default list landing', () => {
    const routes = createContentRoutesInternal({ runtime: runtimeWithRoles() });
    const e = customRoleEvent('/admin', 'staff', 'none');
    try {
      routes.indexLoad(e);
      throw new Error('expected a redirect');
    } catch (err) {
      expect((err as { status: number; location: string }).status).toBe(303);
      expect((err as { location: string }).location).toBe('/admin/staff');
    }
  });

  it("merges a relayed ?error= into a declared home that already carries its own query, rather than swallowing it behind a second '?'", () => {
    // A home carrying its own query (`/admin/dash?tab=1`) plus a relayed code must not produce
    // `/admin/dash?tab=1?error=code`, which the second '?' parses into `tab`'s own value and the
    // code never reaches resolveRefusalCode on the far side.
    const rolesWithQueryHome = defineRoles({
      owner: 'owner',
      'manager': 'editor',
      staff: { capability: 'none' as const, home: '/admin/staff?tab=upcoming' },
    });
    const routes = createContentRoutesInternal({ runtime: { ...runtime(), roles: rolesWithQueryHome } });
    const e = customRoleEvent('/admin?error=publish_conflict', 'staff', 'none');
    try {
      routes.indexLoad(e);
      throw new Error('expected a redirect');
    } catch (err) {
      const location = (err as { status: number; location: string }).location;
      expect(location).toBe('/admin/staff?tab=upcoming&error=publish_conflict');
    }
  });

  it('lands a none-capability role with no declared home on the welcome view, not a redirect', () => {
    const routes = createContentRoutesInternal({ runtime: runtimeWithRoles() });
    const e = customRoleEvent('/admin', 'volunteer', 'none');
    expect(routes.indexLoad(e)).toEqual({
      view: 'welcome',
      page: { displayName: 'Inst', siteName: 'Test Site' },
    });
  });

  it('redirects a role with no declared home to its first reachable concept, not the site-wide first', () => {
    // 'pages' is mapped away from publisher (webmaster-only); with pages first in the concepts
    // array a naive site-wide-first landing would send publisher to a 403 dead-end. Flip the
    // order (pages, posts) to prove the redirect really consults canReach rather than happening
    // to land on index 0 because posts was already first.
    const rt = runtimeWithAccess();
    rt.concepts = [rt.concepts[1], rt.concepts[0]]; // pages, posts
    const flippedRoutes = createContentRoutesInternal({ runtime: rt });
    const publisherEvent = customRoleEvent('/admin', 'publisher', 'editor');
    try {
      flippedRoutes.indexLoad(publisherEvent);
      throw new Error('expected a redirect');
    } catch (err) {
      expect((err as { status: number; location: string }).status).toBe(307);
      expect((err as { location: string }).location).toBe('/admin/posts');
    }

    // A role that can reach the site-wide first concept (pages, for webmaster) still lands there.
    const webmasterEvent = customRoleEvent('/admin', 'webmaster', 'editor');
    try {
      flippedRoutes.indexLoad(webmasterEvent);
      throw new Error('expected a redirect');
    } catch (err) {
      expect((err as { location: string }).location).toBe('/admin/pages');
    }
  });
});
