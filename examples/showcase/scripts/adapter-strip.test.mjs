// Run the engine's nested-server strip over the plugins the installed adapter-cloudflare really
// returns. The engine's own tests use a fake plugin with the adapter's name, so only this file sees
// a rename in a new adapter version. The hazard is a plugin that starts the shared platform proxy
// or disposes it when a server closes, so the assertion keys on those hooks, not on a name. Like
// `record-build.test.mjs` it lives in the showcase's `scripts/`, which the template excludes.
import adapter from '@sveltejs/adapter-cloudflare';
import { expect, test } from 'vitest';
import { stripNestedServerPlugins } from '../../../src/lib/vite/internal.ts';

/**
 * The hooks through which a plugin starts the preview proxy or disposes the shared one.
 * `configureServer` is left out on purpose: under adapter 9, `vite-plugin-cloudflare` and its
 * `nodejs-compat` companion carry it and survive the strip, and with no close hook they cannot
 * dispose the proxy, which is the hazard the strip exists for.
 */
const PROXY_HOOKS = ['configurePreviewServer', 'closeServer', 'closePreviewServer'];

/** The fields of SvelteKit's resolved config that the adapter's `vite` hook reads. */
const KIT_CONFIG = {
  paths: { assets: '' },
  files: { src: 'src', hooks: { server: 'src/hooks.server', universal: 'src/hooks' } },
};

/** True when `plugin` carries a hook that starts or disposes the platform proxy. */
function holdsProxy(plugin) {
  return PROXY_HOOKS.some((hook) => plugin[hook] !== undefined);
}

test('the strip drops every adapter plugin that holds the platform proxy', async () => {
  const { plugins } = await adapter().vite({ config: KIT_CONFIG });
  expect(plugins.filter(holdsProxy)).not.toEqual([]);

  const kept = await stripNestedServerPlugins(plugins);
  expect(kept.filter(holdsProxy).map((plugin) => plugin.name)).toEqual([]);
  // The Cloudflare Vite plugin's dev plugin starts miniflare from `configureServer`.
  expect(kept.map((plugin) => plugin.name)).not.toContain('vite-plugin-cloudflare:dev');
});
