import { describe, it, expect, vi, afterEach } from 'vitest';
import { createNavRoutes } from '../../lib/sveltekit/nav-routes.js';
import { defineFieldset } from '../../lib/content/fieldset.js';
import { runtime as baseRuntime, postsConcept, contentEvent } from './_content-harness.js';
import { testEvent } from '../helpers/test-event.js';
import type { CairnRuntime } from '../../lib/site/types.js';
import { routingRule } from '../helpers/routing.js';

function runtime(navMenus: CairnRuntime['navMenus']): CairnRuntime {
  return baseRuntime({
    concepts: [
      postsConcept(),
      {
        id: 'pages', label: 'Pages', singular: 'Pages', dir: 'src/content/pages',
        routing: routingRule(),
        permalink: '/:slug', datePrefix: 'day', fields: [], schema: defineFieldset({}), summaryFields: [],
        validate: () => ({ ok: true as const, data: {} }),
      },
    ],
    navMenus,
  });
}

function loadEvent(search = '') {
  return contentEvent({ url: `https://t.example/admin/nav${search}`, editor: { email: 'e@t', displayName: 'E', role: 'editor', capability: 'editor' } });
}

const NAV = [{ menuName: 'primary', label: 'Primary nav', maxDepth: 2 }];

const TWO = [...NAV, { menuName: 'actions', label: 'Action links', maxDepth: 1 }];

afterEach(() => vi.restoreAllMocks());

/** Serve an absent site config and an empty content tree. */
function stubEmptyConfig() {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.includes('/git/trees/')) return new Response(JSON.stringify({ tree: [], truncated: false }), { status: 200 });
    return new Response('Not Found', { status: 404 });
  }));
}

describe('navLoad', () => {
  it('offers a page at its permalink when the kind sets one', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/git/trees/')) {
        return new Response(JSON.stringify({ tree: [{ path: 'src/content/guides/setup.md', type: 'blob' }], truncated: false }), { status: 200 });
      }
      return new Response('Not Found', { status: 404 });
    }));
    const guides = {
      id: 'guides', label: 'Guides', singular: 'Guide', dir: 'src/content/guides',
      routing: routingRule(),
      permalink: '/guides/:slug', datePrefix: 'day' as const, fields: [], schema: defineFieldset({}), summaryFields: [],
      validate: () => ({ ok: true as const, data: {} }),
    };
    const routes = createNavRoutes({ runtime: baseRuntime({ concepts: [guides], navMenus: NAV }) });
    const data = await routes.navLoad(loadEvent(), 'primary');
    expect(data.pages).toEqual([{ label: 'setup', url: '/guides/setup' }]);
  });

  it('reads the menu and lists page-like concepts for the picker', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('site.config.yaml')) {
        return new Response('siteName: S\nmenus:\n  primary:\n    - label: Home\n      url: /\n', { status: 200 });
      }
      if (url.includes('/git/trees/')) {
        return new Response(JSON.stringify({ tree: [{ path: 'src/content/pages/about.md', type: 'blob' }], truncated: false }), { status: 200 });
      }
      return new Response('Not Found', { status: 404 });
    }));
    const routes = createNavRoutes({ runtime: runtime(NAV) });
    const data = await routes.navLoad(loadEvent(), 'primary');
    expect(data.menu).toEqual({ name: 'primary', label: 'Primary nav', maxDepth: 2 });
    expect(data.tree).toEqual([{ label: 'Home', url: '/' }]);
    expect(data.pages).toEqual([{ label: 'about', url: '/about' }]);
    expect(data).not.toHaveProperty('error');
  });

  it('degrades to an empty tree when the config is missing', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/git/trees/')) return new Response(JSON.stringify({ tree: [], truncated: false }), { status: 200 });
      return new Response('Not Found', { status: 404 });
    }));
    const routes = createNavRoutes({ runtime: runtime(NAV) });
    const data = await routes.navLoad(loadEvent(), 'primary');
    expect(data.tree).toEqual([]);
  });

  it('logs config.missing, naming the scope and the path, when the config is absent', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/git/trees/')) return new Response(JSON.stringify({ tree: [], truncated: false }), { status: 200 });
      return new Response('Not Found', { status: 404 });
    }));
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const routes = createNavRoutes({ runtime: runtime(NAV) });
    await routes.navLoad(loadEvent(), 'primary');
    const records = warnSpy.mock.calls.map((c) => c[0] as { event?: string; scope?: string; path?: string });
    const missing = records.filter((r) => r.event === 'config.missing');
    expect(missing).toHaveLength(1);
    expect(missing[0]).toMatchObject({ scope: 'nav', path: 'src/lib/site.config.yaml' });
  });

  it('a crafted ?error= renders nothing at all (no field carries it)', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/git/trees/')) return new Response(JSON.stringify({ tree: [], truncated: false }), { status: 200 });
      return new Response('Not Found', { status: 404 });
    }));
    const routes = createNavRoutes({ runtime: runtime(NAV) });
    const data = await routes.navLoad(loadEvent('?error=You+have+been+signed+out'), 'primary');
    expect(data).not.toHaveProperty('error');
  });

  it('degrades to an empty tree when the config is unparsable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('site.config.yaml')) return new Response(': not valid yaml :\n', { status: 200 });
      if (url.includes('/git/trees/')) return new Response(JSON.stringify({ tree: [], truncated: false }), { status: 200 });
      return new Response('Not Found', { status: 404 });
    }));
    const routes = createNavRoutes({ runtime: runtime(NAV) });
    const data = await routes.navLoad(loadEvent(), 'primary');
    expect(data.tree).toEqual([]);
  });

  it('logs the site-config condition at error level when the swallow hides a malformed config', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('site.config.yaml')) return new Response(': not valid yaml :\n', { status: 200 });
      if (url.includes('/git/trees/')) return new Response(JSON.stringify({ tree: [], truncated: false }), { status: 200 });
      return new Response('Not Found', { status: 404 });
    }));
    const routes = createNavRoutes({ runtime: runtime(NAV) });
    await routes.navLoad(loadEvent(), 'primary');
    const records = errorSpy.mock.calls.map(
      (c) => c[0] as { event?: string; conditionId?: string; scope?: string; error?: string },
    );
    expect(
      records.some(
        (r) =>
          r.event === 'config.invalid' &&
          r.conditionId === 'config.site-config-invalid' &&
          r.scope === 'nav' &&
          !!r.error,
      ),
    ).toBe(true);
  });

  it('stays silent when the config is merely absent (the empty tree is the expected state)', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/git/trees/')) return new Response(JSON.stringify({ tree: [], truncated: false }), { status: 200 });
      return new Response('Not Found', { status: 404 });
    }));
    const routes = createNavRoutes({ runtime: runtime(NAV) });
    await routes.navLoad(loadEvent(), 'primary');
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('reads the saved flag from the query', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/git/trees/')) return new Response(JSON.stringify({ tree: [], truncated: false }), { status: 200 });
      return new Response('Not Found', { status: 404 });
    }));
    const routes = createNavRoutes({ runtime: runtime(NAV) });
    const data = await routes.navLoad(loadEvent('?saved=1'), 'primary');
    expect(data.saved).toBe(true);
  });

  it('404s when no navMenus are configured', async () => {
    const routes = createNavRoutes({ runtime: runtime([]) });
    await expect(routes.navLoad(loadEvent(), 'primary')).rejects.toMatchObject({ status: 404 });
  });

  it('refuses a none-capability session with 403 (the nav editor is an engine admin-mutation surface)', async () => {
    const routes = createNavRoutes({ runtime: runtime(NAV) });
    const event = testEvent({
      url: 'https://t.example/admin/nav',
      locals: { cairnEditor: { email: 'inst@t', displayName: 'Inst', role: 'staff', capability: 'none' } },
    });
    await expect(routes.navLoad(event, 'primary')).rejects.toMatchObject({ status: 403 });
  });

  it('loads each declared menu with its own tree and 404s an undeclared name', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('site.config.yaml')) {
        return new Response(
          'siteName: S\nmenus:\n  primary:\n    - label: Home\n      url: /\n  actions:\n    - label: Join\n      url: /join\n',
          { status: 200 },
        );
      }
      if (url.includes('/git/trees/')) return new Response(JSON.stringify({ tree: [], truncated: false }), { status: 200 });
      return new Response('Not Found', { status: 404 });
    }));
    const routes = createNavRoutes({ runtime: runtime(TWO) });
    const primary = await routes.navLoad(loadEvent(), 'primary');
    const actions = await routes.navLoad(loadEvent(), 'actions');
    expect(primary.menu.name).toBe('primary');
    expect(primary.tree).toEqual([{ label: 'Home', url: '/' }]);
    expect(actions.menu).toEqual({ name: 'actions', label: 'Action links', maxDepth: 1 });
    expect(actions.tree).toEqual([{ label: 'Join', url: '/join' }]);
    await expect(routes.navLoad(loadEvent(), 'nope')).rejects.toMatchObject({ status: 404 });
  });

  it('refuses a none-capability session with 403 for both declared names and an undeclared one', async () => {
    const routes = createNavRoutes({ runtime: runtime(TWO) });
    const event = testEvent({
      url: 'https://t.example/admin/nav/actions',
      locals: { cairnEditor: { email: 'inst@t', displayName: 'Inst', role: 'staff', capability: 'none' } },
    });
    for (const name of ['primary', 'actions', 'nope']) {
      await expect(routes.navLoad(event, name)).rejects.toMatchObject({ status: 403 });
    }
  });

  it('titles the screen with the navLayout relabel when one menu is declared', async () => {
    stubEmptyConfig();
    const navLayout: CairnRuntime['navLayout'] = [
      { screen: 'posts' },
      { label: 'Site', children: [{ screen: 'nav', label: 'Main menu' }] },
    ];
    const routes = createNavRoutes({ runtime: { ...runtime(NAV), navLayout } });
    const data = await routes.navLoad(loadEvent(), 'primary');
    expect(data.menu.label).toBe('Main menu');
  });

  it('keeps the declared menu label when the nav reference carries no relabel', async () => {
    stubEmptyConfig();
    const navLayout: CairnRuntime['navLayout'] = [{ screen: 'nav', icon: 'menu' }];
    const routes = createNavRoutes({ runtime: { ...runtime(NAV), navLayout } });
    const data = await routes.navLoad(loadEvent(), 'primary');
    expect(data.menu.label).toBe('Primary nav');
  });

  it('keeps each menu label when two menus are declared', async () => {
    stubEmptyConfig();
    // Validation refuses this relabel at construction; the load still ignores it, so no menu
    // borrows a name meant for another.
    const navLayout: CairnRuntime['navLayout'] = [{ screen: 'nav', label: 'Main menu' }];
    const routes = createNavRoutes({ runtime: { ...runtime(TWO), navLayout } });
    expect((await routes.navLoad(loadEvent(), 'primary')).menu.label).toBe('Primary nav');
    expect((await routes.navLoad(loadEvent(), 'actions')).menu.label).toBe('Action links');
  });
});
