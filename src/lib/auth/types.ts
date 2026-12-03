// cairn-cms: the auth session and editor shapes shared by the D1 store, the guard, and the
// manage-editors screen.
import type { Capability } from './roles.js';

/**
 * The session shape the whole admin reads: guard, loads, content fns, manage-editors. `role` is
 * the site's declared role name, open (`string`): custom roles are first-class, so the engine
 * types no fixed vocabulary here. `capability` is resolved from the role wherever the engine
 * materializes an `Editor`; the store itself does not know the vocabulary, so it returns the
 * narrower `UnresolvedEditor` (see `../auth/store.js`) and only the guard and the routes that read the
 * vocabulary fill this field.
 * @public
 */
export interface Editor {
  /** Always trimmed and lowercased: the store holds that invariant at every write and lookup path. */
  email: string;
  displayName: string;
  role: string;
  capability: Capability;
}
