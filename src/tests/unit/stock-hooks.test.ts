// stock/hooks.ts is a site's request hook: the dev backend behind the build define and the runtime
// opt-in, and the engine guard after the site's own handles otherwise. The define is a bare global
// here, since the tests run without the cairnManifest() plugin, so each test stubs it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Handle } from '@sveltejs/kit/hooks';
import type { IdentityResolver } from '../../lib/sveltekit/guard.js';
import { env, setFakeEnv } from '../helpers/cloudflare-workers-fake.js';

const dev = vi.hoisted(() => ({
  calls: [] as Array<{ content?: string }>,
  handle: (async () => new Response('dev')) as unknown as Handle,
}));

vi.mock('@glw907/cairn-cms-dev', () => ({
  devBackendHandle: (config: { content?: string }) => {
    dev.calls.push(config);
    return dev.handle;
  },
}));

// Kit's own `sequence` reads a request store only a running server has, so this one composes the
// handles plainly and records how many it was given.
const sequenced = vi.hoisted(() => ({ counts: [] as number[] }));

vi.mock('@sveltejs/kit/hooks', () => ({
  sequence: (...handles: Handle[]): Handle => {
    sequenced.counts.push(handles.length);
    return ({ event, resolve }) => {
      const run = async (index: number, current: typeof event): Promise<Response> =>
        index === handles.length
          ? resolve(current)
          : handles[index]({ event: current, resolve: (next) => run(index + 1, next) });
      return run(0, event);
    };
  },
}));

const guard = vi.hoisted(() => ({ configs: [] as unknown[] }));

vi.mock('../../lib/sveltekit/guard.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/sveltekit/guard.js')>();
  return {
    ...actual,
    createAuthGuard: (config: unknown) => {
      guard.configs.push(config);
      return (async ({ event }: { event: { locals: Record<string, unknown> } }) =>
        new Response(`guard:${String(event.locals.order)}`)) as unknown as Handle;
    },
  };
});

/** A minimal request event: the guard and the dev handle read only what each test sets. */
function input(pathname = '/admin') {
  const event = { url: new URL(`http://localhost${pathname}`), locals: {} as Record<string, unknown> };
  return { event, resolve: async () => new Response('resolved') } as unknown as Parameters<Handle>[0];
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  dev.calls.length = 0;
  guard.configs.length = 0;
  sequenced.counts.length = 0;
});

describe('createSiteHandle', () => {
  it('runs the guard with the before handles when the dev gate is closed', async () => {
    vi.stubGlobal('__CAIRN_DEV_BUILD__', false);
    setFakeEnv({ CAIRN_DEV_BACKEND: '1' });
    const { createSiteHandle } = await import('../../lib/stock/hooks.js');
    const { runtime } = await import('../../lib/stock/site.js');
    // The module's stock `handle` built a guard when it loaded; this test reads only its own.
    guard.configs.length = 0;
    const before: Handle = async ({ event, resolve }) => {
      (event.locals as Record<string, unknown>).order = 'before';
      return resolve(event);
    };
    const identity: IdentityResolver = { resolve: async () => ({ ok: false, reason: 'missing' }), logoutUrl: '/' };

    const handle = createSiteHandle({ before: [before], guard: { identity } });
    const response = await handle(input());

    expect(await response.text()).toBe('guard:before');
    expect(guard.configs).toEqual([{ runtime, identity }]);
    expect(sequenced.counts).toEqual([2]);
    expect(dev.calls).toEqual([]);
  });

  it('keeps the dev gate closed when the build flag is set and the opt-in is not', async () => {
    vi.stubGlobal('__CAIRN_DEV_BUILD__', true);
    setFakeEnv({ CAIRN_DEV_BACKEND: 'true' });
    const { createSiteHandle } = await import('../../lib/stock/hooks.js');

    const response = await createSiteHandle()(input());

    expect(await response.text()).toBe('guard:undefined');
    expect(dev.calls).toEqual([]);
  });

  it('returns the dev handle when the build flag and the opt-in are set', async () => {
    vi.stubGlobal('__CAIRN_DEV_BUILD__', true);
    setFakeEnv({ CAIRN_DEV_BACKEND: '1' });
    const { createSiteHandle } = await import('../../lib/stock/hooks.js');
    const { runtime } = await import('../../lib/stock/site.js');

    const handle = createSiteHandle();
    const first = await handle(input());
    await handle(input());

    expect(await first.text()).toBe('dev');
    expect(guard.configs).toEqual([]);
    expect(dev.calls).toEqual([{ runtime, content: 'repository' }]);
  });

  it('serves fixtures when CAIRN_DEV_CONTENT is fixtures', async () => {
    vi.stubGlobal('__CAIRN_DEV_BUILD__', true);
    setFakeEnv({ CAIRN_DEV_BACKEND: '1', CAIRN_DEV_CONTENT: 'fixtures' });
    const { createSiteHandle } = await import('../../lib/stock/hooks.js');

    await createSiteHandle()(input());

    expect(dev.calls.map((call) => call.content)).toEqual(['fixtures']);
  });
});

describe('the dev gate', () => {
  it('reads the opt-in from the shell when the Worker env carries none', async () => {
    setFakeEnv({});
    vi.stubEnv('CAIRN_DEV_BACKEND', '1');
    const { devBackendOptIn } = await import('../../lib/sveltekit/dev-gate.js');

    expect(devBackendOptIn(env)).toBe(true);
  });

  it('reads the content mode, with repository when it is unset or unknown', async () => {
    const { devBackendContent } = await import('../../lib/sveltekit/dev-gate.js');

    setFakeEnv({ CAIRN_DEV_CONTENT: 'empty' });
    expect(devBackendContent(env)).toBe('empty');
    setFakeEnv({ CAIRN_DEV_CONTENT: 'seeded' });
    expect(devBackendContent(env)).toBe('repository');
    setFakeEnv({});
    expect(devBackendContent(env)).toBe('repository');
  });
});
