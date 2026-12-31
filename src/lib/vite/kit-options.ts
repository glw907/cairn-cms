// cairn-cms: the one reading of SvelteKit's resolved options from its Vite plugin. Kit's source sets
// them on its `vite-plugin-sveltekit-setup` plugin's `api.options`, and no Kit page documents that. A
// caller has to handle a Kit that doesn't expose them.

/** The SvelteKit plugin whose `api.options` holds Kit's resolved options. */
const KIT_SETUP_PLUGIN = 'vite-plugin-sveltekit-setup';

/** SvelteKit's resolved options, as its setup plugin holds them. */
export type KitOptions = Readonly<Record<string, unknown>>;

/** The `api.options` of one plugins entry, or `undefined` unless it is Kit's setup plugin holding them. */
export function kitOptionsOf(plugin: unknown): KitOptions | undefined {
  if (!plugin || typeof plugin !== 'object' || !('name' in plugin) || plugin.name !== KIT_SETUP_PLUGIN) {
    return undefined;
  }
  const options = (plugin as { api?: { options?: unknown } }).api?.options;
  return options && typeof options === 'object' ? (options as KitOptions) : undefined;
}
