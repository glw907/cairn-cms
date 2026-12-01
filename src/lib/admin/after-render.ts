// cairn-cms: the one way an admin component that is not itself async waits for Svelte to flush
// before it touches the DOM (a dialog's showModal, a focus move onto a just-rendered element).
import { tick } from 'svelte';

/**
 * Run `fn` once Svelte has flushed pending state to the DOM. A caller that is already async
 * awaits `tick()` instead. This is for the caller that cannot be: an `$effect` that must return
 * its cleanup synchronously, or a handler that stays synchronous for its callers.
 */
export async function afterRender(fn: () => void): Promise<void> {
  await tick();
  fn();
}
