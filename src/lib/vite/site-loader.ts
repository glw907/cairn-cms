// cairn-cms: the site loader `cairn doctor` reads a site through. It loads the site's Vite config
// once, with the Vite the site installs, and returns what the doctor's checks need from it: the Vite
// root, the cairnManifest() options, SvelteKit's resolved options, and the adapter's media binding.
// The binding is evaluated by a virtual module through the site's own resolution, so the value is
// the one the build sees, never a pattern read of the config's text.
//
// SvelteKit's resolved options come from its `vite-plugin-sveltekit-setup` plugin's `api.options`,
// which Kit's source sets and no Kit page documents. When the field is absent the loader returns no
// Kit options, and a check that needs them reports that it couldn't read them.
import type { PluginOption } from 'vite';
import { evalVirtual, importConsumerVite, loadCairnBuild, type CairnManifestOptions } from './internal.js';

/** SvelteKit's resolved options, as its setup plugin holds them. */
type KitOptions = Readonly<Record<string, unknown>>;

/** What {@link loadSite} reads from a site. */
export interface LoadedSite {
  /** The Vite root the site's config resolves to. */
  root: string;
  /** The options the site's cairnManifest() plugin was given. */
  manifestOptions: CairnManifestOptions;
  /** SvelteKit's resolved options, or `undefined` when the installed Kit doesn't expose them. */
  kitOptions: KitOptions | undefined;
  /** The adapter's `media.bucketBinding`, or `undefined` when the adapter declares no media. */
  mediaBucketBinding: string | undefined;
}

/** The SvelteKit plugin whose `api.options` holds Kit's resolved options. */
const KIT_SETUP_PLUGIN = 'vite-plugin-sveltekit-setup';

/**
 * Loads the site in `dir` through its Vite config and evaluates what the doctor reads from it.
 * @throws CairnError `config.vite-config-missing` when `dir` holds no Vite config, and
 *  `config.manifest-plugin-missing` when the config wires no cairnManifest() plugin.
 */
export async function loadSite(dir: string): Promise<LoadedSite> {
  const { opts, root, config } = await loadCairnBuild(dir, await siteVite(dir));
  const kitOptions = await kitOptionsFrom(config.plugins ?? []);
  const media = JSON.parse(await evalVirtual(mediaBindingSource(opts), root)) as { bucketBinding?: unknown };
  return {
    root,
    manifestOptions: opts,
    kitOptions,
    mediaBucketBinding: typeof media.bucketBinding === 'string' ? media.bucketBinding : undefined,
  };
}

/**
 * The Vite the site in `dir` installs, or the engine's own when the folder resolves none, so a
 *  folder with no installed Vite still reports a missing config rather than a resolution error.
 */
async function siteVite(dir: string): Promise<typeof import('vite')> {
  try {
    return await importConsumerVite(dir);
  } catch {
    return import('vite');
  }
}

/** Finds Kit's setup plugin at any nesting depth of a plugins option and returns its `api.options`. */
async function kitOptionsFrom(plugins: PluginOption): Promise<KitOptions | undefined> {
  const resolved = await plugins;
  if (Array.isArray(resolved)) {
    for (const plugin of resolved) {
      const found = await kitOptionsFrom(plugin);
      if (found) return found;
    }
    return undefined;
  }
  if (!resolved || typeof resolved !== 'object' || !('name' in resolved) || resolved.name !== KIT_SETUP_PLUGIN) {
    return undefined;
  }
  const options = (resolved as { api?: { options?: unknown } }).api?.options;
  return options && typeof options === 'object' ? (options as KitOptions) : undefined;
}

/** The virtual module source that exports the adapter's media binding as JSON. */
function mediaBindingSource(opts: CairnManifestOptions): string {
  return `
import { cairn } from ${JSON.stringify(opts.configModule)};
const bucketBinding = cairn?.media?.bucketBinding;
export const result = JSON.stringify(typeof bucketBinding === 'string' ? { bucketBinding } : {});
`;
}
