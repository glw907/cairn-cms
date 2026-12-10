// The log record a refused site-config save writes. A save against an older copy warns
// `commit.refused` with `reason: 'stale'` and the commit fields, and a save from a screen whose load
// could not read the config warns `config.unread`, so an operator tells the two causes apart.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { GithubDouble } from './_github-double.js';
import { createNavRoutes } from '../../lib/sveltekit/nav-routes.js';
import { createContentRoutesInternal } from '../../lib/sveltekit/content-routes.js';
import { runtime as baseRuntime, contentEvent } from './_content-harness.js';
import type { CairnRuntime } from '../../lib/site/types.js';

const CONFIG_PATH = 'src/lib/site.config.yaml';
const CONFIG = ['siteName: S', 'menus:', '  primary:', '    - label: Old', 'vocabulary:', '  - value: svelte', '    label: Svelte', ''].join('\n');

function runtime(): CairnRuntime {
  return baseRuntime({ concepts: [], navMenus: [{ menuName: 'primary', label: 'Primary nav', maxDepth: 2 }] });
}

function seeded(): GithubDouble {
  const gh = new GithubDouble({ main: { [CONFIG_PATH]: CONFIG } });
  gh.install();
  return gh;
}

/** Every warn record the logger wrote with this event name. */
function warned(spy: { mock: { calls: unknown[][] } }, event: string): Record<string, unknown>[] {
  return spy.mock.calls.map((c) => c[0] as Record<string, unknown>).filter((r) => r.event === event);
}

afterEach(() => vi.restoreAllMocks());

describe('a refused site-config save', () => {
  it('logs a stale settings refusal as commit.refused', async () => {
    const gh = seeded();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const routes = createContentRoutesInternal({ runtime: runtime() });
    const { version } = await routes.vocabularyLoad(contentEvent({ url: 'https://t.example/admin/vocabulary' }));
    gh.commit('main', CONFIG_PATH, CONFIG.replace('label: Svelte', 'label: Svelte JS'));
    const form = { vocabulary: JSON.stringify([{ value: 'svelte', label: 'Svelte' }]), version };
    const result = (await routes.vocabularySaveAction(
      contentEvent({ url: 'https://t.example/admin/vocabulary', form }),
    )) as unknown as { status: number };
    expect(result.status).toBe(409);
    const records = warned(warn, 'commit.refused');
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      level: 'warn',
      reason: 'stale',
      scope: 'vocabulary',
      id: 'site-config',
      editor: 'ed@t',
    });
    expect(warned(warn, 'config.unread')).toHaveLength(0);
  });

  it('logs that refusal as config.unread', async () => {
    const gh = seeded();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const routes = createNavRoutes({ runtime: runtime() });
    vi.mocked(fetch).mockRejectedValueOnce(new Error('GitHub is down'));
    const { version } = await routes.navLoad(contentEvent({ url: 'https://t.example/admin/nav/primary' }), 'primary');
    const form = { tree: JSON.stringify([{ label: 'Home', url: '/' }]), version };
    const result = (await routes.navSaveAction(
      contentEvent({ url: 'https://t.example/admin/nav/primary', form }),
      'primary',
    )) as unknown as { status: number };
    expect(result.status).toBe(409);
    expect(gh.read('main', CONFIG_PATH)).toBe(CONFIG);
    const records = warned(warn, 'config.unread');
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ level: 'warn', scope: 'nav', id: 'site-config', editor: 'ed@t' });
    expect(warned(warn, 'commit.refused')).toHaveLength(0);
  });
});
